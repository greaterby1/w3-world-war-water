// node tools/layers.mjs : checks that the parts meant to run anywhere really do.
// core, world and light may not touch the page, the graphics card, the sound card or the network, and may not reach for anything that
// does. That is what lets them run in a worker, be tested without a browser, and be rewritten in another language one file at a time.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const src = join(dirname(fileURLToPath(import.meta.url)), '../src'),
  PURE = ['core', 'world', 'light'],
  SELF = ['light/worker.js', 'core/meter.js'], // the worker talks to its page, and the meter reads the graphics card's clock
  BROWSER = /from 'three'|\b(document|window|localStorage|navigator|indexedDB)\.|\bAudioContext\b|\bfetch\(/,
  CHANCE = /Math\.random|Date\.now|performance\.now/;
let bad = 0;
const say = (f, why) => {
  bad++;
  console.log(f + ': ' + why);
};
for (const dir of PURE)
  for (const name of readdirSync(join(src, dir), { recursive: true })) {
    if (!name.endsWith('.js')) continue;
    const f = dir + '/' + name;
    if (SELF.includes(f)) continue;
    const text = readFileSync(join(src, f), 'utf8'),
      code = text.replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, '');
    for (const [, to] of text.matchAll(/from '(\.[^']+)'/g)) {
      const at = relative(src, join(src, dirname(f), to));
      if (!PURE.includes(at.split('/')[0])) say(f, 'reaches outside, to ' + at);
    }
    if (BROWSER.test(code)) say(f, 'touches the browser: ' + code.match(BROWSER)[0]);
    if (CHANCE.test(code)) say(f, 'is not the same every time: ' + code.match(CHANCE)[0]);
  }
console.log(bad ? bad + ' to fix' : 'layers are clean');
process.exitCode = bad ? 1 : 0;
