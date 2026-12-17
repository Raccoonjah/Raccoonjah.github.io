const key = 'polar:pilot:lines';
export const units = ['м', 'т', 'кг', 'шт', 'м²'];
// These are request units, not a price conversion or a promise of supply.
export function requestUnits(unit, sectionId) {
  const options = ['т', 'кг', 'шт'];
  if (sectionId === 'black-pipes' || sectionId === 'black-sections') options.push('м');
  if (sectionId === 'black-mesh') options.push('м²');
  return [unit, ...options.filter(u => u !== unit)];
}
export const memory = {
  comment: '',
  contact: '',
  destination: '',
  consent: false,
  file: null,
  city: '',
  search: '',
  searchPath: '',
  sizes: new Map(),
};
// Free text, address, contact and attachment exist only in this document's JS heap.
export const lines = new Map();
export function loadLines() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '[]');
    if (!Array.isArray(saved)) return;
    lines.clear();
    for (const { id, quantity, unit } of saved) {
      if (typeof id === 'string' && units.includes(unit) && typeof quantity === 'string')
        lines.set(id, { id, quantity, unit });
    }
  } catch {
    /* Storage may be disabled. Internal navigation still shares this document. */
  }
}
loadLines();
export function quantityError(value, unit) {
  if (!value) return '';
  const number = Number(value.replace(',', '.'));
  if (!/^\d+(?:[.,]\d+)?$/.test(value) || !Number.isFinite(number) || number <= 0)
    return 'Укажите объём больше нуля.';
  return unit === 'шт' && !Number.isInteger(number) ? 'Укажите целое число штук.' : '';
}
export function saveLines() {
  try {
    sessionStorage.setItem(key, JSON.stringify([...lines.values()]));
  } catch {
    /* memory only */
  }
}
export function changeLine(id, quantity, unit) {
  if (!id || !units.includes(unit) || quantityError(quantity, unit)) return false;
  lines.set(id, { id, quantity, unit });
  saveLines();
  return true;
}
export function forget(id) {
  lines.delete(id);
  memory.sizes.delete(id);
  saveLines();
}
export const hasPrivateData = () => !!(memory.comment || memory.file || memory.contact || memory.destination || memory.sizes.size);
