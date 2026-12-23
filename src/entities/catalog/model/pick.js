import { assortment, fieldLabel, fieldValue } from './assortment.js';
import { fits } from './filters.js';
import { searchInventory } from './localSearch.js';
import { pipeConditions } from './ranges/pipes.js';

const sizes = new Set(['legacySize', 'size', 'diameter', 'wall', 'nominal', 'conditional', 'dn', 'width', 'height',
  'length', 'thickness', 'cross', 'flangeA', 'flangeB', 'flange', 'side', 'keySize', 'cell', 'wire', 'pvc',
  'thread', 'pitch', 'main', 'branch', 'largeEnd', 'smallEnd', 'largeDn', 'smallDn', 'inlet', 'outlet',
  'panel', 'roll', 'barrier', 'compatibleBarrier', 'valveDn', 'metres', 'legA', 'legB', 'acrossFlats', 'barrierSize', 'section']);
const measurement = /^(?:[Ø⌀МM]|DN|Ду)?\s*\d+(?:[.,]\d+)?(?:\s*[xх×]\s*\d+(?:[.,]\d+)?)*(?:\s*мм)?$/i;

const pipeMeasurement = /^(?:[Ø⌀]|ВГП(?:\s*Ду)?|НКТ|Ду|DN)?\s*\d+(?:[.,]\d+)?(?:(?:\s*[xх×]\s*|\s+)\d+(?:[.,]\d+)?){0,2}\s*(?:мм)?$/i;

export function conditionText(range, typeId, key, value) {
  if (range.id === 'black-pipes' && key === 'material') {
    const { material, grade } = pipeConditions({ material: value });
    if (grade) return [material && conditionText(range, typeId, key, material),
      conditionText(range, typeId, 'grade', grade)].filter(Boolean).join(' · ');
  }
  const label = fieldLabel(key, range, typeId).split(', ')[0];
  const text = [value].flat().map(v => fieldValue(key, v, typeId, range)).join(' или ');
  return text.startsWith(label + ' ') ? text : `${label}: ${text}`;
}

// A unique hit is not an explicit size. Check the actual choices first, then
// use the full result (before paging) to verify the scale, wall and scope.
function pipePick(typeId, selected, query, matches) {
  const axes = ['diameter', 'cross', 'nominal', 'dn', 'conditional'];
  const chosen = axes.filter(key => selected[key] != null);
  const multiple = chosen.length > 1 || [...chosen, 'wall'].some(key => [selected[key]].flat().length > 1);
  // With a single matching SKU only its own request button is needed.
  if (multiple || matches.length < 2) return { typeId, selected, onlySize: false, multiple };
  const first = matches[0];
  const { attrs, facetValues } = first;
  const numbers = pipeMeasurement.test(query) ? query.replaceAll(',', '.').match(/\d+(?:\.\d+)?/g).map(Number) : [];
  const [a, b] = numbers;
  const queriedSize = attrs.cross ? (a === attrs.width && b === attrs.height) || (a === attrs.height && b === attrs.width)
    : a === first.dimensions[0];
  const size = chosen.length === 1 || queriedSize;
  const wall = attrs.wall == null || selected.wall != null || (queriedSize && numbers[attrs.cross ? 2 : 1] === attrs.wall);
  const onlySize = size && wall && matches.every(p => p.attrs.cross === attrs.cross &&
    p.facetValues.diameter === facetValues.diameter && p.attrs.wall === attrs.wall);
  if (!onlySize) return { typeId, selected, onlySize };
  if (!typeId && matches.every(p => p.typeId === first.typeId)) typeId = first.typeId;
  // Use the same identifiers and labels as the individual page where possible.
  const conditions = pipeConditions(selected);
  const axis = ['dn', 'conditional', 'nominal'].find(key => attrs[key] != null);
  if (typeId && axis && !attrs.pipeKind && conditions.diameter) {
    const { diameter, ...rest } = conditions;
    return { typeId, selected: { ...rest, [axis]: String(attrs[axis]) }, onlySize };
  }
  return { typeId, selected: conditions, onlySize };
}

// The request is not a SKU. Store only catalogue values and dimensions in its
// session key. Unrecognised text stays in the current document, like comments.
export function pickRequest(range, typeId, selected, query, matches) {
  const pipes = range.id === 'black-pipes';
  const sizeQuery = (pipes ? pipeMeasurement : measurement).test(query);
  let onlySize, multiple = false;
  if (pipes) {
    matches ??= searchInventory(assortment(range.id, typeId), query).filter(p => fits(p, selected));
    ({ typeId, selected, onlySize, multiple = false } = pipePick(typeId, selected, query, matches));
    if (multiple || (matches.length && !onlySize)) return { id: '', note: '', onlySize: false, multiple };
  } else {
    const keys = Object.keys(selected);
    onlySize = (keys.length > 0 || !!query) && keys.every(k => sizes.has(k)) && (!query || sizeQuery);
  }
  const rows = assortment(range.id);
  const saved = new URLSearchParams();
  const notes = [];
  for (const [key, choices] of Object.entries(selected)) {
    // The same set of sizes must identify one request regardless of click order.
    for (const value of [choices].flat().sort()) {
      if ((sizes.has(key) && measurement.test(value)) || rows.some(p => fits(p, { [key]: value }))) saved.append(key, value);
      else notes.push(conditionText(range, typeId, key, value));
    }
  }
  if (query && sizeQuery) saved.set('q', query);
  else if (query) notes.push(`Поиск: ${query}`);
  saved.sort();
  return { id: `pick:${typeId || range.id}:${saved}`, note: notes.join(' · '), onlySize, multiple };
}
