import { assortment, fieldValue, properties } from './assortment.js';
import { mm } from './ranges/shared.js';

const join = (...parts) => parts.flat().filter(Boolean).join(' · ');

export function sheetCard(p) {
  const { attrs: a, title, name, typeTitle } = p;
  const size = join(a.pvl && `ПВЛ ${a.pvl}`, mm(...p.dimensions));
  const subtitle = name.slice(title.length).replace(/^ · /, '');
  const key = a.pvl ? 'pvl' : a.deck ? 'deck' : 'thickness';
  const measure = fieldValue(key, a[key], p.typeId);
  const more = `Все ${typeTitle.toLowerCase()} ${key === 'pvl' ? 'ПВЛ ' : ''}${measure}`;
  const columns = a.ral ? ['Цвет', 'Покрытие'] : ['Марка стали',
    a.pattern ? 'Рифление' : a.pvl ? 'Исполнение' : a.coating || p.typeId === 'black-sheets-05' ? 'Покрытие и стандарт' : 'ГОСТ / ТУ'];
  // Unknown dimensions aren't evidence that two executions have the same cut.
  const others = a.length == null ? [] : assortment(p.sectionId, p.typeId)
    .filter(other => other.id !== p.id && ['pvl', 'deck', 'thickness', 'width', 'length'].every(k => a[k] === other.attrs[k]))
    .map(product => {
      const { grade, ral, standard, coating, pattern, variant } = product.attrs;
      return { product, primary: grade ?? ral, secondary: join(pattern, variant, coating, standard) };
    });
  return {
    title, subtitle, size, crumb: join(size, a.deck, subtitle), copy: name, specs: properties(p),
    parent: 'К списку товаров', query: new URLSearchParams({ [key]: String(a[key]) }).toString(),
    more, columns, others,
  };
}
