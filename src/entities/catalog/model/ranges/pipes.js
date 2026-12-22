import legacy from '../products.json' with { type: 'json' };
import demo from './pipe-demo.json' with { type: 'json' };
import { item, mm, section } from './shared.js';
import { pipeText } from '../pipeText.js';

const roundFields = 'diameter wall grade standard';
const profileFields = 'cross wall grade standard';
export const pipes = section('pipes', 'Все трубы', 'Вид трубы', 'diameter cross wall material standard', [
  ['hot-rolled', roundFields],
  ['thick-wall', roundFields],
  ['cold-drawn', roundFields],
  ['welded', roundFields],
  ['galvanized', 'pipeKind diameter wall grade standard'],
  ['cast-iron', 'dn lining standard'],
  ['steel-profile', profileFields],
  ['galvanized-profile', profileFields],
  ['water-gas', 'nominal wall grade coating standard'],
  ['boiler', roundFields],
  ['tubing', 'conditional wall strength variant standard'],
  ['gas-lift', roundFields],
  ['resistant', 'diameter wall grade resistance standard'],
], { jump: 'Ко всем трубам', limit: 10, multiSelect: true });

function pipe(id, kind, title, dims, grade, standard, price, extra = {}) {
  if (grade) grade = pipeText(grade);
  if (standard) standard = Array.isArray(standard) ? standard.map(pipeText) : pipeText(standard);
  const [a, b] = dims;
  const profile = kind === 7 || kind === 8;
  const pipeKind = kind === 5 ? extra.pipeKind ?? 'ВГП' : null;
  const nominal = pipeKind === 'ВГП' || kind === 9 || kind === 6;
  const prefix = profile || kind === 11 ? '' : kind === 6 ? 'DN ' : nominal ? 'Ду ' : 'Ø';
  const section = profile ? { cross: mm(a, b), width: a, height: b } : kind === 6 ? { dn: a } :
    kind === 11 ? { conditional: a } : nominal ? { nominal: a } : { diameter: a };
  const shape = profile ? (a === b ? 'Квадратные трубы' : 'Прямоугольные трубы') : 'Круглые трубы';
  const size = `${prefix}${kind === 6 ? a : mm(...dims)}`;
  const heading = [`${title} ${size}`, extra.lining, extra.strength && `группа ${extra.strength}`,
    extra.variant && `исп. ${extra.variant}`, extra.lengthText].filter(Boolean).join(' · ');
  const product = item(pipes, id, kind, heading, 'м', {
    ...section, wall: kind === 6 ? null : dims.at(-1), grade, standard, ...extra,
    material: kind === 6 ? 'Чугун' : 'Сталь', pipeKind,
  }, dims, price, 'т');
  // The execution is already labelled in the heading, including in photo mode.
  const name = [heading, grade, standard].flat().filter(Boolean).join(' · ');
  // Composite facets are not product properties. Keep bare numbers for existing
  // Ø links, qualify the two other scales, and never infer one from another.
  const facetValues = {
    diameter: nominal ? `DN ${a}` : kind === 11 ? `НКТ ${a}` : section.diameter,
  };
  return { ...product, name, facetValues, image: `${product.typeId}.png`, aliases: `${shape} сечение`,
    legacySize: profile ? `${a}x${b}` : nominal ? `du${a}` : kind === 11 ? null : String(a) };
}

// Retain the original IDs, including the differently standardized Ø57 product.
const original = legacy.map(p => ({
  ...pipe(p.id, Number(p.typeId.slice(-2)), p.title,
    [p.widthMm ?? p.diameterMm, p.heightMm, p.wallMm].filter(Boolean), p.grade, p.standard), image: p.image,
}));
const [b01, b02, b03, b04, b05] = original;
export const basePipes = [
  b04, b03,
  pipe('P03', 4, 'Труба электросварная', [57, 3.5], 'Ст3сп', 'ГОСТ 10705-80', 62900),
  pipe('P04', 1, 'Труба горячекатаная стальная', [89, 5], '20', 'ГОСТ 8732-78'),
  pipe('P05', 9, 'Труба водогазопроводная (ВГП)', [20, 2.8], 'Ст3сп', 'ГОСТ 3262-75'),
  pipe('P06', 3, 'Труба холоднодеформированная', [20, 2], '20', 'ГОСТ 8734-75'),
  pipe('P07', 7, 'Труба профильная стальная', [60, 40, 3], 'Ст3сп', 'ГОСТ 8645-68'),
  pipe('P08', 4, 'Труба электросварная', [108, 4], '09Г2С', 'ГОСТ 10704-91'),
  pipe('P09', 2, 'Труба горячекатаная толстостенная', [159, 20], '20', 'ГОСТ 8732-78'),
  pipe('P10', 5, 'Труба оцинкованная', [25, 3.2], 'Ст3сп', 'ГОСТ 3262-75'),
  b01, b02, b05,
  ...additionalPipes(),
];

