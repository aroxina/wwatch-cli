#!/usr/bin/env -S node --experimental-strip-types
import { main } from '../src/wwatch.ts';

const code = await main(process.argv.slice(2));
process.exitCode = code;
