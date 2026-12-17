import { assortment, fieldLabel, fieldValue, kindById } from './assortment.js';

const collate = new Intl.Collator('ru', { numeric: true });
const values = (rows, key) => [...new Set(rows.flatMap(p => p.attrs[key] == null ? [] : [String(p.attrs[key])]))]
  .sort((a, b) => Number(a) - Number(b) || collate.compare(a, b));
export const fits = (product, selected) => Object.entries(selected).every(([key, value]) =>
  key === 'type' || String(key === 'legacySize' ? product.legacySize : product.attrs[key]) === value);

// A single value belongs in the specifications, not in a one-option select.
const switches = {
  'black-mesh-03': ['supply', { Карта: ['panel'], Рулон: ['roll'] }],
  'black-pipes-05': ['pipeKind', { ВГП: ['nominal'], Электросварные: ['diameter'] }],
  'black-fittings-06': ['tee', { Равнопроходной: ['diameter', 'wall'], Переходной: ['main', 'branch'] }],
  'black-fittings-07': ['plug', { Эллиптическая: ['diameter', 'wall'], Фланцевая: ['dn', 'pn'], Поворотная: ['dn', 'pn'] }],
};
export function dependentFields(typeId, key) {
  const [switchKey, modes] = switches[typeId] ?? [];
  return switchKey === key ? Object.values(modes).flat() : [];
}
export function facets(range, typeId, selected = {}, legacy = false) {
  const rows = assortment(range.id, typeId);
  const keys = typeId ? kindById.get(typeId).fields : range.fields;
  const [switchKey, modes = {}] = switches[typeId] ?? [];
  const mode = selected[switchKey] || (switchKey && values(rows, switchKey).length === 1 ? rows[0].attrs[switchKey] : '');
  const fields = keys.flatMap((key) => {
    if (Object.values(modes).flat().includes(key) && !modes[mode]?.includes(key)) return [];
    const all = values(rows, key);
    if (all.length < 2) return [];
    return [{ key, label: fieldLabel(key, range, typeId), options: all.map(value => ({
      value, label: fieldValue(key, value, typeId),
    })) }];
  });
  // Keep pilot-05 bookmarks and links from the original global pipe search editable.
  if (range.id === 'black-pipes' && legacy) {
    if (selected.legacySize) fields.unshift({ key: 'legacySize', label: 'Размер, мм', options:
      [...new Set(rows.map(p => p.legacySize))].map(value => ({ value, label: value.startsWith('du') ? `Ду ${value.slice(2)}` : value.includes('x') ? value.replace('x', ' × ') : `Ø${value}` })) });
    for (const key of typeId && !selected.legacySize ? [] : ['wall', 'grade', 'standard']) {
      if (!selected[key] || fields.some(f => f.key === key)) continue;
      fields.push({ key, label: fieldLabel(key, range, typeId), options: values(rows, key).map(value => ({ value, label: fieldValue(key, value, typeId) })) });
    }
  }
  return fields;
}

// On an explicit kind switch preserve the largest compatible subset, not simply
// every value found somewhere in the new kind (those may belong to different SKUs).
export function compatible(range, typeId, selected) {
  const fields = facets(range, typeId, selected);
  let best = [];
  for (const { attrs } of assortment(range.id, typeId)) {
    const matching = fields.filter(({ key }) => {
      if (attrs[key] == null) return false;
      if (selected[key] === String(attrs[key])) return true;
      // General DN/size and material are split into specialist fields in the type.
      if (['dn', 'diameter', 'cross'].includes(key) && selected.size && selected.size === attrs.size) return true;
      if (key === 'size' && ['dn', 'diameter', 'cross'].some(k => selected[k] === String(attrs[k]))) return true;
      return key === 'grade' && selected.material === attrs.grade;
    }).map(({ key }) => [key, String(attrs[key])]);
    if (matching.length > best.length) best = matching;
  }
  return Object.fromEntries(best);
}
