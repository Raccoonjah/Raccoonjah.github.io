import { item, mm, section } from './shared.js';

const angles = 'flangeA flangeB thickness grade';
const bar = 'diameter metres grade';
export const sections = section('sections', 'Весь сортовой и фасонный прокат', 'Вид проката', 'size profile grade standard', [
  ['rebar', 'diameter class grade standard'],
  ['beams', 'profile metres grade standard'],
  ['angles', `${angles} standard`],
  ['galvanized-angles', angles],
  ['channels', 'profile metres grade standard'],
  ['bent-channels', 'height flange thickness grade standard'],
  ['square', 'side metres grade'],
  ['calibrated-round', bar],
  ['galvanized-round', bar],
  ['heat-resistant-round', 'diameter grade'],
  ['round-bar', bar],
  ['forgings', 'diameter grade'],
  ['hexagon', 'keySize grade'],
  ['calibrated-hexagon', 'keySize grade'],
  ['strip', 'thickness width grade standard'],
  ['galvanized-strip', 'thickness width grade'],
  ['wire', 'diameter grade standard'],
  ['cast-iron-round', 'diameter iron'],
  ['cast-iron-square', 'cross iron'],
  ['hatches', 'hatch'],
  ['barriers', 'barrier metres'],
  ['brackets', 'compatibleBarrier'],
  ['barbed-wire', 'coating'],
]);

function stock(id, kind, title, unit, attrs, dims, price) {
  // The general size distinguishes round material from a rectangular section.
  const size = attrs.diameter ? `Ø${mm(attrs.diameter)}` : attrs.keySize ? `Под ключ ${mm(attrs.keySize)}` :
    attrs.barrier ? `Барьер Ø${mm(attrs.barrier)}` : attrs.compatibleBarrier ? `Для барьера Ø${mm(attrs.compatibleBarrier)}` :
    attrs.cross ?? (attrs.flangeA || attrs.flange || attrs.thickness ? mm(...dims) : null);
  return item(sections, id, kind, title, unit, { ...attrs, size }, dims, price);
}

