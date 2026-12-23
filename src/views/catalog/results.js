import {
  selection, kindOptions, switchSelection, readConditions, dependentFields, ranges, sections, productCount, plural,
  conditionText, fieldLabel, fieldValue, pickRequest, searchInventory, assortment, productById, productPath,
} from '@/entities/catalog';
import { lines, memory } from '@/entities/draft';
import { syncDraftControls } from '@/widgets/request/client';
import { pageNumbers, resultPage } from './model/pages.js';
import { bindFacetFilters } from './facetFilters.js';
import { bindKindMenu } from './kindMenu.js';

// Preserve unsent edits only for this history entry. Lines edited in the request win.
const visits = new Map();
let previous;

function restoreEdits(rows, edits) {
  for (const [id, { quantity, unit, original }] of edits) {
    const row = rows.get(id);
    const line = lines.get(id);
    if (!row || line?.quantity !== original?.quantity || line?.unit !== original?.unit) continue;
    if (line) row.dataset.pendingEdit = 'true';
    row.querySelector('[data-volume]').value = quantity;
    row.querySelector('[data-unit]').value = unit;
  }
}

function collectEdits(rows, edits) {
  for (const [id, row] of rows) {
    edits.delete(id);
    const original = lines.get(id);
    const input = row.querySelector('[data-volume]');
    // Never resurrect an invalid edit over an autosaved line on return.
    if (input.hasAttribute('data-autosave')) continue;
    const quantity = input.value;
    const unit = row.querySelector('[data-unit]');
    if (original ? original.quantity !== quantity || original.unit !== unit.value : quantity || unit.selectedIndex) {
      edits.set(id, { quantity, unit: unit.value, original });
    }
  }
}

// Cards share only the pending rows of the list they were opened from.
// Editing one execution must not clear drafts on other result pages.
export function bindCardVisit(card, signal) {
  const visit = visits.get(history.state.pipeOrigin?.index);
  if (!visit) return;
  const rows = new Map([...card.querySelectorAll('[data-row]')].map(row => [row.id, row]));
  restoreEdits(rows, visit.edits);
  document.addEventListener('astro:before-preparation', () => collectEdits(rows, visit.edits), { signal });
  return visit.search;
}

