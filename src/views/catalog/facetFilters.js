import { changeFacet } from '@/entities/catalog';
import { optionText, selectionLabel } from './model/facetDisplay.js';

function controlFor(root) {
  const find = selector => root.querySelector(selector);
  const trigger = find('[data-filter]');
  const rows = [...root.querySelectorAll('[data-option]')].map((row, index) => {
    const input = row.querySelector('input');
    const count = row.querySelector('[data-option-count]');
    count.id = `${trigger.id}-${index}-count`;
    input.setAttribute('aria-describedby', count.id);
    return { row, input, count };
  });
  return {
    root, trigger, rows, box: find('[data-facet-control]'), label: find('[data-filter-label]'),
    panel: find('[data-facet-panel]'), list: find('[data-options]'), clear: find('[data-clear-filter]'),
    search: find('[data-option-search]'), erase: find('[data-clear-option-search]'),
    empty: find('[data-options-empty]'), reset: find('[data-clear-options]'),
    info: find('[data-facet-info]'), hint: find('[role=tooltip]'),
  };
}

// The list query only changes visibility. Hidden checks still contribute to OR.
function narrow({ trigger, rows, list, search, erase, empty }) {
  const query = optionText(search?.value ?? '', trigger.dataset.filter);
  if (erase) erase.hidden = !search.value;
  for (const { row } of rows) row.hidden = row.hasAttribute('data-other-scale') || !row.dataset.option.includes(query);
  for (const group of list.children) group.hidden = !group.querySelector('[data-option]:not([hidden])');
  empty.hidden = !!list.querySelector('[data-option]:not([hidden])');
}

function paint(control, field, selected) {
  const { key, label, options } = field;
  const { trigger, rows, clear, reset, box, info, panel } = control;
  const choices = selected[key] ?? [];
  const checked = [];
  // Controls and options come from the unfiltered scope. Update in place to
  // preserve checkbox focus, scroll offset and the local list search.
  const byValue = new Map(options.map(option => [option.value, option]));
  for (const { row, input, count } of rows) {
    const option = byValue.get(input.value);
    input.checked = choices.includes(option.value);
    input.disabled = option.disabled && !input.checked;
    row.toggleAttribute('data-other-scale', !!option.hidden && !input.checked);
    count.textContent = option.count;
    if (input.checked) checked.push(option);
  }
  const active = checked.length > 0;
  if (info) {
    const other = key === 'diameter' ? 'cross' : 'diameter';
    // Even a contradictory bookmark must allow both filters to be cleared.
    trigger.disabled = !active && !!selected[other]?.length;
    info.hidden = !trigger.disabled;
    if (info.hidden) control.hint.hidden = true;
  }
  const text = active ? selectionLabel(key, checked) : label;
  box.dataset.active = String(active);
  control.label.textContent = text;
  trigger.setAttribute('aria-label', active ? `${label}: ${text}` : label);
  trigger.title = active ? text : '';
  panel.setAttribute('aria-label', label);
  clear.setAttribute('aria-label', `Очистить фильтр «${label}»`);
  clear.hidden = reset.disabled = !active;
  narrow(control);
}

export function bindFacetFilters(grid, typeId, signal, apply) {
  const controls = [...grid.querySelectorAll('[data-facet]')].map(controlFor);
  let selected, open, tip;

  function hideTip() {
    if (tip) tip.hint.hidden = true;
    tip = null;
  }
  function close(restoreFocus = false) {
    hideTip();
    if (!open) return;
    open.trigger.setAttribute('aria-expanded', 'false');
    open.panel.hidden = true;
    if (restoreFocus) open.trigger.focus({ preventScroll: true });
    open = null;
  }
  function show(control, keyboard) {
    close();
    open = control;
    const { trigger, panel, list, search, rows } = control;
    if (search) search.value = '';
    narrow(control);
    trigger.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    list.scrollTop = 0;
    const first = rows.find(r => r.input.checked) ?? rows.find(r => !r.row.hidden && !r.input.disabled);
    if (keyboard) (search ?? first?.input)?.focus({ preventScroll: true });
    first?.row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  for (const control of controls) {
    const { trigger, list, rows, clear, reset, info, search, erase } = control;
    const change = choices => apply(changeFacet(typeId, selected, trigger.dataset.filter, choices));
    trigger.onclick = event => open === control ? close() : show(control, event.detail === 0);
    trigger.onkeydown = event => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      show(control, true);
    };
    list.onchange = () => change(rows.filter(r => r.input.checked).map(r => r.input.value));
    clear.onclick = () => {
      close();
      trigger.focus({ preventScroll: true });
      change([]);
    };
    reset.onclick = () => {
      change([]);
      (search ?? trigger).focus({ preventScroll: true });
    };
    if (search) {
      search.oninput = () => {
        narrow(control);
        list.scrollTop = 0;
      };
      erase.onclick = () => {
        search.value = '';
        narrow(control);
        search.focus({ preventScroll: true });
      };
    }
    if (info) {
      const reveal = () => {
        tip = control;
        control.hint.hidden = false;
      };
      info.onfocus = info.onclick = reveal;
      info.onpointerenter = event => { if (event.pointerType === 'mouse') reveal(); };
      info.onpointerleave = event => { if (event.pointerType === 'mouse') hideTip(); };
      info.onblur = hideTip;
    }
  }
  const dismiss = event => {
    if (tip && !tip.info.contains(event.target)) hideTip();
    if (open && !open.root.contains(event.target)) close();
  };
  document.addEventListener('pointerdown', dismiss, { signal });
  document.addEventListener('focusin', dismiss, { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (open || tip)) {
      event.preventDefault();
      close(true);
    }
  }, { signal });
  return (values, fields) => {
    selected = values;
    fields.forEach((field, i) => paint(controls[i], field, selected));
  };
}
