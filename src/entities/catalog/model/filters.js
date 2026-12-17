import { assortment, fieldLabel, fieldValue, kindById } from './assortment.js';
import { searchInventory } from './localSearch.js';

const collate = new Intl.Collator('ru', { numeric: true });
function compareValues(left, right) {
  // Numeric collation treats 0,15 as a larger integer suffix than 0,3.
  const a = left.replaceAll(',', '.').split(' × ');
  const b = right.replaceAll(',', '.').split(' × ');
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const diff = Number(a[i]) - Number(b[i]);
    if (diff) return diff;
    if (Number.isNaN(diff)) break;
  }
  return collate.compare(left, right);
}
const switches = {
  'black-mesh-03': ['supply', { Карта: ['panel'], Рулон: ['roll'] }],
  'black-pipes-05': ['pipeKind', { ВГП: ['nominal'], Электросварные: ['diameter'] }],
  'black-fittings-06': ['tee', { Равнопроходной: ['diameter', 'wall'], Переходной: ['main', 'branch'] }],
  'black-fittings-07': ['plug', { Эллиптическая: ['diameter', 'wall'], Фланцевая: ['dn', 'pn'], Поворотная: ['dn', 'pn'] }],
};

// A SKU can be certified to two standards or have multiple resistance properties.
function valuesOf(product, key) {
  const value = key === 'legacySize' ? product.legacySize : Object.hasOwn(product.attrs, key) ? product.attrs[key] : null;
  if (value == null || value === '' || value === '—') return [];
  return Array.isArray(value) ? value : [String(value)];
}
export const fits = (product, selected) => Object.entries(selected).every(([key, value]) =>
  key === 'type' || valuesOf(product, key).includes(value));

export function dependentFields(typeId, key) {
  const [parent, modes] = switches[typeId] ?? [];
  return parent && parent === key ? Object.values(modes).flat() : [];
}

function scheme(range, typeId, selected) {
  const [parent, modes = {}] = switches[typeId] ?? [];
  const mode = parent && Object.hasOwn(modes, selected[parent]) ? selected[parent] : '';
  const children = Object.values(modes).flat();
  const fields = typeId ? kindById.get(typeId).fields : range.fields;
  const keys = fields.filter(key => !children.includes(key) || modes[mode]?.includes(key));
  if (range.id === 'black-pipes' && selected.legacySize) {
    // Pilot 05 bookmarks and header suggestions used a combined size.
    keys.unshift('legacySize');
    if (!typeId) keys.push('wall', 'grade');
  }
  return { keys, parent, mode };
}

// Determine the set of controls from the entire scope, not the current hits.
// Only a structural choice changes that scope for its children.
export function facets(range, typeId, selected = {}) {
  const rows = assortment(range.id, typeId);
  const { keys, parent, mode } = scheme(range, typeId, selected);
  const branch = mode ? rows.filter(p => p.attrs[parent] === mode) : rows;
  return keys.flatMap(key => {
    const source = key === parent ? rows : branch;
    const values = [...new Set(source.flatMap(p => valuesOf(p, key)))];
    if (values.length < 2) return [];
    values.sort(compareValues);
    return [{ key, label: fieldLabel(key, range, typeId), options: values.map(value => ({
      value, label: fieldValue(key, value, typeId),
    })) }];
  });
}

export function selection(range, typeId, selected, query) {
  const scope = assortment(range.id, typeId);
  const candidates = searchInventory(scope, query);
  const fields = facets(range, typeId, selected);
  for (const field of fields) {
    const parent = dependentFields(typeId, field.key).length > 0;
    const others = { ...selected };
    delete others[field.key];
    // A parent can start a new branch even if all current dimensions conflict.
    const rows = parent ? candidates : candidates.filter(p => fits(p, others));
    const available = new Set(rows.flatMap(p => valuesOf(p, field.key)));
    for (const option of field.options) option.disabled = !available.has(option.value);
  }
  const matches = candidates.filter(p => fits(p, selected));
  return { fields, scope, matches };
}

// Count before paging, ignoring only the current kind. Parent and child routes
// may point to the same flange; it still counts once in the section.
export function kindOptions(range, types, selected, query) {
  const rows = assortment(range.id);
  const filtered = searchInventory(rows, query).filter(p => fits(p, selected));
  const belongs = (p, id) => p.typeId === id || p.parentType === id;
  return types.map(({ id, title }) => ({
    value: id, label: title, count: filtered.filter(p => belongs(p, id)).length,
    empty: !rows.some(p => belongs(p, id)),
  }));
}

