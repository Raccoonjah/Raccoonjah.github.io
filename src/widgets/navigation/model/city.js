import { memory } from '@/entities/draft';
import { cities, popularCount } from './cities.js';

const cityKey = 'polar:pilot:city';
const normalize = (text) => text.trim().toLowerCase().replaceAll('ё', 'е').replace(/[-\s]+/g, ' ');

function nearby({ latitude, longitude, accuracy }) {
  // Only suggest a nearby centre for confirmation; never save coordinates.
  if (accuracy > 30000) return;
  const scale = Math.cos(latitude * Math.PI / 180);
  let nearest, limitKm = 30;
  for (const [name, lat, lon] of cities) {
    const distance = Math.hypot(latitude - lat, (longitude - lon) * scale) * 111;
    if (distance < limitKm) {
      nearest = name;
      limitKm = distance;
    }
  }
  return nearest;
}

export function bindCity(closeMenu) {
  const dialog = document.querySelector('#city-panel');
  const search = dialog.querySelector('#city');
  const clear = dialog.querySelector('#clear-city');
  const status = dialog.querySelector('#city-status');
  const locate = dialog.querySelector('#locate');
  const toggle = dialog.querySelector('#all-cities');
  const label = toggle.querySelector('span');
  const expandLabel = label.textContent;
  const choices = [...dialog.querySelectorAll('#cities button')];
  let expanded = false;
  let attempt = 0;
  try {
    const saved = sessionStorage.getItem(cityKey);
    if (cities.some(([name]) => name === saved)) memory.city = saved;
  } catch { /* use document memory */ }

  function updateLabels() {
    document.querySelectorAll('[data-city-label]').forEach((el) => {
      el.textContent = memory.city || 'Выбрать город';
    });
    for (const button of choices) button.setAttribute('aria-pressed', String(button.textContent === memory.city));
  }
  function filter() {
    const term = normalize(search.value);
    let found = false;
    choices.forEach((button, index) => {
      button.hidden = term ? !normalize(button.textContent).includes(term)
        : !expanded && index >= popularCount && button.textContent !== memory.city;
      if (!button.hidden) found = true;
    });
    clear.hidden = !search.value;
    dialog.querySelector('#no-city').hidden = found;
    dialog.querySelector('#city-footer').hidden = !!term;
    toggle.setAttribute('aria-expanded', String(expanded));
    label.textContent = expanded ? 'Показать популярные города' : expandLabel;
  }
  function cancelLocation() {
    attempt++;
    status.textContent = '';
    locate.disabled = false;
  }
  updateLabels();
  document.querySelectorAll('[data-city]').forEach((button) => {
    button.onclick = (event) => {
      closeMenu();
      expanded = false;
      search.value = '';
      filter();
      dialog.showModal();
      dialog.scrollTop = 0;
      if (event.detail === 0) search.focus();
    };
  });
  dialog.querySelector('#close-city').onclick = () => dialog.close();
  dialog.onclose = cancelLocation;
  for (const button of choices) {
    button.onclick = () => {
      memory.city = button.textContent;
      try { sessionStorage.setItem(cityKey, memory.city); } catch { /* memory only */ }
      updateLabels();
      dialog.close();
    };
  }
  toggle.onclick = () => {
    expanded = !expanded;
    filter();
    if (expanded) choices[popularCount]?.focus({ preventScroll: true });
  };
  function searchManually() {
    cancelLocation();
    filter();
  }
  search.oninput = searchManually;
  clear.onclick = () => {
    search.value = '';
    search.focus();
    searchManually();
  };
  dialog.querySelector('#city-form').onsubmit = (event) => {
    event.preventDefault();
    if (normalize(search.value)) choices.find((b) => !b.hidden)?.click();
  };
  locate.onclick = () => {
    const id = ++attempt;
    const finish = (city) => {
      if (attempt !== id || !dialog.open) return;
      locate.disabled = false;
      if (!city) {
        status.textContent = 'Не удалось определить город. Выберите его из списка или введите название.';
        return;
      }
      search.value = city;
      filter();
      status.textContent = 'Ближайший город в списке. Подтвердите выбор или введите другой город.';
      choices.find((b) => !b.hidden)?.focus();
    };
    if (!navigator.geolocation) return finish();
    locate.disabled = true;
    status.textContent = 'Определяем город…';
    navigator.geolocation.getCurrentPosition(({ coords }) => finish(nearby(coords)), () => finish(), { timeout: 8000 });
  };
}
