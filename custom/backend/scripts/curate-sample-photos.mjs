// Keeps only the downloaded photos that work as product images (reviewed by eye) and records the rest
// in rejected.json so fetch-sample-photos.mjs never picks them again. Usage: node curate-sample-photos.mjs
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../seed-photos');
const credits = JSON.parse(readFileSync(join(dir, 'credits.json'), 'utf8'));
const rejectedFile = join(dir, 'rejected.json');
const rejected = new Set(existsSync(rejectedFile) ? JSON.parse(readFileSync(rejectedFile, 'utf8')) : []);

// Photo numbers to keep per SKU, in display order (first = main image). Missing SKU = keep none.
const KEEP = {
  'AAR-001': [1], 'AAR-002': [2], 'AAR-003': [1], 'AAR-004': [3, 1], 'AAR-005': [2], 'AAR-006': [2],
  'AAR-007': [1, 2], 'AAR-008': [1, 3, 2], 'AAR-009': [1], 'AAR-010': [1], 'AAR-011': [1, 2], 'AAR-012': [2, 3, 1],
  'AAR-013': [3, 2], 'AAR-014': [1, 2], 'AAR-016': [2, 3], 'AAR-017': [1, 2], 'AAR-018': [1], 'AAR-019': [1, 3],
  'AAR-020': [3, 2], 'AAR-021': [1], 'AAR-022': [1, 2, 3], 'AAR-023': [2, 3, 1], 'AAR-024': [1, 2], 'AAR-025': [1, 3],
  'AAR-026': [2], 'AAR-027': [2, 1, 3], 'AAR-028': [1, 2], 'AAR-030': [3], 'AAR-031': [3, 2],
  'AAR-033': [1, 3, 2], 'AAR-034': [1, 2], 'AAR-035': [1], 'AAR-036': [2, 3, 1],
};

for (const [sku, photos] of Object.entries(credits)) {
  const keep = KEEP[sku] ?? [];
  const byNo = Object.fromEntries(photos.map(p => [+p.file.match(/-(\d+)\.\w+$/)[1], p]));
  for (const [no, p] of Object.entries(byNo)) {
    if (!keep.includes(+no)) { rejected.add(p.source); rmSync(join(dir, p.file), { force: true }); }
  }
  credits[sku] = keep.map(no => byNo[no]).filter(Boolean);
}

writeFileSync(join(dir, 'credits.json'), JSON.stringify(credits, null, 2) + '\n');
writeFileSync(rejectedFile, JSON.stringify([...rejected], null, 2) + '\n');
const kept = Object.values(credits).flat().length;
console.log(`kept ${kept} photos, rejected ${rejected.size}; products with photos: ${Object.values(credits).filter(c => c.length).length}`);
