// Compila la webapp en ../dist y la empaca en worker/site.gen, dentro del propio
// servidor: así un solo envío a Cloudflare lleva todo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
rmSync(`${root}dist`, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--clear', '--platform', 'web'], { cwd: root, stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_PAREJA_URL: '/api' } });

// La fuente de íconos queda dentro de "node_modules", que algunos servidores ignoran.
const js = `${root}dist/_expo/static/js/web/`;
const FONT = /\/assets\/node_modules\/[^"]*\/Ionicons\.([a-f0-9]+)\.ttf/;
for (const f of readdirSync(js).filter((x) => x.endsWith('.js'))) {
  const src = readFileSync(js + f, 'utf8');
  const m = src.match(FONT);
  if (!m) continue;
  mkdirSync(`${root}dist/fonts`, { recursive: true });
  copyFileSync(`${root}dist${m[0]}`, `${root}dist/fonts/Ionicons.${m[1]}.ttf`);
  writeFileSync(js + f, src.replaceAll(m[0], `/fonts/Ionicons.${m[1]}.ttf`));
}
rmSync(`${root}dist/assets/node_modules`, { recursive: true, force: true });

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', ico: 'image/x-icon', ttf: 'font/ttf' };
const out = `${root}server/worker/site.gen/`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const imports = [];
const rows = [];
for (const e of readdirSync(`${root}dist`, { recursive: true, withFileTypes: true })) {
  const type = TYPES[e.name.split('.').pop()];
  if (!e.isFile() || !type) continue;
  const file = `${e.parentPath}/${e.name}`;
  const path = file.slice(`${root}dist`.length);
  const n = rows.length;
  copyFileSync(file, `${out}f${n}.bin`);
  imports.push(`import f${n} from './f${n}.bin';`);
  const etag = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
  // Los archivos con huella en el nombre nunca cambian; el resto se revisa siempre.
  rows.push(`  ${JSON.stringify(path)}: { body: f${n}, type: ${JSON.stringify(type)}, etag: '"${etag}"', fixed: ${/[.-][a-f0-9]{32}\./.test(path)} },`);
}
writeFileSync(`${out}index.js`, `${imports.join('\n')}\nexport default {\n${rows.join('\n')}\n};\n`);
