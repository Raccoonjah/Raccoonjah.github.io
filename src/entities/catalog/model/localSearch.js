import { pipeText } from './pipeText.js';
import { pipeGrade } from './ranges/pipes.js';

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
  const { diameter, wall, wire, pvc, barrier, compatibleBarrier, barrierSize, largeEnd, smallEnd, main, branch } = attrs;
  const parts = term.slice(1).split('×').map(Number);
  const ends = [largeEnd, smallEnd, main, branch].filter(Boolean).map(end =>
    end.replaceAll(',', '.').split('×').map(Number));
  return [[diameter, wall], [wire], [pvc], [barrier], [compatibleBarrier], [barrierSize], ...ends]
    .some(dimensions => parts.every((n, i) => n === dimensions[i]));
}

const index = new WeakMap();
function searchTerms(p) {
  if (!index.has(p)) {
    // Do not join adjacent fields into spurious marks, or treat supplier
    // notes listing possible grades as confirmed grades on this product.
    const attrs = Object.entries(p.attrs).filter(([key]) => !['note', 'features'].includes(key)).flatMap(([, value]) => value);
    const specs = p.facetValues?.standard ?? [p.attrs.standard].flat().filter(Boolean);
    const grade = /^\d+$/.test(p.attrs.grade) ? `ст${p.attrs.grade}` : p.attrs.grade?.match(/^Сталь (\d+)$/)?.[1];
    const tokens = [p.name, p.typeTitle, p.aliases, grade, ...attrs, ...specs,
      ...specs.map(s => s.match(/\d+(?=-)/)?.[0])].filter(Boolean).flatMap(text => words(text, p.sectionId === 'black-pipes'));
    index.set(p, [...new Set(tokens)]);
  }
  return index.get(p);
}

// Bare runs of numbers are dimensions, not independent hits anywhere in the
// name. Do not consume a number already qualified as a grade or standard.
function pipeTerms(query) {
  const parts = words(pipeText(query).replace(/(вгп|сталь)(?=\d)/gi, '$1 '), true);
  const terms = [];
  for (let i = 0; i < parts.length; i++) {
    let term = parts[i];
    if (/^(?:dn|ø)?\d+(?:\.\d+)?$/.test(term) && !['гост', 'ту', 'сталь'].includes(parts[i - 1])) {
      while (number.test(parts[i + 1])) term += `×${parts[++i]}`;
    }
    terms.push(term);
  }
  return terms;
}

function pipeDimensions(term) {
  const parts = term.replace(/^(dn|ø)/, '').split('×').map(Number);
  const [a, b, wall] = parts;
  return ({ attrs, dimensions }) => {
    if (term.startsWith('dn')) return parts.length <= 2 && (attrs.nominal ?? attrs.dn) === a && (b == null || attrs.wall === b);
    if (term.startsWith('ø')) return hasDiameter(attrs, term);
    if (!attrs.cross) return parts.every((n, i) => n === dimensions[i]);
    const sameSides = (a === attrs.width && b === attrs.height) || (b === attrs.width && a === attrs.height);
    return parts.length <= 3 && sameSides && (wall == null || attrs.wall === wall);
  };
}

// Bind a number to the same standard, not to an unrelated token in a row
// carrying several standards. Only a bare ГОСТ number also matches its years.
function standardQuery(prefix, code) {
  const value = `${prefix} ${code}`;
  const base = prefix.startsWith('гост') && /^\d+$/.test(code);
  return p => [p.facetValues?.standard ?? p.attrs.standard, p.attrs.coatingStandard].flat().some(spec => {
    const text = spec?.toLowerCase().replace(/(\d),(?=\d)/g, '$1.');
    return text === value || text?.startsWith(value + ' ') || (base && text?.startsWith(value + '-'));
  });
}

