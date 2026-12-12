import { catalog, request } from '@/shared/lib/routes';
import { bindNavigation } from '@/widgets/navigation/client';
import { bindCatalog } from '@/views/catalog/client';
import { bindDraft } from '@/widgets/request/client';
import { hasPrivateData, memory, loadLines } from '@/entities/draft';

let listeners, restorePosition;
const backKey = 'polar:pilot:back';
let back = { href: catalog, y: 0 };
try {
  const saved = JSON.parse(sessionStorage.getItem(backKey));
  if (saved?.href.startsWith(catalog) && new URL(saved.href, location.href).origin === location.origin)
    back = saved;
} catch {
  /* use the overview */
}

// Only retain catalogue navigation, never a search string or a form field.
document.addEventListener('astro:before-preparation', ({ from, to }) => {
  if (from.pathname.startsWith(catalog) && !to.pathname.startsWith(catalog)) {
    const href = new URL(from.pathname, location.href);
    for (const name of ['type', 'size', 'wall', 'grade', 'coating', 'standard']) {
      const value = from.searchParams.get(name);
      if (value) href.searchParams.set(name, value);
    }
    if (/^#(b\d+|table|need)$/.test(from.hash)) href.hash = from.hash;
    back = { href: href.pathname + href.search + href.hash, y: window.scrollY };
    try {
      sessionStorage.setItem(backKey, JSON.stringify(back));
    } catch {
      /* memory only */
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
  document.querySelectorAll('img[alt=""]').forEach(hideMissingPhoto);
  listeners = new AbortController();
  bindNavigation(listeners.signal);
  bindCatalog();
  bindDraft();
  const link = document.querySelector('#continue');
  if (link) {
    link.href = back.href;
    link.onclick = () => {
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
  if (e.persisted) {
    loadLines();
    mount();
  }
});
window.addEventListener('beforeunload', (event) => {
  if (hasPrivateData()) {
    event.preventDefault();
    event.returnValue = true;
  }
});
