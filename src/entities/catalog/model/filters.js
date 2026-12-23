import { assortment, fieldLabel, fieldValue, kindById } from './assortment.js';
import { searchInventory } from './localSearch.js';
import { pipeParams } from './pipeLinks.js';
import { pipeConditions } from './ranges/pipes.js';
import { fitSections, sectionParams } from './sectionSelection.js';
import { sectionSizes } from './sectionFields.js';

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
  'black-fittings-06': ['tee', { Равнопроходной: ['diameter', 'wall'], Переходной: ['main', 'branch'] }],
  'black-fittings-07': ['plug', { Эллиптическая: ['diameter', 'wall'], Фланцевая: ['dn', 'pn'], Поворотная: ['dn', 'pn'] }],
};

// A SKU can be certified to two standards or have multiple resistance properties.
function valuesOf(product, key) {
  if (key === 'type') return [product.typeId];
  const source = product.facetValues && Object.hasOwn(product.facetValues, key) ? product.facetValues : product.attrs;
  const value = key === 'legacySize' ? product.legacySize : Object.hasOwn(source, key) ? source[key] : null;
  if (value == null || value === '' || value === '—') return [];
  return Array.isArray(value) ? [...new Set(value.map(String))] : [String(value)];
}

// AND across fields, OR between the requested values of a single field.
const matchesConditions = (product, selected) => Object.entries(selected).every(([key, wanted]) => {
  const values = valuesOf(product, key);
  return Array.isArray(wanted) ? wanted.some(v => values.includes(v)) : values.includes(wanted);
});

export function fits(product, selected) {
  return matchesConditions(product, product.sectionId === 'black-pipes' ? pipeConditions(selected) : selected);
}

export function dependentFields(typeId, key) {
  const [parent, modes] = switches[typeId] ?? [];
  return parent && parent === key ? Object.values(modes).flat() : [];
}

export function changeFacet(typeId, selected, key, values) {
  const next = { ...selected };
  for (const child of dependentFields(typeId, key)) delete next[child];
  if (values.length) next[key] = values;
  else delete next[key];
  return next;
}

function scheme(range, typeId, selected) {
  const [parent, modes = {}] = switches[typeId] ?? [];
  const choice = selected[parent];
  const single = Array.isArray(choice) ? (choice.length === 1 ? choice[0] : '') : choice;
  const mode = parent && Object.hasOwn(modes, single) ? single : '';
  const children = Object.values(modes).flat();
  const fields = typeId ? kindById.get(typeId).fields : range.fields;
  const keys = fields.filter(key => !children.includes(key) || modes[mode]?.includes(key));
  return { keys, parent, mode };
}

// A single diameter facet allows OR across scales without equating Ø20 and DN 20.
function diameterScale(value) {
  return value.startsWith('DN ') ? 1 : value.startsWith('НКТ ') ? 2 : 0;
}
function pipeDiameters(values, typeId, selected) {
  const kinds = typeId ? [selected.pipeKind].flat() : [];
  const kind = kinds.length === 1 && kinds[0];
  const label = kind === 'ВГП' ? 'Условный проход (Ду)' : kind === 'Электросварные' ? 'Наружный диаметр, мм' : 'Диаметр';
  const groups = ['Наружный диаметр, мм', 'Условный проход (Ду / DN)', 'Условный диаметр НКТ, мм'];
  values.sort((a, b) => diameterScale(a) - diameterScale(b) || compareValues(a, b));
  const options = values.map(value => {
    const scale = diameterScale(value);
    const tag = scale ? value : `Ø ${value.replace('.', ',')}`;
    if (!typeId) return { value, tag, group: groups[scale], label: scale === 2 ? value.slice(4) : tag };
    // Galvanized pipes: selecting a kind narrows the scale, not the selection.
    // A previously checked size with zero hits must remain reachable.
    const hidden = (kind === 'ВГП' && scale !== 1) || (kind === 'Электросварные' && scale !== 0);
    return { value, label: tag.replace(/^DN /, 'Ду '), hidden };
  });
  return { key: 'diameter', label, options };
}

function pipeMaterials(rows) {
  const first = ['Ст3сп', '09Г2С', '10', '20'];
  const options = ['material', 'grade'].flatMap(key => {
    const values = [...new Set(rows.flatMap(p => valuesOf(p, key)))];
    const rank = value => first.includes(value) ? first.indexOf(value) : first.length;
    values.sort((a, b) => rank(a) - rank(b) || compareValues(a, b));
    return values.map(value => ({ key, value, label: value, group: fieldLabel(key) }));
  });
  return { key: 'material', label: fieldLabel('material'), options };
}

// Determine the set of controls from the entire scope, not the current hits.
// Only a structural choice changes that scope for its children.
export function facets(range, typeId, selected = {}) {
  const rows = assortment(range.id, typeId);
  const { keys, parent, mode } = scheme(range, typeId, selected);
  const branch = mode ? rows.filter(p => p.attrs[parent] === mode) : rows;
  return keys.flatMap(key => {
    const source = key === parent ? rows : branch;
    if (range.id === 'black-pipes' && key === 'material' && !typeId) return [pipeMaterials(source)];
    if (range.id === 'black-sections' && key === 'size') {
      return [{ key, label: fieldLabel(key, range, typeId), options: sectionSizes(source) }];
    }
    const values = [...new Set(source.flatMap(p => valuesOf(p, key)))];
    if (values.length < 2 && (typeId || !range.multiSelect)) return [];
    if (range.id === 'black-pipes' && key === 'diameter' && (!typeId || typeId === 'black-pipes-05')) {
      return [pipeDiameters(values, typeId, selected)];
    }
    const label = fieldLabel(key, range, typeId);
    values.sort(compareValues);
    const options = values.map(value => {
      const text = fieldValue(key, value, typeId, range);
      return { value, label: range.multiSelect && label.endsWith(', мм') ? text.replace(/ мм$/, '') : text };
    });
    return [{ key, label, options, switcher: key === parent }];
  });
}

