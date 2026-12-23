import { build } from 'esbuild';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const read = (p) => readFileSync(p, 'utf8');
const worker = await build({
  entryPoints: ['src/foley-worker.js'],
  format: 'iife',
  bundle: true,
  write: false,
  minify: true,
  target: 'es2020',
  legalComments: 'none',
  charset: 'utf8',
});
const bundle = await build({
  entryPoints: ['src/main.js'],
  format: 'iife',
  bundle: true,
  write: false,
  minify: true,
  charset: 'utf8',
  target: 'es2020',
  legalComments: 'none',
  define: {
    'process.env.NODE_ENV': '"production"',
    __FOLEY_WORKER__: JSON.stringify(worker.outputFiles[0].text),
  },
  supported: { 'inline-script': true },
});
const source = bundle.outputFiles[0].text;
const cover = readFileSync('src/media/cover.webp').toString('base64');
const title = read('src/title.css').replace('/*COVER*/', () => "'data:image/webp;base64," + cover + "'");
let courses = read('src/rodeo.css');
for (const id of ['dunk', 'tires', 'pins']) {
  const data = readFileSync('src/media/' + id + '.webp').toString('base64');
  courses = courses.replace('/*' + id + '*/', () => "'data:image/webp;base64," + data + "'");
}
const html = read('src/index.html')
  .replace(
    '/*STYLES*/',
    () => read('src/style.css') + '\n' + title + '\n' + read('src/seat.css') + '\n' + courses,
  )
  .replace('/*CODE*/', () => '/* Three.js\n' + read('node_modules/three/LICENSE') + '*/\n' + source);
const bytes = Buffer.byteLength(html);
if (bytes > 15_000_000) throw Error('Build too large: ' + bytes);
if (/<(?:script|img|iframe|video|audio)\s[^>]*?src=|@import\s+url|url\(['"]?https?:/i.test(html))
  throw Error('External runtime resource!');
mkdirSync('web', { recursive: true });
writeFileSync('web/.next', html);
renameSync('web/.next', 'web/index.html');
console.log('web/index.html  ' + (bytes / 1e6).toFixed(3) + ' MB  inline, WebGL2');
