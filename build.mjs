// Builds ghanesh.com: copies the files in site/, then fills in every unchanged file from the live site.
// Each fetched file is checked against its SHA-1 in live-files.json. Any mismatch stops the build.
import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
const LIVE = 'https://www.ghanesh.com/', OUT = 'public';
const files = Object.entries(JSON.parse(await readFile('live-files.json', 'utf8')));
const get = async p => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(LIVE + p.split('/').map(encodeURIComponent).join('/'));
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(p + ' ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (i > 3) throw e; await new Promise(f => setTimeout(f, 1000 * (i + 1))); }
  }
};
const save = async (p, b) => { const f = join(OUT, p); await mkdir(dirname(f), { recursive: true }); await writeFile(f, b); };
await mkdir(OUT, { recursive: true });
let bad = 0;
const queue = [...files];
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let x; (x = queue.pop());) {
    const [p, sha] = x, b = await get(p);
    if (!b || createHash('sha1').update(b).digest('hex') !== sha) { console.error('MISMATCH', p); bad++; continue; }
    await save(p, b);
  }
}));
// Vercel's file list left out 5 pictures in this folder. Find them by name.
const known = new Set(files.map(f => f[0])), dir = 'assets/cs/ts/';
const names = [...Array.from({ length: 70 }, (_, i) => `s${i}.jpg`), 'ts-one-more-tab.jpg'];
const extra = [];
for (const n of names) if (!known.has(dir + n)) { const b = await get(dir + n); if (b) { await save(dir + n, b); extra.push(n); } }
console.log('reused', files.length - bad, 'extra', extra.join(' '));
if (bad || extra.length !== 5) { console.error('Stopped: bad', bad, 'extra', extra.length); process.exit(1); }
await cp('site', OUT, { recursive: true });
console.log('done');
