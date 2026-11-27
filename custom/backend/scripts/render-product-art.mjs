// Renders placeholder product artwork (woven silk / jewellery swatches) to PNG with headless Edge.
// Usage (Windows host): node custom/backend/scripts/render-product-art.mjs [outDir] [workDir]
// Reads database/seeders/data/catalog.json; writes {SKU}-v{0,1,3}.png to outDir (default custom/backend/seed-images,
// which docker-compose mounts at /var/www/html/seed-images for the catalog seeder). Existing files are kept.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(here, '../database/seeders/data/catalog.json'), 'utf8'));
const outDir = resolve(process.argv[2] ?? join(here, '../seed-images'));
const work = resolve(process.argv[3] ?? join(outDir, '.work'));
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
mkdirSync(outDir, { recursive: true });
mkdirSync(work, { recursive: true });

// Same artwork CSS as the storefront's drawn fallback (.sw); v0 front, v1 pallu, v3 drape.
const CSS = `
.sw{position:fixed;inset:0;background:linear-gradient(115deg,transparent 35%,rgb(255 255 255/.15) 48%,transparent 62%),repeating-linear-gradient(90deg,rgb(255 255 255/.035) 0 1px,transparent 1px 4px),linear-gradient(160deg,var(--c1),var(--c2))}
.sw::before{content:"";position:absolute;top:0;right:0;width:34%;height:100%;opacity:.5;background:radial-gradient(circle,color-mix(in srgb,var(--z) 70%,transparent) 0 1.6px,transparent 2.1px) 0 0/16px 16px,linear-gradient(90deg,var(--z) 0 2px,transparent 2px) left/100% 100% no-repeat}
.sw::after{content:"";position:absolute;left:0;right:0;bottom:9%;height:12%;opacity:.9;background:linear-gradient(var(--z),var(--z)) top/100% 2px no-repeat,linear-gradient(var(--z),var(--z)) bottom/100% 2px no-repeat,radial-gradient(circle,var(--z) 0 2px,transparent 2.6px) 0 50%/14px 100% repeat-x,repeating-linear-gradient(45deg,transparent 0 6px,color-mix(in srgb,var(--z) 35%,transparent) 6px 7px)}
.sw.v1::before{width:100%;opacity:.45;background-size:11px 11px,0 0}.sw.v1::after{bottom:auto;top:10%;height:18%}
.sw.v3{background:repeating-linear-gradient(100deg,rgb(0 0 0/.11) 0 34px,transparent 34px 82px),linear-gradient(115deg,transparent 35%,rgb(255 255 255/.15) 48%,transparent 62%),linear-gradient(172deg,var(--c1),var(--c2))}.sw.v3::before{width:20%;opacity:.35}
.sw.jw{background:radial-gradient(circle at 50% 36%,transparent 0 13%,var(--z) 13.5% 15.5%,transparent 16%),radial-gradient(circle at 50% 62%,var(--z) 0 10%,transparent 10.5%),radial-gradient(circle at 50% 80%,color-mix(in srgb,var(--z) 70%,transparent) 0 4%,transparent 4.5%),radial-gradient(circle at 50% 45%,rgb(255 255 255/.08),transparent 60%),linear-gradient(160deg,var(--c1),var(--c2))}
.sw.jw::before,.sw.jw::after{display:none}.sw.jw.v1,.sw.jw.v3{filter:brightness(1.12)}`;

let done = 0, made = 0;
for (const p of catalog.products) {
  for (const v of [0, 3, 1]) {
    const out = join(outDir, `${p.sku}-v${v}.png`);
    if (existsSync(out)) { done++; continue; }
    const html = join(work, `${p.sku}-v${v}.html`);
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:900px;height:1200px;overflow:hidden}${CSS}</style>
<div class="sw v${v} ${p.cat === 'jewellery' ? 'jw' : ''}" style="--c1:${p.c1};--c2:${p.c2};--z:${p.z}"></div>`);
    spawnSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'edge')}`,
      `--screenshot=${out}`, '--window-size=900,1200', 'file:///' + html.replaceAll('\\', '/')], { timeout: 45000 });
    if (existsSync(out)) { done++; made++; } else console.log('FAILED', out);
  }
}
console.log(`${made} rendered, ${done}/${catalog.products.length * 3} present in ${outDir}`);
