import {
  assortment, compatible, dependentFields, facets, fits, ranges, searchInventory, sections, productCount, plural, decimal, sizeLabel,
} from '@/entities/catalog';
import { lines, memory } from '@/entities/draft';
import { syncDraftControls } from '@/widgets/request/client';
import { pageNumbers, resultPage } from './model/pages.js';

// Preserve unsent edits only for this history entry. Lines edited in the request win.
const visits = new Map();
let previous;
function bindReturn(rows, input, signal, resume) {
  const index = history.state?.index;
  const saved = resume ? previous : history.state?.resultsVisit && (visits.get(index) ?? history.state.resultEdits);
  history.replaceState({ ...history.state, resultsVisit: true }, '');
  if (saved) {
    input.value = saved.text ?? input.value;
    for (const [id, { quantity, unit }] of saved.edits) {
      const row = rows.get(id);
      if (!row || lines.has(id)) continue;
      row.querySelector('[data-volume]').value = quantity;
      row.querySelector('[data-unit]').value = unit;
    }
  }
  document.addEventListener('astro:before-preparation', () => {
    const edits = new Map();
    for (const [id, row] of rows) {
      if (lines.has(id)) continue;
      const quantity = row.querySelector('[data-volume]').value;
      const unit = row.querySelector('[data-unit]');
      if (quantity || unit.selectedIndex) edits.set(id, { quantity, unit: unit.value });
    }
    previous = { text: input.value, query: new URLSearchParams(location.search).get('q'), edits, y: window.scrollY };
    visits.set(index, previous);
    // Numeric edits survive a reload on the *next* page, too. Never put form
    // data, files or unsubmitted text into the history entry.
    if (history.state?.index === index) {
      const numeric = new Map([...edits].filter(([, { quantity }]) => /^[\d.,]*$/.test(quantity)));
      history.replaceState({ ...history.state, resultEdits: { edits: numeric, y: window.scrollY } }, '');
    }
  }, { signal });
  return saved;
}

