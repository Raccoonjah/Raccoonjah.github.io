import test from 'node:test';
import assert from 'node:assert/strict';
import { assortment, ranges } from '../src/entities/catalog/model/assortment.js';
import { selection, readConditions } from '../src/entities/catalog/model/filters.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { pickRequest } from '../src/entities/catalog/model/pick.js';
import { optionSearch, optionText } from '../src/views/catalog/model/facetDisplay.js';

const [pipes] = ranges;
const kind = path => pipes.kinds.find(k => k.path === path)?.id;
const rows = assortment(pipes.id);
const select = (values, path, query = '') => selection(pipes, kind(path), values, query);
const options = (result, key) => result.fields.find(f => f.key === key).options;
const find = (query, path) => searchInventory(assortment(pipes.id, kind(path)), query);
const ids = products => products.map(p => p.id);
const pick = (path, selected, q = '') => pickRequest(pipes, kind(path), selected, q);

test('Материал и марка: независимые группы, при пересчёте исключается только своя группа', () => {
  const material = (...choices) => select({ material: choices });
  const field = result => options(result, 'material');
  const count = (result, value) => field(result).find(o => o.value === value).count;
  assert.deepEqual([...new Set(field(select({})).map(o => o.group))], ['Материал', 'Марка стали']);
  assert.deepEqual(field(select({})).filter(o => o.group === 'Материал').map(o => o.value), ['Сталь', 'Чугун']);
  assert.ok(!field(select({})).some(o => o.value === 'ВЧШГ'));
  const both = material('Сталь', 'Ст3сп');
  assert.equal(material('Сталь').matches.length, 367);
  assert.equal(both.matches.length, 12);
  assert.deepEqual(both.matches, material('Ст3сп').matches);
  assert.equal(count(both, 'Сталь'), 12);
  assert.equal(count(both, 'Чугун'), 0);
  assert.equal(count(both, '09Г2С'), 71);
  assert.equal(material('Сталь', 'Чугун').matches.length, rows.length);
  assert.equal(material('Сталь', 'Чугун', 'Ст3сп', '09Г2С').matches.length, 83);
  const cast = material('Чугун');
  assert.ok(field(cast).filter(o => o.group === 'Марка стали').every(o => !o.count && o.disabled));
  assert.equal(material('Чугун', 'Ст3сп').matches.length, 0);
  const old = readConditions(pipes, '', new URLSearchParams('material=Сталь&grade=Ст3сп'));
  assert.deepEqual(select(old.selected).matches, both.matches);
  assert.equal(select(readConditions(pipes, '', new URLSearchParams('material=ВЧШГ')).selected).matches.length, 28);
});

test('Порядок сторон профиля не важен; стенка и диаметр не переставляются', () => {
  for (const path of ['', 'steel-profile', 'galvanized-profile']) {
    const expected = ids(find('40×20×2', path));
    assert.equal(expected.length, path === '' ? 5 : path === 'steel-profile' ? 3 : 2);
    for (const text of ['20×40×2', '40х20х2', '20x40x2', '40 20 2', '20 40 2', '20 Х 40 x 2,0 мм']) {
      assert.deepEqual(ids(find(text, path)), expected, text);
    }
    const list = options(select({}, path), 'cross');
    for (const text of ['40×20', '20×40', '20х40х2', '20 40 2']) {
      const values = list.filter(o => optionSearch('cross', o).includes(optionText(text, 'cross')));
      assert.deepEqual(values.map(o => o.value), ['40 × 20 мм']);
    }
  }
  for (const q of ['40×2×20', '2×40×20', '2,8×20 ВГП', '3,5×57']) assert.equal(find(q).length, 0);
  assert.deepEqual(ids(find('20×40×2 09Г2С')), ['b02']);
});

test('Контекст числа: Ду, ВГП, НКТ, марка и стенка применяются к одной позиции', () => {
  const vgp = rows.filter(p => p.attrs.nominal === 20);
  for (const q of ['вгп 20', 'ВГП20', 'ВГП Ду 20', 'Ду 20', 'DN20', '20 ВГП']) assert.deepEqual(ids(find(q)), ids(vgp), q);
  assert.equal(find('ВГП 20', 'water-gas').length, 5);
  assert.equal(find('ВГП 20', 'galvanized').length, 2);
  assert.equal(find('ВГП 20х2,8', 'water-gas').length, 3);
  assert.equal(find('вгп 20 × 2.8').length, 5);
  for (const q of ['Ст3сп ВГП 20х2,8', 'ВГП 20x2.8 Ст. 3сп', 'вгп 20 2,8 ст3сп', 'Ду 20 × 2,8 Ст3сп']) {
    assert.deepEqual(ids(find(q)), ['P05'], q);
  }
  assert.deepEqual(ids(find('ВГП 20 сталь 20')), ids(vgp.filter(p => p.attrs.grade === '20')));
  assert.deepEqual(ids(find('сталь 20 ВГП 20')), ids(vgp.filter(p => p.attrs.grade === '20')));
  assert.equal(find('ВГП 20 Сталь 10').length, 0);
  assert.equal(find('НКТ 73 сталь 20').length, 0);
  assert.deepEqual(ids(find('Сталь 20')), ids(rows.filter(p => p.attrs.grade === '20')));
  assert.equal(find('НКТ 73').length, 3);
  assert.ok(rows.every(p => searchInventory([p], p.name).includes(p)), 'Поиск по исходному наименованию');
});

