// Makes two 660x240 (2.75:1, the shape of Bagisto's 110x40 logo box) versions from the clean Aaromaley artwork,
// plus a preview sheet showing each at real size on white and on dark. Run: node /w/wide.mjs
import { createRequire } from 'module';
const require = createRequire('/app/package.json');
const sharp = require(require.resolve('sharp', { paths: [require.resolve('next')] }));
const W = '/w/out';
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const full = `${W}/aaromaley-logo-transparent.png`;
const meta = await sharp(full).metadata();

// AAROMALEY + BOUTIQUE lines only (below the emblem, above the tagline)
const top = Math.round(meta.height * 0.655), height = Math.round(meta.height * 0.225);
const trimmed = await sharp(await sharp(full).extract({ left: 0, top, width: meta.width, height }).png().toBuffer()).trim({ threshold: 1 }).png().toBuffer();
// deeper gold so the name stays readable at 110x40 on white (like the website header); the emblem is untouched
const word = await sharp(trimmed).modulate({ brightness: 0.68, saturation: 1.25 }).png().toBuffer();
const emblem = `${W}/aaromaley-emblem-transparent.png`;

const canvas = () => sharp({ create: { width: 660, height: 240, channels: 4, background: clear } });
const fit = async (src, w, h) => { const b = await sharp(src).resize({ width: w, height: h, fit: 'inside' }).png().toBuffer(); return { b, ...(await sharp(b).metadata()) }; };

const e = await fit(emblem, 240, 236), wa = await fit(word, 660 - e.width - 14, 200);
await canvas().composite([{ input: e.b, left: 0, top: Math.round((240 - e.height) / 2) }, { input: wa.b, left: e.width + 14, top: Math.round((240 - wa.height) / 2) }]).png().toFile(`${W}/wide-A.png`);
const wc = await fit(word, 660, 240);
await canvas().composite([{ input: wc.b, left: Math.round((660 - wc.width) / 2), top: Math.round((240 - wc.height) / 2) }]).png().toFile(`${W}/wide-C.png`);

// preview at real size (110x40) and 2x, on white and admin-dark
const sheet = [];
let y = 10;
for (const bg of [{ r: 255, g: 255, b: 255 }, { r: 17, g: 24, b: 39 }]) {
  const items = [];
  let x = 10;
  for (const n of ['wide-A', 'wide-C']) {
    for (const wpx of [110, 220]) {
      items.push({ input: await sharp(`${W}/${n}.png`).resize({ width: wpx }).png().toBuffer(), left: x, top: 12 });
      x += wpx + 30;
    }
    x += 30;
  }
  sheet.push({ input: await sharp({ create: { width: 800, height: 104, channels: 4, background: { ...bg, alpha: 1 } } }).composite(items).png().toBuffer(), left: 0, top: y });
  y += 112;
}
await sharp({ create: { width: 800, height: y, channels: 4, background: { r: 128, g: 128, b: 128, alpha: 1 } } }).composite(sheet).png().toFile(`${W}/wide-preview.png`);
console.log('word', (await sharp(word).metadata()).width, 'x', (await sharp(word).metadata()).height);
