import assert from 'node:assert/strict';
import test from 'node:test';

import { formatWei, getBalance, hexToBigInt, RpcError } from '../src/rpc.ts';
import type { Fetcher } from '../src/rpc.ts';
import { parseCli, renderLine, UsageError } from '../src/wwatch.ts';

test('hexToBigInt parses quantities', () => {
  assert.equal(hexToBigInt('0x0'), 0n);
  assert.equal(hexToBigInt('0x1a'), 26n);
});

test('hexToBigInt rejects malformed values', () => {
  assert.throws(() => hexToBigInt('123'), RpcError);
  assert.throws(() => hexToBigInt('0x'), RpcError);
});

test('formatWei trims trailing zeroes', () => {
  assert.equal(formatWei(0n), '0');
  assert.equal(formatWei(1_500_000_000_000_000_000n), '1.5');
  assert.equal(formatWei(-1_500_000_000_000_000_000n), '-1.5');
  assert.equal(formatWei(1n), '0');
});

test('getBalance posts eth_getBalance', async () => {
  let seenBody = '';
  const mock: Fetcher = async (_url, init) => {
    seenBody = init.body;
    return {
      ok: true,
      status: 200,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: '0xde0b6b3a7640000' }),
      text: async () => '',
    };
  };

  const balance = await getBalance('http://stub', '0xabc', mock);
  assert.equal(balance, 1_000_000_000_000_000_000n);

  const body = JSON.parse(seenBody) as { method: string; params: string[] };
  assert.equal(body.method, 'eth_getBalance');
  assert.deepEqual(body.params, ['0xabc', 'latest']);
});

test('getBalance rejects invalid address', async () => {
  const mock: Fetcher = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ result: '0x0' }),
    text: async () => '',
  });

  await assert.rejects(() => getBalance('http://stub', 'abc', mock), /invalid address/);
});

test('getBalance surfaces JSON-RPC errors', async () => {
  const mock: Fetcher = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ error: { code: -32000, message: 'boom' } }),
    text: async () => '',
  });

  await assert.rejects(() => getBalance('http://stub', '0xabc', mock), /boom/);
});

test('getBalance surfaces HTTP errors', async () => {
  const mock: Fetcher = async () => ({
    ok: false,
    status: 503,
    json: async () => ({}),
    text: async () => 'unavailable',
  });

  await assert.rejects(() => getBalance('http://stub', '0xabc', mock), /503/);
});

test('parseCli applies defaults', () => {
  const options = parseCli(['0xabc']);
  assert.equal(options.rpcUrl, 'http://localhost:8545');
  assert.equal(options.intervalMs, 5000);
  assert.equal(options.once, false);
  assert.equal(options.json, false);
});

test('parseCli reads flags', () => {
  const options = parseCli([
    '0xabc',
    '--rpc',
    'http://localhost:9999',
    '--interval',
    '0.5',
    '--once',
    '--json',
  ]);
  assert.equal(options.rpcUrl, 'http://localhost:9999');
  assert.equal(options.intervalMs, 500);
  assert.equal(options.once, true);
  assert.equal(options.json, true);
});

test('parseCli rejects missing address', () => {
  assert.throws(() => parseCli([]), UsageError);
});

test('parseCli rejects bad interval', () => {
  assert.throws(() => parseCli(['0xabc', '--interval', '0']), UsageError);
});

test('renderLine formats text deltas', () => {
  assert.equal(
    renderLine('0xabc', 2_000_000_000_000_000_000n, 500_000_000_000_000_000n, false),
    '0xabc 2 ETH (+0.5)',
  );
});

test('renderLine emits JSON', () => {
  const line = renderLine('0xabc', 1_500_000_000_000_000_000n, null, true);
  assert.deepEqual(JSON.parse(line), {
    address: '0xabc',
    balance: '1.5',
    balanceWei: '1500000000000000000',
    delta: null,
    deltaWei: null,
  });
});
