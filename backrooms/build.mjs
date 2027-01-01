// Bundles src/ into one self-contained index.html (no server or network needed).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url)),
  opt = { bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', legalComments: 'none' };
const worker = {
  name: 'worker',
  setup(b) {
    b.onResolve({ filter: /^worker:/ }, a => ({ path: join(a.resolveDir, a.path.slice(7)), namespace: 'worker' }));
    b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => ({
      contents: (await build({ ...opt, entryPoints: [a.path] })).outputFiles[0].text,
      loader: 'text',
    }));
  },
};
const js = (await build({ ...opt, entryPoints: [join(dir, 'src/main.js')], plugins: [worker] })).outputFiles[0].text;
const html = readFileSync(join(dir, 'src/index.html'), 'utf8').replace(
  '/*__BUNDLE__*/',
  () =>
    '/* three.js, MIT License, Copyright 2010-2026 three.js authors. Trystero, MIT License, Copyright 2021 Dan Motzenbecker. noble-secp256k1, MIT License, Copyright 2019 Paul Miller. meshoptimizer, MIT License, Copyright 2016-2026 Arseny Kapoulkine */' +
    js.replace(/<\/script/g, '<\\/script'),
);
writeFileSync(join(dir, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
