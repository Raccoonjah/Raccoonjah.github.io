import { item, decimal, section } from './shared.js';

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
  const { diameter, dn, pn, grade } = attrs;
  const size = dn ? `DN ${dn}` : diameter ? `Ø${decimal(diameter)} мм` : null;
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
];
