import { sectionAxes, sectionProducts, sections } from './ranges/sections.js';

const choices = value => [value].flat();
const valueOf = (p, key) => String(p.facetValues[key] ?? p.attrs[key]);
const distinct = (rows, key) => [...new Set(rows.map(p => valueOf(p, key)))];
const asSelection = (values, multi) => multi ? values : values[0];

// Translate only between equivalent controls. In particular a № 10 beam
// must not turn into a № 10 channel, or a bracket into the barrier itself.
export function fitSections(typeId, from, selected, rows, fit) {
  const target = sections.kinds.find(k => k.id === typeId);
  const keys = target?.fields ?? sections.fields;
  const next = { ...selected };
  const origins = new Map();
  function translate(source, key, value) {
    delete next[source];
    if (value == null || !value.length) return;
    next[key] = value;
    origins.set(key, [source]);
  }
  const metal = ['grade', 'steel', 'iron'].find(key => selected[key]);
  if (metal) translate(metal, keys.find(key => ['steel', 'iron'].includes(key)) ?? 'grade', selected[metal]);
  if (selected.designation && keys.includes('profile')) {
    const hits = rows.filter(p => choices(selected.designation).includes(p.facetValues.designation));
    translate('designation', 'profile', asSelection(distinct(hits, 'profile'), Array.isArray(selected.designation)));
  }
  if (from && typeId && from !== typeId) {
    delete next.profile;
    delete next.barrierSize;
    if ([from, typeId].includes('black-sections-06')) delete next.width;
    // A single equal leg describes both dimensions. Do not silently add
    // unequal angles (e.g. 63 × 40) when opening the two-leg scheme.
    if (from === 'black-sections-04' && typeId === 'black-sections-03' && selected.legA) {
      next.legB = selected.legA;
      origins.set('legB', ['legA']);
    }
    if (typeId === 'black-sections-04' && selected.legB) {
      const both = choices(selected.legB).filter(v => !selected.legA || choices(selected.legA).includes(v));
      if (both.length) {
        next.legA = asSelection(both, Array.isArray(selected.legB));
        origins.set('legA', selected.legA ? ['legA', 'legB'] : ['legB']);
      }
    }
  }
  if (!typeId) {
    if (selected.profile) {
      const hits = rows.filter(p => (!from || from === p.typeId) && choices(selected.profile).includes(p.attrs.profile));
      translate('profile', 'designation', asSelection(distinct(hits, 'designation'), Array.isArray(selected.profile)));
    }
    // Collapse a complete section only. Never make a thickness on its own
    // into every size that happens to share it in the current sample.
    const complete = rows.filter(p => {
      if (!p.facetValues.size || (from && from !== p.typeId)) return false;
      return sectionAxes.get(p.typeId).every(key => choices(selected[key]).includes(valueOf(p, key)));
    });
    if (complete.length && !selected.size) {
      const axes = sectionAxes.get(complete[0].typeId);
      next.size = asSelection(distinct(complete, 'size'), axes.some(key => Array.isArray(selected[key])));
      origins.set('size', axes);
    }
  }
  const best = fit(next);
  best.kept = best.kept.flatMap(key => origins.get(key) ?? [key]);
  const size = best.values.size;
  if (!target || !size) return best;
  const axes = sectionAxes.get(typeId);
  if (!axes.length || !axes.every(key => keys.includes(key))) return best;
  const scope = sectionProducts.filter(p => p.typeId === typeId);
  const hits = scope.filter(p => choices(size).includes(p.facetValues.size));
  const parts = axes.map(key => [key, distinct(hits, key)]);
  // Two chosen sections may describe correlated axes. If their Cartesian
  // product would add a third, keep the original visible, removable size.
  if (scope.some(p => !hits.includes(p) && parts.every(([key, values]) => values.includes(valueOf(p, key))))) return best;
  delete best.values.size;
  for (const [key, values] of parts) best.values[key] = asSelection(values, Array.isArray(size));
  return best;
}

// Translate the old public filter vocabulary without guessing a new SKU.
export function sectionParams(params, typeId) {
  const aliases = { flangeA: 'legA', flangeB: 'legB', flange: 'width', keySize: 'acrossFlats',
    barrier: 'barrierSize', compatibleBarrier: 'barrierSize', metres: 'length', hatch: 'hatchType' };
  const result = new URLSearchParams();
  for (const [key, raw] of params) {
    let name = Object.hasOwn(aliases, key) ? aliases[key] : key;
    let value = raw;
    if (key === 'metres' && /^\d+(?:[.,]\d+)?$/.test(raw)) value = String(Number(raw.replace(',', '.')) * 1000);
    if (key === 'coating' && raw === 'Цинк') value = 'Оцинкованная';
    if (key === 'hatch') value = raw.match(/\(([ЛТ])\)/)?.[1] ?? raw;
    if (key === 'cross') name = typeId === 'black-sections-19' ? 'section' : 'size';
    if (key === 'grade') {
      if (/^Сталь \d+$/.test(raw)) {
        value = raw.slice(6);
        result.append(name, `Ст${value}`);
      } else if (raw === '3сп') value = '3СП';
      else if (raw === 'Ст3сп/пс' && (typeId === 'black-sections-15' || (!typeId && params.has('width')))) value = 'Ст3СП/ПС';
    }
    if (key === 'size' && (params.has('flangeA') || ['black-sections-03', 'black-sections-04'].includes(typeId))) {
      const pair = raw.match(/^(\d+) × (\d+) мм$/);
      if (pair) {
        result.append('legA', pair[1]);
        result.append('legB', pair[2]);
        continue;
      }
    }
    result.append(name, value);
  }
  return result;
}
