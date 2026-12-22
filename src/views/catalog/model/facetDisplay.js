// List queries match parts of printed values, not product names or group titles.
export function optionText(text) {
  return text.toLowerCase().replace(/\s+/g, '').replace(/^ду/, 'dn').replace(/^⌀/, 'ø')
    .replaceAll(',', '.').replace(/(\d)[хx](?=\d)/g, '$1×');
}

export function optionSearch(key, option) {
  const text = option.tag ?? option.label;
  return optionText(key === 'diameter' && /^\d/.test(text) ? `Ø${text}` : text);
}

export function selectionLabel(key, options) {
  const tags = options.map(o => o.tag ?? o.label);
  const text = tags.join(', ');
  switch (key) {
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
