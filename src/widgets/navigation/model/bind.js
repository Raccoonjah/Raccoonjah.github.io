import { bindSearch } from './search.js';
import { bindCity } from './city.js';

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];

export function bindNavigation(signal) {
  const catalog = $('#catalog-menu'),
    toggle = $('#catalog-toggle'),
    nav = $('#navband'),
    info = $('#nav-toggle');
  const mobile = matchMedia('(width <= 700px)');
  let active, selectedDirection, selectedSection;
  const dismissSearch = bindSearch(signal, show, close);
  function show(next) {
    active = next;
    catalog.hidden = next !== 'catalog';
    $('#shade').hidden = !next || next === 'search';
    $('#search-shade').hidden = next !== 'search';
    $('#header').dataset.search = String(next === 'search');
    nav.dataset.open = String(next === 'info');
    toggle.setAttribute('aria-expanded', String(next === 'catalog'));
    info.setAttribute('aria-expanded', String(next === 'info'));
  }
  function close(restore = false) {
    if (active === 'search') dismissSearch(restore);
    else if (restore) (active === 'catalog' ? toggle : info).focus();
    show();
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
    if (active === 'catalog') return close();
    branch('black', null, 'directions');
    show('catalog');
    all('[data-direction]').find((b) => b.offsetWidth)?.focus({ preventScroll: true });
  };
  info.onclick = () => {
    show(active === 'info' ? null : 'info');
    if (active) nav.querySelector('button').focus();
  };
  all('[data-direction]').forEach(
    (b) => (b.onclick = () => {
      branch(b.dataset.direction, null, 'sections');
      if (mobile.matches) $(`[data-section="${selectedSection}"]`).focus();
    }),
  );
  all('[data-section]').forEach(
    (b) => (b.onclick = () => {
      branch(selectedDirection, b.dataset.section, 'types');
      if (mobile.matches) $(`[data-groups="${selectedSection}"] a`).focus();
    }),
  );
  $('#menu-back').onclick = () => {
    const step = catalog.dataset.level === 'types' ? 'sections' : 'directions';
    branch(selectedDirection, selectedSection, step);
    all(step === 'sections' ? '[data-section][aria-pressed=true]' : '[data-direction][aria-pressed=true]')
      .find((b) => b.offsetWidth)?.focus();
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
}
