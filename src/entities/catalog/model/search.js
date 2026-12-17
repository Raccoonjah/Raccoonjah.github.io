// Keep dimensions atomic: 40x20x2 must not match 40x20x2.5 or 40x20x2x6000.
export function normalize(value) {
  return value
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[‐‑–—]/g, '-')
    .replace(/(\d),(?=\d)/g, '$1.')
    .replace(/(\d)\s*[xх×]\s*(?=\d)/g, '$1x')
    .replace(/[ø⌀]/g, ' ')
    .replace(/(\d)мм(?=\s|$)/gu, '$1')
    .trim();
}
const terms = (value) => normalize(value).split(/\s+/).filter((v) => v && v !== 'мм');
const stem = (word) => word
  .replace(/^(труб)(а|ы|у|е|ой|ам|ами|ах|ные|ного|ный)$/, '$1')
  .replace(/(н|кругл|еющ)(ая|ые|ый|ое|ую|ой|ых|ого|ому|ом|ыми|ым)$/u, '$1')
  .replace(/^сечени[еяюи]$/, 'сечени');

export function matchesText(text, query) {
  const tokens = terms(query);
  const normalized = normalize(text);
  return tokens.length > 0 && tokens.every((t) => normalized.includes(stem(t)));
}

// Shape belongs to the individual cross-section, not the type or the coating.
export function pipeShape(row) {
  if (row.diameterMm != null || row.nominalMm != null) return 'Круглые трубы';
  if (row.widthMm == null || row.heightMm == null) return '';
  return row.widthMm === row.heightMm ? 'Квадратные трубы' : 'Прямоугольные трубы';
}

export function matchProducts(rows, query, { standardNumber = false } = {}) {
  const tokens = terms(query);
  if (!tokens.length) return [];
  const diameter = query.match(/[ø⌀]\s*(\d+(?:[.,]\d+)?)/i);
  return rows.filter((row) => {
    if (diameter && row.diameterMm !== Number(diameter[1].replace(',', '.'))) return false;
    const dim = [row.widthMm ?? row.nominalMm ?? row.diameterMm, row.heightMm, row.wallMm].filter((n) => n != null);
    const words = terms([
      row.title, row.grade, row.standard, row.material, row.surface, row.lengthMm,
      pipeShape(row), 'сечение', row.nominalMm != null && 'Ду',
      standardNumber && row.standard?.match(/\d+(?=-)/)?.[0],
    ].filter(Boolean).join(' '));
    return tokens.every((token) => {
      if (/^\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)+$/.test(token)) {
        const parts = token.split('x');
        return parts.length <= dim.length && parts.every((n, i) => Number(n) === dim[i]);
      }
      if (/^\d+(?:\.\d+)?$/.test(token))
        return dim.includes(Number(token)) || row.lengthMm === Number(token) || words.includes(token);
      if (/\d/.test(token)) return words.includes(token);
      return words.some((word) => word.startsWith(stem(token)));
    });
  });
}
