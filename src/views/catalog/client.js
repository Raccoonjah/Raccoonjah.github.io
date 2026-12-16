import { navigate } from 'astro:transitions/client';
import { types, products, isProfile, plural, cross, decimal, coating as coatingOf } from '@/entities/catalog';
import { memory } from '@/entities/draft';
import { bindPipes } from './pipes.js';

let opened = false,
  focusFilter = '';
function bindMetals(params) {
  const metals = [...document.querySelectorAll('[data-metal-picker] button')];
  const panel = (button) => button.getAttribute('aria-controls');
  function select(button) {
    for (const option of metals) {
      const selected = option === button;
      option.setAttribute('aria-pressed', String(selected));
      document.getElementById(panel(option)).hidden = !selected;
    }
  }
  const initial = params.get('metal') || history.state?.metal;
  const active = metals.find((option) => panel(option) === `assortment-${initial}`);
  if (active) select(active);
  for (const button of metals) {
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      select(button);
      // A manual choice belongs to this history entry, not the next explicit link.
      const url = new URL(location.href);
      url.searchParams.delete('metal');
      const metal = panel(button).slice('assortment-'.length);
      history.replaceState({ ...history.state, metal }, '', url);
    };
  }
}

export function bindCatalog(signal, resume) {
  const params = new URLSearchParams(location.search);
  if (document.querySelector('[data-metal-picker]')) bindMetals(params);
  const pipes = document.querySelector('[data-pipe-view]');
  if (pipes) {
    opened = false;
    focusFilter = '';
    bindPipes(pipes, signal, resume);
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
