const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const panel = $('#panel');
const cards = all('[data-category]');
const selected = new Set();
const menu = $('#navband');
const toggle = $('.mobile-toggle');
const spec = $('#spec');
const contact = $('#contact');
const file = $('#file');
const status = $('#form-status');
let city = '', current = '';

function setMenu(open) {
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
toggle.onclick = () => setMenu(!menu.classList.contains('open'));
menu.querySelectorAll('a').forEach(link => link.onclick = () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.open && menu.classList.contains('open')) { setMenu(false); toggle.focus(); }
});

const normalize = text => text.toLowerCase().replaceAll('ё', 'е').trim();
const search = $('.search input');
const desktopHint = search.placeholder;
const narrow = matchMedia('(max-width: 767px)');
function searchHint() { search.placeholder = narrow.matches ? 'Поиск по каталогу' : desktopHint; }
searchHint(); narrow.addEventListener('change', searchHint);
function filter() {
  const terms = normalize(search.value).split(/\s+/).filter(Boolean);
  let count = 0;
  for (const card of cards) {
    let matches = 0;
    for (const row of card.querySelectorAll('li')) {
      const text = normalize(`${card.dataset.category} ${row.textContent}`);
      row.hidden = !terms.every(term => text.includes(term));
      if (!row.hidden) matches++;
    }
    card.hidden = !matches; count += matches;
  }
  $('[data-prompt]').hidden = !!terms.length;
  $('#results').textContent = !terms.length ? '' : count ? `Найдено подразделов: ${count}` : 'Подразделы не найдены. Попробуйте «труб» или добавьте нужную позицию в форму расчёта.';
}
search.oninput = filter;
$('.search').onsubmit = event => { event.preventDefault(); filter(); $('#catalog').scrollIntoView(); };

function dialog(title, text, part) {
  $('#dialog-title').textContent = title;
  $('#dialog-text').textContent = text;
  for (const id of ['choices','pick-actions','city-form']) $('#'+id).hidden = part !== id;
  if (!panel.open) panel.showModal();
}
$('.close').onclick = () => panel.close();
panel.onclick = event => {
  if (event.target !== panel) return;
  const {left,right,top,bottom} = panel.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) panel.close();
};
function choices(title, text, sources, key, open) {
  const list = $('#choices'); list.replaceChildren();
  for (const source of sources) {
    const button = document.createElement('button'); button.className = 'btn justify-start text-left';
    button.textContent = key === 'group' ? source.dataset.group : source.querySelector('b').textContent;
    button.onclick = () => open(source); list.append(button);
  }
  dialog(title, text, 'choices'); list.firstElementChild.focus();
}
function pick(source) {
  current = source.dataset.pick;
  $('#add').disabled = selected.has(current);
  $('#add').textContent = selected.has(current) ? 'Уже в заявке' : 'Добавить в заявку';
  dialog(source.querySelector('b').textContent, `${source.closest('article').dataset.category}. ${source.querySelector('small').textContent}. Размеры и количество можно уточнить в заявке.`, 'pick-actions');
  $('#pick-actions :not(:disabled)').focus();
}
function group(source) { choices(source.dataset.group, 'Выберите подраздел.', source.closest('article').querySelectorAll('[data-pick]'), 'pick', pick); }
all('[data-catalog]').forEach(button => button.onclick = () => {
  search.value = ''; filter(); choices('Каталог металлопроката', 'Выберите группу проката.', all('[data-group]'), 'group', group);
});
all('[data-group]').forEach(button => button.onclick = () => group(button));
all('[data-pick]').forEach(button => button.onclick = () => pick(button));
$('#pick-actions a').onclick = () => panel.close();
function resetStatus() { spec.setCustomValidity(''); status.textContent = 'Тестовая форма. Данные и файл не отправляются.'; }
function renderList() {
  const list = $('.selected ul'); list.replaceChildren(); $('.selected').hidden = !selected.size;
  for (const name of selected) {
    const row = document.createElement('li'), remove = document.createElement('button');
    remove.type = 'button'; remove.textContent = 'Убрать'; remove.setAttribute('aria-label', `Убрать: ${name}`);
    remove.onclick = () => { selected.delete(name); renderList(); spec.focus(); };
    row.append(name,remove); list.append(row);
  }
  $('.basket-count').hidden = !selected.size; $('.basket-count').textContent = String(selected.size); resetStatus();
}
$('#add').onclick = () => { selected.add(current); renderList(); panel.close(); };
all('[data-city]').forEach(button => button.onclick = () => {
  $('#city').value = city; dialog('Город поставки', 'Менеджер уточнит возможность и стоимость доставки. Город не обязателен для заявки.', 'city-form'); $('#city').focus();
});
$('#city-form').onsubmit = event => {
  event.preventDefault(); city = $('#city').value.trim();
  all('[data-city-label]').forEach(label => label.textContent = city || 'Выбрать город');
  $('.region').hidden = !city; $('.region').textContent = `Город поставки: ${city}`;
  panel.close(); if (menu.classList.contains('open')) { setMenu(false); toggle.focus(); } resetStatus();
};
all('[data-notice]').forEach(button => button.onclick = () => {
  const name = button.dataset.notice;
  dialog(name, name === 'Обработка данных' ? 'Это тестовый сайт. Данные заявки и содержимое выбранного файла не отправляются и не сохраняются на сервере.' : name === 'Реквизиты' ? 'Реквизиты компании появятся после подтверждения.' : 'Ссылка пока не подключена. Вы можете связаться с менеджером по телефону.');
});
function checkFile() {
  const attachment = file.files[0];
  const error = attachment && !/\.(xlsx|docx|pdf)$/i.test(attachment.name) ? 'Выберите файл XLSX, DOCX или PDF.' : attachment?.size > 10 * 1024 * 1024 ? 'Файл больше 10 МБ. Выберите файл меньшего размера.' : '';
  file.setCustomValidity(error); $('#filename').textContent = error || attachment?.name || 'XLSX, DOCX, PDF · до 10 МБ';
  $('#clearfile').hidden = !attachment; resetStatus(); if (error) file.reportValidity();
}
file.onchange = checkFile;
$('#clearfile').onclick = () => { file.value = ''; checkFile(); file.focus(); };
$('#request').oninput = () => { resetStatus(); contact.setCustomValidity(''); };
$('#request').onsubmit = event => {
  event.preventDefault();
  if (!spec.value.trim() && !file.files.length && !selected.size) {
    spec.setCustomValidity('Опишите прокат, добавьте позицию из каталога или выберите файл.'); spec.reportValidity(); return;
  }
  const value = contact.value.trim();
  if (!(/^[+\d()\s.-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g,''))) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    contact.setCustomValidity('Введите телефон с кодом города или электронную почту.'); contact.reportValidity(); return;
  }
  status.textContent = 'Тест пройден: заявка заполнена. Данные и файл не отправлены.';
};
$('#send').disabled = false;
