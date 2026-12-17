import { item, decimal, mm, section } from './shared.js';

const valve = 'dn pn marking';
const flange = 'dn pn variant grade standard';
const reducer = 'largeEnd smallEnd grade standard';
export const fittings = section('fittings', 'Вся арматура и детали', 'Вид продукции', 'size pn material standard', [
  ['elbows', 'angle diameter wall grade coating standard'],
  ['concentric-reducers', reducer],
  ['eccentric-reducers', reducer],
  ['turned-reducers', 'largeDn smallDn variant standard'],
  ['caps', 'diameter wall'],
  ['tees', 'tee diameter wall main branch grade'],
  ['plugs', 'plug diameter wall dn pn grade standard'],
  ['expansion-joints', 'joint dn pn'],
  ['flanges', 'flangeType dn pn grade standard'],
  ['flat-flanges', flange],
  ['neck-flanges', flange],
  ['counter-flanges', 'model dn pn kit'],
  ['flange-forgings', 'dn pn material'],
  ['steel-couplings', 'dn'],
  ['cast-iron-couplings', 'dn'],
  ['cast-iron-elbows', 'inlet outlet standard'],
  ['nipples', 'dn'],
  ['locknuts', 'dn'],
  ['crosses', 'dn'],
  ['threads', 'dn'],
  ['connectors', 'dn'],
  ['threaded-tees', 'dn'],
  ['ball-valves', 'connection dn pn material'],
  ['stop-valves', valve],
  ['gate-valves', valve],
  ['butterfly-valves', 'dn pn control'],
  ['shut-off', 'pn marking'],
  ['check-valves', valve],
  ['power-valves', valve],
  ['control-valves', valve],
  ['safety-valves', valve],
  ['solenoid-valves', valve],
  ['filters', 'productKind dn marking pn'],
  ['steam-traps', valve],
  ['instruments', 'instrument dn'],
  ['equipment', 'equipment dn'],
  ['water-meters', 'dn marking'],
  ['gearboxes', 'gearbox'],
  ['seals', 'valveDn'],
  ['gauge-glass', 'number'],
  ['lubricants', 'marking packaging weight'],
  ['rings', 'dn pn'],
]);

function part(id, kind, title, attrs, dimensions, price) {
  const { diameter, dn, pn, grade, largeEnd, smallEnd, main, branch, largeDn, smallDn, inlet, outlet } = attrs;
  const size = dn ? `DN ${dn}` : diameter ? `Ø${decimal(diameter)} мм` :
    largeEnd ? `${largeEnd} → ${smallEnd} мм` : main ? `${main} → ${branch} мм` :
    largeDn ? `DN ${largeDn} → DN ${smallDn}` : inlet ? `DN ${inlet}${outlet ? ` → DN ${outlet}` : ''}` : null;
  const name = [title, dn && `DN ${dn}`, pn && `PN ${pn}`].filter(Boolean).join(' · ');
  const product = item(fittings, id, kind, name, 'шт',
    { ...attrs, size, material: attrs.material ?? grade }, dimensions ?? [dn].filter(Boolean), price);
  // Flat and neck flanges are also available under the parent type. No duplicate SKU.
  if (kind === 10 || kind === 11) {
    product.parentType = fittings.kinds[8].id;
    product.attrs.flangeType = kind === 10 ? '01 — плоский' : '11 — воротниковый';
  }
  return product;
}

