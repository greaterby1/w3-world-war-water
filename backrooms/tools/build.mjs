// node tools/build.mjs : makes tools/map.html, one file that opens by itself
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url)),
  js = (
    await build({
      bundle: true,
      minify: true,
      write: false,
      format: 'iife',
      target: 'es2022',
      legalComments: 'none',
      entryPoints: [join(dir, 'map.js')],
    })
  ).outputFiles[0].text;
const html = readFileSync(join(dir, 'map.src.html'), 'utf8').replace('/*__BUNDLE__*/', () =>
  js.replace(/<\/script/g, '<\\/script'),
);
writeFileSync(join(dir, 'map.html'), html);
console.log('map.html', (html.length / 1024).toFixed(0) + ' KB');
