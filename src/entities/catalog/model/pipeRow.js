import { fieldValue } from './assortment.js';

// The four comparison columns belong to the kind, not to the first four
// populated attributes of an individual execution.
export function pipeRow(p) {
  const a = p.attrs;
  const value = key => a[key] == null ? null : fieldValue(key, a[key], p.typeId);
  const title = p.title.split(' · ', 1)[0];
  if (a.dn) return {
    title,
    fields: [
      ['Номинальный диаметр', value('dn')], ['Внутреннее покрытие', a.lining],
      ['Марка чугуна', a.iron], ['Длина', a.lengthText],
    ],
  };

  // Galvanized pipes have both nominal and outside diameters. Keep the
  // scale visible in the value instead of treating the numbers as equivalent.
  const size = a.pipeKind ? ['Диаметр', a.nominal ? value('nominal') : `Ø${value('diameter')}`]
    : a.cross ? ['Сечение', a.cross]
    : a.nominal ? ['Условный проход', value('nominal')]
    : a.conditional ? ['Условный диаметр', value('conditional')]
    : ['Наружный диаметр', value('diameter')];
  const quality = a.conditional ? ['Группа прочности', a.strength] : ['Марка стали', a.grade];
  // Surface the tubing thread/lubricant alongside its execution. Other
  // shorthand (e.g. МР on ВГП) belongs in the full specifications, not the title.
  const note = [a.pipeKind, a.variant && `Исполнение: ${a.variant}`, a.lengthText && `Длина: ${a.lengthText}`,
    a.conditional && a.features, a.coating, a.resistance?.length === 1 && a.resistance[0]].filter(Boolean).join(' · ');
  return { title, fields: [size, ['Толщина стенки', value('wall')], quality, ['Стандарт', value('standard')]], note };
}
