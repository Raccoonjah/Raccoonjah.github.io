import { cross, decimal, matchProducts, pipeProducts, pipeTypes, plural, productCount, sizeLabel } from '@/entities/catalog';
import { lines, memory } from '@/entities/draft';
import { syncDraftControls } from '@/widgets/request/client';
import { defaultSize, pageNumbers, pipePage } from './model/pipePages.js';

// Keep free text and unsubmitted edits in this document only. A fresh visit must
// not inherit a previous search. The request itself always wins on return.
const visits = new Map();
let previous;

function bindReturn(rows, input, signal, resume) {
  const index = history.state?.index;
  const saved = resume ? previous : history.state?.pipeVisit && visits.get(index);
  history.replaceState({ ...history.state, pipeVisit: true }, '');
  if (saved) {
    input.value = saved.text;
    for (const [id, { quantity, unit }] of saved.edits) {
      const row = rows.get(id);
      if (!row || lines.has(id)) continue;
      row.querySelector('[data-volume]').value = quantity;
      row.querySelector('[data-unit]').value = unit;
    }
  }
  const visit = { query: saved?.query ?? '' };
  document.addEventListener('astro:before-preparation', () => {
    const edits = new Map();
    for (const [id, row] of rows) {
      if (lines.has(id)) continue;
      const quantity = row.querySelector('[data-volume]').value;
      const unit = row.querySelector('[data-unit]').value;
      if (quantity || unit !== 'м') edits.set(id, { quantity, unit });
    }
    previous = { query: visit.query, text: input.value, edits, y: window.scrollY };
    visits.set(index, previous);
  }, { signal });
  return { visit, saved };
}

function renderPages(table, result, go) {
  const nav = table.querySelector('#pipe-pages');
  nav.hidden = !result.total;
  if (nav.hidden) return;
  const { first, last, total, page, pages } = result;
  const ofTotal = plural(total, 'товара', 'товаров', 'товаров');
  nav.querySelector('#pipe-range').textContent = `${first}–${last} из ${ofTotal}`;
  const prev = nav.querySelector('[data-prev]');
  const next = nav.querySelector('[data-next]');
  prev.disabled = page === 1;
  next.disabled = page === pages;
  prev.onclick = () => go(page - 1);
  next.onclick = () => go(page + 1);
  const template = nav.querySelector('#pipe-page').content.firstElementChild;
  const buttons = pageNumbers(page, pages).map((n) => {
    if (!n) return '…';
    const button = template.cloneNode();
    button.textContent = String(n);
    button.setAttribute('aria-label', `Страница ${n}`);
    if (n === page) button.setAttribute('aria-current', 'page');
    button.onclick = () => go(n);
    return button;
  });
  nav.querySelector('#pipe-numbers').replaceChildren(...buttons);
}

function showHelp(table, fields, total, valid) {
  const { type, size, wall } = fields;
  const missing = pipeTypes.find((t) => t.id === type && !pipeProducts.some((p) => p.typeId === type));
  const need = table.querySelector('#need');
  need.hidden = !missing;
  if (missing) {
    need.querySelector('[data-need-title]').textContent = missing.title;
    need.querySelector('[data-add]').dataset.add = type;
  }
  table.querySelector('#no-results').hidden = !!total || !!missing;
  const help = table.querySelector('#pipe-help');
  help.hidden = !valid || (!size && !wall && (!!total || !!missing));
  if (!help.hidden) {
    const measure = size ? sizeLabel(size) + (wall ? ' × ' + decimal(wall) : '') : wall ? 'стенка ' + decimal(wall) : '';
    const fit = help.querySelector('#fit');
    fit.dataset.add = `fit:pipes:${size}:${wall}`;
    fit.dataset.original = measure ? 'Добавить размер в заявку' : 'Попросить подобрать';
    help.querySelector('#fit-help').textContent = measure
      ? `Нужен только размер ${measure} мм? Менеджер поможет выбрать марку и покрытие.`
      : 'Опишите в комментарии к заявке, какая труба вам нужна.';
  }
  syncDraftControls();
}

