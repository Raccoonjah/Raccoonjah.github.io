import { changeFacet, productCount } from '@/entities/catalog';

// Draft changes update every counter but not the result rows or the address.
// Moving to another dropdown keeps the draft, so several fields can be applied together.
export function bindFacetFilters(grid, typeId, signal, evaluate, apply) {
  const template = grid.parentElement.querySelector('#facet-option').content.firstElementChild;
  const controls = [...grid.querySelectorAll('[data-facet]')].map(root => ({
    root,
    trigger: root.querySelector('[data-filter]'),
    clear: root.querySelector('[data-clear-filter]'),
    panel: root.querySelector('[data-facet-panel]'),
    list: root.querySelector('[data-options]'),
    submit: root.querySelector('[data-apply]'),
  }));
  let applied, draft, open;

  function close(restoreFocus = false) {
    if (!open) return;
    open.trigger.setAttribute('aria-expanded', 'false');
    open.panel.hidden = true;
    if (restoreFocus) open.trigger.focus({ preventScroll: true });
    open = null;
  }

  function show(control, keyboard) {
    close();
    open = control;
    const { trigger, panel, list, submit } = control;
    trigger.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    const first = list.querySelector(':checked') ?? list.querySelector('input:enabled');
    if (keyboard) (first ?? submit).focus({ preventScroll: true });
    if (first) first.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function paint({ fields, matches }) {
    const action = `Показать ${productCount(matches.length)}`;
    fields.forEach(({ key, label, options, switcher }, i) => {
      const { root, trigger, list, clear, submit } = controls[i];
      const chosen = draft[key] ?? [];
      // Only a structural switch replaces inputs. Keep checkbox focus and scroll
      // position intact while the other selections change the available counts.
      if (trigger.dataset.filter !== key || list.childElementCount !== options.length) {
        trigger.dataset.filter = key;
        clear.setAttribute('aria-label', `Очистить фильтр «${label}»`);
        list.replaceChildren(...options.map(({ value, label }, j) => {
          const row = template.cloneNode(true);
          const input = row.querySelector('input');
          input.value = value;
          input.setAttribute('aria-label', label);
          const count = row.querySelector('[data-option-count]');
          count.id = `${trigger.id}-${j}-count`;
          input.setAttribute('aria-describedby', count.id);
          row.querySelector('[data-value]').textContent = label;
          return row;
        }));
        list.scrollTop = 0;
      }
      const checked = [];
      options.forEach(({ value, label, count, disabled }, j) => {
        const row = list.children[j];
        const input = row.querySelector('input');
        input.checked = chosen.includes(value);
        // A different facet can reduce an already checked value to zero.
        // It must still be possible to uncheck that value.
        input.disabled = disabled && !input.checked;
        if (input.checked) checked.push(label);
        row.querySelector('[data-option-count]').textContent = count;
      });
      const singleMode = switcher && checked.length === 1;
      root.querySelector('[data-facet-control]').dataset.active = String(!!checked.length);
      trigger.querySelector('[data-filter-label]').textContent = singleMode ? checked[0] : label;
      trigger.querySelector('[data-selected]').textContent = checked.length ? ` · ${checked.length}` : '';
      trigger.title = checked.join(', ');
      clear.hidden = !checked.length;
      submit.disabled = !matches.length;
      submit.textContent = action;
    });
  }

  for (const control of controls) {
    const { trigger, clear, list, submit } = control;
    trigger.onclick = event => open === control ? close() : show(control, event.detail === 0);
    trigger.onkeydown = event => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      show(control, true);
    };
    list.onchange = () => {
      const choices = [...list.querySelectorAll(':checked')].map(input => input.value);
      draft = changeFacet(typeId, draft, trigger.dataset.filter, choices);
      paint(evaluate(draft));
    };
    submit.onclick = () => {
      close(true);
      apply(draft);
    };
    clear.onclick = () => {
      close();
      trigger.focus({ preventScroll: true });
      const key = trigger.dataset.filter;
      draft = changeFacet(typeId, draft, key, []);
      // Clear immediately without committing other, still pending, checkboxes.
      if (applied[key]) {
        applied = changeFacet(typeId, applied, key, []);
        apply(applied);
      } else paint(evaluate(draft));
    };
  }
  grid.onkeydown = event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close(true);
    }
  };
  const dismiss = event => {
    if (open && !open.root.contains(event.target)) close();
  };
  document.addEventListener('pointerdown', dismiss, { signal });
  document.addEventListener('focusin', dismiss, { signal });

  return {
    current: () => draft,
    sync(selected, result) {
      if (selected !== applied) draft = applied = selected;
      paint(draft === applied ? result : evaluate(draft));
    },
  };
}