// 06Б: each grade listed for a size is an explicit execution, not a product
// of all possible sizes and grades. P03 already covers 57 × 3.5, Ст3сп, 10705.
function additionalPipes() {
  const welded = [
    [20, 1.2, '08пс'], [22, 1.2, '08пс'], [28, 1.2, '08пс'], [30, 1.5, '08пс'],
    [32, 1.5, '08пс'], [40, 1.5, 'Ст3сп'], [48, 4, '09Г2С'],
    [57, 3, '09Г2С'], [57, 3, '10-20'], [57, 3, 'Ст3сп'],
    [57, 3.5, '09Г2С'], [57, 3.5, '10-20'], [57, 3.5, '10-20', '10704-91'],
    [57, 4, '09Г2С'], [57, 4, '10-20'], [57, 4, 'Ст3сп'], [57, 4.5, '10-20'],
    [57, 5, '09Г2С'], [57, 5, '10-20'],
  ];
  const round = (kind, title, rows) => rows.map(([id, d, wall, grade, standard, extra]) =>
    pipe(id, kind, title, [d, wall], grade, standard, undefined, extra));
  const zinc = { pipeKind: 'Электросварные' };
  const resistance = ['Хладостойкая', 'Коррозионностойкая'];
  return [
    ...welded.map(([d, wall, grade, spec = '10705-80'], i) =>
      pipe(`E${i + 1}`, 4, 'Труба электросварная', [d, wall], grade, `ГОСТ ${spec}`)),
    ...round(1, 'Труба горячекатаная стальная', [['P11', 38, 3, '20'], ['P12', 38, 5, '20'], ['P13', 38, 5, '09Г2С']]),
    ...round(2, 'Труба горячекатаная толстостенная', [
      ['P14', 28, 5, '09Г2С'], ['P15', 28, 6, '12Х1МФ'], ['P16', 38, 6, '20'], ['P17', 38, 6, '09Г2С'],
    ]),
    ...round(3, 'Труба холоднодеформированная', [['P18', 8, 0.8, '10'], ['P19', 8, 1, '20'], ['P20', 10, 1, '20']]),
    ...round(5, 'Труба оцинкованная', [
      ['P21', 15, 2.5, 'Ст2пс'], ['P22', 57, 3.5, null, 'ГОСТ 10704-91', zinc],
      ['P23', 76, 3.5, 'Ст3', ['ГОСТ 10704-91', 'ГОСТ 10705-80'], zinc],
    ]),
    ...[[100, 'С ЦПП'], [100, 'Без ЦПП'], [125, 'С ЦПП']].map(([dn, lining], i) =>
      pipe(`P${24+i}`, 6, 'Труба чугунная ВЧШГ', [dn], null, null, null, { lining, iron: 'ВЧШГ', lengthText: '6 м' })),
    // The CSV confirms the complete compound grade in the former note on P27–29.
    ...[[20, 20, 1.5], [20, 20, 2], [40, 20, 1.5]].map((dims, i) =>
      pipe(`P${27+i}`, 8, 'Труба профильная оцинкованная', dims, '3сп/пс, 10-20', null, null, { coating: 'Оцинковка' })),
    ...round(9, 'Труба водогазопроводная (ВГП)', [['P30', 15, 2.5, '10'], ['P31', 15, 2.5, '20'], ['P32', 15, 3.2, '10']]),
    ...round(10, 'Труба котельная', [
      ['P33', 14, 3, '12Х1МФ'], ['P34', 16, 2, '12Х1МФ'],
      ['P35', 16, 2.5, '20', 'ТУ 14-3Р-55-2001'], ['P36', 16, 2.5, '12Х1МФ', 'ТУ 14-3Р-55-2001'],
    ]),
    ...['К', 'Л'].map((strength, i) => pipe(`P${37+i}`, 11, 'Труба НКТ', [73, 5.5], null, 'ГОСТ 633-80', null, { strength })),
    ...round(12, 'Труба газлифтная', [['P39', 57, 4, '09Г2С', 'ТУ 14-3Р-1128-2007'], ['P40', 57, 4, '09Г2С', 'ТУ 14-159-1128']]),
    ...round(13, 'Труба хладостойкая и коррозионностойкая', [
      ['P41', 57, 6, '13ХФА', 'ТУ 14-3Р-124', { resistance }], ['P42', 57, 6, '20С', 'ТУ 14-161-148', { resistance }],
    ]),
  ];
}

// Only reviewed catalogue attributes are shipped. No supplier IDs, copy or links.
const names = {
  'hot-rolled': 'Труба горячекатаная стальная', 'thick-wall': 'Труба горячекатаная толстостенная',
  'cold-drawn': 'Труба холоднодеформированная', welded: 'Труба электросварная',
  galvanized: 'Труба оцинкованная', 'cast-iron': 'Труба чугунная ВЧШГ',
  'steel-profile': 'Труба профильная стальная', 'galvanized-profile': 'Труба профильная оцинкованная',
  'water-gas': 'Труба водогазопроводная (ВГП)', boiler: 'Труба котельная', tubing: 'Труба НКТ',
  'gas-lift': 'Труба газлифтная', resistant: 'Труба хладостойкая и коррозионностойкая',
};
export function demoPipe({ id, path, dims, grade, standard, ...extra }) {
  const kind = pipes.kinds.findIndex(k => k.path === path) + 1;
  return pipe(id, kind, names[path], dims, grade, standard, undefined, extra);
}
export const pipeInventory = [...basePipes, ...demo.map(demoPipe)];

// One dropdown (and the original ?material= links), two independent conditions.
const grades = new Map(pipeInventory.filter(p => p.attrs.grade).map(({ attrs }) => [attrs.grade.toLowerCase(), attrs.grade]));
export const pipeGrade = text => grades.get(text.toLowerCase());
export function pipeConditions(selected) {
  if (!selected.material) return selected;
  const { material, ...rest } = selected;
  const choices = [material].flat();
  const metals = choices.filter(v => !pipeGrade(v));
  const marks = choices.map(pipeGrade).filter(Boolean);
  if (metals.length) rest.material = metals;
  if (marks.length) rest.grade = [...new Set([rest.grade ?? [], ...marks].flat())];
  return rest;
}
