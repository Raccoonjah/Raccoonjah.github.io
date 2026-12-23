import { assortment, kindById, properties } from './assortment.js';
import { profileNumber, sectionAxes } from './ranges/sections.js';

const description = p => p.name.slice(p.title.length).replace(/^ · /, '');

export function sectionCard(p) {
  const { typeId, typeTitle, attrs, facetValues, title } = p;
  const specs = properties(p);
  const size = attrs.profile ? profileNumber(attrs.profile) : facetValues?.size;
  const axes = sectionAxes.get(typeId);
  const fields = kindById.get(typeId).fields;
  const query = new URLSearchParams();
  if (size && axes.every(key => fields.includes(key))) {
    for (const key of axes) query.set(key, facetValues[key] ?? attrs[key]);
  }
  // Compare only within one kind and a complete, confirmed section/profile.
  const others = !size ? [] : assortment(p.sectionId, typeId)
    .filter(other => other.id !== p.id && (attrs.profile ? other.attrs.profile === attrs.profile : other.facetValues.size === size))
    .map(product => {
      const [primary, ...details] = description(product).split(' · ');
      return { product, primary, secondary: details.join(' · ') };
    });
  return {
    title, subtitle: description(p), size, crumb: p.name, specs,
    copy: [title, ...specs.map(([label, value]) => `${label}: ${value}`)].join('\n'),
    parent: 'К списку товаров', query: query.toString(),
    more: query.size ? `Все исполнения · ${size}` : `К виду «${typeTitle}»`,
    columns: ['Исполнение', 'Характеристики'], others,
  };
}
