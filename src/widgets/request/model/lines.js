import { inventory, types, photo, decimal, sizeLabel, properties } from '@/entities/catalog';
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
  const inlineError = row.querySelector('[data-volume-error]');
  const line = lines.get(id);
  if (row.hasAttribute('data-line')) {
    const product = inventory.find(p => p.id === id);
    if (product) unit.replaceChildren(...requestUnits(product.unit, product.sectionId).map(u => new Option(u, u)));
  }
  input.value = line?.quantity ?? (inlineError ? input.value : '');
  unit.value = line?.unit ?? (inlineError ? unit.value : 'м');
  const update = () => {
    const value = input.value.trim();
    const error = quantityError(value, unit.value);
    input.setCustomValidity(error);
    input.setAttribute('aria-invalid', String(!!error));
    if (inlineError) inlineError.textContent = error;
    if (hint) hint.hidden = !!value;
    if (lines.has(id) && !error) changeLine(id, value, unit.value);
  };
  input.oninput = update;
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
    input.focus();
    document.querySelector('#feedback').textContent = 'Единица изменена. Укажите количество заново.';
  };
  update();
}
