import { assortment, properties } from './assortment.js';
import { facets } from './filters.js';
import { pipes } from './ranges/pipes.js';
import { mm } from './ranges/shared.js';

const join = (...parts) => parts.flat().filter(Boolean).join(' · ');
const scale = attrs => ['cross', 'dn', 'nominal', 'conditional', 'diameter'].find(key => attrs[key] != null);

export function samePipeSize(a, b) {
  if (a.typeId !== b.typeId) return false;
  const left = a.attrs, right = b.attrs;
  const key = scale(left);
  if (!key || key !== scale(right) || left.wall !== right.wall) return false;
  if (key === 'cross') return (left.width === right.width && left.height === right.height) ||
    (left.width === right.height && left.height === right.width);
  return left[key] === right[key];
}

function mainSize(p) {
  const a = p.attrs;
  if (a.cross) return a.cross;
  if (a.dn) return `DN ${a.dn}`;
  if (a.nominal) return `Ду ${a.nominal}`;
  if (a.conditional) return mm(a.conditional);
  return `Ø${mm(a.diameter)}`;
}

// Galvanized pipes expose both nominal and outer sizes through one facet.
// Use its actual option value, not the label and not the full SKU link.
function pipeSizeFilter(p) {
  const option = facets(pipes, p.typeId).find(({ key }) => key === scale(p.attrs) || key === 'diameter');
  if (!option) return '';
  const value = String(p.facetValues[option.key] ?? p.attrs[option.key]);
  if (!option.options.some(o => o.value === value)) return '';
  return new URLSearchParams({ [option.key]: value }).toString();
}

function execution(p) {
  const a = p.attrs;
  const primary = a.lining || (a.strength ? `Группа ${a.strength}` : a.grade);
  const secondary = join(a.variant && `исп. ${a.variant}`, a.standard, a.lengthText, a.features, a.coating);
  return { product: p, primary, secondary };
}

export function pipeCard(p) {
  const { attrs: a, typeId, typeTitle } = p;
  const title = p.title.split(' · ')[0];
  const kind = typeTitle[0].toLowerCase() + typeTitle.slice(1);
  const query = pipeSizeFilter(p);
  const prefix = a.nominal ? 'Ду ' : a.diameter ? 'Ø' : a.conditional ? 'НКТ ' : '';
  const size = a.dn ? `DN ${a.dn}` : prefix + mm(...p.dimensions);
  const alternatives = assortment(pipes.id, typeId).filter(other => other.id !== p.id && samePipeSize(p, other));
  const details = alternatives.some(({ attrs }) => attrs.lengthText || attrs.features || attrs.coating);
  const columns = a.dn ? ['Внутреннее покрытие', 'Длина']
    : a.conditional ? ['Группа прочности', 'Исполнение и стандарт']
    : ['Марка стали', details ? 'Стандарт и особенности' : 'ГОСТ / ТУ'];
  // The type/name already describes the material. The profile section carries
  // both sides, and the remaining attributes must not be truncated to four.
  const { material, ...attrs } = a;
  return {
    title, subtitle: p.name.slice(title.length).replace(/^ · /, ''),
    size, crumb: join(size, a.grade, a.lining, a.strength && `группа ${a.strength}`, a.variant && `исп. ${a.variant}`),
    copy: join(p.name, a.pipeKind, a.coating, a.features, a.resistance),
    specs: properties({ ...p, attrs }, { summary: true }),
    parent: `К ${kind.replace(/([ыи])е(?= )/g, '$1м').replace('трубы', 'трубам')}`,
    query, more: `Все ${kind}${query ? ' ' + mainSize(p) : ''}`,
    columns, others: alternatives.map(execution),
  };
}
