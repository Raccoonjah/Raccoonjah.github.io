import { navigate } from 'astro:transitions/client';
import { profile, pipes, request } from '@/shared/lib/routes';
import {
  products,
  sections,
  types,
  plural,
  isProfile,
  cross,
  dimension,
  sectionPath,
  typePath,
  matchProducts,
  matchesText,
  normalize,
} from '@/entities/catalog';
import { memory } from '@/entities/draft';

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];

function find(query) {
  const records = matchProducts(products, query);
  const links = [];
  if (!/\dx\d/.test(normalize(query))) {
    if (matchesText('Профильные трубы', query)) links.push(['Профильные трубы', profile]);
    for (const s of sections) if (matchesText(s.title, query)) links.push([s.title, sectionPath(s)]);
    for (const t of types) if (matchesText(t.title, query)) links.push([t.title, typePath(t.section, t.id)]);
  }
  const first = records[0];
  const exact = first && records.every((p) => dimension(p) === dimension(first));
  const paths = new URLSearchParams();
  if (exact) {
    paths.set('size', cross(first));
    paths.set('wall', String(first.wallMm));
  }
  if (
    first &&
    records.every((p) => p.grade === first.grade) &&
    (!exact || normalize(query).includes(first.grade.toLowerCase()))
  )
    paths.set('grade', first.grade);
  if (first && !exact && records.every((p) => p.standard === first.standard))
    paths.set('standard', first.standard);
  if (first && records.every((p) => p.typeId === first.typeId) && isProfile(first))
    paths.set('coating', first.typeId.endsWith('08') ? 'zinc' : 'steel');
  const onlyProfile = first && records.every(isProfile);
  const target = onlyProfile ? profile : pipes;
  const params = paths.size ? '?' + paths : '';
  return {
    records,
    links,
    url: first ? target + params + (onlyProfile ? '' : '#table') : links[0]?.[1],
    heading:
      (onlyProfile ? 'Профильные трубы' : 'Трубный прокат') + (exact ? ' ' + dimension(first) + ' мм' : ''),
  };
}

