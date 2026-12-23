// List queries match parts of printed values, not product names or group titles.
export function optionText(text, key) {
  if (key === 'cross') text = text.replace(/(\d)\s+(?=\d)/g, '$1×').split(/[хx×]/i, 2).join('×');
  return text.toLowerCase().replace(/\s+/g, '').replace(/^ду/, 'dn').replace(/^⌀/, 'ø')
    .replace(/[‐‑‒–—−]/g, '-').replace(/^ст\.(?=\d)/, 'ст')
    .replaceAll(',', '.').replace(/(\d)[хx](?=\d)/g, '$1×');
}

export function optionSearch(key, option) {
  const text = option.tag ?? option.label;
  const value = optionText(key === 'diameter' && /^\d/.test(text) ? `Ø${text}` : text);
  return key === 'cross' ? `${value} ${value.split('×').reverse().join('×')}` : value;
}

export function selectionLabel(key, options) {
  const tags = options.map(o => o.tag ?? o.label);
  const text = tags.join(', ');
  switch (key) {
    case 'thickness':
    case 'width':
    case 'length': return text.endsWith(' м') ? text : `${text} мм`;
    case 'size':
    case 'legA':
    case 'legB':
    case 'height':
    case 'side':
    case 'acrossFlats':
    case 'section':
    case 'barrierSize': return `${text} мм`;
    case 'wall': return `Стенка ${text} мм`;
    case 'cross': return `${text} мм`;
    case 'conditional': return `НКТ ${text}`;
    case 'diameter': {
      if (/^\d/.test(text)) return `Ø ${text} мм`;
      if (tags.every(t => t.startsWith('Ø'))) return `${text} мм`;
      return text;
    }
    default: return text;
  }
}
