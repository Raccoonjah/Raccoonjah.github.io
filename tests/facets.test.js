import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assortment, ranges } from '../src/entities/catalog/model/assortment.js';
import { changeFacet, readConditions, selection } from '../src/entities/catalog/model/filters.js';
import { conditionText, pickRequest } from '../src/entities/catalog/model/pick.js';
import { optionText, optionSearch, selectionLabel } from '../src/views/catalog/model/facetDisplay.js';

const pipes = ranges.find(r => r.id === 'black-pipes');
const kind = path => pipes.kinds.find(k => k.path === path)?.id;
const select = (values = {}, path, query = '') => selection(pipes, kind(path), values, query);
const keys = result => result.fields.map(f => f.key).join(' ');
const options = (result, key) => result.fields.find(f => f.key === key).options;
const counts = (result, key) => Object.fromEntries(options(result, key).map(o => [o.value, o.count]));
const ids = result => result.matches.map(p => p.id);
const products = assortment(pipes.id);
const expectedIds = test => products.filter(p => test(p.attrs)).map(p => p.id);

test('Все трубы: постоянные пять полей, без выбора вида, с точными значениями до пагинации', () => {
  assert.deepEqual(ranges.filter(r => r.multiSelect).map(r => r.id), ['black-pipes', 'black-sheets', 'black-sections']);
  const all = select();
  assert.equal(all.matches.length, 395);
  assert.deepEqual(all.fields.map(f => f.label), ['Диаметр', 'Сечение профиля, мм', 'Стенка, мм', 'Материал', 'ГОСТ / ТУ']);
  const sections = counts(all, 'cross');
  assert.equal(Object.keys(sections).length, 29);
  assert.equal(Object.values(sections).reduce((a, b) => a + b), 65);
  assert.equal(sections['40 × 20 мм'], 8);
  assert.equal(counts(all, 'diameter')[20], 8); // not Ду 20 or the side of a profile
  assert.equal(counts(all, 'diameter')[57], 40);
  assert.equal(options(all, 'wall')[0].label, '0,8');
  assert.equal(keys(select({ diameter: ['57'] })), keys(all));
  assert.equal(keys(select({}, undefined, 'нет такого размера')), keys(all));
});

test('13 схем: только два разных заполненных значения и более, независимо от текущего запроса', () => {
  const round = 'diameter wall grade standard';
  const matrix = [
    round, round, round, round, `pipeKind ${round}`, 'dn lining',
    'cross wall grade standard', 'cross wall grade', 'nominal wall grade standard', round,
    'conditional wall strength variant', round, 'diameter wall grade resistance standard',
  ];
  for (const query of ['', 'нет совпадений']) {
    assert.deepEqual(pipes.kinds.map(k => keys(select({}, k.path, query))), matrix);
  }
  assert.deepEqual(select({}, 'welded').fields.map(f => f.label), ['Наружный диаметр, мм', 'Стенка, мм', 'Марка стали', 'ГОСТ / ТУ']);
  assert.deepEqual(counts(select({}, 'tubing'), 'strength'), { Д: 2, Е: 2, К: 9, Л: 1 });
});

test('Диаметр и поиск различают Ø, Ду / DN и НКТ, без преобразований и потери обозначения', () => {
  const diameter = options(select(), 'diameter');
  assert.deepEqual([...new Set(diameter.map(o => o.group))], ['Наружный диаметр, мм', 'Условный проход (Ду / DN)', 'Условный диаметр НКТ, мм']);
  const values = text => diameter.filter(o => optionSearch('diameter', o).includes(optionText(text)));
  const tubing = expectedIds(a => a.conditional === 73);
  for (const [value, queries, expected, suggestions] of [
    ['20', ['Ø20', 'Ø 20'], expectedIds(a => a.diameter === 20), ['20', '200']],
    ['DN 20', ['Ду 20', 'DN20'], expectedIds(a => a.nominal === 20), ['DN 20', 'DN 200']],
    ['DN 100', ['ду100', 'DN 100'], ['P24', 'P25'], ['DN 100', 'DN 1000']],
    ['НКТ 73', ['НКТ 73', 'нкт73'], tubing, ['НКТ 73']],
  ]) {
    assert.deepEqual(ids(select({ diameter: [value] })), expected);
    for (const query of queries) {
      assert.deepEqual(ids(select({}, undefined, query)), expected);
      assert.deepEqual(values(query).map(o => o.value), suggestions);
    }
  }
  assert.equal(selectionLabel('diameter', values('НКТ73')), 'НКТ 73');
  assert.deepEqual(values('15').map(o => o.value), ['152', '159', 'DN 15', 'DN 150']);
  assert.deepEqual(ids(select({ diameter: ['20', 'DN 20'] })), expectedIds(a => a.nominal === 20 || a.diameter === 20));
  for (const q of ['73×5,5', '73 x 5.5']) assert.deepEqual(ids(select({}, 'tubing', q)), tubing);
});

test('Материал объединяет марки и материалы, не добавляет марки из примечаний и не дублирует SKU', () => {
  assert.deepEqual(ids(select({ material: ['Чугун'] })), expectedIds(a => a.material === 'Чугун'));
  assert.deepEqual(ids(select({ material: ['Сталь', '09Г2С'] })), expectedIds(a => a.grade === '09Г2С'));
  assert.deepEqual(ids(select({ material: ['10-20'] })), expectedIds(a => a.grade === '10-20'));
  assert.equal(select({ material: ['3сп/пс, 10-20'] }).matches.length, 30);
});

