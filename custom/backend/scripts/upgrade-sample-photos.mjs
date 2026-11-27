// Re-downloads the curated sample photos (seed-photos/credits.json) at high resolution, up to MAX px
// wide, from Wikimedia Commons, replacing the 960px thumbnails in place. Same files, same credits.
//   NODE_USE_SYSTEM_CA=1 node custom/backend/scripts/upgrade-sample-photos.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX = 2000;
const UA = 'AaromaleySampleData/1.0 (development sample catalog)';
const dir = join(dirname(fileURLToPath(import.meta.url)), '../seed-photos');
const credits = JSON.parse(readFileSync(join(dir, 'credits.json'), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.status !== 429 && res.status < 500) return res;
      if (attempt >= 5) return res;
    } catch (e) { if (attempt >= 5) throw e; }
    await sleep(4000 * 2 ** attempt);
  }
}

let done = 0, kept = 0;
for (const [sku, photos] of Object.entries(credits)) {
  for (const p of photos) {
    if (p.width) continue; // already upgraded (resumable)
    try {
    const q = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
      action: 'query', format: 'json', titles: 'File:' + p.title, prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: String(MAX),
    });
    const info = Object.values((await (await get(q)).json()).query?.pages ?? {})[0]?.imageinfo?.[0];
    if (!info) { console.log('not found', sku, p.title); kept++; continue; }
        const url = info.url; // the original file: not throttled like on-demand thumbnails; resized later by use-sample-photos.php
    const res = await get(url);
    if (!res.ok) { console.log('skip', res.status, sku, p.file); kept++; await sleep(res.status === 429 ? 60000 : 3000); continue; }
    writeFileSync(join(dir, p.file), Buffer.from(await res.arrayBuffer()));
    p.width = Math.min(info.width, MAX);
    done++;
    console.log(`${sku} ${p.file}: ${p.width}px`);
    // Save progress after every photo so a network drop doesn't lose finished work.
    writeFileSync(join(dir, 'credits.json'), JSON.stringify(credits, null, 2) + '\n');
    } catch (e) { console.log('error', sku, p.file, e.cause?.code ?? e.message); kept++; await sleep(10000); }
    await sleep(8000);
  }
}
writeFileSync(join(dir, 'credits.json'), JSON.stringify(credits, null, 2) + '\n');
console.log(`${done} photos upgraded, ${kept} kept as they were`);
