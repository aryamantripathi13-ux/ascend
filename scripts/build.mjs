// Copies app/ to dist/ and stamps the service worker with a content hash and file list.
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'app'), dist = join(root, 'dist');

// Keep dist/.git (used to publish the gh-pages branch).
mkdirSync(dist, { recursive: true });
for (const name of readdirSync(dist)) if (name !== '.git') rmSync(join(dist, name), { recursive: true, force: true });
cpSync(app, dist, { recursive: true });

const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => relative(dist, join(e.parentPath, e.name)).replaceAll('\\', '/'))
  .filter((f) => !f.startsWith('.git') && f !== 'sw.js')
  .sort();

const template = readFileSync(join(app, 'sw.js'), 'utf8');
const hash = createHash('sha256').update(template);
for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
const version = hash.digest('hex').slice(0, 12);

const sw = template
  .replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`)
  .replace("const ASSETS = ['__ASSETS__'];", `const ASSETS = ${JSON.stringify(['./', ...files.map((f) => `./${f}`)])};`);
if (sw.includes("= '__VERSION__'") || sw.includes("= ['__ASSETS__']")) throw new Error('Service worker was not stamped');
writeFileSync(join(dist, 'sw.js'), sw);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Built dist/ version ${version} (${files.length + 1} files)`);
