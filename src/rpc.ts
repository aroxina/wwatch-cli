export type Fetcher = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export class RpcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RpcError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function hexToBigInt(value: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/.test(value)) {
    throw new RpcError(`invalid hex quantity: ${value}`);
  }
  return BigInt(value);
}

export function formatWei(wei: bigint, decimals = 18): string {
  const negative = wei < 0n;
  const absolute = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = absolute / base;
  const fraction = (absolute % base)
    .toString()
    .padStart(decimals, '0')
    .slice(0, 6)
    .replace(/0+$/, '');
  const sign = negative ? '-' : '';
  return fraction ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}

export async function getBalance(
  rpcUrl: string,
  address: string,
  fetchImpl: Fetcher = fetch,
): Promise<bigint> {
  if (!/^0x[0-9a-fA-F]+$/.test(address)) {
    throw new RpcError(`invalid address: ${address}`);
  }

  const response = await fetchImpl(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_getBalance',
      params: [address, 'latest'],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new RpcError(`RPC HTTP ${response.status}: ${detail.slice(0, 120)}`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new RpcError('invalid JSON-RPC envelope');
  }
  if (payload.error) {
    throw new RpcError(`RPC error: ${JSON.stringify(payload.error).slice(0, 160)}`);
  }
  if (typeof payload.result !== 'string') {
    throw new RpcError('missing hex balance result');
  }

  return hexToBigInt(payload.result);
}
