// Row numbers correspond to the numbered filter diagrams and stable IDs in tree.json.
export function section(slug, title, typeLabel, common, rows, options = {}) {
  const id = `black-${slug}`;
  const kinds = rows.map(([path, fields], i) => ({
    id: `${id}-${String(i + 1).padStart(2, '0')}`, path, fields: fields ? fields.split(' ') : [],
  }));
  return { id, title, typeLabel, fields: common.split(' '), kinds, limit: 5, jump: 'Ко всем товарам', ...options };
}

export const decimal = (value) => String(value).replace(/(\d)\.(?=\d)/g, '$1,');
export const size = (...parts) => parts.map(decimal).join(' × ');
export const mm = (...parts) => `${size(...parts)} мм`;

// Keep the row, request, search index and sorting based on the same SKU.
export function item(range, id, number, title, unit, attributes, dimensions = [], price, priceUnit = unit) {
  const typeId = range.kinds[number - 1].id;
  const attrs = Object.fromEntries(Object.entries(attributes).filter(([, v]) => v != null && v !== ''));
  const { pattern, grade, variant, standard, ral } = attrs;
  const name = [title, pattern, grade, variant, standard, ral].flat().filter(Boolean).join(' · ');
  return { id, typeId, sectionId: range.id, name, title, unit, attrs, dimensions, price, priceUnit,
    image: `black/${typeId}.png` };
}
