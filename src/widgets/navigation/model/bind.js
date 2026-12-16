import { defaultMetal, directionPath } from '@/entities/catalog';
import { bindSearch } from './search.js';
import { bindCity } from './city.js';

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];

export function bindNavigation(signal, sectionId) {
  const catalog = $('#catalog-menu'),
    toggle = $('#catalog-toggle'),
    nav = $('#navband'),
    info = $('#nav-toggle');
  const mobile = matchMedia('(width <= 700px)');
  const sectionPicker = $('#menu-sections');
  const overview = $('#menu-catalog');
  const directions = all('[data-direction]');
  const sections = all('[data-section]');
  const panels = all('[data-groups]');
  const background = all('main, footer');
  let active;
  const dismissSearch = bindSearch(signal, show, close);
  function show(next) {
    active = next;
    catalog.hidden = next !== 'catalog';
    for (const area of background) area.inert = !catalog.hidden;
    $('#shade').hidden = next !== 'info';
    $('#search-shade').hidden = next !== 'search';
    $('#header').dataset.search = String(next === 'search');
    nav.dataset.open = String(next === 'info');
    toggle.setAttribute('aria-expanded', String(next === 'catalog'));
    info.setAttribute('aria-expanded', String(next === 'info'));
  }
  function close(restore = false) {
    if (active === 'search') dismissSearch(restore);
    else if (restore) (active === 'catalog' ? toggle : info).focus({ preventScroll: true });
    show();
  }
  function showSections(open) {
    catalog.dataset.level = open ? 'sections' : 'types';
    sectionPicker.setAttribute('aria-expanded', String(open));
  }
  function selectSection(button) {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    for (const el of sections) el.setAttribute('aria-pressed', String(el === button));
    for (const el of panels) el.hidden = el !== panel;
    showSections(false);
    // On very short phones the heading scrolls with the list to leave space for links.
    panel.scrollTop = 0;
    panel.querySelector('[data-types]').scrollTop = 0;
  }
  function selectDirection(button) {
    const list = document.getElementById(button.getAttribute('aria-controls'));
    overview.href = directionPath(button.dataset.direction);
    for (const el of directions) el.setAttribute('aria-pressed', String(el === button));
    for (const el of all('[data-submenu]')) el.hidden = el !== list;
    list.scrollTop = 0;
    const current = sections.find((el) => el.dataset.section === sectionId && list.contains(el));
    selectSection(current ?? list.querySelector('[data-section]'));
  }
  toggle.onclick = () => {
    if (active === 'catalog') return close(true);
    show('catalog');
    showSections(false);
    catalog.querySelector('[data-direction][aria-pressed=true]').focus({ preventScroll: true });
  };
  info.onclick = () => {
    show(active === 'info' ? null : 'info');
    if (active) nav.querySelector('button').focus();
  };
  for (const button of directions) button.onclick = () => selectDirection(button);
  for (const button of sections) {
    button.onclick = () => {
      selectSection(button);
      if (mobile.matches) sectionPicker.focus({ preventScroll: true });
    };
  }
  sectionPicker.onclick = () => {
    const open = catalog.dataset.level !== 'sections';
    showSections(open);
    if (open) $('[data-section][aria-pressed=true]').focus();
  };
  // Arrow keys explore the switch and sidebar; only a click, Space or Enter selects.
  catalog.onkeydown = (event) => {
    const button = event.target.closest('[data-direction], [data-section]');
    if (!button || event.altKey || event.ctrlKey || event.metaKey) return;
    const horizontal = button.hasAttribute('data-direction');
    const items = horizontal ? directions : [...button.parentElement.children];
    const index = items.indexOf(button);
    const next = {
      Home: 0, End: items.length - 1,
      [horizontal ? 'ArrowLeft' : 'ArrowUp']: (index + items.length - 1) % items.length,
      [horizontal ? 'ArrowRight' : 'ArrowDown']: (index + 1) % items.length,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next].focus();
  };
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && active && !event.isComposing) {
      event.preventDefault();
      close(true);
    }
  }, { signal });
  const areas = {
    search: '#search-box',
    catalog: '#catalog-menu,#catalog-toggle',
    info: '#navband,#nav-toggle',
  };
  function dismiss(event) {
    if (!active) return;
    if (active === 'search' && event.type === 'click') {
      // Moving the mobile field on focus can retarget the initial click to
      // its parent. Only the actual backdrop or a result closes the search.
      if (event.target.closest('#search-shade, #suggestions a')) close();
      return;
    }
    const link = event.type === 'click' && event.target.closest('a');
    if (link || !event.target.closest(areas[active])) close();
  }
  document.addEventListener('click', dismiss, { signal });
  document.addEventListener('focusin', dismiss, { signal });

  bindCity(close);
  const dialog = $('#panel');
  $('#close').onclick = () => dialog.close();
  for (const modal of all('dialog')) {
    modal.onclick = (e) => {
      if (e.target !== modal) return;
      const { left, right, top, bottom } = modal.getBoundingClientRect();
      if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) modal.close();
    };
  }
  all('[data-notice]').forEach((b) => {
    b.onclick = () => {
      close();
      const name = b.dataset.notice;
      $('#dialog-title').textContent = name;
      $('#dialog-text').textContent = name === 'Обработка данных'
        ? 'Тестовый режим. Не вводите реальные данные. Контакты, текст и файл остаются в памяти вкладки до перезагрузки. Список товаров сохраняется на время сеанса вкладки.'
        : name === 'Реквизиты'
          ? 'Реквизиты будут доступны после подтверждения владельцем.'
          : 'Тестовый контакт. Звонки, почта и чаты не подключены. Для проверки можно собрать заявку без отправки.';
      dialog.showModal();
    };
  });

  // Browsing another branch in the menu must not change the page underneath it.
  return (metal = defaultMetal) => selectDirection(directions.find((el) => el.dataset.direction === metal));
}
