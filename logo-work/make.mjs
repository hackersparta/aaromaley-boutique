// Cleans the Aaromaley logo: removes the dark-green background without a halo, then exports web assets.
// Run inside the storefront image (sharp is a dependency of next): node /w/make.mjs
import { createRequire } from 'module';
const require = createRequire('/app/package.json');
const sharp = require(require.resolve('sharp', { paths: [require.resolve('next')] }));

const W = '/w';
const SRC = `${W}/master.jpg`;
const BRAND_BG = { r: 1, g: 34, b: 30 }; // #01221E, the logo's green

const meta = await sharp(SRC).metadata();
// trim a few px off every edge: the screenshot has a black frame line on the right/bottom
const CUT = 12;
const base = sharp(SRC).extract({ left: CUT, top: CUT, width: meta.width - 2 * CUT, height: meta.height - 2 * CUT }).removeAlpha();
const { data: src, info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const N = w * h;

// 1. global background estimate from the four corners
let gr = 0, gg = 0, gb = 0, gn = 0;
for (const [x0, y0] of [[0, 0], [w - 60, 0], [0, h - 60], [w - 60, h - 60]])
  for (let y = y0; y < y0 + 60; y++) for (let x = x0; x < x0 + 60; x++) { const i = (y * w + x) * 3; gr += src[i]; gg += src[i + 1]; gb += src[i + 2]; gn++; }
const G = [gr / gn, gg / gn, gb / gn];

// 2. local background: replace "artwork" pixels with the global bg, then blur heavily (handles the vignette)
const masked = Buffer.alloc(N * 3);
const dist = (i, b) => Math.hypot(src[i] - b[0], src[i + 1] - b[1], src[i + 2] - b[2]);
for (let p = 0; p < N; p++) { const i = p * 3; const art = dist(i, G) > 22; for (let c = 0; c < 3; c++) masked[i + c] = art ? Math.round(G[c]) : src[i + c]; }
const bgLocal = await sharp(masked, { raw: { width: w, height: h, channels: 3 } }).blur(30).raw().toBuffer();

// 3. colour-to-alpha against the local background, then un-mix the colour so edges carry no green
const T0 = +(process.env.T0 ?? 45), T1 = +(process.env.T1 ?? 130); // distance from bg: <=T0 transparent, >=T1 opaque (high enough to drop the dark shadow rim)
const A = new Float32Array(N);
const wPre = Buffer.alloc(N * 3), wMask = Buffer.alloc(N); // core colours weighted toward opaque pixels
for (let p = 0; p < N; p++) {
  const i = p * 3;
  const b = [bgLocal[i], bgLocal[i + 1], bgLocal[i + 2]];
  let a = (dist(i, b) - T0) / (T1 - T0); a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
  A[p] = a;
  const wt = a >= 0.5 ? a ** 4 : 0;
  for (let c = 0; c < 3; c++) {
    const un = a >= 0.5 ? b[c] + (src[i + c] - b[c]) / a : 0; // colour with the green un-mixed
    wPre[i + c] = Math.max(0, Math.min(255, Math.round(un * wt)));
  }
  wMask[p] = Math.round(wt * 255);
}
// bleed the core colour outward so edge pixels take the artwork's colour, never the background's
const raw = (buf, ch) => sharp(buf, { raw: { width: w, height: h, channels: ch } });
const preB = await raw(wPre, 3).blur(2.5).raw().toBuffer();
const mskB = await raw(wMask, 1).blur(2.5).extractChannel(0).raw().toBuffer();
const out = Buffer.alloc(N * 4);
for (let p = 0; p < N; p++) {
  const i = p * 3, o = p * 4, a = A[p], m = mskB[p] / 255;
  for (let c = 0; c < 3; c++) {
    const bled = m > 0.004 ? (preB[i + c] / 255) / m * 255 : src[i + c];
    out[o + c] = Math.max(0, Math.min(255, Math.round(a >= 0.97 ? src[i + c] : bled)));
  }
  out[o + 3] = Math.round(a * 255);
}
const cut = () => sharp(out, { raw: { width: w, height: h, channels: 4 } });

// regions (in the trimmed image's coordinates); trim() then tightens to the artwork
const off = (x, y, ww, hh) => ({ left: x - CUT, top: y - CUT, width: ww, height: hh });
const R = {
  full: off(90, 170, 900, 790),     // emblem + wordmark + tagline
  emblem: off(300, 175, 560, 506),  // the A with the lady only (stops above the wordmark)
  word: off(90, 670, 900, 200),     // AAROMALEY + BOUTIQUE lines
};
const piece = async (r) => sharp(await cut().extract(r).png().toBuffer()).trim({ threshold: 1 }).png().toBuffer();
const emblem = await piece(R.emblem);
const full = await piece(R.full);

const save = (buf, name, opts = {}) => sharp(buf).png({ compressionLevel: 9, ...opts }).toFile(`${W}/out/${name}`);
const webp = (buf, name) => sharp(buf).webp({ quality: 90, alphaQuality: 100 }).toFile(`${W}/out/${name}`);

// master transparent files (full resolution)
await save(full, 'aaromaley-logo-transparent.png');
await save(emblem, 'aaromaley-emblem-transparent.png');

// header / footer web assets
for (const hgt of [96, 192]) {
  const e = await sharp(emblem).resize({ height: hgt }).png().toBuffer();
  await save(e, `emblem-${hgt}.png`); await webp(e, `emblem-${hgt}.webp`);
}
for (const wid of [480, 960]) {
  const f = await sharp(full).resize({ width: wid }).png().toBuffer();
  await save(f, `logo-full-${wid}.png`); await webp(f, `logo-full-${wid}.webp`);
}

// icons: emblem centred on the brand green
const icon = async (size, pad) => {
  const inner = Math.round(size * (1 - 2 * pad));
  const e = await sharp(emblem).resize({ width: inner, height: inner, fit: 'inside' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { ...BRAND_BG, alpha: 1 } } })
    .composite([{ input: e, gravity: 'center' }]).png().toBuffer();
};
for (const [s, name] of [[512, 'icon-512.png'], [192, 'icon-192.png'], [180, 'apple-icon.png'], [48, 'icon-48.png'], [32, 'icon-32.png']])
  await save(await icon(s, s <= 48 ? 0.06 : 0.12), name);

// share preview 1200x630: full logo on the green
const og = await sharp(full).resize({ height: 540 }).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: { ...BRAND_BG, alpha: 1 } } })
  .composite([{ input: og, gravity: 'center' }]).jpeg({ quality: 90 }).toFile(`${W}/out/og-image.jpg`);

console.log('source', meta.width, 'x', meta.height, 'bg', G.map(Math.round).join(','));
console.log('emblem', (await sharp(emblem).metadata()).width, 'x', (await sharp(emblem).metadata()).height,
  ' full', (await sharp(full).metadata()).width, 'x', (await sharp(full).metadata()).height);
