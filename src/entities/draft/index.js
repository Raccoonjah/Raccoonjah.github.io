const legacyKey = 'polar:pilot:lines';
const prefix = 'polar:pilot:line:';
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

// Each ID has its own storage slot: concurrent additions in different tabs
// cannot replace the whole request with an older snapshot.
function valid({ id, quantity, unit }) {
  return typeof id === 'string' && !!id && units.includes(unit) && typeof quantity === 'string' && !quantityError(quantity, unit);
}
function migrate() {
  const saved = JSON.parse(sessionStorage.getItem(legacyKey) || '[]');
  if (!Array.isArray(saved)) return;
  for (const [created, line] of saved.entries()) {
    if (!line || !valid(line)) continue;
    const { id, quantity, unit } = line;
    if (localStorage.getItem(prefix + id) === null) {
      localStorage.setItem(prefix + id, JSON.stringify({ quantity, unit, created, legacy: true }));
    }
  }
  sessionStorage.removeItem(legacyKey);
}
function read(id) {
  const raw = localStorage.getItem(prefix + id);
  try { return JSON.parse(raw || 'null'); }
  catch { return null; }
}
export function loadLines() {
  const changed = new Set();
  try {
    const next = [];
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      const record = read(id);
      if (record && valid({ ...record, id })) next.push({ ...record, id });
    }
    next.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    const old = new Map(lines);
    lines.clear();
    for (const { id, quantity, unit } of next) {
      const prior = old.get(id);
      if (prior?.quantity !== quantity || prior?.unit !== unit) changed.add(id);
      lines.set(id, { id, quantity, unit });
      old.delete(id);
    }
    for (const id of old.keys()) {
      memory.sizes.delete(id);
      changed.add(id);
    }
  } catch { /* Storage disabled: keep this document's request. */ }
  return changed;
}
if (typeof window !== 'undefined') {
  try { migrate(); } catch { /* Session storage may be unavailable. */ }
  loadLines();
}
export function watchLines(update, signal) {
  const refresh = () => {
    const changed = loadLines();
    if (changed.size) update(changed);
  };
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(prefix)) refresh();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  }, { signal });
}
export function quantityError(value, unit) {
  if (!value) return '';
  const number = Number(value.replace(',', '.'));
  if (!/^\d+(?:[.,]\d+)?$/.test(value) || !Number.isFinite(number) || number <= 0)
    return 'Укажите объём больше нуля.';
  return unit === 'шт' && !Number.isInteger(number) ? 'Укажите целое число штук.' : '';
}
export function changeLine(id, quantity, unit) {
  if (!valid({ id, quantity, unit })) return false;
  const prior = lines.get(id);
  if (prior?.quantity === quantity && prior.unit === unit) return true;
  try {
    const stored = read(id);
    // A blur/pagehide may precede delivery of a remote edit or deletion.
    if (stored?.quantity !== prior?.quantity || stored?.unit !== prior?.unit) return false;
    const created = stored?.created ?? Date.now();
    const legacy = stored?.legacy || localStorage.getItem(prefix + id) === '';
    localStorage.setItem(prefix + id, JSON.stringify({ quantity, unit, created, legacy }));
  } catch { /* memory only */ }
  lines.set(id, { id, quantity, unit });
  return true;
}
export function forget(id) {
  lines.delete(id);
  memory.sizes.delete(id);
  try {
    // An older tab may still hold a pre-migration copy. Do not import it again.
    if (read(id)?.legacy || localStorage.getItem(prefix + id) === '') localStorage.setItem(prefix + id, '');
    else localStorage.removeItem(prefix + id);
  } catch { /* memory only */ }
}
export const hasPrivateData = () => !!(memory.comment || memory.file || memory.contact || memory.destination || memory.sizes.size);
