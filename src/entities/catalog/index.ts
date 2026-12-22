import tree from './model/tree.json';
import records from './model/products.json';
import { catalogRoutes, type Direction, type Section } from './model/routes';
import { catalog, pipes, profile, url } from '@/shared/lib/routes';
import { kindById } from './model/assortment.js';

export { inventory, kindById, ranges, assortment, properties, fieldLabel, fieldValue } from './model/assortment.js';
export { selection, facets, changeFacet, switchSelection, kindOptions, readConditions, dependentFields } from './model/filters.js';
export { searchInventory } from './model/localSearch.js';
export { conditionText, pickRequest } from './model/pick.js';

export { matchProducts, matchesText, normalize, pipeShape } from './model/search.js';
export const directions = tree;
export { defaultMetal, directionId } from './model/routes';
export type { Direction, Section };
export type Product = (typeof records)[number] & {
  nominalMm?: number;
  price?: number | null;
  priceUnit?: string;
};
export const sections = tree.flatMap((d) => d.sections);
export const types = sections.flatMap((s) =>
  s.groups.flatMap((g) => g.types.map((t) => ({ ...t, section: s }))),
);
export const products = records;
export const productCount = (n: number) => plural(n, 'товар', 'товара', 'товаров');
export const isProfile = (p: Product) => p.widthMm != null;
export const { directionPath, sectionPath, catalogLocation } = catalogRoutes(catalog, directions);
export const sectionIcon = (s: Section) => url(`icons/${s.parentId === 'black' ? s.slug : s.id}.svg`);
export const countTypes = (s: Section) => s.groups.reduce((n, g) => n + g.types.length, 0);
export const directionCount = (d: Direction) => d.sections.reduce((n, s) => n + countTypes(s), 0);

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
export const cross = (p: Product) => {
  if (p.widthMm) return `${p.widthMm}x${p.heightMm}`;
  return p.nominalMm != null ? `du${p.nominalMm}` : String(p.diameterMm);
};
export const sizeLabel = (size: string) => {
  if (size.startsWith('du')) return 'Ду ' + size.slice(2);
  return size.includes('x') ? size.replace('x', ' × ') : 'Ø' + size;
};
export const dimension = (p: Product) => `${sizeLabel(cross(p))} × ${decimal(p.wallMm)}`;
export const photo = (p: { image: string }) => url(`catalog/${p.image}`);
export const coating = (p: Product) => p.typeId === 'black-pipes-08' ? 'zinc' : 'steel';
export const productPath = (p: Product) => {
  const params = new URLSearchParams({ size: cross(p), wall: String(p.wallMm) });
  if (!isProfile(p)) params.set('standard', p.standard);
  return `${isProfile(p) ? profile : pipes}?${params}#${p.id}`;
};