test('ИЛИ в поле, И между полями: счётчики исключают только своё условие, нули заблокированы', () => {
  const cross = ['40 × 20 мм', '40 × 40 мм'];
  const selected = { cross, wall: ['2'] };
  const result = select(selected);
  assert.deepEqual(ids(result), expectedIds(a => cross.includes(a.cross) && a.wall === 2));
  assert.deepEqual(cross.map(v => counts(result, 'cross')[v]), [5, 2]);
  assert.equal(counts(result, 'cross')['10 × 10 мм'], 0);
  assert.equal(counts(result, 'wall')['1.5'], 3);
  assert.equal(counts(result, 'wall')['2'], 7);
  assert.equal(counts(result, 'material')['Ст3сп'], 3);
  assert.ok(options(result, 'diameter').every(o => o.disabled && o.count === 0));
  assert.deepEqual(ids(select(changeFacet('', selected, 'wall', []))), expectedIds(a => cross.includes(a.cross)));
  assert.equal(select({ cross, wall: ['2', '1.5'], material: ['09Г2С', 'Ст3сп'] }).matches.length, 4);
});

test('Совместный поиск: запрос ограничивает и совпадения, и каждый счётчик, не меняя схему', () => {
  for (const path of [undefined, 'welded']) {
    const key = path ? 'grade' : 'material';
    const result = select({ [key]: ['09Г2С', '10-20'] }, path, 'Ø57 × 3,5');
    assert.deepEqual(ids(result), path ? ['E11', 'E12', 'E13'] : expectedIds(a =>
      a.diameter === 57 && a.wall === 3.5 && ['09Г2С', '10-20'].includes(a.grade)));
    assert.equal(counts(result, key)['Ст3сп'], 2);
    assert.equal(counts(result, 'diameter')['57'], path ? 3 : 5);
    assert.equal(counts(result, 'wall')['4'], 0);
    assert.equal(counts(result, 'standard')['ГОСТ 10704-91'], 1);
    assert.equal(keys(result), keys(select({}, path)));
  }
});

test('Два ГОСТа или два свойства одного изделия дают одну позицию в выдаче', () => {
  const standards = ['ГОСТ 10704-91', 'ГОСТ 10705-80'];
  const zinc = select({ standard: standards }, 'galvanized');
  assert.equal(new Set(ids(zinc)).size, 16);
  assert.equal(zinc.matches.length, 16);
  assert.equal(counts(zinc, 'standard')[standards[0]], 4);
  assert.equal(counts(zinc, 'standard')[standards[1]], 15);
  assert.equal(counts(zinc, 'wall')['3.5'], 6);
  const resistant = select({ resistance: ['Хладостойкая', 'Коррозионностойкая'] }, 'resistant');
  assert.equal(resistant.matches.length, 31);
  assert.deepEqual(counts(resistant, 'resistance'), { Хладостойкая: 21, Коррозионностойкая: 31 });
});

test('Оцинкованные: тип уточняет шкалу, сброс типа сохраняет диаметр и остальные поля', () => {
  const path = 'galvanized';
  const sizes = type => options(select({ pipeKind: [type] }, path), 'diameter').filter(o => !o.hidden).map(o => o.label);
  assert.deepEqual(sizes('ВГП'), [15, 20, 25, 32, 40, 50, 65, 80].map(n => `Ду ${n}`));
  assert.deepEqual(sizes('Электросварные'), [57, 76, 89, 108, 114, 133, 159].map(n => `Ø ${n}`));
  const vgp = { pipeKind: ['ВГП'], diameter: ['DN 15'] };
  const first = select(vgp, path);
  assert.equal(counts(first, 'pipeKind')['Электросварные'], 0);
  assert.equal(counts(first, 'wall')['3.5'], 0);
  assert.deepEqual(ids(first), expectedIds(a => a.nominal === 15 && a.pipeKind === 'ВГП'));
  assert.deepEqual(changeFacet(kind(path), vgp, 'pipeKind', []), { diameter: ['DN 15'] });
  assert.deepEqual(ids(select({ legacySize: ['du15', '57'] }, path)), expectedIds(a =>
    a.pipeKind && (a.nominal === 15 || a.diameter === 57)));
});

test('Пустая выдача различает неподходящий запрос и ограничения, мешающие поиску', () => {
  for (const query of ['40x20x2', '40х20х2', '40 × 20 × 2']) {
    const empty = select({ diameter: ['57'] }, undefined, query);
    assert.equal(empty.matches.length, 0);
    assert.equal(empty.queryCount, 5);
    assert.equal(select({}, 'welded', query).queryCount, 0);
    assert.deepEqual(ids(select({}, undefined, query)), expectedIds(a => a.cross === '40 × 20 мм' && a.wall === 2));
  }
});

test('Ссылка сохраняет несколько размеров без общей строки заявки, закладки не подменяют фильтры', () => {
  const params = new URLSearchParams('wall=3,5&wall=4&wall=3.5&diameter=57&limit=5&sort=name&view=photo');
  const { selected } = readConditions(pipes, '', params);
  assert.deepEqual(selected.wall, ['3.5', '4']);
  assert.equal(select(selected).matches.length, 20);
  const pick = pickRequest(pipes, '', selected, '');
  assert.equal(pick.onlySize, false);
  assert.equal(pick.id, '');
  assert.equal(pickRequest(pipes, '', { diameter: ['57'], wall: ['4', '3.5'] }, '').onlySize, false);
  assert.equal(conditionText(pipes, '', 'wall', selected.wall), 'Стенка: 3,5 мм или 4 мм');
  const legacy = readConditions(pipes, '', new URLSearchParams('type=black-pipes-04&size=57&wall=3,5'));
  assert.equal(legacy.typeId, '');
  const result = select(legacy.selected);
  assert.equal(keys(result), keys(select()));
  assert.deepEqual(ids(result), ['P03', 'b05', 'E11', 'E12', 'E13']);
});
