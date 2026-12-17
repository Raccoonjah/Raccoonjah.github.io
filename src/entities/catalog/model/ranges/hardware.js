import { item, section } from './shared.js';

export const hardware = section('hardware', 'Все метизы', 'Вид метизов', 'thread length coating standard', [
  ['bolts', 'thread length kit standard'],
  ['galvanized-bolts', 'thread length standard'],
  ['nuts', 'thread pitch standard'],
  ['studs', 'thread length standard'],
  ['washers', 'thread thickness standard'],
]);

// TASK-06, 02.5. `thread` is always the fastener's nominal size, never the bore.
const names = ['Болт', 'Болт оцинкованный', 'Гайка оцинкованная', 'Шпилька резьбовая оцинкованная', 'Шайба оцинкованная'];
function hardwareItem(id, kind, thread, data) {
  const { length, pitch, thickness, kit, variant } = data;
  const size = `${kind === 5 ? 'под ' : ''}М${thread}${length ? ' × ' + length : ''}`;
  const title = `${names[kind - 1]} ${size}${kit ? ' · ' + kit : ''}`;
  const coating = kind === 1 ? 'Без покрытия' : 'Цинк';
  return item(hardware, id, kind, title, kind === 4 ? 'шт' : 'кг',
    { thread, length, pitch, thickness, coating, kit, variant, standard: data.standard },
    [thread, length ?? pitch ?? thickness]);
}
export const hardwareProducts = [
  hardwareItem('M01', 1, 12, { length: 60, kit: 'Без гайки' }),
  hardwareItem('M02', 2, 10, { length: 50, standard: 'ГОСТ 7798-70' }),
  hardwareItem('M03', 3, 12, { pitch: 1.75, standard: 'ГОСТ 5915-70' }),
  hardwareItem('M04', 4, 10, { length: 1000, standard: 'DIN 975' }),
  hardwareItem('M05', 5, 12, { thickness: 2.5, variant: 'Плоская', standard: 'DIN 125' }),
  hardwareItem('M06', 1, 12, { length: 60, kit: 'С гайкой' }),
  hardwareItem('M07', 1, 10, { length: 70, kit: 'Без гайки' }),
  hardwareItem('M08', 1, 10, { length: 70, kit: 'С гайкой' }),
  hardwareItem('M09', 2, 10, { length: 60, standard: 'DIN 933' }),
  hardwareItem('M10', 2, 12, { length: 60, standard: 'DIN 933' }),
  hardwareItem('M11', 3, 10, { pitch: 1.5, standard: 'DIN 934' }),
  hardwareItem('M12', 4, 10, { length: 2000, standard: 'DIN 975' }),
  hardwareItem('M13', 4, 12, { length: 1000, standard: 'DIN 975' }),
  hardwareItem('M14', 5, 10, { thickness: 2, variant: 'Плоская', standard: 'DIN 125' }),
  hardwareItem('M15', 5, 12, { thickness: 3, variant: 'Увеличенная', standard: 'DIN 9021' }),
];
