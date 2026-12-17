import legacy from '../products.json' with { type: 'json' };
import { item, mm, section } from './shared.js';

const roundFields = 'diameter wall grade standard';
const profileFields = 'width height wall grade standard';
export const pipes = section('pipes', 'Все трубы', 'Вид трубы', 'material standard', [
  ['hot-rolled', roundFields],
  ['thick-wall', roundFields],
  ['cold-drawn', roundFields],
  ['welded', roundFields],
  ['galvanized', 'pipeKind nominal diameter wall grade standard'],
  ['cast-iron', 'dn lining standard'],
  ['steel-profile', profileFields],
  ['galvanized-profile', profileFields],
  ['water-gas', 'nominal wall coating grade standard'],
  ['boiler', roundFields],
  ['tubing', 'conditional wall strength variant standard'],
  ['gas-lift', roundFields],
  ['resistant', 'diameter wall resistance grade standard'],
], { jump: 'Ко всем трубам', limit: 10 });

function pipe(id, kind, title, dims, grade, standard, price) {
  const [a, b] = dims;
  const profile = kind === 7 || kind === 8;
  const nominal = kind === 5 || kind === 9;
  const prefix = profile ? '' : nominal ? 'Ду ' : 'Ø';
  const section = profile ? { cross: mm(a, b) } : nominal ? { nominal: a } : { diameter: a };
  const shape = profile ? (a === b ? 'Квадратные трубы' : 'Прямоугольные трубы') : 'Круглые трубы';
  const product = item(pipes, id, kind, `${title} ${prefix}${mm(...dims)}`, 'м', {
    ...section, wall: dims.at(-1), grade, standard, material: 'Сталь',
    width: profile ? a : null, height: profile ? b : null, pipeKind: kind === 5 ? 'ВГП' : null,
  }, dims, price, 'т');
  return { ...product, image: `${product.typeId}.png`, aliases: `${shape} сечение`,
    legacySize: profile ? `${a}x${b}` : nominal ? `du${a}` : String(a) };
}

// Retain the original IDs, including the differently standardized Ø57 product.
const original = legacy.map(p => ({
  ...pipe(p.id, Number(p.typeId.slice(-2)), p.title,
    [p.widthMm ?? p.diameterMm, p.heightMm, p.wallMm].filter(Boolean), p.grade, p.standard), image: p.image,
}));
const [b01, b02, b03, b04, b05] = original;
export const pipeInventory = [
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
];
