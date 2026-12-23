import demo from './sheet-demo.json' with { type: 'json' };
import { item, mm, section } from './shared.js';

const common = 'thickness width length grade standard';
export const sheets = section('sheets', 'Весь листовой прокат', 'Вид проката', common, [
  ['hot-rolled', common],
  ['cold-rolled', common],
  ['riflenye-listy', 'thickness width length grade pattern'],
  ['expanded', 'pvl thickness width length grade variant'],
  ['galvanized', 'thickness grade coating'],
  ['polymer', 'thickness width length ral'],
  ['galvanized-decking', 'deck thickness width length'],
  ['painted-decking', 'deck thickness width length'],
], { jump: 'Ко всем листам', limit: 10, multiSelect: true, switchKind: true });

const titles = {
  'hot-rolled': 'Лист горячекатаный',
  'cold-rolled': 'Лист холоднокатаный',
  'riflenye-listy': 'Лист рифлёный',
  expanded: 'Лист ПВЛ',
  galvanized: 'Лист оцинкованный',
  polymer: 'Лист с полимерным покрытием',
  'galvanized-decking': 'Профнастил оцинкованный',
  'painted-decking': 'Профнастил окрашенный',
};

// IDs, units and confirmed prices belong to individual executions. The first
// 45 IDs also identify old bookmarks and lines already in browser storage.
export const sheetProducts = demo.map(({ id, kind, unit, price, ...attrs }) => {
  const number = sheets.kinds.findIndex(k => k.path === kind) + 1;
  const { pvl, thickness, width, length, deck, coating } = attrs;
  const dimensions = [thickness, width, length].filter(n => n != null);
  const measure = mm(...dimensions);
  const size = pvl && thickness != null ? `толщина ${measure}` : measure;
  const title = pvl ? `${titles[kind]} ${pvl} · ${size}` : [titles[kind], deck, size].filter(Boolean).join(' ');
  const product = item(sheets, id, number, title, unit, attrs, dimensions, price);
  if (coating) product.name += ` · ${coating}`;
  return product;
});
