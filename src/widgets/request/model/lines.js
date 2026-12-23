import { inventory, ranges, types, sections, productSections, conditionText, photo, decimal, sizeLabel, properties } from '@/entities/catalog';
import { lines, changeLine, memory, quantityError, requestUnits } from '@/entities/draft';

export function describe(id) {
  const product = inventory.find((p) => p.id === id);
  if (product) return {
    title: product.name,
    description: properties(product).map(([key, value]) => `${key}: ${value}`).join(' · '),
    image: photo(product),
  };
  const type = types.find((t) => t.id === id);
  if (type) return { title: type.title, description: `${type.section.title} · ${memory.sizes.get(id) || 'Подобрать исполнение'}` };
  if (id.startsWith('pick:')) {
    const [, scope, encoded] = id.split(':');
    const kind = types.find(t => t.id === scope);
    const section = kind?.section ?? sections.find(s => s.id === scope);
    const range = ranges.find(r => r.id === section?.id);
    const params = new URLSearchParams(encoded);
    const conditions = [...new Set(params.keys())].map(key =>
      key === 'q' ? `Размер: ${params.get(key)}` : conditionText(range, kind?.id, key, params.getAll(key)));
    if (memory.sizes.has(id)) conditions.push(memory.sizes.get(id));
    return { title: `Подбор: ${kind?.title ?? section?.title ?? 'металлопрокат'}`,
      description: conditions.join(' · ') || 'Уточнить параметры' };
  }
  const [, kind, size, wall] = id.split(':');
  const dimension = size ? sizeLabel(size) : '';
  const measure = dimension + (wall ? (size ? ' × ' : 'Стенка ') + decimal(wall) : '');
  return {
    title: kind === 'profile' ? 'Профильные трубы' : 'Трубный прокат',
    description: (measure ? measure + ' мм · ' : '') + 'Подобрать марку и покрытие',
  };
}
export function amount(line) {
  return line.quantity ? `${decimal(line.quantity)} ${line.unit}` : 'Уточнить количество';
}
export function compose() {
  return Array.from(lines.values(), (line) => {
    const { title, description } = describe(line.id);
    return `${title} · ${description} — ${amount(line)}`;
  });
}
export function bindQuantity(row, id) {
  const input = row.querySelector('[data-volume]'),
    unit = row.querySelector('[data-unit]');
  const hint = row.querySelector('[data-unspecified]');
  const save = row.querySelector('[data-save-line]');
  const inlineError = row.querySelector('[data-volume-error]');
  const line = lines.get(id);
  const product = row.hasAttribute('data-line') ? inventory.find(p => p.id === id) : null;
  const pipeSize = id.startsWith('pick:black-pipes:') || id.startsWith('pick:black-pipes-');
  const sectionId = product?.sectionId ?? row.closest('[data-current-section]')?.dataset.currentSection;
  const auto = !!line && (pipeSize || productSections.some(s => s.id === sectionId));
  if (row.hasAttribute('data-line') && (product || pipeSize)) {
    const options = requestUnits(product?.unit ?? 'м', product?.sectionId ?? 'black-pipes');
    unit.replaceChildren(...options.map(u => new Option(u, u)));
  }
  if (!line && input.hasAttribute('data-autosave')) {
    input.value = '';
    unit.selectedIndex = 0;
  }
  if (!row.hasAttribute('data-pending-edit')) {
    input.value = line?.quantity ?? (inlineError ? input.value : '');
    unit.value = line?.unit ?? (inlineError ? unit.value : 'м');
  }
  row.removeAttribute('data-pending-edit');
  const update = (commit = false) => {
    const current = lines.get(id);
    const value = input.value.trim();
    const error = auto && current?.quantity && !value ? 'Укажите объём больше нуля.' : quantityError(value, unit.value);
    const message = error && auto && current?.quantity ? `${error} Сохранено ${amount(current)}.` : error;
    input.setCustomValidity(message);
    input.setAttribute('aria-invalid', String(!!error));
    if (inlineError) inlineError.textContent = message;
    if (hint && auto) {
      hint.textContent = message || 'Количество уточнить';
      hint.dataset.error = String(!!error);
      hint.hidden = !!value && !error;
    } else if (hint) hint.hidden = !!value;
    const dirty = !!current && (value !== current.quantity || unit.value !== current.unit);
    if (auto) {
      if (commit && dirty && !error && changeLine(id, value, unit.value)) {
        document.querySelector('#feedback').textContent = 'Количество сохранено.';
      }
      return;
    }
    if (inlineError) {
      const add = row.querySelector('[data-add]');
      add.dataset.editing = String(dirty);
      if (current) (add.querySelector('span') ?? add).textContent = dirty ? 'Сохранить' : 'В заявке';
    } else if (dirty && !error) changeLine(id, value, unit.value);
  };
  if (auto) {
    // Commit the pair atomically. Intermediate keystrokes (e.g. “1,”) and
    // incompatible units must never replace the last valid quantity.
    input.dataset.autosave = '';
    input.oninput = () => update();
    input.onchange = null;
    input.onblur = unit.onchange = () => update(true);
    input.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      update(true);
      input.reportValidity();
    };
    update();
    return;
  }
  // The size control can be rebound from an existing pick to a new one.
  input.removeAttribute('data-autosave');
  input.onblur = input.onkeydown = null;
  input.oninput = () => {
    update();
    if (save) save.hidden = false;
  };
  if (save) save.onclick = () => {
    if (!input.reportValidity()) return;
    update();
    save.hidden = true;
    input.focus({ preventScroll: true });
    document.querySelector('#feedback').textContent = 'Количество сохранено.';
  };
  input.onchange = () => {
    update();
    if (!inlineError) input.reportValidity();
  };
  unit.onchange = () => {
    if (inlineError) {
      update();
      return;
    }
    input.value = '';
    update();
    if (save) save.hidden = false;
    input.focus();
    document.querySelector('#feedback').textContent = 'Единица изменена. Укажите количество заново.';
  };
  update();
}