// The component fields of a general size are defined by the SKU, never by
// splitting the printed numbers. Do not infer a missing thickness or outlet.
function sizeKeys(attrs) {
  if (!attrs.size) return [];
  if (attrs.flangeA) return ['flangeA', 'flangeB', 'thickness'];
  if (attrs.flange) return ['height', 'flange', 'thickness'];
  if (attrs.thickness) return ['thickness', 'width'];
  if (attrs.largeEnd) return ['largeEnd', 'smallEnd'];
  if (attrs.largeDn) return ['largeDn', 'smallDn'];
  if (attrs.main) return ['main', 'branch'];
  if (attrs.inlet) return ['inlet', 'outlet'];
  const key = ['dn', 'diameter', 'side', 'keySize', 'barrier', 'compatibleBarrier', 'cross'].find(k => attrs[k] != null);
  return key ? [key] : [];
}

function transferKey(key, selected, attrs, sectionId) {
  if (selected[key] !== undefined) return key;
  if (sectionId === 'black-fittings') {
    if (key === 'grade' && selected.material && selected.material === attrs.grade) return 'material';
    if (key === 'material' && selected.grade && selected.grade === attrs.material) return 'grade';
  }
}

// Score a subset per real row. With equal scores, the first differing field in
// the new scheme wins regardless of the stock order or the order of clicks.
function bestFit(range, typeId, selected, rows) {
  // A previously chosen standard can still exclude unknown standards in a
  // kind with just one *known* value. Keep it as a removable condition, not
  // a single-option select. The same applies to a composite section size.
  const { keys } = scheme(range, typeId, selected);
  if (typeId && selected.size && range.fields.includes('size')) keys.push('size');
  let best = { score: -1, priority: 0, values: {}, kept: [] };
  for (const p of rows) {
    const values = {}, kept = [];
    const parts = sizeKeys(p.attrs);
    const unpack = selected.size && selected.size === p.attrs.size &&
      parts.every(k => keys.includes(k) && p.attrs[k] != null);
    let priority = 0;
    for (const key of keys) {
      priority *= 2;
      if (key === 'size' && !selected.size && parts.length &&
          parts.every(k => p.attrs[k] != null && selected[k] === String(p.attrs[k]))) {
        values.size = p.attrs.size;
        kept.push(...parts);
        priority++;
        continue;
      }
      const from = unpack && parts.includes(key) ? 'size' : transferKey(key, selected, p.attrs, range.id);
      if (!from || (key === 'size' && kept.includes('size'))) continue;
      const options = valuesOf(p, key);
      const value = from === key ? selected[from] : options[0];
      if (!options.includes(value)) continue;
      values[key] = value;
      if (!kept.includes(from)) kept.push(from);
      priority++;
    }
    if (kept.length > best.score || (kept.length === best.score && priority > best.priority)) {
      best = { score: kept.length, priority, values, kept };
    }
  }
  return best;
}

export function compatible(range, typeId, selected) {
  return bestFit(range, typeId, selected, assortment(range.id, typeId)).values;
}

// A kind switch keeps the search if it has any hits in the new kind, then
// maximises the compatible conditions within those hits. A branch switch
// always discards its previous child fields, even if both use the same keys.
export function switchSelection(range, typeId, selected, query, parent, value) {
  const next = { ...selected };
  if (parent) {
    for (const child of dependentFields(typeId, parent)) delete next[child];
    if (value) next[parent] = value;
    else delete next[parent];
  }
  const all = assortment(range.id, typeId);
  const hits = searchInventory(all, query);
  const rows = hits.length ? hits : all;
  const { values, kept } = bestFit(range, typeId, next, parent && value ? rows.filter(p => p.attrs[parent] === value) : rows);
  const removed = Object.keys(selected).filter(k => k !== parent && !kept.includes(k));
  if (query && !hits.length) removed.push('q');
  return { selected: values, query: hits.length ? query : '', removed };
}

export function readConditions(range, fixed, params) {
  const kind = params.get('type');
  const typeId = fixed || range.kinds.find(k => k.id === kind)?.id || '';
  const selected = Object.create(null);
  for (const [key, value] of params) {
    if (!value || ['view', 'limit', 'page', 'sort', 'q', 'type'].includes(key) || key.startsWith('utm_')) continue;
    const name = key === 'size' && range.id === 'black-pipes' ? 'legacySize' : key;
    selected[name] = value.replace(/^(\d+),(\d+)$/, '$1.$2');
  }
  if (kind && kind !== typeId) selected.unknownKind = kind;
  return { typeId, selected };
}
