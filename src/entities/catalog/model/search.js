// Keep dimensions atomic: 40x20x2 must not match 40x20x2.5 or 40x20x2x6000.
export function normalize(value) {
  return value
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/(\d),(?=\d)/g, '$1.')
    .replace(/(\d)\s*[xх×]\s*(?=\d)/g, '$1x')
    .replace(/[ø⌀]/g, ' ')
    .replace(/(\d)мм(?=\s|$)/gu, '$1')
    .trim();
}
const terms = (value) =>
  normalize(value)
    .split(/\s+/)
    .filter((v) => v && v !== 'мм');
const stem = (word) =>
  word
    .replace(/^(труб)(а|ы|у|ой|ные|ного|ный)?$/, '$1')
    .replace(/(альн|ильн|ованн|еющ|медн|стальн)(ая|ые|ый|ое)$/u, '$1');
export const matchesText = (text, query) => {
  const tokens = terms(query),
    normalized = normalize(text);
  return tokens.length > 0 && tokens.every((t) => normalized.includes(stem(t)));
};
export function matchProducts(rows, query) {
  const tokens = terms(query);
  if (!tokens.length) return [];
  return rows.filter((row) => {
    const dim = [row.widthMm ?? row.diameterMm, row.heightMm, row.wallMm].filter((n) => n != null);
    const text = [row.title, row.grade, row.standard, row.material, row.surface, row.lengthMm]
      .filter(Boolean)
      .join(' ');
    return tokens.every((token) => {
      if (/^\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)+$/.test(token)) {
        const parts = token.split('x');
        return parts.length <= dim.length && parts.every((n, i) => Number(n) === dim[i]);
      }
      if (/^\d+(?:\.\d+)?$/.test(token))
        return dim.includes(Number(token)) || row.lengthMm === Number(token) || terms(text).includes(token);
      return matchesText(text, token);
    });
  });
}
