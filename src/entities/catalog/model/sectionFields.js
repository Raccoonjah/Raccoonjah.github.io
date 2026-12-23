import { hatch, metres } from './ranges/sections.js';
import { mm } from './ranges/shared.js';

const labels = {
  size: 'Размер, мм', designation: 'Профиль', length: 'Длина, м', grade: 'Марка металла', steel: 'Марка стали',
  supply: 'Поставка', legA: 'Полка А, мм', legB: 'Полка Б, мм', category: 'Категория', execution: 'Исполнение',
  acrossFlats: 'Размер под ключ, мм', productType: 'Вид проволоки', section: 'Сечение, мм', hatchType: 'Тип люка',
  barrierSize: 'Размер СББ, мм', turns: 'Витки', rows: 'Ряды', baseDiameter: 'Диаметр основы, мм',
  coatingStandard: 'Стандарт покрытия', coilLength: 'Длина в бухте', lengthNote: 'Примечание к длине',
  weightKg: 'Масса, кг', state: 'Обработка', surface: 'Поверхность',
};
export function sectionLabel(key, typeId) {
  if (key === 'standard') return !typeId || typeId === 'black-sections-02' ? 'ГОСТ / ТУ / СТО' : 'ГОСТ / ТУ';
  if (key === 'profile') return typeId === 'black-sections-02' ? 'Профиль балки' : 'Профиль швеллера';
  if ((key === 'width' && typeId === 'black-sections-06') || (key === 'legA' && typeId === 'black-sections-04')) return 'Полка, мм';
  if (key === 'acrossFlats' && typeId === 'black-sections-14') return 'Под ключ, мм';
  if (key === 'barrierSize' && typeId === 'black-sections-22') return 'Размер совместимого барьера, мм';
  if (key === 'productType' && typeId !== 'black-sections-17') return 'Вид проката';
  return Object.hasOwn(labels, key) ? labels[key] : undefined;
}

// The form is as important as the numbers. Keep the shared size value for
// both sorts of angle, but present a strip and a square in different groups.
function sizeGroup({ attrs: a, typeId }) {
  if (a.diameter) return 'Диаметр';
  if (a.side) return 'Стальной квадрат';
  if (a.acrossFlats) return 'Шестигранники';
  if (a.legA) return 'Уголки';
  if (a.height) return 'Гнутые швеллеры';
  if (a.thickness) return 'Полоса';
  if (a.sectionA) return 'Чугунный квадрат';
  return typeId === 'black-sections-21' ? 'Спиральные барьеры' : 'Кронштейны';
}

export function sectionSizes(rows) {
  const sizes = new Map();
  for (const row of rows) {
    const value = row.facetValues.size;
    if (!value || sizes.has(value)) continue;
    sizes.set(value, { value, label: value.replace(/ мм$/, ''), group: sizeGroup(row), dimensions: row.dimensions });
  }
  return [...sizes.values()].sort(({ dimensions: a }, { dimensions: b }) =>
    a[0] - b[0] || (a[1] ?? 0) - (b[1] ?? 0) || (a[2] ?? 0) - (b[2] ?? 0));
}

export function sectionValue(key, value) {
  if (key === 'length') return metres(value);
  if (key === 'hatchType') return hatch(value);
  if (key === 'weightKg') return `${String(value).replace('.', ',')} кг`;
  if (['legA', 'legB', 'acrossFlats', 'barrierSize', 'baseDiameter'].includes(key)) return mm(value);
}

// The card shows every confirmed property. Related axes and length endpoints
// form one readable measurement, never a pair of independent lengths.
export function sectionSpecs(p, summary, fieldLabel, fieldValue) {
  const { attrs: a, typeId, facetValues } = p;
  const properties = { ...a, length: facetValues.length };
  if (a.side || a.sectionA) properties.section = facetValues.size;
  properties.shelves = facetValues.shelves;
  if (!summary) properties.shape = facetValues.shape;
  const keys = ['diameter', 'class', 'profile', 'shelves', 'section', 'legA', 'legB', 'height',
    ...(a.height ? ['width', 'thickness'] : ['thickness', 'width']), 'acrossFlats', 'barrierSize', 'hatchType',
    'length', 'supply', 'steel', 'iron', 'turns', 'rows', 'standard', 'coating', 'baseDiameter', 'coatingStandard',
    'category', 'coilLength', 'lengthNote', 'productType', 'marking', 'state', 'surface', 'execution', 'weightKg', 'shape'];
  return keys.flatMap(key => {
    if (properties[key] == null) return [];
    if (summary && key === 'length' && (a.class || a.legA || a.height)) return [];
    if (key === 'legB' && typeId === 'black-sections-04') return [];
    let label = fieldLabel(key).split(', ')[0];
    if (key === 'shape') label = 'Форма сечения';
    if (key === 'profile') label = 'Номер профиля';
    if (key === 'standard') label = 'Стандарт';
    return [[label, fieldValue(key, properties[key], typeId)]];
  });
}