function bindReturn(rows, input, signal, resume) {
  const index = history.state?.index;
  const saved = resume ? previous : history.state?.resultsVisit && (visits.get(index) ?? history.state.resultEdits);
  history.replaceState({ ...history.state, resultsVisit: true }, '');
  if (saved) {
    input.value = saved.text ?? input.value;
    restoreEdits(rows, saved.edits);
  }
  document.addEventListener('astro:before-preparation', ({ from, to, info }) => {
    if (info?.pipeAnchor) to.hash = info.pipeAnchor;
    const edits = new Map();
    collectEdits(rows, edits);
    const search = from.pathname === location.pathname ? location.search : from.search;
    const row = info?.pipeRow;
    previous = { index, path: from.pathname, text: input.value, search, edits, row, y: window.scrollY };
    // A repeated search at the exact same URL reuses this history entry.
    // Keep pending quantities, but let the URL set the query and scroll target.
    visits.set(index, info?.pipeAnchor && to.href === location.href ? { edits } : previous);
    // Numeric edits survive a reload on the *next* page, too. Never put form
    // data, files or unsubmitted text into the history entry.
    if (history.state?.index === index) {
      const numeric = new Map([...edits].filter(([, { quantity }]) => /^[\d.,]*$/.test(quantity)));
      history.replaceState({ ...history.state, resultEdits: { edits: numeric, row, y: window.scrollY } }, '');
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

function renderFilters(table, fields, values) {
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
    const groups = new Map();
    for (const option of options) {
      const kind = key === 'type';
      const child = new Option(kind ? `${option.label} · ${option.count}` : option.label, option.value);
      child.disabled = !!option.disabled;
      const group = kind && !option.count && (option.empty ? 'Нет номенклатуры — запросить размер' : 'Другие виды — со сбросом несовместимых условий');
      if (!group) select.add(child);
      else {
        if (!groups.has(group)) groups.set(group, Object.assign(document.createElement('optgroup'), { label: group }));
        groups.get(group).append(child);
      }
    }
    select.append(...groups.values());
    select.value = value;
    if (value && !select.value) select.selectedIndex = 0;
    wrapper.dataset.active = String(!!select.value);
    const caption = wrapper.querySelector('[data-caption]');
    caption.hidden = !select.value;
    caption.textContent = label.split(', ')[0];
    wrapper.querySelector('[data-filter-label]').textContent = options.find(o => o.value === select.value)?.label ?? label;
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
  // Old row anchors still resolve even when an execution has left the sample.
  const target = productById(location.hash.slice(1));
  if (target?.archived && target.sectionId === section.id && (!fixed || fixed === target.typeId)) {
    location.replace(productPath(target));
    return;
  }
  const kinds = container.querySelector('#pipe-kinds');
  const setKindLinks = kinds && bindKindMenu(kinds, container.querySelectorAll('[data-type-card]'), signal);
  const switchable = range.switchKind;
  // A return from the request can also have an applied query or retired
  // constraints. Those live only in this document, not session storage.
  const params = new URLSearchParams(resume && previous ? previous.search : location.search);
  const search = $('#pipe-query');
  const sort = $('#pipe-sort');
  const limit = $('#pipe-limit');
  const views = [...table.querySelectorAll('[data-view]')];
  const list = $('[data-pipe-results]');
  const rows = new Map([...list.children].map((row) => [row.id, row]));
  rows.forEach(bindDetails);
  let { typeId, selected } = readConditions(range, fixed, params, target?.typeId);
  let query = params.get('q')?.trim() ?? '';
  const filters = range.multiSelect && bindFacetFilters($('#filters'), typeId, signal, next => {
    selected = next;
    refresh();
  }, changeScope);
  search.value = query;
  const saved = bindReturn(rows, search, signal, resume);
  // The direct parent breadcrumb can reuse the original entry, including its
  // scroll position. Direct visits and modified clicks keep the canonical URL.
  const parent = fixed && filters && container.querySelector('[data-pipes-parent]');
  if (parent && parent.pathname === previous?.path && previous.index + 1 === history.state?.index) {
    parent.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.back();
    };
  }
  const notice = $('#filter-notice');
  let page = Number(params.get('page')) || 1;
  const prompt = search.placeholder;
  const narrow = matchMedia('(width <= 440px)');
  const updatePrompt = () => { search.placeholder = narrow.matches ? 'Название, размер или ГОСТ' : prompt; };
  updatePrompt();
  narrow.addEventListener('change', updatePrompt, { signal });

  function setView(view) {
    table.dataset.pipeView = view;
    setKindLinks?.(view);
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  function updateAddress(hash = 'table') {
    const url = new URL(location.pathname, location.href);
    if (!fixed && typeId) url.searchParams.set('type', typeId);
    for (const [key, choices] of Object.entries(selected)) {
      const name = key === 'legacySize' ? 'size' : key === 'unknownKind' ? 'type' : key;
      for (const value of [choices].flat()) url.searchParams.append(name, value);
    }
    if (query) url.searchParams.set('q', query);
    if (table.dataset.pipeView === 'photo') url.searchParams.set('view', 'photo');
    if (Number(limit.value) !== range.limit) url.searchParams.set('limit', limit.value);
    if (page > 1) url.searchParams.set('page', String(page));
    if (sort.value) url.searchParams.set('sort', sort.value);
    url.hash = hash;
    history.replaceState(history.state, '', url);
  }
  function start() {
    $('#pipes-title').focus({ preventScroll: true });
    table.scrollIntoView({ behavior: 'instant' });
  }
  function showEmptySearch(queryCount, descriptions) {
    const retry = $('#no-results [data-reset]');
    retry.hidden = !switchable && !queryCount;
    retry.textContent = query && !switchable ? 'Сбросить фильтры и повторить поиск' : 'Сбросить фильтры';
    $('#empty-clear').hidden = !!queryCount;
    $('#ask').hidden = !!query;
    $('#empty-title').textContent = query ? `По запросу «${query}» ничего не найдено` : 'Товаров с такими параметрами не найдено';
    const scope = range.id === 'black-sections' ? (fixed ? 'среди товаров этого вида' : 'по всему разделу')
      : range.id === 'black-sheets' ? (fixed ? 'среди листов этого вида' : 'по всему листовому прокату')
      : fixed ? 'среди труб этого вида' : 'по всем трубам';
    const conditions = descriptions.length === 1 && selected.diameter?.length === 1
      ? `Выбран диаметр ${fieldValue('diameter', selected.diameter, typeId)}` : descriptions.join(' · ');
    $('#missing-conditions').textContent = !queryCount ? 'Измените или очистите запрос.'
      : `${conditions}. Сбросьте фильтры, чтобы искать ${scope}.`;
  }
  function showConditions(fields, matches, queryCount) {
    const noResults = !matches.length;
    const extra = $('#extra-conditions');
    extra.replaceChildren();
    const descriptions = [];
    for (const [key, value] of Object.entries(selected)) {
      const label = conditionText(range, typeId, key, value);
      descriptions.push(label);
      const field = fields.find(f => f.key === key);
      if (field && [value].flat().every(v => field.options.some(o => o.value === v))) continue;
      // A bookmark can carry a retired value or a field no longer offered.
      // Keep it visible and removable, never silently broaden the selection.
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-action min-h-10 text-left wrap-anywhere';
      if (!noResults) remove.dataset.condition = key;
      remove.textContent = `Снять условие «${label}»`;
      remove.onclick = () => {
        selected = { ...selected };
        delete selected[key];
        refresh();
        $('#pipes-title').focus({ preventScroll: true });
      };
      extra.append(remove);
    }
    if (!noResults && !descriptions.length && !query) {
      $('#pipe-help').hidden = true;
      return;
    }
    if (filters && noResults) {
      showEmptySearch(queryCount, descriptions);
      $('#pipe-help').hidden = true;
      if (query) return;
    }
    const pick = pickRequest(range, typeId, selected, query, matches);
    if (noResults && pick.multiple) {
      $('#ask').hidden = true;
      return;
    }
    $('#pipe-help').hidden = noResults || !pick.onlySize;
    if (!noResults && !pick.onlySize) return;
    const button = noResults ? $('#ask') : $('#fit');
    const known = [...descriptions, query && `Поиск: ${query}`].filter(Boolean).join(' · ');
    if (!noResults) $('#fit-help').textContent = `Подобрать исполнение по размеру? ${known}`;
    else if (!filters) $('#missing-conditions').textContent = [types.find(t => t.id === typeId)?.title, known].filter(Boolean).join(' · ');
    const previousId = pick.note && [...memory.sizes].find(([id, text]) => id.startsWith(pick.id + ':') && text === pick.note)?.[0];
    button.dataset.add = pick.note ? previousId || `${pick.id}:${crypto.randomUUID()}` : pick.id;
    button.dataset.pickNote = pick.note;
    button.dataset.defaultUnit = ({ pipes: 'м', mesh: 'м²', hardware: 'кг', 'tool-steel': 'кг', sections: 'т' })[section.slug] ?? 'шт';
  }
  function refresh(requested = 1, initial = false, dropped = []) {
    const { scope: all, fields, matches, queryCount } = selection(range, typeId, selected, query);
    if (!fixed && (!filters || range.switchKind)) {
      fields.unshift({ key: 'type', label: range.typeLabel, options: kindOptions(range, types, selected, query) });
    }
    if (filters) {
      filters(selected, fields, typeId);
      $('#pipe-clear').hidden = !search.value;
    } else {
      renderFilters(table, fields, { ...selected, type: typeId });
    }
    notice.textContent = dropped.length ? `Сняты несовместимые условия: ${dropped.join(', ')}.` : '';
    $('[data-sort-label]').textContent = sort.selectedOptions[0].textContent;
    if (initial && rows.has(location.hash.slice(1))) {
      const ordered = resultPage(matches, sort.value, 1, matches.length || 1).rows;
      const target = ordered.findIndex(p => p.id === location.hash.slice(1));
      if (target >= 0) requested = 1 + Math.floor(target / Number(limit.value));
    }
    const result = resultPage(matches, sort.value, requested, Number(limit.value));
    page = result.page;
    $('#pipe-count').textContent = productCount(result.total);
    if (fixed && kinds) $('#kinds-count').textContent = productCount(result.total);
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
    showConditions(fields, matches, queryCount);
    syncDraftControls();
    renderPages($('#pipe-pages'), result, go);
    if (!initial) updateAddress();
    else if (filters && params.has('size')) updateAddress(location.hash || 'table');
  }
  function go(n) {
    refresh(n);
    start();
  }
  function changeScope(nextType, parent, value) {
    const next = switchSelection(range, nextType, selected, query, parent, value, typeId);
    const dropped = next.removed.map(k => k === 'q' ? 'поисковый запрос' : fieldLabel(k, range, typeId).split(', ')[0]);
    typeId = nextType;
    selected = next.selected;
    query = search.value = next.query;
    refresh(1, false, dropped);
  }
  if (!filters) $('#filters').onchange = ({ target }) => {
    const key = target.dataset.filter;
    if (key === 'type') return changeScope(target.value);
    if (dependentFields(typeId, key).length) return changeScope(typeId, key, target.value);
    if (target.value) selected[key] = target.value;
    else delete selected[key];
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
    // A newly submitted query takes priority over stale filters, not over a
    // dedicated kind route. A genuinely empty search keeps the visible text.
    if (switchable && query && (typeId || Object.keys(selected).length)) {
      const hits = searchInventory(assortment(range.id, fixed), query);
      if (hits.length && typeId && !hits.some(p => p.typeId === typeId)) {
        // A search outside the chosen kind starts a fresh section search.
        // An explicit change via the kind switcher instead transfers choices.
        const dropped = ['type', ...Object.keys(selected)].map(k => fieldLabel(k, range, typeId).split(', ')[0]);
        typeId = '';
        selected = {};
        return refresh(1, false, dropped);
      }
      if (hits.length) return changeScope(typeId);
    }
    refresh();
  };
  if (filters) {
    const clear = $('#pipe-clear');
    search.oninput = () => {
      clear.hidden = !search.value;
      if (!search.value && query) {
        query = '';
        refresh();
      }
    };
    clear.onclick = $('#empty-clear').onclick = () => {
      query = search.value = '';
      refresh();
      search.focus();
    };
  }
  for (const reset of table.querySelectorAll('[data-reset]')) {
    reset.onclick = () => {
      if (!filters || switchable) search.value = query = '';
      else if (reset.closest('#no-results')) search.value = query;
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
  }
  if (!fixed) {
    container.querySelector('a[href="#table"]').onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      updateAddress();
      start();
    };
  }
  refresh(page, !resume);
  document.querySelector('#query').value = memory.searchPath === location.pathname + location.search ? memory.search : '';
  if (saved?.y != null) {
    scrollTo({ top: saved.y, behavior: 'instant' });
    const link = rows.get(saved.row)?.querySelector('h3 [data-product-link]');
    if (link) {
      link.focus({ preventScroll: true });
      // An orientation change can move the original row far from its saved Y.
      const rect = link.getBoundingClientRect();
      const header = document.querySelector('#header').getBoundingClientRect();
      if (rect.bottom < header.bottom || rect.top >= innerHeight) link.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  } else if (['#need', '#table'].includes(location.hash)) table.scrollIntoView({ behavior: 'instant' });
  else rows.get(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant', block: 'center' });
}
