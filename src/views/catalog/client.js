import { types, profileDestination } from '@/entities/catalog';
import { pipes, profile } from '@/shared/lib/routes';
import { bindResults } from './results.js';
import { bindPipeCard, bindProductLinks } from './pipeCard.js';

function bindMetals({ metal, onMetalChange }) {
  const buttons = document.querySelectorAll('[data-metal-picker] [data-metal]');
  function select(id) {
    for (const button of buttons) {
      const selected = button.dataset.metal === id;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  select(metal);
  for (const button of buttons) {
    button.onclick = () => {
      const id = button.dataset.metal;
      const url = new URL(location.href);
      if (url.searchParams.get('metal') === id) return;
      // Update this entry in place: Back should leave the overview, not cycle tabs.
      url.searchParams.set('metal', id);
      history.replaceState(history.state, '', url);
      select(id);
      onMetalChange(id);
    };
  }
}

export function bindCatalog(signal, resume, selection) {
  if (location.pathname === profile) {
    location.replace(profileDestination(pipes, new URL(location.href)));
    return;
  }
  if (document.querySelector('[data-metal-picker]')) bindMetals(selection);
  const results = document.querySelector('[data-pipe-view]');
  if (results) {
    if (results.closest('[data-current-section="black-pipes"]')) bindProductLinks(results, signal);
    return bindResults(results, signal, resume);
  }
  const product = document.querySelector('[data-pipe-product]');
  if (product) return bindPipeCard(product, signal);
  const need = document.querySelector('#need');
  if (!need) return;
  const section = document.querySelector('[data-current-section]');
  const id = new URLSearchParams(location.search).get('type');
  const type = types.find(t => t.id === id && t.section.id === section?.dataset.currentSection);
  if (type) {
    need.hidden = false;
    need.querySelector('[data-need-title]').textContent = type.title;
    need.querySelector('[data-add]').dataset.add = type.id;
    if (location.hash === '#need') need.scrollIntoView({ behavior: 'instant' });
  }
}
