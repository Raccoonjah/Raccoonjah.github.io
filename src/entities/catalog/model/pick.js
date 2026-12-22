import { assortment, fieldLabel, fieldValue } from './assortment.js';
import { fits } from './filters.js';

const sizes = new Set(['legacySize', 'size', 'diameter', 'wall', 'nominal', 'conditional', 'dn', 'width', 'height',
  'length', 'thickness', 'cross', 'flangeA', 'flangeB', 'flange', 'side', 'keySize', 'cell', 'wire', 'pvc',
  'thread', 'pitch', 'main', 'branch', 'largeEnd', 'smallEnd', 'largeDn', 'smallDn', 'inlet', 'outlet',
  'panel', 'roll', 'barrier', 'compatibleBarrier', 'valveDn', 'metres']);
const measurement = /^(?:[Ø⌀МM]|DN|Ду)?\s*\d+(?:[.,]\d+)?(?:\s*[xх×]\s*\d+(?:[.,]\d+)?)*(?:\s*мм)?$/i;

export function conditionText(range, typeId, key, value) {
  const label = fieldLabel(key, range, typeId).split(', ')[0];
  const text = [value].flat().map(v => fieldValue(key, v, typeId)).join(' или ');
  return text.startsWith(label + ' ') ? text : `${label}: ${text}`;
}

// The request is not a SKU. Store only catalogue values and dimensions in its
// session key. Unrecognised text stays in the current document, like comments.
export function pickRequest(range, typeId, selected, query) {
  const entries = Object.entries(selected);
  const onlySize = (entries.length > 0 || !!query) && entries.every(([k]) => sizes.has(k)) && (!query || measurement.test(query));
  const rows = assortment(range.id);
  const saved = new URLSearchParams();
  const notes = [];
  for (const [key, choices] of entries) {
    // The same set of sizes must identify one request regardless of click order.
    for (const value of [choices].flat().sort()) {
      if ((sizes.has(key) && measurement.test(value)) || rows.some(p => fits(p, { [key]: value }))) saved.append(key, value);
      else notes.push(conditionText(range, typeId, key, value));
    }
  }
  if (query && measurement.test(query)) saved.set('q', query);
  else if (query) notes.push(`Поиск: ${query}`);
  saved.sort();
  return { id: `pick:${typeId || range.id}:${saved}`, note: notes.join(' · '), onlySize };
}
