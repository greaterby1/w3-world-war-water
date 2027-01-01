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
// Some files still call each other in a ring. A list (a file of `export * from`, like game.js or world/gen.js) says in what order a ring
// starts. Coming into a ring from outside anywhere but through its list starts it in the wrong order, and the page stays black.
const every = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')),
  asks = {},
  listed = {};
for (const f of every) {
  const text = readFileSync(join(src, f), 'utf8'),
    at = p => relative(src, join(src, dirname(f), p));
  asks[f] = [...text.matchAll(/(?:from|import) '(\.[^']+)'/g)].map(m => at(m[1]));
  for (const [, p] of text.matchAll(/^export \* from '(\.[^']+)'/gm)) (listed[at(p)] ||= []).push(f);
}
const reaches = f => {
  const seen = new Set(),
    todo = [...asks[f]];
  while (todo.length) {
    const x = todo.pop();
    if (seen.has(x) || !asks[x]) continue;
    seen.add(x);
    todo.push(...asks[x]);
  }
  return seen;
};
const far = Object.fromEntries(every.map(f => [f, reaches(f)]));
for (const f of every)
  for (const to of asks[f])
    for (const list of listed[to] || [])
      if (f !== list && far[to]?.has(list) && !far[list].has(f)) say(f, 'has to ask ' + list + ' for what is in ' + to);
const rings = every.filter(f => far[f].has(f));
console.log(every.length + ' files, ' + rings.length + ' of them in a ring');
console.log(bad ? bad + ' to fix' : 'layers are clean');
process.exitCode = bad ? 1 : 0;
