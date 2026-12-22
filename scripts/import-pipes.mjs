// Offline only: node scripts/import-pipes.mjs [path/to/PolarMetal-Pipes-Demo.csv]
// Rebuild the supplement against the original catalogue, not the last import.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import tree from '../src/entities/catalog/model/tree.json' with { type: 'json' };
import { basePipes, demoPipe, pipes } from '../src/entities/catalog/model/ranges/pipes.js';

const folder = '.scratch/pilot-09';
const titles = tree.flatMap(d => d.sections).find(s => s.id === pipes.id).groups.flatMap(g => g.types);
const schema = ['source_id', 'category_slug', 'Вид труб', 'Тип оцинкованной трубы', 'Материал', 'Марка по источнику',
  'Наружный диаметр, мм', 'Ду', 'DN', 'Условный диаметр НКТ, мм', 'Сторона A, мм', 'Сторона B, мм', 'Стенка, мм',
  'Группа прочности', 'Исполнение', 'Покрытие', 'Стойкость', 'Длина', 'Особенности', 'ГОСТ / ТУ', 'Источник'];

// The supplied export is strictly quoted, one complete record per line. Fail
// closed on a schema or quoting change rather than shifting columns silently.
function cells(line) {
  const values = [...line.matchAll(/"((?:[^"]|"")*)"(?:;|$)/g)];
  assert.equal(values.map(m => m[0]).join(''), line);
  assert.equal(values.length, schema.length);
  return values.map(m => m[1].replaceAll('""', '"').trim());
}
function decimal(text) {
  assert.match(text, /^\d+(?:,\d+)?$/);
  const n = Number(text.replace(',', '.'));
  assert.ok(n > 0);
  return n;
}
function multiple(text) {
  if (!text) return undefined;
  const values = text.split('|').map(v => v.trim());
  assert.ok(values.every(Boolean));
  return values.length === 1 ? values[0] : values;
}
function convert(row) {
  const [source, slug, label, pipeKind, material, grade, outside, du, dn, tubing, a, b, wall,
    strength, variant, coating, resistance, lengthText, features, standard] = row;
  const type = titles.find(t => t.title === label);
  const { path } = pipes.kinds.find(k => k.id === type?.id) ?? {};
  assert.ok(path, `Unknown category: ${label}`);
  if (path !== slug) console.warn(`${source}: ${slug} → ${path}`);
  assert.equal(material, path === 'cast-iron' ? 'Чугун' : 'Сталь');
  assert.equal(!!pipeKind, path === 'galvanized');
  if (pipeKind) assert.ok(['ВГП', 'Электросварные'].includes(pipeKind));
  const scale = path.endsWith('-profile') ? 'cross' : path === 'cast-iron' ? 'dn' : path === 'tubing' ? 'tubing'
    : path === 'water-gas' || pipeKind === 'ВГП' ? 'du' : 'outside';
  const sizes = { outside, du, dn, tubing, cross: a };
  assert.deepEqual(Object.keys(sizes).filter(key => sizes[key]), [scale], `Scale: ${source}`);
  assert.equal(!!b, scale === 'cross');
  assert.equal(!!wall, scale !== 'dn');
  const dims = [sizes[scale], b, wall].filter(Boolean).map(decimal);
  if (dn) assert.equal(grade, 'ВЧШГ');
  const details = { path, dims, pipeKind, grade: dn ? undefined : grade, standard: multiple(standard),
    strength, variant, ...(dn ? { lining: coating, iron: grade } : { coating }),
    resistance: multiple(resistance), lengthText, features };
  return Object.fromEntries(Object.entries(details).filter(([, v]) => v));
}

// A size is only a candidate key. Compare every supplied attribute, including
// sets of standards, the diameter scale, length notes and the explicit variant.
function key({typeId, attrs}) {
  return JSON.stringify([typeId, Object.keys(attrs).sort().map(k => [k, [attrs[k]].flat().sort()])]);
}
function unresolved(a, b) {
  if (a.typeId !== b.typeId || a.attrs.variant !== b.attrs.variant) return false;
  // Missing facts in the old row are not evidence of a different product.
  return Object.keys(a.attrs).every(k => !Object.hasOwn(b.attrs, k) ||
    JSON.stringify([a.attrs[k]].flat().sort()) === JSON.stringify([b.attrs[k]].flat().sort()));
}
const [header, ...lines] = readFileSync(process.argv[2] ?? '_ref/pilot-09/PolarMetal-Pipes-Demo.csv', 'utf8')
  .replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/).map(cells);
assert.deepEqual(header, schema);
assert.equal(lines.length, 358, 'Expected the complete pilot-09 export');
const seen = new Map(basePipes.map(p => [key(p), p.id]));
const additions = [], audit = [], sources = new Set();
for (const row of lines) {
  const source = row[0];
  assert.ok(source && !sources.has(source), `Duplicate source: ${source}`);
  sources.add(source);
  const record = convert(row);
  const product = demoPipe(record);
  const signature = key(product);
  const known = seen.get(signature);
  const candidates = known ? [] : basePipes.filter(p => unresolved(p, product));
  const id = known ?? `D${createHash('sha256').update(signature).digest('hex').slice(0, 12)}`;
  const status = known ? 'matched' : candidates.length ? 'review' : 'added';
  if (status === 'added') {
    additions.push({ id, ...record });
    seen.set(signature, id);
  }
  audit.push({ source, path: record.path, status, ...(candidates.length
    ? { candidates: candidates.map(p => p.id), details: record } : { id }) });
}
assert.equal(new Set(seen.values()).size, seen.size, 'Duplicate internal ID');
mkdirSync(folder, {recursive: true});
writeFileSync(`${folder}/import.json`, JSON.stringify(audit, null, 2) + '\n');
const output = '[\n' + additions.map(p => '  ' + JSON.stringify(p)).join(',\n') + '\n]\n';
writeFileSync('src/entities/catalog/model/ranges/pipe-demo.json', output);
for (const {id, path} of pipes.kinds) {
  const count = status => audit.filter(a => a.path === path && a.status === status).length;
  const before = basePipes.filter(p => p.typeId === id).length;
  console.log(path, { before, added: count('added'), matched: count('matched'), review: count('review'), total: before + count('added') });
}
console.log(`${lines.length} records, ${additions.length} additions, ${seen.size} unique products`);