// First page from 02.7, then the specific examples in the filter diagram.
export const fittingProducts = [
  part('F01', 1, 'Отвод оцинкованный 90° · 26,9 × 3,2 мм', { diameter: 26.9, wall: 3.2, grade: 'Ст20', standard: 'ГОСТ 17375', coating: 'Цинк', angle: '90°' }, [26.9, 3.2], 43),
  part('F02', 10, 'Фланец плоский', { dn: 15, pn: 10, grade: 'Ст20', standard: 'ГОСТ 33259-2015' }, [15], 199),
  part('F03', 14, 'Муфта стальная резьбовая', { dn: 25, connection: 'Резьбовое', material: 'Сталь', standard: 'ГОСТ 8966-75' }),
  part('F04', 23, 'Кран шаровой фланцевый', { dn: 15, pn: 16, material: '09Г2С', connection: 'Фланцевое' }),
  part('F05', 6, 'Тройник штампованный 21,3 × 2 мм', { diameter: 21.3, wall: 2, grade: 'Ст20', standard: 'ГОСТ 17376-2001', tee: 'Равнопроходной' }, [21.3, 2], 79),
  part('F06', 2, 'Переход концентрический 38 × 2 → 25 × 1,6 мм', { largeEnd: '38 × 2', smallEnd: '25 × 1,6', grade: 'Ст20' }, [38, 2]),
  part('F07', 3, 'Переход эксцентрический 38 × 4 → 25 × 3 мм', { largeEnd: '38 × 4', smallEnd: '25 × 3', grade: '09Г2С' }, [38, 4]),
  part('F08', 4, 'Переход точёный DN 25 → DN 15', { largeDn: 25, smallDn: 15, variant: 'Исполнение 2' }, [25, 15]),
  part('F09', 5, 'Днище стальное 219 × 18 мм', { diameter: 219, wall: 18, grade: '09Г2С', standard: 'ГОСТ 6533-78' }, [219, 18]),
  part('F10', 6, 'Тройник переходной 38 × 3 → 20 × 3 мм', { tee: 'Переходной', main: '38 × 3', branch: '20 × 3' }, [38, 3]),
  part('F11', 8, 'Компенсатор сальниковый', { joint: 'Сальниковый', dn: 250, pn: 16 }),
  part('F12', 10, 'Фланец плоский', { dn: 10, pn: 16, grade: 'Ст20', variant: 'B' }),
  part('F13', 11, 'Фланец воротниковый', { dn: 10, pn: 40, grade: 'Ст20', variant: 'E' }),
  part('F14', 12, 'Фланец ответный для вентиля 15с51п', { model: '15с51п', dn: 20, pn: 25, kit: 'С крепежом' }),
  part('F15', 13, 'Поковка воротниковая для фланца', { dn: 80, pn: 40, material: 'Сталь' }),
  part('F16', 14, 'Муфта стальная', { dn: 20, standard: 'ГОСТ 8966-75' }),
  part('F17', 17, 'Бочонок стальной', { dn: 15, standard: 'ГОСТ 8965-75' }),
  part('F18', 18, 'Контргайка стальная', { dn: 80, standard: 'ГОСТ 8968-75' }),
  part('F19', 19, 'Крестовина чугунная', { dn: 25, standard: 'ГОСТ 8951-75' }),
  part('F20', 20, 'Резьба трубная стальная', { dn: 32, standard: 'ГОСТ 6357-81' }),
  part('F21', 21, 'Сгон стальной', { dn: 40, standard: 'ГОСТ 8969-75' }),
  part('F22', 22, 'Тройник чугунный резьбовой', { dn: 50, standard: 'ГОСТ 8948-75' }),
  part('F23', 24, 'Вентиль запорный 15нж65бк', { dn: 15, pn: 16, marking: '15нж65бк' }),
  part('F24', 25, 'Задвижка 30с41нж', { dn: 50, pn: 16, marking: '30с41нж' }),
  part('F25', 26, 'Затвор поворотный ручной', { dn: 40, pn: 10, control: 'Ручной' }),
  part('F26', 27, 'Устройство запорное 12б1бк', { dn: 20, pn: 16, marking: '12б1бк' }),
  part('F27', 28, 'Клапан обратный 16ч3п', { dn: 32, pn: 16, marking: '16ч3п' }),
  part('F28', 29, 'Клапан энергетический Т-108б', { dn: 50, pn: 63, marking: 'Т-108б' }),
  part('F29', 30, 'Клапан регулирующий КРПП-15', { dn: 15, pn: 10, marking: 'КРПП-15' }),
  part('F30', 31, 'Клапан предохранительный СППК', { dn: 25, pn: 40, marking: 'СППК' }),
  part('F31', 32, 'Клапан электромагнитный СВМА', { dn: 25, pn: 25, marking: 'СВМА' }),
  part('F32', 33, 'Фильтр ФМФ', { productKind: 'Фильтр', dn: 80, marking: 'ФМФ', pn: 16 }),
  part('F33', 34, 'Конденсатоотводчик 45с13нж', { dn: 25, pn: 160, marking: '45с13нж' }),
  part('F34', 35, 'Термодатчик', { instrument: 'Термодатчик', dn: 15 }),
  part('F35', 36, 'Элеватор № 3', { equipment: 'Элеватор № 3', dn: 65 }),
  part('F36', 37, 'Счётчик воды ВСКМ', { dn: 32, marking: 'ВСКМ' }),
  ...['А', 'Б', 'В', 'Г', 'Д'].map((gearbox, i) => part(`F${37+i}`, 38, `Редуктор литой типа ${gearbox}`, { gearbox })),
  ...[10, 20, 50].map((valveDn, i) => part(`F${42+i}`, 39, `Сальник для вентиля DN ${valveDn}`, { valveDn }, [valveDn])),
  ...[2, 4, 5, 6, 8].map((number, i) => part(`F${45+i}`, 40, `Стекло Клингера № ${number}`, { number, frame: '12кч11бк' }, [number])),
  part('F50', 41, 'Литол-24 · барабан 23 кг', { marking: 'Литол-24', packaging: 'Барабан', weight: 23 }, [23]),
  part('F51', 42, 'Кольцо Армко', { dn: 100, pn: 100 }),
  ...[[60, 2, 'Ст20'], [90, 2, 'Ст20'], [90, 2, '09Г2С'], [45, 2.5, '09Г2С']].map(([angle, wall, grade], i) =>
    part(`F${52+i}`, 1, `Отвод ${angle}° · ${mm(32, wall)}`,
      { angle: `${angle}°`, diameter: 32, wall, grade, standard: 'ГОСТ 17375-2001' }, [32, wall])),
  ...[[2, 2, 1.6, '09Г2С'], [2, 3, 3, 'Ст20'], [3, 2, 1.6, 'Ст20'], [3, 2, 1.6, '09Г2С']]
    .map(([kind, a, b, grade], i) => {
      const largeEnd = `38 × ${a}`, smallEnd = `25 × ${decimal(b)}`;
      return part(`F${56+i}`, kind, `Переход ${kind === 2 ? 'концентрический' : 'эксцентрический'} ${largeEnd} → ${smallEnd} мм`,
        { largeEnd, smallEnd, grade, standard: 'ГОСТ 17378-2001' }, [38, a, 25, b]);
    }),
  ...[[10, 6, 'ГОСТ 22826-83', 'Исполнение 4'], [15, 10, 'ГОСТ 22826-83', 'Исполнение 4'], [15, 10, 'ОСТ 34.10.754-97']]
    .map(([largeDn, smallDn, standard, variant], i) => part(`F${60+i}`, 4, `Переход точёный DN ${largeDn} → DN ${smallDn}`,
      { largeDn, smallDn, variant, grade: 'Ст20', standard }, [largeDn, smallDn])),
  ...[219, 273].map((diameter, i) => part(`F${63+i}`, 5, `Днище стальное ${mm(diameter, 8)}`, { diameter, wall: 8, grade: '09Г2С' }, [diameter, 8])),
  ...[2, 3].map((wall, i) => part(`F${65+i}`, 6, `Тройник равнопроходной ${mm(20, wall)}`,
    { tee: 'Равнопроходной', diameter: 20, wall, grade: 'Ст20', standard: 'ГОСТ 17376-2001' }, [20, wall])),
  ...[2, 3].map((wall, i) => part(`F${67+i}`, 6, `Тройник переходной 25 × ${wall} → 20 × ${wall} мм`,
    { tee: 'Переходной', main: `25 × ${wall}`, branch: `20 × ${wall}`, grade: 'Ст20', standard: 'ГОСТ 17376-2001' }, [25, wall, 20, wall])),
  ...[[32, 3, '09Г2С'], [45, 4, 'Ст20']].map(([diameter, wall, grade], i) => part(`F${69+i}`, 7,
    `Заглушка эллиптическая ${mm(diameter, wall)}`, { plug: 'Эллиптическая', diameter, wall, grade, standard: 'ГОСТ 17379-2001' }, [diameter, wall])),
  ...[[15, 16], [15, 25], [20, 16]].map(([dn, pn], i) => part(`F${71+i}`, 7, 'Заглушка фланцевая',
    { plug: 'Фланцевая', dn, pn, grade: 'Ст20', standard: 'АТК 24.200.02-90' })),
  ...[[15, 16, 'Ст20'], [15, 16, '09Г2С'], [25, 40, 'Ст20']].map(([dn, pn, grade], i) => part(`F${74+i}`, 7, 'Заглушка поворотная',
    { plug: 'Поворотная', dn, pn, grade, variant: 'Исполнение 1', standard: 'АТК 26-18-5-93' })),
  ...[50, 65].map((dn, i) => part(`F${77+i}`, 8, 'Компенсатор сильфонный', { joint: 'Сильфонный', dn, material: 'Нержавеющая сталь' })),
  ...[16, 25].map((pn, i) => part(`F${79+i}`, 10, 'Фланец плоский', { dn: 15, pn, grade: '09Г2С', standard: 'ГОСТ 12820-80' })),
  part('F81', 10, 'Фланец плоский', { dn: 10, pn: 6, variant: 'A', grade: 'Ст20', standard: 'ГОСТ 33259-2015' }),
  part('F82', 11, 'Фланец воротниковый', { dn: 15, pn: 40, variant: 'E', grade: 'Ст20', standard: 'ГОСТ 33259-2015' }),
  part('F83', 11, 'Фланец воротниковый', { dn: 15, pn: 63, variant: '2', grade: 'Ст20', standard: 'ГОСТ 12821-80' }),
  part('F84', 12, 'Фланец ответный для вентиля 15с51п', { model: '15с51п', dn: 25, pn: 25, kit: 'С крепежом', grade: 'Ст20' }),
  part('F85', 12, 'Фланец ответный для вентиля 15с52нж10', { model: '15с52нж10', dn: 15, pn: 63, kit: 'Скрутка', grade: 'Ст20' }),
  part('F86', 13, 'Поковка воротниковая для фланца', { dn: 65, pn: 40, material: 'Сталь' }),
  part('F87', 13, 'Поковка воротниковая для фланца', { dn: 80, pn: 16, material: 'Нержавеющая сталь' }),
  ...[[15, 28], [20, 31]].map(([dn, length], i) => part(`F${88+i}`, 15, 'Муфта чугунная',
    { dn, length, coating: 'Без покрытия', standard: 'ГОСТ 8954-75' }, [dn, length])),
  ...[[15], [25], [25, 15], [25, 20]].map(([inlet, outlet], i) => part(`F${90+i}`, 16,
    `Угольник чугунный 90° DN ${inlet}${outlet ? ` → DN ${outlet}` : ''}`,
    { inlet, outlet, angle: '90°', standard: outlet ? 'ГОСТ 8947-75' : 'ГОСТ 8946-75' }, [inlet, outlet].filter(Boolean))),
  ...[
    [17, 'Бочонок стальной', '8965-75', 20, 25], [18, 'Контргайка стальная', '8968-75', 15, 20],
    [19, 'Крестовина чугунная', '8951-75', 15, 20], [20, 'Резьба трубная стальная', '6357-81', 15, 25],
    [21, 'Сгон стальной', '8969-75', 20, 25], [22, 'Тройник чугунный резьбовой', '8948-75', 15, 20],
  ].flatMap(([kind, name, standard, ...sizes], i) => sizes.map((dn, j) =>
    part(`F${94+i*2+j}`, kind, name, { dn, standard: `ГОСТ ${standard}` }))),
  part('F106', 23, 'Кран шаровой фланцевый 11с67п', { connection: 'Фланцевое', dn: 25, pn: 16, material: 'Ст20', marking: '11с67п' }),
  part('F107', 23, 'Кран шаровой муфта-фланец КШ.Ц.К.015.040.П/П.02', { connection: 'Муфта-фланец', dn: 15, pn: 40, material: 'Ст20', marking: 'КШ.Ц.К.015.040.П/П.02' }),
  ...[
    [24, 'Вентиль запорный', 6, 160, '15с67бк'], [24, 'Вентиль запорный', 6, 400, '22лс69нж'],
    [25, 'Задвижка', 40, 16, '30ч39р'], [25, 'Задвижка', 50, 16, '30лс41нж'],
    [27, 'Устройство запорное', 20, 16, '12б2бк'], [27, 'Устройство запорное', 20, 25, '12б3бк'],
    [28, 'Клапан обратный', 25, 16, '16кч11р'], [28, 'Клапан обратный', 25, 25, '16кч9п'],
    [29, 'Клапан энергетический', 10, 100, '1с-11-1'], [29, 'Клапан энергетический', 50, 64, 'Т-20б'],
    [30, 'Клапан регулирующий', 15, 16, '25ч30нж'], [30, 'Клапан регулирующий', 15, 16, '25ч32нж'], [30, 'Клапан регулирующий', 15, 63, '25с50нж'],
    [31, 'Клапан предохранительный', 25, 40, 'СППК4'], [31, 'Клапан предохранительный', 80, 160, 'СППК'],
    [32, 'Клапан электромагнитный', 40, 18, 'СВМ'], [32, 'Клапан электромагнитный', 40, 25, 'СВМА'],
    [34, 'Конденсатоотводчик', 10, 40, '45с13нж'], [34, 'Конденсатоотводчик', 15, 16, '45ч12нж'],
  ].map(([kind, title, dn, pn, marking], i) => part(`F${108+i}`, kind, `${title} ${marking}`, { dn, pn, marking })),
  ...[[40, 16], [50, 10]].map(([dn, pn], i) => part(`F${127+i}`, 26, 'Затвор поворотный ручной', { dn, pn, control: 'Ручной' })),
  part('F129', 33, 'Грязевик абонентский', { productKind: 'Грязевик абонентский', dn: 50 }),
  ...['ФМФ', 'ФСФ'].map((marking, i) => part(`F${130+i}`, 33, `Фильтр ${marking}`, { productKind: 'Фильтр', dn: 50, marking, pn: 16 })),
  part('F132', 35, 'Позиционер ПО 2УУ2', { instrument: 'Позиционер ПО 2УУ2', dn: 20 }),
  part('F133', 36, 'Элеватор № 4', { equipment: 'Элеватор № 4', dn: 80 }),
  part('F134', 36, 'Люк замерный', { equipment: 'Люк замерный', dn: 150 }),
  ...['ВСКМ', 'УВК'].map((marking, i) => part(`F${135+i}`, 37, `Счётчик воды ${marking}`, { dn: 40, marking })),
  part('F137', 41, 'Литол-24 тёмный · ведро 18 кг', { marking: 'Литол-24 тёмный', packaging: 'Ведро', weight: 18 }, [18]),
  ...[50, 100].map((dn, i) => part(`F${138+i}`, 42, 'Кольцо Армко', { dn, pn: 160 })),
];
