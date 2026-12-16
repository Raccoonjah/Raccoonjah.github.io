export const pageSizes = [2, 5, 10, 20, 50];
export const defaultSize = 10;

const byName = (a, b) => a.title.localeCompare(b.title, 'ru') || a.grade.localeCompare(b.grade, 'ru');
const bySize = (a, b) =>
  (a.widthMm ?? a.nominalMm ?? a.diameterMm) - (b.widthMm ?? b.nominalMm ?? b.diameterMm) ||
  (a.heightMm ?? 0) - (b.heightMm ?? 0) || a.wallMm - b.wallMm;
const orders = {
  name: byName,
  reverse: (a, b) => byName(b, a),
  small: bySize,
  large: (a, b) => bySize(b, a),
};

export function pipePage(matches, order, requestedPage, size) {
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
