// Section and category links use partial text; product matches use searchInventory.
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