test('Стандарты: поиск по базе, точное обозначение фильтра и отсутствие вымышленного года', () => {
  const path = 'water-gas';
  for (const q of ['ГОСТ3262', 'гост  3262', '3262']) assert.equal(find(q, path).length, 24);
  for (const q of ['ГОСТ 3262-75', 'гост3262 – 75', 'ГОСТ  3262‑75']) assert.equal(find(q, path).length, 16, q);
  assert.equal(find('ГОСТ 3262-7').length, 0);
  assert.equal(find('ГОСТ 20').length, 0);
  assert.equal(find('ГОСТ 8732').length, 23);
  assert.equal(find('ГОСТ 8732−78').length, 19);
  assert.equal(select({standard: ['ГОСТ 3262']}, path).matches.length, 8);
  const { selected } = readConditions(pipes, kind(path), new URLSearchParams({standard:'гост3262 — 75', grade: 'Ст. 3сп'}));
  assert.deepEqual(selected.standard, ['ГОСТ 3262-75']);
  assert.deepEqual(selected.grade, ['Ст3сп']);
  assert.equal(rows.filter(p => !p.attrs.standard).length, 124);
  assert.equal(find('сталь 10 – 20').length, 18);
  assert.equal(find('ст. 3 сп').length, 12);
  assert.equal(find('ГОСТР54159-10').length, 1);
  const grades = new Set(rows.map(p => p.attrs.grade).filter(Boolean));
  for (const grade of grades) {
    assert.deepEqual(ids(find(`Сталь ${grade}`)), ids(rows.filter(p => p.attrs.grade === grade)), grade);
  }
});

test('Размер: требуется один полный размер и минимум два исполнения', () => {
  for (const selected of [{}, {wall:['3']}, {diameter:['57']}, {cross:['40 × 20 мм']},
    {diameter:['57','76'],wall:['3','3.5']}, {diameter:['57','76'],wall:['3']},
    {diameter:['57'],wall:['3','3.5']}, {cross:['40 × 20 мм','40 × 40 мм'],wall:['2']}]) {
    assert.equal(pick('', selected).onlySize, false, JSON.stringify(selected));
  }
  assert.equal(pick('welded', { diameter:['57','76'], wall:['3.5'] }, 'Ø57').onlySize, false);
  assert.equal(pick('water-gas', {nominal:['20']}).onlySize, false);
  assert.equal(pick('tubing', {conditional:['73']}).onlySize, false);
  assert.equal(pick('cast-iron', {dn:['80','100']}).onlySize, false);
  assert.equal(pick('', {}, '40×20').onlySize, false);
  assert.equal(pick('', {}, '57').onlySize, false);
  for (const [path, selected, q] of [['cast-iron',{dn:['80']}], ['water-gas',{nominal:['20'],wall:['2.8']}],
    ['galvanized',{diameter:['DN 20'],wall:['2.8'],pipeKind:['ВГП']}], ['tubing',{conditional:['73'],wall:['5.5'],strength:['К']}],
    ['steel-profile',{cross:['40 × 20 мм'],wall:['2']}], ['', {}, '20 40 2'], ['', {}, 'ВГП 20×2,8'], ['', {}, 'Ø57×3,5']]) {
    assert.equal(pick(path, selected, q).onlySize, true, path || q);
  }
  for (const {id, path} of pipes.kinds) {
    const p = assortment(pipes.id, id)[0];
    const keys = pipes.kinds.find(k => k.id === id).fields.filter(k => ['cross','diameter','dn','nominal','conditional','wall'].includes(k));
    const selected = Object.fromEntries(keys.map(k => [k,[String(p.facetValues[k] ?? p.attrs[k])]]));
    assert.equal(pick(path, selected).onlySize, select(selected, path).matches.length >= 2, path);
  }
});

test('Блок подбора учитывает и фильтры, и локальный запрос до разбивки на страницы', () => {
  const size = { diameter: ['57'], wall: ['3.5'] };
  const steel = { ...size, grade: ['Ст3сп'] };
  const exact = { ...steel, standard: ['ГОСТ 10705-80'] };
  for (const [filters, q, total, visible] of [
    [size, '', 5, true], [steel, '', 2, true], [exact, '', 1, false],
    [steel, 'ГОСТ 10705-80', 1, false], [steel, 'Ду 80', 0, false], [steel, '', 2, true],
  ]) {
    const { matches } = select(filters, 'welded', q);
    assert.equal(matches.length, total);
    assert.equal(pickRequest(pipes, kind('welded'), filters, q, matches).onlySize, visible);
  }
  assert.equal(pick('cast-iron', {dn:['80'], lining:['С ЦПП']}).onlySize, false);
  assert.equal(pick('', {cross:['40 × 20 мм'], wall:['2']}, '09Г2С').onlySize, false);
});

test('Размер хранит только подтверждённые параметры, общий вид не подменяется первым SKU', () => {
  const general = pick('', { diameter:['DN 20'], wall:['2.8'] });
  assert.equal(general.id, 'pick:black-pipes:diameter=DN+20&wall=2.8');
  const exact = pick('', { diameter:['57'], wall:['3.5'], material:['Сталь','Ст3сп','09Г2С'], standard:['ГОСТ 10705-80'] });
  assert.equal(exact.onlySize, true);
  const [,scope,encoded] = exact.id.split(':');
  assert.equal(scope, kind('welded'));
  assert.deepEqual(new URLSearchParams(encoded).getAll('grade'), ['09Г2С', 'Ст3сп']);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(encoded)), {
    diameter:'57',wall:'3.5',material:'Сталь',grade:'Ст3сп',standard:'ГОСТ 10705-80',
  });
  assert.equal(pick('', {diameter:['DN 80']}).onlySize, false); // DN 80 is also a ВГП size
  assert.equal(pick('', {diameter:['DN 80'],material:['Чугун']}).id, 'pick:black-pipes-06:dn=80&material='+encodeURIComponent('Чугун'));
});
