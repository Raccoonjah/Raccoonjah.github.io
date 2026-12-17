import { item, mm, section } from './shared.js';

export const sheets = section('sheets', 'Весь листовой прокат', 'Вид проката', 'width length', [
  ['hot-rolled', 'thickness width length grade standard'],
  ['cold-rolled', 'thickness width length grade'],
  ['riflenye-listy', 'thickness width length pattern grade'],
  ['expanded', 'pvl width length grade'],
  ['galvanized', 'thickness width length grade standard'],
  ['polymer', 'thickness width length ral'],
  ['galvanized-decking', 'deck thickness width length'],
  ['painted-decking', 'deck thickness width length ral'],
], { jump: 'Ко всем листам', limit: 10 });

function sheet(id, kind, title, thickness, width, length, extra, price, unit = kind === 1 || kind === 5 ? 'т' : 'шт') {
  const dims = [thickness, width, length].filter(Boolean);
  return item(sheets, id, kind, `${title} ${mm(...dims)}`, unit,
    { thickness, width, length, ...extra }, dims, price);
}
const patterned = (id, thickness, width, length, pattern, grade) =>
  sheet(id, 3, 'Лист рифлёный', thickness, width, length, { grade, pattern });

// 02.3 (first ten), followed by the remaining examples from 02.3.2.
export const sheetProducts = [
  sheet('L01', 1, 'Лист горячекатаный', 1.5, 1250, 2500, { grade: '3СП-5', standard: 'ГОСТ 16523' }, 113000),
  sheet('L02', 1, 'Лист горячекатаный', 2, 1250, 2500, { grade: '09Г2С-12', standard: 'ГОСТ 19903-2015' }, 122500),
  sheet('L03', 2, 'Лист холоднокатаный', 0.5, 730, 1420, { grade: '08ПС/СП' }),
  patterned('L04', 2.5, 1250, 2500, 'Ромб', '3ПС5/СП5'),
  patterned('L05', 2.5, 1250, 2500, 'Чечевица', '3ПС5/СП5'),
  item(sheets, 'L06', 4, 'Лист ПВЛ 406 · 1000 × 2900 мм', 'т',
    { pvl: '406', width: 1000, length: 2900, grade: '3СП/ПС-5', variant: 'ПВ2' }, [1000, 2900], 86783),
  sheet('L07', 5, 'Лист оцинкованный', 0.45, 1250, 2500, { grade: '08ПС/СП', standard: 'ГОСТ 14918' }, 68985),
  sheet('L08', 6, 'Лист с полимерным покрытием', 0.35, 1250, 2000, { ral: 'RAL 9003' }),
  sheet('L09', 7, 'Профнастил оцинкованный С8', 0.32, 1150, 1200, { deck: 'С8' }),
  sheet('L10', 8, 'Профнастил окрашенный С8', 0.35, 1150, 1200, { deck: 'С8' }),
  patterned('L11', 3, 1500, 6000, 'Ромб', '3СП/ПС'),
  patterned('L12', 3, 1500, 6000, 'Чечевица', '3СП/ПС'),
  patterned('L13', 4, 1500, 6000, 'Ромб', '3ПС5/СП5'),
  patterned('L14', 4, 1500, 6000, 'Чечевица', '3ПС5/СП5'),
  patterned('L15', 5, 1500, 6000, 'Ромб', '3СП/ПС'),
  patterned('L16', 5, 1500, 6000, 'Чечевица', '3СП/ПС'),
  patterned('L17', 6, 1500, 6000, 'Ромб', '3ПС5/СП5'),
  patterned('L18', 6, 1500, 6000, 'Чечевица', '3ПС5/СП5'),
  ...[
    [1000, 2200, '20'], [1000, 2500, '20'], [1250, 2100, '65Г'], [1250, 2500, '09Г2С'],
    [1250, 2500, '3СП-5', 'ГОСТ 16523', 'т'], [1250, 2500, '3СП/ПС-5'],
  ].map(([w, l, grade, standard, unit = 'шт'], i) =>
    sheet(`L${19+i}`, 1, 'Лист горячекатаный', 2.5, w, l, { grade, standard }, undefined, unit)),
  ...[
    [0.5, 1250, 2500, '08КП'], [0.5, 1250, 2500, '08ПС', 'ГОСТ 16523 гр. 2'],
    [0.6, 1250, 2500, '08ПС', 'ГОСТ 16523 гр. 2'], [0.7, 1220, 2440, '08ПС'], [0.7, 1250, 2500, '08КП'],
  ].map(([t, w, l, grade, standard], i) => sheet(`L${25+i}`, 2, 'Лист холоднокатаный', t, w, l, { grade, standard })),
  ...[['306', 970, 2800, '3ПС'], ['306', 970, 2900, '3ПС'], ['406', 1200, 2900, '3СП/ПС-5']]
    .map(([pvl, width, length, grade], i) => item(sheets, `L${30+i}`, 4, `Лист ПВЛ ${pvl} · ${mm(width, length)}`,
      'т', { pvl, width, length, grade }, [width, length])),
  ...[0.45, 0.5, 0.55].map((t, i) => sheet(`L${33+i}`, 5, 'Лист оцинкованный', t, 1250, 2500, { grade: '08ПС' })),
  ...[3005, 6005, 8017].map((ral, i) => sheet(`L${36+i}`, 6, 'Лист с полимерным покрытием', 0.35, 1250, 2000, { ral: `RAL ${ral}` })),
  sheet('L39', 6, 'Лист с полимерным покрытием', 0.65, 580, 2000, {}),
  ...[
    [7, 'С8', 0.35, 1150, 1200], [7, 'С8', 0.35, 1200, 2000], [7, 'С21', 0.35, 1000, 1051],
    [8, 'С8', 0.35, 1200, 1800], [8, 'С8', 0.4, 1200, 2000], [8, 'С21', 0.35, 1000, 2000],
  ].map(([kind, deck, t, w, l], i) => sheet(`L${40+i}`, kind,
    `Профнастил ${kind === 7 ? 'оцинкованный' : 'окрашенный'} ${deck}`, t, w, l, { deck })),
];
