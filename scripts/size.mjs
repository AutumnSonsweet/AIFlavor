// Fails when the gzipped JavaScript a page loads up front goes over budget.
// Each page counts its own entry script plus everything it modulepreloads.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = 36 * 1024;
const PAGES = ['dist/index.html', 'dist/en/index.html'];
const BASE = '/AIFlavor/';

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const gz = (file) => gzipSync(readFileSync(file), { level: 9 }).length;

/** The scripts a page asks for before it runs: entry and modulepreloads. */
function scriptsOf(page) {
  const html = readFileSync(page, 'utf8');
  const urls = [
    ...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g),
    ...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g),
  ].map((m) => m[1]);
  return [...new Set(urls)].map((url) => `dist/${url.replace(BASE, '')}`);
}

let failed = false;
for (const page of PAGES) {
  const files = scriptsOf(page);
  let total = 0;
  console.log(page);
  for (const file of files) {
    const size = gz(file);
    total += size;
    console.log(`  ${file}  ${kb(size)} gzip`);
  }
  const over = total > BUDGET;
  failed ||= over;
  console.log(`  total ${kb(total)} gzip, budget ${kb(BUDGET)}${over ? '  OVER BUDGET' : ''}`);
}

if (failed) {
  console.error('Over budget.');
  process.exit(1);
}
