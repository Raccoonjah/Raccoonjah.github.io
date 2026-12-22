// Normalize a multiplication sign only in a numeric expression. In 9ХС and
// 10Х23Н18 the Cyrillic letter is part of the grade, not an extra dimension.
function words(value, pipe = false) {
  return String(value).toLowerCase().replaceAll('ё', 'е').replaceAll('m', 'м')
    .replace(/[‐‑–—]/g, '-').replace(/(\d),(?=\d)/g, '$1.')
    .replace(/(\d)мм(?=\s|$)/g, '$1').replace(/(гост|din|ral|атк|ост|ту)(?=\d)/g, '$1 ')
    .replace(pipe ? /(^|\s)ст\.?\s*(?=\d)/g : /(^|\s)ст(?:аль|\.)?\s*(?=\d)/g, '$1ст')
    .replace(/(\d)\s*[×xх]\s*(?=\d+(?:\.\d+)?(?:\s|[×xх·;)]|$))/g, '$1×')
    // Keep qualifiers bound to the value they describe. PN 10 is not DN 10,
    // and «без покрытия» does not imply «без гайки».
    .replace(/(^|\s)(?:dn|ду)\s*(?=\d)/g, '$1dn')
    .replace(/(^|\s)нкт(?=\d)/g, '$1нкт ')
    .replace(/(^|\s)(?:pn|ру)\s*(?=\d)/g, '$1pn')
    .replace(/(^|\s)(с|без)\s+(гайкой|гайки|покрытия|цпп|крепежом)(?=\s|$)/g, '$1$2-$3')
    .replace(/(^|\s)м\s+(?=\d)/g, '$1м').replace(/[ø⌀]\s*(?=\d)/g, ' ø').replace(/№/g, ' ')
    .split(/[\s·;:()]+/).filter(term => term && term !== 'мм');
}
const number = /^\d+(?:\.\d+)?$/;
const stem = word => word.replace(/(н|кругл|профильн|еющ)(ая|ые|ый|ое|ую|ой|ых|ого|ому|ом|ыми|ым)$/u, '$1')
  .replace(/^(лист|болт|труб|гайк|шайб|шпильк|сетк|полос|круг)(а|и|ы|у|е|ой|ам|ах)$/, '$1')
  .replace(/^сечени[еяюи]$/, 'сечени');

// Ø denotes a physical diameter, not a nominal DN, profile side or steel grade.
function hasDiameter(attrs, term) {
  const { diameter, wall, wire, pvc, barrier, compatibleBarrier, largeEnd, smallEnd, main, branch } = attrs;
  const parts = term.slice(1).split('×').map(Number);
  const ends = [largeEnd, smallEnd, main, branch].filter(Boolean).map(end =>
    end.replaceAll(',', '.').split('×').map(Number));
  return [[diameter, wall], [wire], [pvc], [barrier], [compatibleBarrier], ...ends]
    .some(dimensions => parts.every((n, i) => n === dimensions[i]));
}

const index = new WeakMap();
function searchTerms(p) {
  if (!index.has(p)) {
    // Do not join adjacent fields into spurious marks, or treat supplier
    // notes listing possible grades as confirmed grades on this product.
    const attrs = Object.entries(p.attrs).filter(([key]) => !['note', 'features'].includes(key)).flatMap(([, value]) => value);
    const specs = [p.attrs.standard].flat().filter(Boolean);
    const grade = /^\d+$/.test(p.attrs.grade) ? `ст${p.attrs.grade}` : p.attrs.grade?.match(/^Сталь (\d+)$/)?.[1];
    const tokens = [p.name, p.typeTitle, p.aliases, grade, ...attrs,
      ...specs.map(s => s.match(/\d+(?=-)/)?.[0])].filter(Boolean).flatMap(text => words(text, p.sectionId === 'black-pipes'));
    index.set(p, [...new Set(tokens)]);
  }
  return index.get(p);
}

// Bind short values to the named property instead of doing a prefix search:
// К must not match «компрессорная», and «сталь 20» is not a diameter of 20.
function pipeQuery(query) {
  const terms = words(query, true);
  const group = terms.includes('группа');
  const variant = t => t === 'исп.' || t === 'исполнение';
  return terms.map((term, i) => {
    const prev = terms[i - 1];
    const next = terms[i + 1];
    if (term === 'сталь') return p => p.attrs.material === 'Сталь';
    if (term === 'группа' || (group && term === 'прочности')) return p => !!p.attrs.strength;
    if (variant(term)) return p => !!p.attrs.variant;
    if (variant(prev)) return p => p.attrs.variant?.toLowerCase() === term;
    if (group && /^[а-я]$/.test(term)) return p => p.attrs.strength?.toLowerCase() === term;
    if (prev === 'нкт' && number.test(term)) return p => p.attrs.conditional === Number(term);
    if ((prev === 'сталь' || next === 'сталь') && /^\d{1,2}(?:-\d+)?$/.test(term) && !prev?.endsWith(',')) {
      return p => p.attrs.grade === term;
    }
    return term;
  });
}

export function searchInventory(rows, query = '') {
  const terms = words(query);
  if (!terms.length) return query.trim() ? [] : rows;
  const pipes = pipeQuery(query);
  return rows.filter(p => {
    const tokens = searchTerms(p);
    return (p.sectionId === 'black-pipes' ? pipes : terms).every(term => {
      if (typeof term === 'function') return term(p);
      if (/^ø\d/.test(term)) return hasDiameter(p.attrs, term);
      if (/^м\d+$/.test(term)) return p.attrs.thread === Number(term.slice(1));
      if (/^dn\d+$/.test(term)) return tokens.includes(term) || p.attrs.nominal === Number(term.slice(2));
      if (/^pn\d+$/.test(term)) return p.attrs.pn === Number(term.slice(2));
      if (term.startsWith('dn') && term.includes('×')) return tokens.includes(term);
      if (term.includes('×') && /^м?\d+(?:\.\d+)?(?:×\d+(?:\.\d+)?)+$/.test(term)) {
        if (term.startsWith('м') && !p.attrs.thread) return false;
        const parts = term.replace(/^м/, '').split('×').map(Number);
        return tokens.includes(term) || [p.dimensions, ...(p.otherSizes ?? [])].some(dims => parts.every((n, i) => n === dims[i]));
      }
      if (number.test(term)) return (!p.attrs.profile && p.dimensions.includes(Number(term))) || tokens.includes(term);
      if (/\d/.test(term)) return tokens.includes(term);
      const mark = p.attrs.marking?.toLowerCase();
      return tokens.some(token => token === mark ? token === term : token.startsWith(stem(term)));
    });
  });
}
