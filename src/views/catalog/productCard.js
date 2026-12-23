import { navigate } from 'astro:transitions/client';
import { bindCardVisit } from './results.js';

function plainClick(event) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

// Keep the source history entry, not a copy of its query or form fields in
// the product URL. Each alternative is still an ordinary step in Back/Forward.
export function bindProductLinks(root, signal) {
  root.addEventListener('click', event => {
    const link = event.target.closest('[data-product-link]');
    if (!link || !plainClick(event)) return;
    const pipeOrigin = root.hasAttribute('data-pipe-view') ? {
      index: history.state.index, path: location.pathname, row: link.dataset.productLink,
      photo: root.dataset.pipeView === 'photo',
    } : history.state.pipeOrigin;
    if (!pipeOrigin) return;
    event.preventDefault();
    navigate(link.href, { state: { pipeOrigin }, info: { pipeRow: pipeOrigin.row } });
  }, { signal });
}

export function bindProductCard(card, signal) {
  bindProductLinks(card, signal);
  const { pipeOrigin: origin, index } = history.state;
  if (origin && origin.index < index) {
    const back = card.querySelector('#pipe-back');
    const search = bindCardVisit(card, signal) ?? (origin.photo ? '?view=photo' : '');
    back.setAttribute('href', `${origin.path}${search}#${origin.row}`);
    back.querySelector('[data-return-label]').textContent = 'Назад к результатам';
    back.onclick = event => {
      if (!plainClick(event)) return;
      event.preventDefault();
      history.go(origin.index - index);
    };
    if (origin.photo) {
      const more = card.querySelector('#pipe-more');
      const url = new URL(more.href);
      url.searchParams.set('view', 'photo');
      more.href = url.href;
    }
  }
  const zoom = card.querySelector('#pipe-zoom');
  card.querySelector('#pipe-photo').onclick = () => zoom.showModal();
  zoom.onclick = event => {
    if (event.target === zoom || event.target.closest('button')) zoom.close();
  };
  const copy = card.querySelector('#pipe-copy');
  const manual = card.querySelector('#pipe-manual');
  const label = copy.querySelector('[data-copy-label]');
  let timer;
  copy.onclick = async () => {
    clearTimeout(timer);
    manual.hidden = true;
    const reset = () => {
      copy.removeAttribute('data-copied');
      label.textContent = 'Скопировать';
    };
    try {
      await navigator.clipboard.writeText(copy.dataset.text);
      copy.setAttribute('data-copied', '');
      label.textContent = 'Скопировано';
      timer = setTimeout(reset, 2500);
    } catch {
      reset();
      manual.hidden = false;
      const text = manual.querySelector('textarea');
      text.focus();
      text.select();
    }
  };
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
}
