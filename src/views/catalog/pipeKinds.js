// A single list moves into a native modal only on phones. The desktop rail
// and anchored dropdown stay in the flow of the results page.
export function bindPipeKinds(root, cards, signal) {
  const bar = root.querySelector('#kinds-bar');
  const button = root.querySelector('#kinds-button');
  const dialog = root.querySelector('#kinds-dialog');
  const panel = root.querySelector('#kind-links');
  const list = root.querySelector('#kind-list');
  const current = list.querySelector('[aria-current]');
  const initial = current ?? list.querySelector('[data-kind]');
  const phone = matchMedia('(width <= 700px)');
  const rail = matchMedia('(width >= 1352px)');
  const destinations = [...panel.querySelectorAll('a'), ...cards].map(link => [link, new URL(link.href)]);
  let open = false;
  let lastY = scrollY;

  function fit() {
    if (!open || dialog.open) return;
    const top = button.getBoundingClientRect().bottom + 8;
    panel.style.maxHeight = `${Math.max(0, innerHeight - top - 16)}px`;
  }
  function close(restore = false) {
    open = false;
    button.setAttribute('aria-expanded', 'false');
    if (dialog.open) {
      dialog.close();
      root.append(panel);
    }
    panel.hidden = !rail.matches;
    panel.style.removeProperty('max-height');
    if (restore && !rail.matches) button.focus({ preventScroll: true });
  }
  function show(keyboard) {
    open = true;
    button.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    if (phone.matches) {
      dialog.append(panel);
      dialog.showModal();
    } else {
      // In a short landscape viewport, reveal enough space for one full item.
      const available = innerHeight - button.getBoundingClientRect().bottom - 24;
      if (available < 104) window.scrollBy({ top: 104 - available, behavior: 'instant' });
      fit();
    }
    list.scrollTop = 0;
    const bottom = initial.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
    if (bottom > 0) list.scrollTop = bottom + 32;
    if (keyboard || dialog.open) initial.focus({ preventScroll: true });
  }
  button.onclick = event => open ? close() : show(event.detail === 0);
  root.querySelector('#close-kinds').onclick = () => close(true);
  dialog.oncancel = event => { event.preventDefault(); close(true); };
  if (current) current.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (open) close(true);
  };
  const jump = root.querySelector('#jump-kinds');
  if (jump) jump.onclick = () => {
    close();
    root.closest('[data-catalog-page]').querySelector('a[href="#table"]').click();
  };
  root.onkeydown = event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close(true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.target === button) return open ? initial.focus() : show(true);
    const links = [...panel.querySelectorAll('a')].filter(link => link.offsetWidth);
    const index = links.indexOf(event.target);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: links.length - 1 };
    links[(next[event.key] + links.length) % links.length]?.focus();
  };
  function dismiss(event) {
    if (open && !root.contains(event.target)) close();
  }
  document.addEventListener('pointerdown', dismiss, { signal });
  document.addEventListener('focusin', dismiss, { signal });
  function reset() {
    close();
    delete bar.dataset.floating;
    lastY = scrollY;
  }
  reset();
  phone.addEventListener('change', reset, { signal });
  rail.addEventListener('change', reset, { signal });
  window.addEventListener('resize', fit, { signal });
  window.addEventListener('scroll', () => {
    if (current && phone.matches && !open) {
      // The original 48px slot remains in place when the bar becomes fixed.
      const up = scrollY < lastY && root.getBoundingClientRect().bottom <= 0;
      bar.toggleAttribute('data-floating', up);
    } else fit();
    lastY = scrollY;
  }, { signal, passive: true });

  return view => {
    for (const [link, url] of destinations) {
      url.search = view === 'photo' ? '?view=photo' : '';
      link.href = url.pathname + url.search + url.hash;
    }
  };
}
