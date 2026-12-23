import tree from './model/tree.json';
import { catalogRoutes, type Direction, type Section } from './model/routes';
import { catalog, url } from '@/shared/lib/routes';
import { kindById } from './model/assortment.js';

export { inventory, archivedProducts, productById, kindById, ranges, assortment, properties, fieldLabel, fieldValue } from './model/assortment.js';
export { selection, facets, changeFacet, switchSelection, kindOptions, readConditions, dependentFields } from './model/filters.js';
export { searchInventory } from './model/localSearch.js';
export { conditionText, pickRequest } from './model/pick.js';

export { matchesText, normalize } from './model/search.js';
export { pipeProductPath, profileDestination } from './model/pipeLinks.js';
export { pipeCard } from './model/pipeCard.js';
export { sheetCard } from './model/sheetCard.js';
export { sectionCard } from './model/sectionCard.js';
export { pipeRow } from './model/pipeRow.js';
export const directions = tree;
export { defaultMetal, directionId } from './model/routes';
export type { Direction, Section };
export const sections = tree.flatMap((d) => d.sections);
export const types = sections.flatMap((s) =>
  s.groups.flatMap((g) => g.types.map((t) => ({ ...t, section: s }))),
);
export const productCount = (n: number) => plural(n, 'товар', 'товара', 'товаров');
export const { directionPath, sectionPath, catalogLocation } = catalogRoutes(catalog, directions);
export const sectionIcon = (s: Section) => url(`icons/${s.parentId === 'black' ? s.slug : s.id}.svg`);
export const countTypes = (s: Section) => s.groups.reduce((n, g) => n + g.types.length, 0);
export const directionCount = (d: Direction) => d.sections.reduce((n, s) => n + countTypes(s), 0);
export const productSections = sections.filter(s => ['black-pipes', 'black-sheets', 'black-sections'].includes(s.id));
export function productPath(product: { sectionId: string; id: string }) {
  const section = productSections.find(s => s.id === product.sectionId);
  return section && `${sectionPath(section)}product/${product.id}/`;
}

// The direction already provides the material in the menu and on the cards.
const shortTitles: Record<string, string> = {
  'black-fittings': 'Трубопроводная арматура',
  'stainless-pipes': 'Трубный прокат',
  'stainless-sheets': 'Листовой прокат',
  'stainless-sections': 'Сортовой прокат',
  'stainless-mesh': 'Нержавеющая сетка',
  'stainless-fittings': 'Детали трубопроводов',
};
export const sectionLabel = (s: Section) => shortTitles[s.id] ?? s.title;

export function plural(n: number, one = 'вид', few = 'вида', many = 'видов') {
  const end = n % 10;
  return `${n} ${n % 100 >= 11 && n % 100 <= 14 ? many : end === 1 ? one : end >= 2 && end <= 4 ? few : many}`;
}
export function typePath(s: Section, id: string) {
  const kind = kindById.get(id);
  if (kind) return `${sectionPath(s)}${kind.path}/`;
  return `${sectionPath(s)}?type=${id}#need`;
}
export const decimal = (n: number | string) => String(n).replace('.', ',');
export const sizeLabel = (size: string) => {
  if (size.startsWith('du')) return 'Ду ' + size.slice(2);
  return size.includes('x') ? size.replace('x', ' × ') : 'Ø' + size;
};
export const photo = (p: { image: string }) => url(`catalog/${p.image}`);
