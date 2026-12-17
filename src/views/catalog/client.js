import { navigate } from 'astro:transitions/client';
import { types, products, isProfile, plural, cross, decimal, coating as coatingOf } from '@/entities/catalog';
import { memory } from '@/entities/draft';
import { bindResults } from './results.js';

let opened = false,
  focusFilter = '';
function bindMetals({ metal, onMetalChange }) {
  const buttons = document.querySelectorAll('[data-metal-picker] [data-metal]');
  function select(id) {
    for (const button of buttons) {
      const selected = button.dataset.metal === id;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  select(metal);
  for (const button of buttons) {
    button.onclick = () => {
      const id = button.dataset.metal;
      const url = new URL(location.href);
      if (url.searchParams.get('metal') === id) return;
      // Update this entry in place: Back should leave the overview, not cycle tabs.
      url.searchParams.set('metal', id);
      history.replaceState(history.state, '', url);
      select(id);
      onMetalChange(id);
    };
  }
}

export function bindCatalog(signal, resume, selection) {
  const params = new URLSearchParams(location.search);
  if (document.querySelector('[data-metal-picker]')) bindMetals(selection);
  const results = document.querySelector('[data-pipe-view]');
  if (results) {
    opened = false;
    focusFilter = '';
    bindResults(results, signal, resume);
    return;
  }
  const section = document.querySelector('[data-current-section]');
  const type = types.find(
    (t) => t.id === params.get('type') && t.section.id === section?.dataset.currentSection,
  );
  const need = document.querySelector('#need');
  if (need && type && !products.some((p) => p.typeId === type.id)) {
    need.hidden = false;
    need.querySelector('[data-need-title]').textContent = type.title;
    need.querySelector('[data-add]').dataset.add = type.id;
    if (location.hash === '#need') need.scrollIntoView({ behavior: 'instant' });
  }
  const table = document.querySelector('[data-selection]');
  if (!table) {
    opened = false;
    focusFilter = '';
    return;
  }
  if (!focusFilter) opened = false;
  const isProfiles = table.dataset.selection === 'profile';
  const filters = Array.from(document.querySelectorAll('[data-filter]'));
  const fields = {};
  const more = document.querySelector('#more-filters');
  function toggle() {
    document.querySelector('#filters').dataset.open = String(opened);
    more.setAttribute('aria-expanded', String(opened));
    more.textContent = opened ? 'Скрыть фильтры' : 'Все фильтры';
  }
  more.onclick = () => {
    opened = !opened;
    toggle();
  };
  function change(reset = false) {
    const next = new URL(location.href);
    next.search = '';
    next.hash = isProfiles ? '' : 'table';
    if (!reset) for (const el of filters) if (el.value) next.searchParams.set(el.dataset.filter, el.value);
    memory.search = '';
    navigate(next.href);
  }
  for (const [index, el] of filters.entries()) {
    const name = el.dataset.filter;
    const value = (params.get(name) || '').replace(/^(\d+),(\d+)$/, '$1.$2');
    el.value = value;
    if (el.value !== value && value && !(name === 'type' && need && !need.hidden))
      el.add(new Option('Нет такого параметра', value, true, true));
    fields[name] = el.value;
    el.dataset.active = String(!!el.value);
    if (index >= 2 && el.value) opened = true;
    el.onchange = () => {
      focusFilter = name;
      change();
    };
  }
  toggle();
  if (focusFilter) {
    document.querySelector(`[data-filter="${focusFilter}"]`)?.focus({ preventScroll: true });
    focusFilter = '';
  }
  document.querySelectorAll('[data-reset]').forEach(
    (b) =>
      (b.onclick = () => {
        opened = false;
        change(true);
      }),
  );
  const { size, wall, grade, coating, standard } = fields;
  let count = 0;
  for (const p of products) {
    if (isProfiles && !isProfile(p)) continue;
    const show =
      (!size || size === cross(p)) &&
      (!wall || Number(wall) === p.wallMm) &&
      (!grade || p.grade === grade) &&
      (!standard || p.standard === standard) &&
      (!fields.type || fields.type === p.typeId) &&
      (!coating || coating === coatingOf(p));
    document.getElementById(p.id).hidden = !show;
    if (show) count++;
  }
  const measure = size
    ? (size.includes('x') ? size.replace('x', ' × ') : 'Ø' + size) +
      (wall ? ' × ' + decimal(wall) : '') +
      ' мм'
    : wall
      ? `стенка ${decimal(wall)} мм`
      : '';
  document.querySelector('#size-prefix').hidden = !measure;
  document.querySelector('#measure').textContent = measure || 'Все исполнения';
  document.querySelector('#variants').textContent =
    plural(count, 'вариант', 'варианта', 'вариантов') + ' · демо';
  document.querySelector('#no-results').hidden = !!count;
  document.querySelector('#fit-help').textContent =
    `Добавьте ${measure ? 'в заявку только размер ' + measure : 'запрос на подбор'}. `;
  document.querySelector('#fit-mobile').textContent = measure
    ? 'Добавьте только размер. '
    : 'Оставьте запрос на подбор. ';
  const fit = document.querySelector('#fit');
  fit.textContent = measure ? 'Добавить размер в заявку' : 'Попросить подобрать';
  fit.dataset.add = `fit:${isProfiles ? 'profile' : 'pipes'}:${size}:${wall}`;
  fit.disabled = filters.some((el) => el.selectedOptions[0]?.textContent === 'Нет такого параметра');
  const input = document.querySelector('#query');
  input.value =
    (memory.searchPath === location.pathname + location.search && memory.search) ||
    (size ? `труба ${size.replace('x', 'х')}${wall ? 'х' + decimal(wall) : ''}` : '');
  const id = location.hash.slice(1);
  if (products.some((p) => p.id === id))
    document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'center' });
}