function renderPages(nav, result, go) {
  const { first, last, total, page, pages } = result;
  nav.hidden = !total;
  if (!total) return;
  nav.querySelector('#pipe-range').textContent = `${first}–${last} из ${plural(total, 'товара', 'товаров', 'товаров')}`;
  nav.querySelector('[data-pagination]').hidden = pages < 2;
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

function renderFilters(table, fields, values, candidates, typeId) {
  const grid = table.querySelector('#filters');
  const template = table.querySelector('#filter-template').content.firstElementChild;
  grid.style.setProperty('--fields', String(Math.max(1, fields.length - 1)));
  for (const select of grid.querySelectorAll('select')) {
    if (!fields.some(f => f.key === select.dataset.filter)) select.parentElement.remove();
  }
  fields.forEach(({ key, label, options }, i) => {
    // Retain the focused native select across a change of options.
    const wrapper = grid.querySelector(`[data-filter="${key}"]`)?.parentElement ?? template.cloneNode(true);
    const select = wrapper.querySelector('select');
    const value = values[key] || '';
    select.dataset.filter = key;
    select.setAttribute('aria-label', label);
    select.replaceChildren(new Option(key === 'type' ? 'Все виды' : `Все значения: ${label}`, ''));
    const conditions = { ...values };
    for (const name of dependentFields(typeId, key)) delete conditions[name];
    for (const option of options) {
      const child = new Option(option.label, option.value);
      child.disabled = key !== 'type' && option.value !== value && !candidates.some(p =>
        fits(p, { ...conditions, [key]: option.value }));
      select.add(child);
    }
    select.value = value;
    if (value && !select.value) select.add(new Option('Нет такого параметра', value, true, true));
    wrapper.dataset.active = String(!!value);
    const caption = wrapper.querySelector('[data-caption]');
    caption.hidden = !value;
    caption.textContent = label.split(', ')[0];
    wrapper.querySelector('[data-filter-label]').textContent = value ? select.selectedOptions[0].textContent : label;
    if (grid.children[i] !== wrapper) grid.insertBefore(wrapper, grid.children[i] ?? null);
  });
}

function bindDetails(row) {
  const triggers = row.querySelectorAll('[data-detail]');
  const details = row.querySelector('section');
  for (const trigger of triggers) trigger.onclick = () => {
    details.hidden = !details.hidden;
    for (const button of triggers) button.setAttribute('aria-expanded', String(!details.hidden));
    if (!details.hidden) details.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
}

export function bindResults(table, signal, resume) {
  const $ = (selector) => table.querySelector(selector);
  const container = table.closest('[data-current-section]');
  const section = sections.find(s => s.id === container.dataset.currentSection);
  const range = ranges.find(r => r.id === section.id);
  const types = section.groups.flatMap(g => g.types);
  const fixed = table.dataset.fixedType;
  const params = new URLSearchParams(location.search);
  if (range.id === 'black-pipes' && params.has('size')) params.set('legacySize', params.get('size'));
  const search = $('#pipe-query');
  const sort = $('#pipe-sort');
  const limit = $('#pipe-limit');
  const views = [...table.querySelectorAll('[data-view]')];
  const list = $('[data-pipe-results]');
  const rows = new Map([...list.children].map((row) => [row.id, row]));
  rows.forEach(bindDetails);
  let typeId = fixed || types.find(t => t.id === params.get('type'))?.id || '';
  let query = params.get('q')?.trim() ?? '';
  search.value = query;
  const saved = bindReturn(rows, search, signal, resume);
  if (resume && saved?.query) query = saved.query;
  let selected = {};
  for (const { key } of facets(range, typeId, Object.fromEntries(params), true)) {
    const value = params.get(key);
    if (value) selected[key] = value.replace(/^(\d+),(\d+)$/, '$1.$2');
  }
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
    const url = new URL(location.pathname, location.href);
    if (!fixed && typeId) url.searchParams.set('type', typeId);
    for (const [key, value] of Object.entries(selected)) url.searchParams.set(key === 'legacySize' ? 'size' : key, value);
    if (query) url.searchParams.set('q', query);
    if (table.dataset.pipeView === 'photo') url.searchParams.set('view', 'photo');
    if (Number(limit.value) !== range.limit) url.searchParams.set('limit', limit.value);
    if (page > 1) url.searchParams.set('page', String(page));
    if (sort.value) url.searchParams.set('sort', sort.value);
    url.hash = 'table';
    history.replaceState(history.state, '', url);
  }
  function start() {
    $('#pipes-title').focus({ preventScroll: true });
    table.scrollIntoView({ behavior: 'instant' });
  }
  function refresh(requested = 1, initial = false) {
    const all = assortment(range.id, typeId);
    const candidates = searchInventory(all, query);
    const fields = facets(range, typeId, selected, true);
    if (!fixed) fields.unshift({
      key: 'type', label: range.typeLabel, options: types.map(t => ({ value: t.id, label: t.title })),
    });
    renderFilters(table, fields, { ...selected, type: typeId }, candidates, typeId);
    $('[data-sort-label]').textContent = sort.selectedOptions[0].textContent;
    const matches = candidates.filter(p => fits(p, selected));
    if (initial) {
      const target = matches.findIndex(p => p.id === location.hash.slice(1));
      if (target >= 0) requested = 1 + Math.floor(target / Number(limit.value));
    }
    const result = resultPage(matches, sort.value, requested, Number(limit.value));
    page = result.page;
    $('#pipe-count').textContent = productCount(result.total);
    list.hidden = !result.total;
    for (const row of rows.values()) row.hidden = true;
    for (const product of result.rows) {
      const row = rows.get(product.id);
      row.hidden = false;
      list.append(row);
    }
    const need = $('#need');
    need.hidden = !!all.length || !typeId;
    if (!need.hidden) {
      need.querySelector('[data-need-title]').textContent = types.find(t => t.id === typeId).title;
      const add = need.querySelector('[data-add]');
      add.dataset.add = typeId;
      add.dataset.defaultUnit = range.id === 'black-fittings' ? 'шт' : 'м';
      const input = need.querySelector('[data-need-size]');
      input.value = memory.sizes.get(typeId) ?? '';
      input.oninput = () => {
        if (input.value.trim()) memory.sizes.set(typeId, input.value.trim());
        else memory.sizes.delete(typeId);
      };
    }
    $('#no-results').hidden = !!result.total || !need.hidden;
    if (range.id === 'black-pipes') {
      const { legacySize, nominal, diameter, width, height, wall } = selected;
      const size = legacySize || (width && height && `${width}x${height}`) || (nominal && `du${nominal}`) || diameter || '';
      const help = $('#pipe-help');
      help.hidden = !need.hidden || (!size && !wall && !!result.total) || fields.some(f => selected[f.key] && !f.options.some(o => o.value === selected[f.key]));
      if (!help.hidden) {
        const measure = size ? sizeLabel(size) + (wall ? ' × ' + decimal(wall) : '') : wall ? 'стенка ' + decimal(wall) : '';
        $('#fit').dataset.add = `fit:pipes:${size}:${wall ?? ''}`;
        $('#fit').dataset.original = measure ? 'Добавить размер в заявку' : 'Попросить подобрать';
        $('#fit-help').textContent = measure ? `Нужен только размер ${measure} мм? Менеджер поможет выбрать марку и покрытие.` : 'Опишите в комментарии к заявке, какая труба вам нужна.';
      }
    }
    syncDraftControls();
    renderPages($('#pipe-pages'), result, go);
    if (!initial) updateAddress();
  }
  function go(n) {
    refresh(n);
    start();
  }
  $('#filters').onchange = ({ target }) => {
    const key = target.dataset.filter;
    if (key === 'type') {
      typeId = target.value;
      delete selected.legacySize;
      selected = compatible(range, typeId, selected);
      if (query && !searchInventory(assortment(range.id, typeId), query).some(p => fits(p, selected))) {
        query = search.value = '';
      }
    } else {
      for (const field of dependentFields(typeId, key)) delete selected[field];
      if (target.value) selected[key] = target.value;
      else delete selected[key];
    }
    refresh();
  };
  sort.value = params.get('sort') || '';
  if (!sort.value) sort.selectedIndex = 0;
  sort.onchange = () => refresh();
  limit.value = params.get('limit') || String(range.limit);
  if (!limit.value) limit.value = String(range.limit);
  limit.onchange = () => go(1);
  $('#pipe-search').onsubmit = (event) => {
    event.preventDefault();
    query = search.value.trim();
    refresh();
  };
  for (const reset of table.querySelectorAll('[data-reset]')) {
    reset.onclick = () => {
      search.value = query = '';
      selected = {};
      typeId = fixed || '';
      refresh();
      if (reset.closest('#no-results')) start();
    };
  }
  setView(params.get('view') === 'photo' ? 'photo' : 'list');
  for (const button of views) button.onclick = () => {
    if (button.dataset.view === table.dataset.pipeView) return;
    setView(button.dataset.view);
    updateAddress();
  };
  const menu = container.querySelector('[data-type-menu]');
  if (menu) {
    const toggle = menu.querySelector('button');
    toggle.onclick = () => {
      menu.dataset.open = String(menu.dataset.open !== 'true');
      toggle.setAttribute('aria-expanded', menu.dataset.open);
    };
    container.querySelector('a[href="#table"]').onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      updateAddress();
      start();
    };
  }
  refresh(page, !resume);
  document.querySelector('#query').value = memory.searchPath === location.pathname + location.search ? memory.search : '';
  if (saved) scrollTo({ top: saved.y, behavior: 'instant' });
  else if (['#need', '#table'].includes(location.hash)) table.scrollIntoView({ behavior: 'instant' });
  else rows.get(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant', block: 'center' });
}
