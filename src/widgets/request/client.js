import { navigate } from 'astro:transitions/client';
import { memory, lines, changeLine, forget, watchLines } from '@/entities/draft';
import { request } from '@/shared/lib/routes';
import { bindQuantity, describe, amount, compose } from './model/lines';

const $ = (s) => document.querySelector(s);
export function syncDraftControls() {
  const count = lines.size;
  $('[data-request]').dataset.file = String(!count && !!memory.file);
  $('[data-label]').textContent = count || memory.file ? 'Моя заявка' : 'Заявка на расчёт';
  $('[data-count]').hidden = !count && !memory.file;
  $('[data-count]').textContent = count ? String(count) : memory.file ? '1 файл' : '';
  const picker = $('[data-size-row]:not([hidden])');
  if (picker) {
    const { add, defaultUnit } = picker.querySelector('[data-add]').dataset;
    if (picker.dataset.sizeRow !== add) {
      // A newly selected size must not inherit the quantity of another size.
      picker.dataset.sizeRow = add;
      picker.querySelector('[data-volume]').value = '';
      picker.querySelector('[data-unit]').value = defaultUnit;
      bindQuantity(picker, add);
    }
  }
  for (const button of document.querySelectorAll('[data-add]')) {
    const added = lines.has(button.dataset.add);
    button.dataset.added = String(added);
    const label = button.querySelector('span') || button;
    button.dataset.original ||= label.textContent;
    label.textContent = added ? (button.dataset.editing === 'true' ? 'Сохранить' : 'В заявке') : button.dataset.original;
    const icon = button.querySelector('img');
    if (icon) icon.hidden = added;
  }
}
function attachment() {
  const file = memory.file;
  $('#attached').hidden = $('#remove-file').hidden = !file;
  $('#format').hidden = !!file;
  $('#attach-label').textContent = file ? 'Заменить' : 'Прикрепить файл';
  $('#filename').textContent = file?.name || '';
  $('#filesize').textContent = file ? `${Math.ceil(file.size / 1024)} КБ` : '';
}
function addPhoto(container, src) {
  if (!src) return;
  const img = new Image(80);
  img.alt = '';
  img.className = 'w-20 shrink-0 mobile:w-14';
  img.src = src;
  container.prepend(img);
}
function render(changed) {
  syncDraftControls();
  if (!$('#draft')) return;
  attachment();
  const populated = lines.size > 0,
    file = !!memory.file;
  if ($('#open-list')) {
    $('#open-list').hidden = !populated;
    $('#open-list').textContent = `Моя заявка · ${lines.size} — изменить список`;
    return;
  }
  const title = populated || file ? 'Моя заявка' : 'Заявка на расчёт';
  $('#request-title').textContent = title;
  $('main nav [aria-current="page"]').textContent = title;
  $('#continue span').textContent = populated
    ? 'Продолжить подбор'
    : file
      ? 'Добавить из каталога'
      : 'Выбрать из каталога';
  $('#free').hidden = populated;
  $('#free').className = file ? 'mb-4' : 'mb-7';
  $('#free-note').hidden = populated;
  $('#free-note').classList.toggle('min-[1151px]:mt-[98px]', file);
  $('#free-note').classList.toggle('min-[1151px]:mt-[82px]', !file);
  $('#free-title').textContent = file ? 'Спецификация' : 'Что нужно рассчитать?';
  $('#free-help').textContent = file
    ? 'Менеджер сам разберёт список из файла. Выбирать те же товары в каталоге не нужно.'
    : 'Прикрепите готовую спецификацию или напишите, какой прокат и в каком количестве вам нужен.';
  $('#note-title').textContent = file ? 'Отправка через мессенджер' : 'Не знаете точную марку или ГОСТ?';
  $('#note-help').textContent = file
    ? 'В Telegram или MAX файл прикрепляют отдельно в чате.'
    : 'Опишите задачу. Менеджер поможет подобрать тип проката и подходящий стандарт.';
  $('#spec-label').textContent =
    populated || file ? 'Комментарий к заявке' : 'Список товаров или комментарий';
  $('#spec').classList.toggle('mobile:h-[140px]', !file && !populated);
  $('#spec').placeholder = populated
    ? 'Укажите, например, длину отрезков или добавьте недостающие позиции'
    : 'Например, профильная труба 40×20×2 мм — 60 м. Нужна помощь с выбором марки стали.';
  $('#attachment').classList.toggle('order-first', !populated);
  $('#upload-box').className =
    'flex flex-wrap items-center gap-3 ' +
    (populated
      ? ''
      : file
        ? 'min-h-[82px] bg-surface px-6 py-3'
        : 'min-h-[104px] justify-center border border-dashed border-line bg-surface p-6');
  $('#chosen').hidden = !populated;
  $('#extras').className = populated
    ? 'mt-7 flex flex-col gap-4'
    : file
      ? 'flex flex-col gap-6 min-[1151px]:gap-[54px]'
      : 'flex flex-col gap-9 mobile:gap-5';
  const list = $('#lines');
  // Do not discard the focused control or a pending edit in an unrelated row.
  for (const row of [...list.children]) {
    if (!lines.has(row.dataset.line)) row.remove();
  }
  let index = 0;
  for (const { id } of lines.values()) {
    const existing = document.getElementById(`line-${id}`);
    const position = list.children[index++];
    if (existing) {
      if (position !== existing) list.insertBefore(existing, position ?? null);
      if (changed?.has(id)) bindQuantity(existing, id);
      continue;
    }
    const row = $('#line-template').content.firstElementChild.cloneNode(true);
    row.id = `line-${id}`;
    row.dataset.line = id;
    const { title, description, image } = describe(id);
    row.querySelector('[data-title]').textContent = title;
    row.querySelector('[data-description]').textContent = description;
    addPhoto(row.querySelector('[data-product]'), image);
    const remove = row.querySelector('[data-remove]');
    remove.setAttribute('aria-label', `Удалить: ${title} ${description}`);
    remove.onclick = () => {
      forget(id);
      render();
      ($('#lines [data-remove]') || $('#spec')).focus({ preventScroll: true });
    };
    row.querySelector('[data-volume]').setAttribute('aria-label', `Количество: ${title} ${description}`);
    row.querySelector('[data-unit]').setAttribute('aria-label', `Единица: ${title} ${description}`);
    bindQuantity(row, id);
    list.insertBefore(row, position ?? null);
  }
}
function bindEditor(form) {
  for (const [id, key] of [
    ['spec', 'comment'],
    ['contact', 'contact'],
    ['destination', 'destination'],
    ['consent', 'consent'],
  ]) {
    const field = $('#' + id),
      property = id === 'consent' ? 'checked' : 'value';
    field[property] = memory[key];
    field.oninput = () => {
      memory[key] = field[property];
      field.removeAttribute('aria-invalid');
      const error = $(`#${id}-error`);
      if (error) error.textContent = '';
    };
  }
  $('#file').onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const error = !/\.(xlsx|pdf|docx)$/i.test(file.name)
      ? 'Выберите XLSX, DOCX или PDF.'
      : file.size > 10 * 1024 * 1024
        ? 'Размер файла превышает 10 МБ.'
        : '';
    $('#file-error').textContent = error + (error && memory.file ? ' Прежний файл сохранён.' : '');
    if (!error) {
      memory.file = file;
      $('#spec-error').textContent = '';
      $('#spec').removeAttribute('aria-invalid');
      render();
    }
  };
  $('#remove-file').onclick = () => {
    memory.file = null;
    $('#file-error').textContent = '';
    render();
    $('#file').focus();
  };
  for (const button of document.querySelectorAll('[data-copy]'))
    button.onclick = async () => {
      const text = [...compose(), memory.comment].filter(Boolean).join('\n');
      const manual = $('#manual-copy');
      manual.hidden = true;
      try {
        await navigator.clipboard.writeText(text);
        $('#copy-status').textContent = 'Список скопирован.';
      } catch {
        $('#copy-status').textContent = 'Скопируйте выделенный текст вручную.';
        manual.hidden = false;
        manual.value = text;
        manual.select();
        manual.focus();
      }
    };
  function preview(on) {
    form.hidden = on;
    $('#preview').hidden = !on;
    $('#manual-copy').hidden = true;
    $('#copy-status').textContent = '';
    if ($('#intro')) $('#intro').hidden = on;
    if (!on) {
      $('#spec').focus();
      return;
    }
    renderPreview();
    $('#preview-title').focus();
    $('#preview-title').scrollIntoView({ block: 'center' });
  }
  function renderPreview() {
    const list = $('#preview-lines');
    list.replaceChildren();
    for (const line of lines.values()) {
      const { title, description, image } = describe(line.id);
      const item = document.createElement('li');
      item.className =
        'flex min-h-[88px] items-center gap-5 px-4 py-3 compact:gap-3 mobile:flex-wrap mobile:px-0';
      addPhoto(item, image);
      const info = document.createElement('div');
      info.className = 'min-w-0 flex-1 wrap-anywhere mobile:basis-[65%]';
      const heading = document.createElement('b');
      heading.className = 'text-base text-link';
      heading.textContent = title;
      const detail = document.createElement('p');
      detail.className = 'mt-1 text-sm';
      detail.textContent = description;
      info.append(heading, detail);
      const volume = document.createElement('b');
      volume.className = 'ml-auto max-w-[42%] text-right wrap-anywhere';
      volume.textContent = amount(line);
      item.append(info, volume);
      list.append(item);
    }
    list.hidden = !lines.size;
    if ($('#preview-labels')) $('#preview-labels').hidden = list.hidden;
    $('#preview-comment').textContent = memory.comment;
    $('#preview-file').textContent = memory.file ? `Файл: ${memory.file.name}` : '';
    $('#preview [data-copy]').hidden = !lines.size && !memory.comment.trim();
  }
  $('#edit').onclick = () => preview(false);
  for (const link of document.querySelectorAll('a[href="#quote"], a[href="#destination"]')) {
    link.onclick = () => {
      if (form.hidden) preview(false);
      if (link.hash === '#destination') $('#destination').focus({ preventScroll: true });
    };
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const contact = memory.contact.trim();
    const validContact =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ||
      (/^\+?[\d\s().-]+$/.test(contact) && /^\d{7,15}$/.test(contact.replace(/\D/g, '')));
    const errors = {
      spec:
        !lines.size && !memory.file && !memory.comment.trim()
          ? 'Добавьте позицию, опишите прокат или прикрепите файл.'
          : '',
      contact: validContact ? '' : 'Укажите тестовый телефон с кодом или почту.',
      consent: memory.consent ? '' : 'Подтвердите согласие для проверки формы.',
    };
    for (const [key, text] of Object.entries(errors)) {
      $('#' + key + '-error').textContent = text;
      $('#' + key).setAttribute('aria-invalid', String(!!text));
    }
    const invalid = form.querySelector('[aria-invalid=true]');
    if (invalid) {
      invalid.focus();
      invalid.reportValidity();
      return;
    }
    preview(true);
  };
  $('#check').disabled = false;
  return renderPreview;
}
export function bindDraft(signal) {
  // Browser Back and reload need not move focus before replacing the page.
  const commitFocused = () => document.querySelector('[data-autosave]:focus')?.blur();
  document.addEventListener('astro:before-preparation', commitFocused, { signal });
  window.addEventListener('pagehide', commitFocused, { signal });
  for (const row of document.querySelectorAll('[data-row]')) bindQuantity(row, row.dataset.row);
  for (const button of document.querySelectorAll('[data-add]'))
    button.onclick = () => {
      const id = button.dataset.add;
      const row = button.closest('[data-row], [data-size-row]');
      const input = row?.querySelector('[data-volume]');
      // On a card, “В заявке” opens the last saved line even if the latest edit was invalid.
      const savedCard = lines.has(id) && row?.closest('[data-pipe-product]');
      if (!savedCard && row?.querySelector('[data-volume-error]') && !input.validity.valid) {
        input.focus();
        return;
      }
      const editing = lines.has(id) && button.dataset.editing === 'true';
      if (lines.has(id) && !editing) {
        if ($('#preview') && !$('#preview').hidden) $('#edit').click();
        navigate(`${request}#line-${id}`);
        return;
      }
      if (input && !input.reportValidity()) return;
      if (!changeLine(id, input?.value.trim() || '', row?.querySelector('[data-unit]').value || button.dataset.defaultUnit || 'м')) return;
      if (button.dataset.pickNote) memory.sizes.set(id, button.dataset.pickNote);
      const same = document.getElementById(id);
      if (same?.hasAttribute('data-row')) bindQuantity(same, id);
      if ($('#preview') && !$('#preview').hidden) $('#edit').click();
      render();
      $('#feedback').textContent = editing ? 'Количество сохранено.' : `Добавлено в заявку. Позиций: ${lines.size}`;
      if (id.startsWith('pick:') || id.startsWith('fit:')) navigate(`${request}#line-${id}`);
    };
  const renderPreview = $('#draft') && bindEditor($('#draft'));
  watchLines(changed => {
    for (const row of document.querySelectorAll('[data-row], [data-size-row]')) {
      const id = row.dataset.row ?? row.dataset.sizeRow;
      if (!changed.has(id)) continue;
      if (!lines.has(id)) {
        row.querySelector('[data-volume]').value = '';
        row.querySelector('[data-unit]').selectedIndex = 0;
      }
      bindQuantity(row, id);
    }
    render(changed);
    if (renderPreview && !$('#preview').hidden) renderPreview();
  }, signal);
  render();
  if (location.hash === '#attachment' && $('#attachment')) {
    $('#attachment').scrollIntoView({ behavior: 'instant', block: 'center' });
    $('#file').focus({ preventScroll: true });
  }
  if (location.hash.startsWith('#line-')) {
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: 'instant', block: 'center' });
    if (/^#line-(pick|fit):/.test(location.hash)) target?.querySelector('[data-volume]').focus({ preventScroll: true });
  }
}
