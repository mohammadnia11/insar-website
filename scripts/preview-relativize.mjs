/**
 * Copies the built site (dist/) into a folder that works when opened from any sub-path or from
 * a file host that has no directory indexes: every root-relative URL becomes a relative one and
 * links to folders point at their index.html. Used for private previews of the draft site.
 *
 *   node scripts/preview-relativize.mjs dist preview "Optional search summary"
 */
import fs from 'node:fs';
import path from 'node:path';

const [src = 'dist', out = 'preview', summary = ''] = process.argv.slice(2);
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  return d.isDirectory() ? walk(p) : [p];
});

function rel(url, depth) {
  const [, p0, rest] = url.match(/^([^?#]*)(.*)$/);
  let p = p0;
  if (p.endsWith('/')) p += 'index.html';
  else if (!/\.[a-z0-9]+$/i.test(p)) p += '/index.html';
  return (depth ? '../'.repeat(depth) : './') + p.slice(1) + rest;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let n = 0;
for (const file of walk(out)) {
  if (file.endsWith('.html')) {
    const depth = path.relative(out, path.dirname(file)).split(path.sep).filter(Boolean).length;
    let s = fs.readFileSync(file, 'utf8');
    s = s.replace(/\s(href|src|poster|action|data-contact)="(\/(?!\/)[^"]*)"/g, (_, a, u) => ` ${a}="${rel(u, depth)}"`);
    if (summary && !s.includes('name="claude:search"')) s = s.replace('</title>', `</title><meta name="claude:search" content="${esc(summary)}">`);
    fs.writeFileSync(file, s);
    n++;
  } else if (file.endsWith('.css')) {
    const depth = path.relative(out, path.dirname(file)).split(path.sep).filter(Boolean).length;
    const s = fs.readFileSync(file, 'utf8').replace(/url\(\/(?!\/)/g, `url(${depth ? '../'.repeat(depth) : './'}`);
    fs.writeFileSync(file, s);
  }
}
console.log(`${n} pages rewritten into ${out}/`);
