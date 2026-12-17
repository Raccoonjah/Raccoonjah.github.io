import { navigate } from 'astro:transitions/client';
import { profile, pipes } from '@/shared/lib/routes';
import {
  products, directions, sections, types, plural, isProfile, cross, coating,
  sectionPath, typePath, matchProducts, matchesText, normalize, pipeShape, inventory, searchInventory,
} from '@/entities/catalog';
import { memory } from '@/entities/draft';

// Express the result with the same filters as the selection page. Keep exact
// dimensions, then only add a common attribute if it narrows the table.
function selection(records, query) {
  const first = records[0];
  const profiles = records.every(isProfile);
  let candidates = profiles ? products.filter(isProfile) : products;
  const params = new URLSearchParams();
  function common(name, read, required = false) {
    const value = read(first);
    if (!records.every((p) => read(p) === value)) return;
    const subset = candidates.filter((p) => read(p) === value);
    if (required || subset.length < candidates.length) params.set(name, value);
    candidates = subset;
  }
  common('size', cross, true);
  common('wall', (p) => p.wallMm, params.has('size'));
  if (normalize(query).includes(normalize(first.grade))) common('grade', (p) => p.grade);
  if (profiles) common('coating', coating);
  else common('type', (p) => p.typeId);
  // A welded size in the legacy suggestions now has a second standard in the section.
  common('standard', (p) => p.standard, !profiles);
  const section = types.find((t) => t.id === first.typeId).section;
  const path = [directions.find((d) => d.id === section.parentId).title, section.title];
  const shape = pipeShape(first);
  const sameShape = records.every((p) => pipeShape(p) === shape);
  if (profiles && sameShape) path.push('Профильные трубы');
  return {
    href: (profiles ? profile : pipes) + (params.size ? '?' + params : '') + (profiles ? '' : '#table'),
    heading: sameShape ? shape : profiles ? 'Профильные трубы' : section.title,
    path: path.join('   /   '),
  };
}

const originalIds = new Set(products.map(p => p.id));
const resultHref = (path, query) => `${path}?q=${encodeURIComponent(query)}#table`;
function findLinks(query, matches) {
  const links = [];
  for (const section of sections) {
    const group = matches.filter(p => p.sectionId === section.id);
    if (!group.some(p => !originalIds.has(p.id))) continue;
    const href = resultHref(sectionPath(section), query);
    links.push([group.length === 1 ? group[0].name : `${section.title} · ${plural(group.length, 'вариант', 'варианта', 'вариантов')}`, href]);
  }
  if (/\dx\d/.test(normalize(query))) return links;
  if (matchesText('Профильные трубы', query)) links.push(['Профильные трубы', profile]);
  for (const s of sections) if (matchesText(s.title, query)) links.push([s.title, sectionPath(s)]);
  for (const t of types) if (matchesText(t.title, query)) links.push([t.title, typePath(t.section, t.id)]);
  return links;
}

export function bindSearch(signal, show, close) {
  const box = document.querySelector('#search-box');
  const query = box.querySelector('#query');
  const clear = box.querySelector('#clear-search');
  const panel = box.querySelector('#suggestions');
  const match = box.querySelector('#match');
  const compare = box.querySelector('#compare');
  const status = box.querySelector('#match-count');
  const results = [...box.querySelectorAll('[data-suggestion]')];
  const placeholder = query.placeholder;
  const observer = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    query.placeholder = width < 130 ? 'Поиск' : width < 325 ? 'Поиск по каталогу' : placeholder;
  });
  observer.observe(query);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  let target;
  let opened = false;

  function fitViewport() {
    if (!opened || !window.visualViewport) return;
    box.style.setProperty('--viewport-top', `${visualViewport.offsetTop}px`);
    box.style.setProperty('--viewport-height', `${visualViewport.height}px`);
  }
  document.querySelector('#search-shade').onwheel = (event) => {
    if (!event.ctrlKey) event.preventDefault();
  };
  window.visualViewport?.addEventListener('resize', fitViewport, { signal });
  window.visualViewport?.addEventListener('scroll', fitViewport, { signal });

  function render() {
    const text = query.value.trim();
    clear.hidden = !query.value;
    panel.hidden = !text;
    query.setAttribute('aria-expanded', String(!!text));
    target = null;
    status.textContent = '';
    if (!text) return;

    const records = matchProducts(products, text);
    const matches = searchInventory(inventory, text);
    const links = findLinks(text, matches);
    // The legacy profile table still has its own assortment. A mixed or round
    // pipe comparison opens the expanded section, so count what it will show.
    const pipeRows = matches.filter(p => p.sectionId === 'black-pipes');
    const expanded = records.some(p => !isProfile(p)) && pipeRows.some(p => !originalIds.has(p.id));
    const total = expanded ? pipeRows.length : records.length;
    const count = plural(total, 'вариант', 'варианта', 'вариантов');
    match.hidden = compare.hidden = !records.length;
    if (records.length) {
      const { href, heading, path } = selection(records, text);
      target = expanded ? resultHref(pipes, text) : href;
      match.href = compare.href = target;
      match.querySelector('[data-match]').textContent = heading;
      match.querySelector('[data-path]').textContent = path;
      compare.querySelector('span').textContent = total === 1
        ? 'Показать 1 вариант в таблице' : `Сравнить ${count} в таблице`;
    } else target = links[0]?.[1];
    for (const el of results) el.hidden = !records.some((p) => p.id === el.dataset.suggestion);
    const list = box.querySelector('#found-types');
    list.replaceChildren();
    for (const [title, href] of links) {
      if (href === compare.getAttribute('href') && records.length) continue;
      const a = document.createElement('a');
      a.textContent = title;
      a.href = href;
      a.className = 'block border-b border-line px-6 py-3 text-link hover:underline mobile:px-3';
      list.append(a);
    }
    box.querySelector('#no-matches').hidden = !!target;
    status.textContent = records.length ? count : target ? 'Разделы и виды' : 'Точных совпадений нет';
    panel.scrollTop = 0;
  }
  function open() {
    if (!opened) {
      show('search');
      opened = true;
      fitViewport();
    }
    render();
  }
  function remember(href) {
    const link = new URL(href, location.href);
    memory.searchPath = link.pathname + link.search;
    memory.search = query.value;
  }
  query.onfocus = () => { if (!opened) open(); };
  query.onclick = () => { if (!opened) open(); };
  query.oninput = open;
  clear.hidden = !query.value;
  clear.onclick = () => {
    query.value = '';
    open();
    query.focus();
  };
  box.querySelector('#exit-search').onclick = () => close(true);
  box.onkeydown = (event) => {
    if (event.isComposing || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    if (!opened) open();
    if (panel.hidden) return;
    const items = [query, ...[...panel.querySelectorAll('a')].filter((a) => a.offsetWidth)];
    const index = items.indexOf(document.activeElement);
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    event.preventDefault();
    const item = items[(next + items.length) % items.length];
    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  panel.onclick = (event) => {
    const link = event.target.closest('a');
    if (link) remember(link.href);
  };
  box.querySelector('#search').onsubmit = (event) => {
    event.preventDefault();
    open();
    if (!target) return query.focus();
    remember(target);
    close();
    navigate(target);
  };
  return function dismiss(restore) {
    // Restore while still open: focus must not activate a second search.
    if (restore) query.focus({ preventScroll: true });
    opened = false;
    panel.hidden = true;
    status.textContent = '';
    query.setAttribute('aria-expanded', 'false');
    if (matchMedia('(width <= 700px)').matches) query.blur();
  };
}
