// node mk.mjs out cols cellW file...
import { launch, S, sheet } from './lib.mjs';
const [out, cols, cellW, ...names] = process.argv.slice(2);
const b = await launch(); await sheet(b, names.map(S), S(out), +cols, +cellW); await b.close();