export function selection(range, typeId, selected, query) {
  const scope = assortment(range.id, typeId);
  const candidates = searchInventory(scope, query);
  const fields = facets(range, typeId, selected);
  const conditions = range.id === 'black-pipes' ? pipeConditions(selected) : selected;
  for (const field of fields) {
    // Exclude only the counted property. Diameter scales share one property,
    // whereas steel grades still constrain the material counts and vice versa.
    for (const [key, options] of Map.groupBy(field.options, o => o.key ?? field.key)) {
      const others = field.switcher && !range.multiSelect ? {} : changeFacet(typeId, conditions, key, []);
      const counts = new Map();
      for (const product of candidates) {
        if (!matchesConditions(product, others)) continue;
        for (const value of valuesOf(product, key)) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      for (const option of options) {
        option.count = counts.get(option.value) ?? 0;
        option.disabled = option.count === 0;
      }
    }
  }
  const matches = candidates.filter(p => matchesConditions(p, conditions));
  return { fields, scope, matches, queryCount: candidates.length };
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
function bestFit(range, typeId, selected, rows, from) {
  const fit = conditions => fitFields(range, typeId, conditions, rows);
  return range.id === 'black-sections' ? fitSections(typeId, from, selected, rows, fit) : fit(selected);
}

function fitFields(range, typeId, selected, rows) {
  // A previously chosen standard can still exclude unknown standards in a
  // kind with just one *known* value. Keep it as a removable condition, not
  // a single-option select. The same applies to a composite section size.
  const { keys } = scheme(range, typeId, selected);
  if (typeId && selected.size && range.fields.includes('size')) keys.push('size');
  // A kind can omit common fields (e.g. a single cut of galvanized sheets).
  // Keep compatible choices visible and removable when switching back, too.
  if (typeId && range.switchKind) {
    for (const key of range.fields) if (selected[key] && !keys.includes(key)) keys.push(key);
  }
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
      if (![value].flat().some(v => options.includes(v))) continue;
      values[key] = value;
      if (!kept.includes(from)) kept.push(from);
      priority++;
    }
    if (kept.length > best.score || (kept.length === best.score && priority > best.priority)) {
      best = { score: kept.length, priority, values, kept };
    }
  }
  // Keep every OR alternative participating in a real combination of the
  // winning fields, not just the values of the row that won the tie-break.
  if (best.kept.some(key => Array.isArray(selected[key]))) {
    const compatibleRows = rows.filter(row => matchesConditions(row, best.values));
    for (const key of best.kept) {
      if (!Array.isArray(selected[key])) continue;
      const available = new Set(compatibleRows.flatMap(row => valuesOf(row, key)));
      best.values[key] = selected[key].filter(value => available.has(value));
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
export function switchSelection(range, typeId, selected, query, parent, value, from) {
  const next = { ...selected };
  if (parent) {
    for (const child of dependentFields(typeId, parent)) delete next[child];
    if (value) next[parent] = value;
    else delete next[parent];
  }
  const all = assortment(range.id, typeId);
  const hits = searchInventory(all, query);
  const rows = hits.length ? hits : all;
  const { values, kept } = bestFit(range, typeId, next, parent && value ? rows.filter(p => p.attrs[parent] === value) : rows, from);
  const removed = Object.keys(selected).filter(k => k !== parent && !kept.includes(k));
  if (query && !hits.length) removed.push('q');
  return { selected: values, query: hits.length ? query : '', removed };
}

export function readConditions(range, fixed, params, anchorType) {
  if (range.id === 'black-pipes') params = pipeParams(params, fixed);
  const kind = params.get('type');
  // Old links may restrict a section to a kind. Keep that condition removable
  // without replacing the section's filters with the kind's schema.
  const typeId = fixed || ((!range.multiSelect || range.switchKind) && range.kinds.find(k => k.id === kind)?.id) || '';
  if (range.id === 'black-sections') params = sectionParams(params, typeId || anchorType);
  const selected = Object.create(null);
  for (const [key, value] of params) {
    if (!value || ['view', 'limit', 'page', 'sort', 'q', 'type'].includes(key) || key.startsWith('utm_')) continue;
    const name = key === 'size' && range.id === 'black-pipes' ? 'legacySize' : key;
    const normalized = value.replace(/^(\d+),(\d+)$/, '$1.$2');
    if (range.multiSelect) {
      const choices = selected[name] ??= [];
      if (!choices.includes(normalized)) choices.push(normalized);
    } else selected[name] = normalized;
  }
  if (kind && kind !== typeId) {
    if (!fixed && range.multiSelect && range.kinds.some(k => k.id === kind)) selected.type = [kind];
    else selected.unknownKind = kind;
  }
  return { typeId, selected };
}
