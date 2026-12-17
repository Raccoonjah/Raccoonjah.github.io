import { item, mm, section, size } from './shared.js';

export const mesh = section('mesh', 'Все сетки', 'Вид сетки', 'cell wire coating supply', [
  ['chain-link', 'cell wire coating roll'],
  ['coated-chain-link', 'cell pvc color roll'],
  ['masonry', 'cell wire supply panel roll'],
  ['woven', 'cell wire coating'],
]);

function net(id, kind, title, side, diameter, attrs, unit, price) {
  const dims = [side, side, diameter];
  const wire = kind === 2 ? { pvc: diameter } : { wire: diameter };
  const supply = attrs.panel ? 'Карта' : attrs.roll ? 'Рулон' : null;
  const pack = attrs.panel ?? attrs.roll;
  const suffix = attrs.panel ? 'карта' : kind === 3 && attrs.roll ? 'рулон' : '';
  const label = `${title} ${mm(...dims)}${suffix ? ` · ${suffix} ${size(...pack)} м` : ''}`;
  return {
    ...item(mesh, id, kind, label, unit, {
      cell: size(side, side), ...wire, ...attrs, roll: attrs.roll && size(...attrs.roll),
      panel: attrs.panel && size(...attrs.panel), supply,
    }, dims, price),
    otherSizes: pack ? [pack] : [],
  };
}

// 02.6 distinguishes bare wire diameter from the diameter including PVC.
export const meshProducts = [
  net('N01', 1, 'Сетка рабица', 50, 1.8, { coating: 'Без покрытия' }, 'м²', 145),
  net('N02', 1, 'Сетка рабица оцинкованная', 50, 2, { coating: 'Цинк', roll: [1.5, 10] }, 'м²', 178),
  net('N03', 2, 'Рабица с полимерным покрытием', 40, 2.5, { coating: 'Полимер', roll: [1.5, 10] }, 'м²'),
  net('N04', 3, 'Сетка кладочная', 100, 4, { coating: 'Без покрытия', panel: [1, 2] }, 'шт'),
  net('N05', 4, 'Сетка тканая оцинкованная', 5, 0.7, { coating: 'Цинк' }, 'м²', 265),
  net('N06', 2, 'Рабица с полимерным покрытием', 25, 2.8, { coating: 'Полимер', color: 'Зелёная', roll: [1.5, 10] }, 'м²'),
  net('N07', 3, 'Сетка кладочная', 50, 3, { panel: [2, 3] }, 'шт'),
  net('N08', 3, 'Сетка кладочная в рулоне', 50, 1.6, { roll: [0.3, 50] }, 'м²'),
  net('N09', 4, 'Сетка тканая', 0.5, 0.25, { standard: 'ГОСТ 3826' }, 'м²'),
  net('N10', 3, 'Сетка кладочная оцинкованная', 50, 1.6, { roll: [0.15, 25], coating: 'Цинк' }, 'м²'),
  net('N11', 3, 'Сетка кладочная оцинкованная', 50, 1.6, { roll: [0.25, 25], coating: 'Цинк' }, 'м²'),
];
