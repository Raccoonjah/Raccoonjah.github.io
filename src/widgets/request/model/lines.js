import { products, types, details, photo, decimal } from '@/entities/catalog';
import { lines, changeLine, quantityError } from '@/entities/draft';

export function describe(id) {
  const product = products.find((p) => p.id === id);
  if (product) return { title: product.title, description: details(product), image: photo(product) };
  const type = types.find((t) => t.id === id);
  if (type) return { title: type.title, description: `${type.section.title} · Подобрать исполнение` };
  const [, kind, size, wall] = id.split(':');
  const dimension = size ? (size.includes('x') ? size.replace('x', ' × ') : 'Ø' + size) : '';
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
  const line = lines.get(id);
  input.value = line?.quantity || '';
  unit.value = line?.unit || 'м';
  const update = () => {
    const value = input.value.trim();
    const error = quantityError(value, unit.value);
    input.setCustomValidity(error);
    input.setAttribute('aria-invalid', String(!!error));
    if (hint) hint.hidden = !!value;
    if (lines.has(id) && !error) changeLine(id, value, unit.value);
  };
  input.oninput = update;
  input.onchange = () => {
    update();
    input.reportValidity();
  };
  unit.onchange = () => {
    input.value = '';
    update();
    input.focus();
    document.querySelector('#feedback').textContent = 'Единица изменена. Укажите количество заново.';
  };
  update();
}
