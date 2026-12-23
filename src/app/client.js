import { catalog, pipes, profile, request } from '@/shared/lib/routes';
import { catalogLocation, directionPath, productSections, profileDestination, sectionPath } from '@/entities/catalog';
import { bindNavigation } from '@/widgets/navigation/client';
import { bindCatalog } from '@/views/catalog/client';
import { bindDraft } from '@/widgets/request/client';
import { hasPrivateData, memory, loadLines } from '@/entities/draft';

let listeners, restorePosition, currentMetal, requestSource;
const backKey = 'polar:pilot:back';
let back = { href: catalog, y: 0 };
try {
  // Read the old, tab-local bookmark once. New return paths belong to
  // the request history entry, so F5 retains them but a new tab does not.
  const saved = JSON.parse(sessionStorage.getItem(backKey));
  sessionStorage.removeItem(backKey);
  if (saved?.href.startsWith(catalog) && new URL(saved.href, location.href).origin === location.origin) {
    const source = new URL(saved.href, location.href);
    if (source.pathname === profile) saved.href = profileDestination(pipes, source);
    const { direction, legacy } = catalogLocation(source);
    back = legacy ? { href: directionPath(direction.id), y: 0 } : saved;
  }
} catch {
  /* use the overview */
}

// Only catalogue navigation belongs in history, never a contact, attachment
// or unsubmitted text. Keep the actual history entry for results/cards.
document.addEventListener('astro:before-preparation', ({ from, to }) => {
  requestSource = undefined;
  if (from.pathname.startsWith(catalog) && !to.pathname.startsWith(catalog)) {
    // In-place filters may be newer than Astro's `from`.
    const source = from.pathname === location.pathname ? new URL(location.href) : from;
    const href = new URL(source.pathname, location.href);
    // During Back, location already points at the destination, not the selected tab.
    if (source.pathname === catalog && currentMetal) href.searchParams.set('metal', currentMetal);
    const fields = ['type', 'size', 'wall', 'grade', 'coating', 'standard', 'view', 'sort', 'limit', 'page'];
    // When a structural branch has only one known value, a previously
    // selected condition remains removable even without a select control.
    for (const field of document.querySelectorAll('[data-filter], [data-condition]'))
      fields.push(field.dataset.filter ?? field.dataset.condition);
    for (const name of new Set(fields)) {
      for (const value of source.searchParams.getAll(name)) {
        if (value) href.searchParams.append(name, value);
      }
    }
    if (/^#([a-zA-Z]\d+|D[\da-f]{12}|table|need)$/.test(source.hash)) href.hash = source.hash;
    back = { href: href.pathname + href.search + href.hash, y: window.scrollY };
    if (to.pathname === request && location.pathname === source.pathname &&
        productSections.some(s => source.pathname.startsWith(sectionPath(s)))) {
      requestSource = { href: source.pathname + source.search + source.hash, y: window.scrollY, index: history.state.index };
    }
  }
  if (!to.pathname.startsWith(catalog) && to.pathname !== request) memory.search = '';
});
document.addEventListener('astro:before-swap', () => listeners?.abort());
// Keep text links and row geometry intact if a decorative photo fails to load.
function hideMissingPhoto(image) {
  if (image instanceof HTMLImageElement && image.alt === '' && image.complete && !image.naturalWidth)
    image.classList.add('invisible');
}
document.addEventListener('error', (event) => hideMissingPhoto(event.target), true);
function mount() {
  listeners?.abort();
  loadLines();
  document.querySelectorAll('img[alt=""]').forEach(hideMissingPhoto);
  listeners = new AbortController();
  if (location.pathname === request) {
    back = history.state?.requestBack ?? requestSource ?? back;
    if (!history.state?.requestBack) history.replaceState({ ...history.state, requestBack: back }, '');
  }
  requestSource = undefined;
  const source = location.pathname === request ? new URL(back.href, location.href) : new URL(location.href);
  const { direction, section } = catalogLocation(source);
  const setMenuMetal = bindNavigation(listeners.signal, section?.id);
  function setMetal(id) {
    currentMetal = id;
    setMenuMetal(id);
    for (const link of document.querySelectorAll('[data-catalog-link]')) {
      link.href = id ? directionPath(id) : catalog;
    }
  }
  setMetal(direction?.id);
  bindCatalog(listeners.signal, restorePosition != null, { metal: currentMetal, onMetalChange: setMetal });
  bindDraft(listeners.signal);
  const link = document.querySelector('#continue');
  if (link) {
    link.href = back.href;
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (back.index === history.state.index - 1) {
        event.preventDefault();
        history.back();
        return;
      }
      restorePosition = back.y;
    };
  }
  if (restorePosition != null && location.pathname.startsWith(catalog)) {
    const y = restorePosition;
    restorePosition = null;
    requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' }));
  }
}
document.addEventListener('astro:page-load', mount);
window.addEventListener('pageshow', (e) => {
  if (e.persisted) mount();
});
window.addEventListener('beforeunload', (event) => {
  if (hasPrivateData()) {
    event.preventDefault();
    event.returnValue = true;
  }
});
