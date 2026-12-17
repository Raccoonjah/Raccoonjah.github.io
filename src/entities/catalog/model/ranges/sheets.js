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

function sheet(id, kind, title, thickness, width, length, extra, price) {
  const dims = [thickness, width, length].filter(Boolean);
  return item(sheets, id, kind, `${title} ${mm(...dims)}`, kind === 1 || kind === 5 ? 'т' : 'шт',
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
];
