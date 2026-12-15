import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// Work in a plain source ZIP as well as a clone. Keep paths case-sensitive
// even on Windows and leave private handoffs and build outputs alone.
function inventory(dir = '') {
  const files = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
    const path = posix.join(dir, entry.name);
    if (entry.isFile()) files.push(path);
    if (entry.isDirectory() && (dir || ['docs', 'src', 'test', 'tools'].includes(entry.name))) {
      files.push(...inventory(path));
    }
  }
  return files;
}

// The guides use ATX headings, inline Markdown links and a responsive HTML banner.
function headings(text) {
  const ids = new Set();
  for (const [, title] of text.matchAll(/^#{1,6} +(.+)$/gm)) {
    const base = title.trim().toLowerCase().replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-');
    let id = base;
    for (let i = 1; ids.has(id); i++) id = base + '-' + i;
    ids.add(id);
  }
  return ids;
}

test('README reaches the guides and artwork through valid local links', () => {
  const files = new Set(inventory());
  const pages = new Map();
  for (const path of files) {
    if (!path.endsWith('.md')) continue;
    const text = readFileSync(join(root, path), 'utf8').replace(/^```.*?^```/gms, '');
    pages.set(path, { text, ids: headings(text) });
  }

  assert.ok(pages.has('README.md'), 'Missing README.md');
  const reached = new Set(['README.md']);
  const errors = [];
  // Set iteration also visits newly discovered pages and stops at cycles.
  for (const page of reached) {
    if (!pages.has(page)) continue;
    const links = /\]\(([^)\s]+)\)|\bsrc(?:set)?="([^"]+)"/g;
    for (const [, href, src] of pages.get(page).text.matchAll(links)) {
      const link = href ?? src;
      if (/^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
      const [path, id] = link.split('#').map(decodeURIComponent);
      const target = path ? posix.join(posix.dirname(page), path) : page;
      if (!files.has(target) || (id && !pages.get(target)?.ids.has(id))) {
        errors.push(page + ' has a broken link to ' + link);
      } else {
        reached.add(target);
      }
    }
  }
  for (const path of files) {
    if ((pages.has(path) || path === 'LICENSE' || path.startsWith('docs/')) && !reached.has(path)) {
      errors.push(path + ' is unreachable from README.md');
    }
  }
  assert.deepEqual(errors, []);
});