export function bindPipes(table, signal, resume) {
  const $ = (selector) => table.querySelector(selector);
  const params = new URLSearchParams(location.search);
  const search = $('#pipe-query');
  const sort = $('#pipe-sort');
  const limit = $('#pipe-limit');
  const filters = [...table.querySelectorAll('[data-filter]')];
  const views = [...table.querySelectorAll('[data-view]')];
  const list = $('[data-pipe-results]');
  const rows = new Map([...list.children].map((row) => [row.id, row]));
  const { visit, saved } = bindReturn(rows, search, signal, resume);
  let page = Number(params.get('page')) || 1;
  const prompt = search.placeholder;
  const narrow = matchMedia('(width <= 440px)');
  const updatePrompt = () => { search.placeholder = narrow.matches ? 'Название, размер или ГОСТ' : prompt; };
  updatePrompt();
  narrow.addEventListener('change', updatePrompt, { signal });

  function setView(view) {
    table.dataset.pipeView = view;
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  function updateAddress() {
    const url = new URL(location.href);
    function set(key, value) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    for (const field of filters) set(field.dataset.filter, field.value);
    set('view', table.dataset.pipeView === 'photo' && 'photo');
    set('limit', Number(limit.value) !== defaultSize && limit.value);
    set('page', page > 1 && page);
    set('sort', sort.value);
    url.hash = 'table';
    history.replaceState(history.state, '', url);
  }
  function start() {
    $('#pipes-title').focus({ preventScroll: true });
    table.scrollIntoView({ behavior: 'instant' });
  }
  function refresh(requested = 1, initial = false) {
    const fields = {};
    for (const filter of filters) {
      fields[filter.dataset.filter] = filter.value;
      filter.parentElement.querySelector('[data-filter-label]').textContent = filter.value
        ? filter.selectedOptions[0].textContent : filter.getAttribute('aria-label');
    }
    $('[data-sort-label]').textContent = sort.selectedOptions[0].textContent;
    const { type, size, wall, grade, standard } = fields;
    const candidates = visit.query ? matchProducts(pipeProducts, visit.query, { standardNumber: true }) : pipeProducts;
    const matches = candidates.filter((p) =>
      (!type || type === p.typeId) && (!size || size === cross(p)) &&
      (!wall || Number(wall) === p.wallMm) && (!grade || grade === p.grade) && (!standard || standard === p.standard),
    );
    const result = pipePage(matches, sort.value, requested, Number(limit.value));
    page = result.page;
    $('#pipe-count').textContent = productCount(result.total);
    list.hidden = !result.total;
    for (const row of rows.values()) row.hidden = true;
    for (const product of result.rows) {
      const row = rows.get(product.id);
      row.hidden = false;
      list.append(row);
    }
    showHelp(table, fields, result.total, !filters.some((f) => f.selectedOptions[0]?.disabled));
    renderPages(table, result, go);
    if (!initial) updateAddress();
  }
  function go(n) {
    refresh(n);
    start();
  }
  for (const filter of filters) {
    const value = (params.get(filter.dataset.filter) || '').replace(/^(\d+),(\d+)$/, '$1.$2');
    filter.value = value;
    if (value && filter.value !== value) {
      const unknown = new Option('Нет такого параметра', value, true, true);
      unknown.disabled = true;
      filter.add(unknown);
    }
    filter.onchange = () => refresh();
  }
  sort.value = params.get('sort') || '';
  if (!sort.value) sort.selectedIndex = 0;
  sort.onchange = () => refresh();
  limit.value = params.get('limit') || String(defaultSize);
  if (!limit.value) limit.value = String(defaultSize);
  limit.onchange = () => go(1);
  $('#pipe-search').onsubmit = (event) => {
    event.preventDefault();
    visit.query = search.value.trim();
    refresh();
  };
  for (const reset of table.querySelectorAll('[data-reset]')) {
    reset.onclick = () => {
      search.value = visit.query = '';
      for (const field of filters) field.value = '';
      refresh();
      if (reset.closest('#no-results')) start();
    };
  }
  setView(params.get('view') === 'photo' ? 'photo' : 'list');
  for (const button of views) {
    button.onclick = () => {
      if (button.dataset.view === table.dataset.pipeView) return;
      setView(button.dataset.view);
      updateAddress();
    };
  }
  const container = table.closest('[data-current-section]');
  for (const link of container.querySelectorAll('a[href="#table"], a[href*="?type="]')) {
    link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const type = new URL(link.href).searchParams.get('type');
      if (type) {
        $('[data-filter="type"]').value = type;
        refresh();
      } else updateAddress();
      start();
    };
  }
  refresh(page, true);
  const size = $('[data-filter="size"]').value;
  const wall = $('[data-filter="wall"]').value;
  document.querySelector('#query').value = (memory.searchPath === location.pathname + location.search && memory.search) ||
    (size ? `труба ${size.replace('x', 'х')}${wall ? 'х' + decimal(wall) : ''}` : '');
  if (saved) scrollTo({ top: saved.y, behavior: 'instant' });
  else if (['#need', '#table'].includes(location.hash)) table.scrollIntoView({ behavior: 'instant' });
  else rows.get(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant', block: 'center' });
}
