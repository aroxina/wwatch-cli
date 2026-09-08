# wwatch-cli

Poll a stub JSON-RPC endpoint and print balance deltas for one address.

## Quick start

```sh
npm install
npm link
wwatch 0xabc --rpc http://localhost:8545 --interval 2
```

Sample output:

```text
0xabc 1.5 ETH
0xabc 2 ETH (+0.5)
0xabc 1.25 ETH (-0.75)
```

One-shot mode is useful in scripts:

```sh
wwatch 0xabc --rpc http://localhost:8545 --once --json
```

```json
{"address":"0xabc","balance":"1.5","balanceWei":"1500000000000000000","delta":null,"deltaWei":null}
```

## How it works

`wwatch` sends `eth_getBalance` with the `latest` tag on a fixed interval.
The first response establishes a baseline. Later responses are compared with
the previous balance and printed with a signed delta.

The RPC client is intentionally small: a JSON-RPC POST, HTTP status check,
JSON envelope check, and hex quantity parser. The watcher keeps one previous
value in memory; it does not persist history or cache results.

## Options

| Flag | Default | Purpose |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint |
| `--interval <seconds>` | `5` | Delay between polls |
| `--once` | off | Poll once and exit |
| `--json` | off | Emit one JSON object per poll |
| `-h`, `--help` | off | Print usage |

Exit codes: `0` for a completed run, `1` for RPC or parsing errors, `2` for
bad CLI arguments.

## Output format

Text mode prints the address, formatted balance, and a signed delta when one
exists. JSON mode prints `address`, `balance`, `balanceWei`, `delta`, and
`deltaWei`; deltas are `null` on the first poll.

Balances are handled as `bigint` wei values. Display formatting trims trailing
zeroes and shows up to six fractional digits, so very small deltas may look
unchanged even when the underlying wei value moved.

## Project layout

```text
src/rpc.ts          JSON-RPC client and wei formatting
src/wwatch.ts       CLI parsing, polling loop, output
bin/wwatch.js       executable shim
tests/wwatch.test.ts
```

## Development and tests

```sh
git clone https://github.com/aroxina/wwatch-cli
cd wwatch-cli
npm test
npm run check
```

The tests use `node:test` and a local mock fetch implementation. No network
access or third-party packages are required.

## Limitations

This is a watcher, not an indexer. It trusts the RPC response, does not
reconnect with backoff, and only compares adjacent polls. A missed poll is a
missed delta. The stub RPC in examples is expected to answer `eth_getBalance`
directly.

## License

MIT. See `LICENSE`.