// Only identified examples from 02.4. Do not infer a length or steel grade.
export const sectionProducts = [
  stock('S01', 1, 'Арматура стальная Ø6 мм', 'т', { diameter: 6, shape: 'Круглое', grade: '35ГС' }, [6], 64990),
  stock('S02', 2, 'Балка двутавровая № 10', 'т', { profile: '10', shape: 'Двутавр', grade: '3ПС-5', standard: 'ГОСТ 8239-89' }, [10], 128000),
  stock('S03', 3, 'Уголок горячекатаный 25 × 25 мм', 'м', { flangeA: 25, flangeB: 25, grade: 'Ст3сп/пс', standard: 'ГОСТ 8509-93' }, [25, 25]),
  stock('S04', 5, 'Швеллер горячекатаный 5П', 'м', { profile: '5П', shelves: 'Параллельные', grade: '09Г2С' }, [5]),
  stock('S05', 7, 'Квадрат стальной 10 × 10 мм', 'т', { cross: '10 × 10 мм', shape: 'Квадрат', grade: 'Ст3', side: 10 }, [10, 10], 110900),
  stock('S06', 1, 'Арматура стальная Ø6 мм · А500С', 'т', { diameter: 6, class: 'А500С' }, [6]),
  stock('S07', 1, 'Арматура стальная Ø12 мм · А500С', 'т', { diameter: 12, class: 'А500С' }, [12]),
  stock('S08', 2, 'Балка двутавровая 10Б1', 'т', { profile: '10Б1', grade: '3СП/ПС', standard: 'ГОСТ 35087' }, [10]),
  stock('S09', 3, 'Уголок горячекатаный 25 × 25 × 3 мм', 'м', { flangeA: 25, flangeB: 25, thickness: 3, grade: 'Ст3сп/пс' }, [25, 25, 3]),
  stock('S10', 4, 'Уголок оцинкованный 25 × 25 мм', 'м', { flangeA: 25, flangeB: 25, grade: 'Ст3сп/пс5' }, [25, 25]),
  stock('S11', 5, 'Швеллер горячекатаный 22У', 'м', { profile: '22У' }, [22]),
  stock('S12', 5, 'Швеллер горячекатаный 22П', 'м', { profile: '22П' }, [22]),
  stock('S13', 6, 'Швеллер гнутый 50 × 40 × 3 мм', 'м', { height: 50, flange: 40, thickness: 3, grade: '09Г2С' }, [50, 40, 3]),
  stock('S14', 7, 'Квадрат стальной 10 × 10 мм, 6 м', 'т', { side: 10, metres: 6, grade: '3сп', cross: '10 × 10 мм' }, [10, 10]),
  stock('S15', 8, 'Круг калиброванный Ø3 мм', 'т', { diameter: 3, metres: 2, grade: 'А12' }, [3]),
  stock('S16', 9, 'Круг оцинкованный Ø8 мм', 'т', { diameter: 8, metres: 6, grade: '3СП/ПС' }, [8]),
  stock('S17', 10, 'Круг жаропрочный Ø6 мм', 'т', { diameter: 6, grade: '10Х23Н18' }, [6]),
  stock('S18', 11, 'Пруток стальной круглый Ø2 мм', 'т', { diameter: 2, metres: 2.5, grade: 'Р18' }, [2]),
  stock('S19', 12, 'Поковка круглая Ø285 мм', 'шт', { diameter: 285, grade: '09Г2С' }, [285]),
  stock('S20', 13, 'Шестигранник под ключ 9 мм', 'т', { keySize: 9, grade: '07Х16Н6Ш' }, [9]),
  stock('S21', 14, 'Шестигранник калиброванный под ключ 8 мм', 'т', { keySize: 8, grade: 'Сталь 20' }, [8]),
  stock('S22', 15, 'Полоса стальная 3 × 20 мм', 'т', { thickness: 3, width: 20 }, [3, 20]),
  stock('S23', 15, 'Полоса стальная 3 × 40 мм', 'т', { thickness: 3, width: 40 }, [3, 40]),
  stock('S24', 16, 'Полоса оцинкованная 4 × 25 мм', 'т', { thickness: 4, width: 25, grade: '3СП/ПС' }, [4, 25]),
  stock('S25', 17, 'Проволока стальная Ø1 мм', 'кг', { diameter: 1, standard: 'ГОСТ 3282-74' }, [1]),
  stock('S26', 18, 'Круг чугунный Ø30 мм', 'т', { diameter: 30, iron: 'ВЧ-40' }, [30]),
  stock('S27', 19, 'Квадрат чугунный 160 × 160 мм', 'т', { cross: '160 × 160 мм' }, [160, 160]),
  stock('S28', 19, 'Квадрат чугунный 165 × 100 мм', 'т', { cross: '165 × 100 мм' }, [165, 100]),
  stock('S29', 20, 'Люк чугунный лёгкий (Л)', 'шт', { hatch: 'Лёгкий (Л)' }),
  stock('S30', 20, 'Люк чугунный тяжёлый (Т)', 'шт', { hatch: 'Тяжёлый (Т)' }),
  stock('S31', 21, 'Спиральный барьер безопасности Ø600 мм', 'шт', { barrier: 600, metres: 8 }, [600]),
  ...[450, 500, 600, 900].map((d, i) => stock(`S${32 + i}`, 22, `Кронштейн для СББ Ø${d} мм`, 'шт', { compatibleBarrier: d }, [d])),
  stock('S36', 23, 'Проволока колючая оцинкованная', 'кг', { coating: 'Цинк' }),
  stock('S37', 23, 'Проволока колючая без покрытия', 'кг', { coating: 'Без покрытия' }),
  stock('S38', 1, 'Арматура стальная Ø6 мм · А240', 'т', { diameter: 6, class: 'А240', grade: 'Ст3', standard: 'ГОСТ 5781-82' }, [6]),
  stock('S39', 3, 'Уголок горячекатаный 20 × 20 мм', 'м', { flangeA: 20, flangeB: 20, grade: 'Ст3сп/пс' }, [20, 20]),
  stock('S40', 3, 'Уголок горячекатаный 25 × 25 × 4 мм', 'м', { flangeA: 25, flangeB: 25, thickness: 4, grade: 'Ст3', standard: 'ГОСТ 8509-93' }, [25, 25, 4]),
  ...[32, 40].map((side, i) => stock(`S${41+i}`, 4, `Уголок оцинкованный ${mm(side, side)}`, 'м',
    { flangeA: side, flangeB: side, grade: 'Ст3сп/пс5' }, [side, side])),
  ...[[2.5, '09Г2С'], [2.5, '3ПС'], [3, '3ПС-5'], [4, '09Г2С'], [4, '3ПС']].map(([thickness, grade], i) =>
    stock(`S${43+i}`, 6, `Швеллер гнутый ${mm(60, 32, thickness)}`, 'м', { height: 60, flange: 32, thickness, grade }, [60, 32, thickness])),
  ...[8, 12].map((side, i) => stock(`S${48+i}`, 7, `Квадрат стальной ${mm(side, side)}`, 'т',
    { side, grade: 'Ст3', cross: mm(side, side) }, [side, side])),
  ...[
    [8, 'Круг калиброванный', 4, 'Сталь 20'], [8, 'Круг калиброванный', 5, 'Сталь 20'],
    [9, 'Круг оцинкованный', 6, '3ПС/СП'], [9, 'Круг оцинкованный', 10, '3СП/ПС'],
    [10, 'Круг жаропрочный', 8, '10Х23Н18'], [11, 'Пруток стальной круглый', 2.5, 'Р18'],
    [11, 'Пруток стальной круглый', 4, 'Р18'], [12, 'Поковка круглая', 295, 'Сталь 20'], [12, 'Поковка круглая', 360, 'Сталь 45'],
  ].map(([kind, title, diameter, grade], i) => stock(`S${50+i}`, kind, `${title} Ø${mm(diameter)}`, kind === 12 ? 'шт' : 'т', { diameter, grade }, [diameter])),
  ...[[13, 10, '07Х16Н6Ш'], [13, 10, '09Х16Н4Б'], [14, 10, 'Сталь 20'], [14, 12, 'Сталь 20']]
    .map(([kind, keySize, grade], i) => stock(`S${59+i}`, kind, `Шестигранник ${kind === 14 ? 'калиброванный ' : ''}под ключ ${mm(keySize)}`,
      'т', { keySize, grade }, [keySize])),
  ...[[15, 4, 20, 'Ст3сп/пс'], [15, 4, 25, 'Ст3сп/пс'], [16, 3, 30, '09Г2С'], [16, 3, 30, '3СП/ПС'], [16, 4, 25, '09Г2С']]
    .map(([kind, thickness, width, grade], i) => stock(`S${63+i}`, kind, `Полоса ${kind === 15 ? 'стальная' : 'оцинкованная'} ${mm(thickness, width)}`,
      'т', { thickness, width, grade }, [thickness, width])),
  ...[0.5, 0.8, 1.2].map((diameter, i) => stock(`S${68+i}`, 17, `Проволока стальная Ø${mm(diameter)}`, 'кг', { diameter }, [diameter])),
  ...[[30, 'АЧС-3'], [30, 'СЧ-20'], [50, 'ВЧ-40']].map(([diameter, iron], i) =>
    stock(`S${71+i}`, 18, `Круг чугунный Ø${mm(diameter)} · ${iron}`, 'т', { diameter, iron }, [diameter])),
  ...[450, 500, 900].map((barrier, i) => stock(`S${74+i}`, 21, `Спиральный барьер безопасности оцинкованный Ø${mm(barrier)}`,
    'шт', { barrier, coating: 'Цинк' }, [barrier])),
];
