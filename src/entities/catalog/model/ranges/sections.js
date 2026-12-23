import demo from './section-demo.json' with { type: 'json' };
import archive from './section-archive.json' with { type: 'json' };
import { decimal, item, mm, section } from './shared.js';

// The last three columns describe the product, not additional filter fields.
const kinds = [
  ['rebar', 'diameter class length supply steel', 'Арматура стальная', 'т', 'diameter'],
  ['beams', 'profile length steel standard', 'Балка двутавровая', 'т', 'profile'],
  ['angles', 'legA legB thickness length steel standard', 'Уголок горячекатаный', 'м', 'legA legB thickness'],
  ['galvanized-angles', 'legA thickness', 'Уголок оцинкованный', 'м', 'legA thickness'],
  ['channels', 'profile length steel', 'Швеллер горячекатаный', 'м', 'profile'],
  ['bent-channels', 'height width thickness length steel', 'Швеллер гнутый', 'м', 'height width thickness'],
  ['square', 'side length steel category', 'Квадрат стальной', 'т', 'side'],
  ['calibrated-round', 'diameter length steel standard execution', 'Круг калиброванный', 'т', 'diameter'],
  ['galvanized-round', 'diameter length supply steel standard', 'Круг оцинкованный', 'т', 'diameter'],
  ['heat-resistant-round', '', 'Круг жаропрочный', 'т', 'diameter'],
  ['round-bar', 'diameter length steel', 'Пруток стальной круглый', 'т', 'diameter'],
  ['forgings', 'diameter steel', 'Поковка круглая', 'шт', 'diameter'],
  ['hexagon', 'acrossFlats steel', 'Шестигранник', 'т', 'acrossFlats'],
  ['calibrated-hexagon', 'acrossFlats length steel standard execution', 'Шестигранник калиброванный', 'т', 'acrossFlats'],
  ['strip', 'thickness width length steel', 'Полоса стальная', 'т', 'thickness width'],
  ['galvanized-strip', 'thickness width length supply steel', 'Полоса оцинкованная', 'т', 'thickness width'],
  ['wire', 'diameter supply steel standard productType', 'Проволока стальная', 'кг', 'diameter'],
  ['cast-iron-round', 'diameter iron', 'Круг чугунный', 'т', 'diameter'],
  ['cast-iron-square', 'section length', 'Квадрат чугунный', 'т', 'section'],
  ['hatches', 'hatchType', 'Люк чугунный', 'шт', ''],
  ['barriers', 'barrierSize length turns rows', 'Спиральный барьер безопасности', 'шт', 'barrierSize'],
  ['brackets', 'barrierSize', 'Кронштейн для СББ', 'шт', 'barrierSize'],
  ['barbed-wire', 'coating', 'Проволока колючая', 'кг', ''],
];
export const sections = section('sections', 'Весь сортовой и фасонный прокат', 'Вид проката',
  'size designation length grade standard', kinds, { multiSelect: true, switchKind: true });

export const sectionAxes = new Map(sections.kinds.map(({ id }, i) => [id, kinds[i][4].split(' ').filter(Boolean)]));
export function metres(length) {
  if (length == null) return '';
  const values = String(length).split('–').map(Number);
  if (!values.every(Number.isFinite)) return String(length);
  return `${values.map(v => decimal(v / 1000)).join('–')} м`;
}
export const hatch = code => ({ Л: 'Лёгкий (Л)', Т: 'Тяжёлый (Т)' })[code] ?? code;
export const profileNumber = value => /^\d+$/.test(value) ? `№ ${value}` : value;

function dimensionsOf(a) {
  if (a.profile) return [parseFloat(a.profile.replace(',', '.'))];
  if (a.diameter) return [a.diameter];
  if (a.side) return [a.side, a.side];
  if (a.acrossFlats) return [a.acrossFlats];
  if (a.legA) return [a.legA, a.legB, a.thickness];
  if (a.height) return [a.height, a.width, a.thickness];
  if (a.thickness) return [a.thickness, a.width];
  if (a.sectionA) return [a.sectionA, a.sectionB];
  if (a.barrierSize) return [a.barrierSize];
  return [];
}

function sizeOf(kind, a, dimensions) {
  if (!dimensions.length || a.profile) return;
  const measure = mm(...dimensions);
  if (a.diameter) return `Ø${measure}`;
  if (a.acrossFlats) return `Под ключ ${measure}`;
  if (a.barrierSize) return `${kind === 'brackets' ? 'Для барьера' : 'Барьер'} Ø${measure}`;
  return measure;
}

// Retain the original attributes (including millimetres). The common facets
// qualify profile numbers and combine grades without changing the raw values.
export const sectionProducts = demo.map(({ id, kind, attrs: a, price }) => {
  const index = kinds.findIndex(([path]) => path === kind);
  const [, , base, unit] = kinds[index];
  const dimensions = dimensionsOf(a);
  const size = sizeOf(kind, a, dimensions);
  const length = a.length ?? (a.lengthMin && a.lengthMax ? `${a.lengthMin}–${a.lengthMax}` : undefined);
  const grade = a.steel ?? a.iron;
  const measure = a.profile ? profileNumber(a.profile) : a.barrierSize ? `Ø${mm(a.barrierSize)}`
    : a.hatchType ? hatch(a.hatchType).replace(/^./, letter => letter.toLowerCase())
    : a.acrossFlats ? size.toLowerCase() : size ?? a.coating.toLowerCase();
  const title = `${base} ${measure}`;
  const product = item(sections, id, index + 1, title, unit, a, dimensions, price);
  product.facetValues = {
    size, length, grade, section: a.sectionA && size,
    // These extra details are confirmed only on the corresponding old rows.
    shape: ({ S01: 'Круглое', S02: 'Двутавр', S05: 'Квадрат' })[id],
    shelves: id === 'S04' ? 'Параллельные' : undefined,
    designation: a.profile && `${kind === 'beams' ? 'Балка' : 'Швеллер'} ${measure}`,
    standard: a.standard?.split(', '),
    supply: a.supply ?? (a.length && 'С указанной длиной'),
    productType: a.productType ?? (kind === 'wire' ? a.marking : undefined),
  };
  // Keep executions identifiable in both the list and the request, even when
  // the distinguishing property doesn't fit in the four summary columns.
  const primary = [a.class, grade, kind === 'wire' && a.marking, a.productType, a.state, a.execution];
  const details = [metres(length), a.supply, a.coilLength, a.lengthNote, a.category && `Категория ${a.category}`,
    a.turns && `${a.turns} ${a.turns === 62 ? 'витка' : 'витков'}`, a.rows && `${a.rows} ${a.rows === 3 ? 'ряда' : 'рядов'}`, a.standard, a.coatingStandard];
  product.name = [title, ...primary, ...details].filter(Boolean).join(' · ');
  return product;
});

// Ambiguous or missing matches are addressable but never searchable stock.
export const archivedSections = archive.map(({ id, kind, title, unit, attrs, dimensions }) => ({
  ...item(sections, id, kind, title, unit, attrs, dimensions), archived: true,
}));
