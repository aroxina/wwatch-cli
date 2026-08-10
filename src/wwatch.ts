import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { formatWei, getBalance } from './rpc.ts';
import type { Fetcher } from './rpc.ts';

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export interface CliOptions {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  once: boolean;
  json: boolean;
  help: boolean;
}

export interface WatchOptions {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  once: boolean;
  json: boolean;
  fetchImpl?: Fetcher;
  log?: (line: string) => void;
}

export function usage(): string {
  return [
    'Usage: wwatch <address> [options]',
    '',
    'Options:',
    '  --rpc <url>          JSON-RPC endpoint (default: http://localhost:8545)',
    '  --interval <seconds> Poll interval in seconds (default: 5)',
    '  --once               Poll once and exit',
    '  --json               Emit one JSON object per poll',
    '  -h, --help           Show this help',
  ].join('\n');
}

export function parseCli(argv: string[]): CliOptions {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      rpc: { type: 'string', default: 'http://localhost:8545' },
      interval: { type: 'string', default: '5' },
      once: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  const help = parsed.values.help === true;
  const address = parsed.positionals[0] ?? '';
  if (!help && !address) {
    throw new UsageError('missing address');
  }

  const interval = Number(parsed.values.interval);
  if (!Number.isFinite(interval) || interval <= 0) {
    throw new UsageError('--interval must be a positive number');
  }

  return {
    address,
    rpcUrl: parsed.values.rpc as string,
    intervalMs: Math.round(interval * 1000),
    once: parsed.values.once === true,
    json: parsed.values.json === true,
    help,
  };
}

export function renderLine(
  address: string,
  current: bigint,
  delta: bigint | null,
  json: boolean,
): string {
  if (json) {
    return JSON.stringify({
      address,
      balance: formatWei(current),
      balanceWei: current.toString(),
      delta: delta === null ? null : formatWei(delta),
      deltaWei: delta === null ? null : delta.toString(),
    });
  }

  const suffix = delta === null ? '' : ` (${delta >= 0n ? '+' : ''}${formatWei(delta)})`;
  return `${address} ${formatWei(current)} ETH${suffix}`;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function watch(options: WatchOptions): Promise<void> {
  const log = options.log ?? ((line: string) => console.log(line));
  let previous: bigint | null = null;

  for (;;) {
    const current = await getBalance(
      options.rpcUrl,
      options.address,
      options.fetchImpl ?? fetch,
    );
    const delta = previous === null ? null : current - previous;
    log(renderLine(options.address, current, delta, options.json));
    previous = current;

    if (options.once) {
      return;
    }
    await delay(options.intervalMs);
  }
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let options: CliOptions;
  try {
    options = parseCli(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`wwatch: ${message}`);
    console.error(usage());
    return 2;
  }

  if (options.help) {
    console.log(usage());
    return 0;
  }

  try {
    await watch(options);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`wwatch: ${message}`);
    return 1;
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
