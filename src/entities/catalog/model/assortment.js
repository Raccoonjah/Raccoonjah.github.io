import tree from './tree.json' with { type: 'json' };
import { decimal } from './ranges/shared.js';
import { sheets, sheetProducts } from './ranges/sheets.js';
import { pipes, pipeInventory } from './ranges/pipes.js';
import { sections, sectionProducts } from './ranges/sections.js';
import { hardware, hardwareProducts } from './ranges/hardware.js';
import { mesh, meshProducts } from './ranges/mesh.js';
import { fittings, fittingProducts } from './ranges/fittings.js';
import { toolSteel, toolProducts } from './ranges/toolSteel.js';

export const ranges = [pipes, sheets, sections, hardware, mesh, fittings, toolSteel];
const titles = new Map(tree.flatMap(d => d.sections.flatMap(s =>
  s.groups.flatMap(g => g.types.map(t => [t.id, t.title])))));
export const inventory = [
  ...pipeInventory, ...sheetProducts, ...sectionProducts, ...hardwareProducts,
  ...meshProducts, ...fittingProducts, ...toolProducts,
].map(p => ({ ...p, typeTitle: titles.get(p.typeId) }));
export const kindById = new Map(ranges.flatMap(s => s.kinds.map(k => [k.id, k])));
export const assortment = (sectionId, typeId) => inventory.filter(p =>
  p.sectionId === sectionId && (!typeId || p.typeId === typeId || p.parentType === typeId));