// Bind short values to the named property instead of doing a prefix search:
// К must not match «компрессорная», and «сталь 20» is not a diameter of 20.
function pipeQuery(query) {
  const terms = pipeTerms(query);
  const group = terms.includes('группа');
  const variant = t => t === 'исп.' || t === 'исполнение';
  return terms.map((term, i) => {
    const prev = terms[i - 1];
    const next = terms[i + 1];
    if (term === 'вгп') return p => p.attrs.nominal != null;
    if (term === 'нкт') return p => p.attrs.conditional != null;
    if (term === 'сталь') return p => p.attrs.material === 'Сталь';
    if (/^\d/.test(term) && (prev === 'гост' || prev === 'ту')) return standardQuery(prev, term);
    if (/^\d/.test(term) && prev === 'р' && terms[i - 2] === 'гост') return standardQuery('гост р', term);
    if (term === 'группа' || (group && term === 'прочности')) return p => !!p.attrs.strength;
    if (variant(term)) return p => !!p.attrs.variant;
    if (variant(prev)) return p => p.attrs.variant?.toLowerCase() === term;
    if (group && /^[а-я]$/.test(term)) return p => p.attrs.strength?.toLowerCase() === term;
    if (prev === 'вгп' && number.test(term)) return p => p.attrs.nominal === Number(term);
    if (prev === 'нкт' && number.test(term)) return p => p.attrs.conditional === Number(term);
    if ((prev === 'сталь' || next === 'сталь') && /^\d{1,2}(?:-\d+)?$/.test(term) && !prev?.endsWith(',')) {
      return p => p.attrs.grade === term;
    }
    if (number.test(term) && next === 'вгп') return p => p.attrs.nominal === Number(term);
    if (number.test(term) && next === 'нкт') return p => p.attrs.conditional === Number(term);
    // Prefer an actual mark (Ст3, 9Х1) to a synthetic numeric alias, but do
    // not interpret a literal multiplication sign as a letter in a grade.
    const mark = pipeGrade(term.replaceAll('×', 'х'));
    if (mark && (term.startsWith('ст') || (term.includes('×') && query.toLowerCase().includes(mark.toLowerCase())))) {
      return p => p.attrs.grade === mark;
    }
    if (/^(?:dn|ø)\d/.test(term) || /^\d+(?:\.\d+)?(?:×\d+(?:\.\d+)?)+$/.test(term)) return pipeDimensions(term);
    return term;
  });
}

// A cut (width × length) can be searched without a thickness. A PVL number
// is a marking, never the first axis of a three-dimensional measurement.
function sheetQuery(query) {
  const parts = words(query.toLowerCase().replace(/пвл\s*(\d{3})\s*[×xх]?/g, 'пвл $1 ')
    .replace(/(^|\s)c\s*(?=\d)/g, '$1с').replace(/(^|\s)(нс|мп|сп|с|н)\s+(?=\d)/g, '$1$2'));
  const terms = [];
  for (let i = 0; i < parts.length; i++) {
    const prev = parts[i - 1];
    let term = parts[i];
    if (prev === 'пвл' && number.test(term)) {
      terms.push(p => p.attrs.pvl === term);
      continue;
    }
    if (prev === 'гост' && /^\d/.test(term)) {
      terms.push(standardQuery(prev, term));
      continue;
    }
    if (number.test(term) && !['ral', 'класс', 'гр.'].includes(prev)) {
      while (number.test(parts[i + 1])) term += `×${parts[++i]}`;
    }
    if (/^\d+(?:\.\d+)?(?:×\d+)+$/.test(term)) {
      const [a, b, c, extra] = term.split('×').map(Number);
      terms.push(({ attrs: { thickness, width, length } }) => c == null
        ? (a === thickness && b === width) || (a === width && b === length)
        : extra == null && a === thickness && b === width && c === length);
    } else terms.push(term);
  }
  return terms;
}

// A profile number is a designation, not a side, diameter or steel grade.
function sectionQuery(query) {
  const terms = words(query.replace(/№\s*(?=\d)/g, ' номер ').replace(/,\s+/g, ' '));
  return terms.map((term, i) => {
    const prev = terms[i - 1];
    if (term === 'номер') return p => !!p.attrs.profile;
    if (prev === 'номер') return p => p.attrs.profile?.toLowerCase().replace(',', '.') === term;
    if (/^\d/.test(term) && (prev === 'гост' || prev === 'ту')) return standardQuery(prev, term);
    if (/^\d/.test(term) && prev === 'р' && terms[i - 2] === 'гост') return standardQuery('гост р', term);
    if (number.test(term) && terms[i + 1] === 'м' && !query.includes('·')) return p => p.attrs.length === Math.round(Number(term) * 1000);
    return term;
  });
}

export function searchInventory(rows, query = '') {
  const terms = words(query);
  if (!terms.length) return query.trim() ? [] : rows;
  const pipes = pipeQuery(query);
  const sheets = sheetQuery(query);
  const sections = sectionQuery(query);
  return rows.filter(p => {
    const tokens = searchTerms(p);
    const tests = p.sectionId === 'black-pipes' ? pipes : p.sectionId === 'black-sheets' ? sheets
      : p.sectionId === 'black-sections' ? sections : terms;
    return tests.every(term => {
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