export function bindNavigation(signal) {
  const catalog = $('#catalog-menu'),
    toggle = $('#catalog-toggle'),
    nav = $('#navband'),
    info = $('#nav-toggle');
  const suggestions = $('#suggestions'),
    query = $('#query'),
    shade = $('#shade');
  const mobile = matchMedia('(width <= 700px)');
  let active, selectedDirection, selectedSection, target;
  const placeholder = query.placeholder;
  const compact = matchMedia('(width <= 1200px)');
  const updateHint = () => {
    query.placeholder = compact.matches ? 'Поиск по каталогу' : placeholder;
  };
  compact.addEventListener('change', updateHint, { signal });
  updateHint();
  function show(next) {
    active = next;
    catalog.hidden = next !== 'catalog';
    suggestions.hidden = next !== 'search';
    shade.hidden = !next;
    nav.dataset.open = String(next === 'info');
    for (const [el, id] of [
      [toggle, 'catalog'],
      [query, 'search'],
      [info, 'info'],
    ])
      el.setAttribute('aria-expanded', String(next === id));
  }
  function branch(direction, section, level) {
    selectedDirection = direction;
    selectedSection = section || $(`[data-submenu="${direction}"] [data-section]`).dataset.section;
    all('[data-direction]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.direction === direction)),
    );
    all('[data-submenu]').forEach((el) => (el.hidden = el.dataset.submenu !== direction));
    all('[data-section]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.section === selectedSection)),
    );
    all('[data-groups]').forEach((el) => (el.hidden = el.dataset.groups !== selectedSection));
    catalog.dataset.level = level;
    catalog.scrollTop = 0;
  }
  toggle.onclick = () => {
    if (active === 'catalog') return show();
    branch('black', null, 'directions');
    show('catalog');
    all('[data-direction]')
      .find((b) => b.offsetWidth)
      ?.focus({ preventScroll: true });
  };
  info.onclick = () => {
    show(active === 'info' ? null : 'info');
    if (active) nav.querySelector('button').focus();
  };
  all('[data-direction]').forEach(
    (b) =>
      (b.onclick = () => {
        branch(b.dataset.direction, null, 'sections');
        if (mobile.matches) $(`[data-section="${selectedSection}"]`).focus();
      }),
  );
  all('[data-section]').forEach(
    (b) =>
      (b.onclick = () => {
        branch(selectedDirection, b.dataset.section, 'types');
        if (mobile.matches) $(`[data-groups="${selectedSection}"] a`).focus();
      }),
  );
  $('#menu-back').onclick = () => {
    const step = catalog.dataset.level === 'types' ? 'sections' : 'directions';
    branch(selectedDirection, selectedSection, step);
    all(step === 'sections' ? '[data-section][aria-pressed=true]' : '[data-direction][aria-pressed=true]')
      .find((b) => b.offsetWidth)
      ?.focus();
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && active) {
        e.preventDefault();
        const button = active === 'search' ? query : active === 'catalog' ? toggle : info;
        show();
        button.focus();
      }
    },
    { signal },
  );
  const areas = {
    search: '#search,#suggestions',
    catalog: '#catalog-menu,#catalog-toggle',
    info: '#navband,#nav-toggle',
  };
  function dismiss(event) {
    if (!active) return;
    const link = event.type === 'click' && event.target.closest('a');
    if (link || !event.target.closest(areas[active])) show();
  }
  document.addEventListener('click', dismiss, { signal });
  document.addEventListener('focusin', dismiss, { signal });
  function search() {
    const text = query.value.trim();
    if (!text) {
      show();
      target = null;
      return;
    }
    const result = find(text),
      n = result.records.length;
    target = result.url;
    for (const a of [$('#match'), $('#compare')]) {
      a.hidden = !n;
      if (n) a.href = target;
    }
    $('[data-match]').textContent = result.heading;
    $('#match-count').textContent = n
      ? plural(n, 'вариант', 'варианта', 'вариантов')
      : result.links.length
        ? 'Разделы и виды'
        : 'Точных совпадений нет';
    all('[data-suggestion]').forEach(
      (el) => (el.hidden = !result.records.some((p) => p.id === el.dataset.suggestion)),
    );
    const list = $('#found-types');
    list.replaceChildren();
    for (const [title, href] of result.links) {
      const a = document.createElement('a');
      a.textContent = title;
      a.href = href;
      a.className = 'border-b border-line py-2 text-link hover:underline';
      list.append(a);
    }
    show('search');
  }
  query.oninput = search;
  query.onclick = search;
  query.onkeydown = (e) => {
    if (e.key === 'ArrowDown' && query.value) {
      e.preventDefault();
      search();
      [...suggestions.querySelectorAll('a,button')].find((item) => item.offsetWidth)?.focus();
    }
  };
  function remember(href) {
    const link = new URL(href, location.href);
    memory.searchPath = link.pathname + link.search;
    memory.search = query.value;
  }
  $('#search').onsubmit = (e) => {
    e.preventDefault();
    search();
    if (target) {
      remember(target);
      show();
      navigate(target);
    } else query.focus();
  };
  suggestions.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link) remember(link.href);
  });
  $('#free-query').onclick = () => {
    memory.comment = [memory.comment, query.value.trim()].filter(Boolean).join('\n');
    show();
    if (location.pathname === request) {
      if (!$('#preview').hidden) $('#edit').click();
      $('#spec').value = memory.comment;
      $('#spec').dispatchEvent(new Event('input'));
      $('#spec').focus();
    } else navigate(request);
  };
  const dialog = $('#panel');
  function open(title, text, city = false) {
    show();
    $('#dialog-title').textContent = title;
    $('#dialog-text').textContent = text;
    $('#city-form').hidden = !city;
    dialog.showModal();
    if (city) $('#city').focus();
  }
  function cityLabels() {
    all('[data-city-label]').forEach((el) => (el.textContent = memory.city || 'Выбрать город'));
  }
  cityLabels();
  all('[data-city]').forEach(
    (b) =>
      (b.onclick = () => {
        $('#city').value = memory.city;
        open(
          'Город поставки',
          'Поле необязательное. В тестовой версии выбор не меняет цены и контакты.',
          true,
        );
      }),
  );
  $('#city-form').onsubmit = (e) => {
    e.preventDefault();
    memory.city = $('#city').value.trim();
    cityLabels();
    dialog.close();
  };
  $('#close').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
    )
      dialog.close();
  };
  all('[data-notice]').forEach(
    (b) =>
      (b.onclick = () => {
        const name = b.dataset.notice;
        open(
          name,
          name === 'Обработка данных'
            ? 'Тестовый режим. Не вводите реальные данные. Контакты, текст и файл остаются в памяти вкладки до перезагрузки. Список товаров сохраняется на время сеанса вкладки.'
            : name === 'Реквизиты'
              ? 'Реквизиты будут доступны после подтверждения владельцем.'
              : 'Тестовый контакт. Звонки, почта и чаты не подключены. Для проверки можно собрать заявку без отправки.',
        );
      }),
  );
}