const labels = {
  width: 'Ширина, мм', length: 'Длина, мм', thickness: 'Толщина, мм', grade: 'Марка стали',
  standard: 'Стандарт', pattern: 'Рифление', pvl: 'Маркировка ПВЛ', deck: 'Марка профиля',
  ral: 'Цвет RAL', variant: 'Исполнение', diameter: 'Диаметр, мм', shape: 'Сечение',
  coating: 'Покрытие', kit: 'Комплектность', thread: 'Резьба', pitch: 'Шаг резьбы, мм',
  cell: 'Ячейка, мм', wire: 'Ø проволоки, мм', pvc: 'Ø с ПВХ, мм', supply: 'Форма поставки',
  panel: 'Размер карты, м', roll: 'Размер рулона, м', color: 'Цвет', material: 'Материал',
  wall: 'Толщина стенки, мм', nominal: 'Условный проход, мм', height: 'Высота, мм', cross: 'Сечение',
  pipeKind: 'Тип трубы', lining: 'Внутреннее покрытие', strength: 'Группа прочности',
  conditional: 'Условный диаметр, мм', resistance: 'Стойкость', size: 'Размер', profile: 'Профиль',
  class: 'Класс', metres: 'Длина, м', flangeA: 'Полка А, мм', flangeB: 'Полка Б, мм', flange: 'Полка, мм',
  shelves: 'Тип полок', side: 'Сторона, мм', keySize: 'Размер под ключ, мм', iron: 'Марка чугуна',
  hatch: 'Тип люка', barrier: 'Диаметр барьера, мм', compatibleBarrier: 'Диаметр совместимого барьера, мм',
  dn: 'DN', pn: 'PN', angle: 'Угол', largeEnd: 'Большой торец, мм', smallEnd: 'Малый торец, мм',
  largeDn: 'Больший DN', smallDn: 'Меньший DN', tee: 'Тип тройника', main: 'Магистраль, мм',
  branch: 'Отвод, мм', plug: 'Тип заглушки', joint: 'Тип компенсатора', flangeType: 'Тип фланца',
  model: 'Модель вентиля', inlet: 'Входной DN', outlet: 'Выходной DN', connection: 'Присоединение',
  marking: 'Маркировка', control: 'Управление', productKind: 'Вид изделия', instrument: 'Тип прибора',
  equipment: 'Тип оборудования', gearbox: 'Тип редуктора', valveDn: 'DN вентиля', number: 'Номер типоразмера',
  packaging: 'Упаковка', weight: 'Масса, кг', frame: 'Рамка', note: 'Примечание поставщика',
  legacySize: 'Размер, мм', lengthText: 'Длина', features: 'Особенности',
};
export function fieldLabel(key, range, typeId) {
  if (key === 'thread') return !typeId ? 'Диаметр, мм' : typeId === 'black-hardware-05' ? 'Под крепёж' : 'Резьба';
  if (key === 'standard' && (range === sheets || range === pipes || (range === fittings && !typeId) ||
    (range === sections && typeId !== 'black-sections-02'))) return 'ГОСТ / ТУ';
  if (range === pipes) {
    if (key === 'diameter') return typeId && typeId !== 'black-pipes-05' ? 'Наружный диаметр, мм' : 'Диаметр';
    if (key === 'cross') return 'Сечение профиля, мм';
    if (key === 'wall') return 'Стенка, мм';
    if (key === 'dn') return 'Номинальный диаметр (DN)';
    if (key === 'nominal') return 'Условный проход (Ду)';
  }
  if (key === 'type') return range.typeLabel;
  if (range === sections && key === 'size') return 'Размер, мм';
  if (key === 'profile' && typeId) return typeId === 'black-sections-02' ? 'Профиль балки' : 'Профиль швеллера';
  if (range === fittings) {
    if (key === 'size') return 'Размер / DN';
    if (key === 'pn' && !typeId) return 'Давление PN';
    if (key === 'wall') return 'Стенка, мм';
    if (key === 'diameter') return ['black-fittings-05', 'black-fittings-06'].includes(typeId) ? 'Наружный Ø, мм' : 'Ø, мм';
    if (key === 'grade' && ['black-fittings-01', 'black-fittings-07'].includes(typeId)) return 'Сталь';
  }
  if (key === 'unknownKind') return 'Вид продукции';
  return Object.hasOwn(labels, key) ? labels[key] : key;
}
export function fieldValue(key, value, typeId) {
  if (Array.isArray(value)) return value.map(v => fieldValue(key, v, typeId)).join(' · ');
  if (key === 'type') return titles.get(value) ?? value;
  if (key === 'legacySize') return value.startsWith('du') ? `Ду ${value.slice(2)}` : value.includes('x') ? value.replace('x', ' × ') : `Ø${decimal(value)}`;
  if (key === 'thread') return typeId ? `М${value}` : `${value} мм`;
  if (key === 'nominal') return `Ду ${value}`;
  if (key === 'diameter' && /^(DN|НКТ) /.test(value)) return String(value);
  if (key === 'pn') return `PN ${value}`;
  if (['dn', 'valveDn', 'largeDn', 'smallDn', 'inlet', 'outlet'].includes(key)) return `DN ${value}`;
  const suffix = Object.hasOwn(labels, key) && labels[key].split(', ')[1];
  return suffix ? `${decimal(value)} ${suffix}` : String(value);
}
export function properties(p, { summary = false } = {}) {
  const attrs = Object.entries(p.attrs).filter(([key, value]) => {
    // Profile rows already show both dimensions in the cross section. Reserve
    // the remaining columns for wall, grade and standard; keep full details.
    if (summary && p.sectionId === pipes.id && p.attrs.cross && ['width', 'height'].includes(key)) return false;
    return key !== 'size' && !(key === 'material' && value === p.attrs.grade);
  });
  return attrs.map(([key, value]) => {
    let caption = labels[key].split(', ')[0];
    if (summary && key === 'ral') caption = 'Цвет';
    if (summary && key === 'pvl') caption = 'Маркировка';
    if (key === 'thread' && p.typeId === 'black-hardware-05') caption = 'Под крепёж';
    if (key === 'diameter' && p.sectionId === pipes.id) caption = 'Наружный диаметр';
    if (key === 'dn') caption = 'Номинальный диаметр';
    if (key === 'pn') caption = 'Давление';
    if (key === 'wire') caption = 'Диаметр проволоки';
    return [caption, fieldValue(key, value, p.typeId)];
  });
}
