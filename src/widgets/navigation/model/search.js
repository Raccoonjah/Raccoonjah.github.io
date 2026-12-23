import { navigate } from 'astro:transitions/client';
import { pipes } from '@/shared/lib/routes';
import {
  sections, types, plural, photo, pipeProductPath, productSections,
  sectionPath, typePath, matchesText, normalize, inventory, searchInventory,
} from '@/entities/catalog';
import { memory } from '@/entities/draft';

function suggestion(template, product) {
  const link = template.cloneNode(true);
  link.dataset.suggestion = product.id;
  link.href = pipeProductPath(pipes, product);
  link.querySelector('[data-photo]').src = photo(product);
  link.querySelector('[data-title]').textContent = product.title;
  link.querySelector('[data-spec]').textContent = product.name.slice(product.title.length).replace(/^ · /, '');
  return link;
}

const resultHref = (path, query) => `${path}?q=${encodeURIComponent(query)}#table`;
function findLinks(query, matches) {
  const links = [];
  for (const section of sections) {
    if (section.id === 'black-pipes') continue;
    const group = matches.filter(p => p.sectionId === section.id);
    if (!group.length) continue;
    const href = resultHref(sectionPath(section), query);
    links.push([group.length === 1 ? group[0].name : `${section.title} · ${plural(group.length, 'вариант', 'варианта', 'вариантов')}`, href]);
  }
  if (/\dx\d/.test(normalize(query))) return links;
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
  const results = box.querySelector('#pipe-suggestions');
  const template = box.querySelector('#pipe-suggestion').content.firstElementChild;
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

    const matches = searchInventory(inventory, text);
    const links = findLinks(text, matches);
    const pipeRows = matches.filter(p => p.sectionId === 'black-pipes');
    const count = plural(pipeRows.length, 'вариант', 'варианта', 'вариантов');
    // Enter and the comparison link always open the full result set. Only an
    // explicit suggestion click selects a particular execution and its anchor.
    match.hidden = compare.hidden = !pipeRows.length;
    results.replaceChildren(...pipeRows.slice(0, 5).map(row => suggestion(template, row)));
    if (pipeRows.length) {
      target = resultHref(pipes, text);
      match.href = compare.href = target;
      match.querySelector('[data-match]').textContent = pipeRows.every(p => p.attrs.cross) ? 'Профильные трубы' : 'Все трубы';
      match.querySelector('[data-path]').textContent = 'Чёрный металлопрокат   /   Трубный прокат';
      compare.querySelector('span').textContent = pipeRows.length === 1
        ? 'Показать 1 вариант в таблице' : `Сравнить ${count} в таблице`;
    } else target = links[0]?.[1];
    const list = box.querySelector('#found-types');
    list.replaceChildren();
    for (const [title, href] of links) {
      if (href === target && pipeRows.length) continue;
      const a = document.createElement('a');
      a.textContent = title;
      a.href = href;
      a.className = 'block border-b border-line px-6 py-3 text-link hover:underline mobile:px-3';
      list.append(a);
    }
    box.querySelector('#no-matches').hidden = !!target;
    status.textContent = pipeRows.length ? count : target ? 'Разделы и виды' : 'Точных совпадений нет';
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
  function visit(href, event) {
    const link = new URL(href, location.href);
    memory.searchPath = link.pathname + link.search;
    memory.search = query.value;
    // After local replaceState, Astro may treat the original search URL as
    // a hash jump. Defer the anchor to the catalog's before-preparation hook.
    if (link.pathname === location.pathname && link.hash && productSections.some(s => link.pathname.startsWith(sectionPath(s)))) {
      event?.preventDefault();
      navigate(memory.searchPath, { info: { pipeAnchor: link.hash } });
    } else if (!event) navigate(href);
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
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (link) visit(link.href, event);
  };
  box.querySelector('#search').onsubmit = (event) => {
    event.preventDefault();
    open();
    if (!target) return query.focus();
    close();
    visit(target);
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
