import { pipes, pipeInventory } from './ranges/pipes.js';
import { mm } from './ranges/shared.js';

// Replace, rather than supplement, a legacy size. Clearing the visible facet
// must also clear the constraint that originally came from the bookmark.
export function pipeParams(source, typeId) {
  const params = new URLSearchParams(source);
  const sizes = params.getAll('size');
  params.delete('size');
  for (const value of sizes) {
    const size = value.replace(/\s/g, '').replaceAll(',', '.');
    const pair = size.match(/^(\d+(?:\.\d+)?)[xх×](\d+(?:\.\d+)?)$/i);
    const nominal = size.match(/^(?:ду|du|dn)(\d+)$/i);
    if (pair) params.append('cross', mm(Number(pair[1]), Number(pair[2])));
    else if (nominal && typeId === 'black-pipes-09') params.append('nominal', nominal[1]);
    else if (nominal && typeId === 'black-pipes-06') params.append('dn', nominal[1]);
    else if (nominal) params.append('diameter', `DN ${nominal[1]}`);
    else if (/^[Ø⌀]?\d+(?:\.\d+)?$/i.test(size)) params.append('diameter', size.replace(/^[Ø⌀]/i, ''));
    else params.append('size', value); // unknown sizes remain visible and removable
  }
  if (!typeId && !params.has('material') && params.has('grade')) {
    for (const grade of params.getAll('grade')) params.append('material', grade);
    params.delete('grade');
  }
  return params;
}

function destination(root, kind, params, product) {
  if (product) {
    for (const key of kind.fields) {
      const value = product.facetValues[key] ?? product.attrs[key];
      if (value == null || params.has(key)) continue;
      for (const part of [value].flat()) params.append(key, String(part));
    }
  }
  const path = kind ? `${root}${kind.path}/` : root;
  return `${path}${params.size ? '?' + params : ''}#${product?.id ?? 'table'}`;
}

export function pipeProductPath(root, product) {
  const kind = pipes.kinds.find(k => k.id === product.typeId);
  return destination(root, kind, new URLSearchParams(), product);
}

export function profileDestination(root, { searchParams, hash }) {
  const product = pipeInventory.find(p => p.attrs.cross && p.id === hash.slice(1));
  const type = searchParams.get('type');
  const coating = searchParams.get('coating');
  const path = coating === 'zinc' ? 'galvanized-profile' : coating === 'steel' ? 'steel-profile' : '';
  const kind = pipes.kinds.find(k => k.id === product?.typeId) ??
    pipes.kinds.find(k => k.fields.includes('cross') && (k.id === type || k.path === type || k.path === path));
  const params = pipeParams(searchParams, kind?.id);
  if (kind) params.delete('type');
  if (path) params.delete('coating');
  if (!kind) {
    const query = params.get('q')?.trim() ?? '';
    params.set('q', /профильн/i.test(query) ? query : `профильные ${query}`.trim());
  }
  return destination(root, kind, params, product);
}
