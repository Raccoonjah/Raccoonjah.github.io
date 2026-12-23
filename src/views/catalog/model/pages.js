export const pageSizes = [2, 5, 10, 20, 50];
export const defaultSize = 10;

const collator = new Intl.Collator('ru', { numeric: true });
const byName = (a, b) => collator.compare(a.name ?? a.title, b.name ?? b.title) || collator.compare(a.grade, b.grade);
const dimensions = p => p.dimensions ?? [p.widthMm ?? p.nominalMm ?? p.diameterMm, p.heightMm ?? 0, p.wallMm];
function bySize(a, b, direction = 1) {
  if (a.sectionId === 'black-sheets' && b.sectionId === a.sectionId) {
    // Compare like axes only. Missing PVL thickness or decking length goes
    // last in either direction; it is neither zero nor the next known axis.
    for (const key of ['thickness', 'width', 'length']) {
      const x = a.attrs[key], y = b.attrs[key];
      if (x === y) continue;
      if (x == null || y == null) return x == null ? 1 : -1;
      return direction * (x - y);
    }
    return 0;
  }
  const left = dimensions(a), right = dimensions(b);
  if (a.sectionId === 'black-sections' && (!left.length || !right.length)) {
    return Number(!left.length) - Number(!right.length);
  }
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff) return direction * diff;
  }
  return 0;
}
const orders = {
  name: byName,
  reverse: (a, b) => byName(b, a),
  small: bySize,
  large: (a, b) => bySize(a, b, -1),
};

export function resultPage(matches, order, requestedPage, size) {
  const results = order ? [...matches].sort(orders[order]) : matches;
  const total = results.length;
  const pages = Math.ceil(total / size);
  const page = Math.max(1, Math.min(pages, Math.trunc(requestedPage) || 1));
  const start = (page - 1) * size;
  const rows = results.slice(start, start + size);
  return { rows, page, pages, total, first: total ? start + 1 : 0, last: start + rows.length };
}

export function pageNumbers(page, pages) {
  const numbers = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(page - n) <= 1 || (page < 3 && n <= 3) || (page > pages - 2 && n > pages - 3))
      numbers.push(n);
    else if (numbers.at(-1) !== null) numbers.push(null);
  }
  return numbers;
}
