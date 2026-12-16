import tree from './model/tree.json';
import records from './model/products.json';
import { catalog, pipes, profile, url } from '@/shared/lib/routes';

export { matchProducts, matchesText, normalize, pipeShape } from './model/search.js';
export const directions = tree;
export type Direction = (typeof tree)[number];
export type Section = Direction['sections'][number];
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
export const pipeTypes = types.filter((t) => t.section.id === 'black-pipes');
export const pipeProducts = products.filter((p) => pipeTypes.some((t) => t.id === p.typeId));
export const productCount = (n: number) => plural(n, 'товар', 'товара', 'товаров');
export const isProfile = (p: Product) => p.widthMm != null;
export const directionId = (id: string) =>
  id === 'colour' ? 'nonferrous' : id === 'inox' ? 'stainless' : id;
export const directionPath = (id: string) =>
  id === 'black' ? `${catalog}?metal=black` : `${catalog}${directionId(id)}/`;
export const sectionPath = (s: Section) => `${catalog}${directionId(s.parentId)}/${s.slug}/`;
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
  if (id === 'black-pipes-08') return `${profile}?coating=zinc`;
  if (id === 'black-pipes-07') return `${profile}?coating=steel`;
  if (id === 'black-pipes-04') return `${pipes}?type=${id}#table`;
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
export const details = (p: Product) => `${dimension(p)} мм   ·   ${p.grade}   ·   ${p.standard}`;
export const photo = (p: Product) => url(`catalog/${p.image}`);
export const coating = (p: Product) => p.typeId === 'black-pipes-08' ? 'zinc' : 'steel';
export const productPath = (p: Product) =>
  `${isProfile(p) ? profile : pipes}?size=${cross(p)}&wall=${p.wallMm}#${p.id}`;
