import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assortment } from '../src/entities/catalog/model/assortment.js';
import { facets, kindOptions, readConditions, selection, switchSelection } from '../src/entities/catalog/model/filters.js';
import { sheets } from '../src/entities/catalog/model/ranges/sheets.js';
import { sheetCard } from '../src/entities/catalog/model/sheetCard.js';
import { resultPage } from '../src/views/catalog/model/pages.js';

const kind = n => sheets.kinds[n - 1]?.id ?? '';
const select = (n, conditions = {}, query = '') => selection(sheets, kind(n), conditions, query);
const find = q => select(0, {}, q).matches;
const all = assortment(sheets.id);
const cut = { thickness: ['2.5'], width: ['1250'], length: ['2500'] };
const keys = fields => fields.map(f => f.key).join(' ');

test('Листы: 212 исполнений, 8 схем до поиска, без внешних данных и повторов', () => {
  assert.equal(all.length, 212);
  assert.equal(new Set(all.map(p => p.name)).size, 212);
  assert.deepEqual(all.filter(p => p.price).map(p => [p.id, p.price]),
    [['L01', 113000], ['L02', 122500], ['L06', 86783], ['L07', 68985]]);
  assert.deepEqual(sheets.kinds.map(k => assortment(sheets.id, k.id).length), [30, 30, 30, 30, 26, 6, 30, 30]);
  const common = 'thickness width length grade standard';
  assert.equal(keys(facets(sheets)), common);
  assert.deepEqual(sheets.kinds.map(k => keys(selection(sheets, k.id, {}, 'нет такого').fields)), [
    common, common, 'thickness width length grade pattern', 'pvl thickness width length grade variant',
    'thickness grade coating', 'thickness width length ral', 'deck thickness width length', 'deck thickness width length',
  ]);
  assert.equal(resultPage(all, '', 22, 10).rows.length, 2);
  assert.equal(resultPage(all, 'small', 1, 10).rows[0].attrs.thickness, 0.32);
  assert.equal(resultPage(all, 'large', 1, 10).rows[0].attrs.thickness, 180);
  for (const p of all) {
    assert.ok(!('url' in p));
    assert.doesNotMatch(p.name, /undefined|null| ·  · | · $/);
    assert.ok(find(p.name).includes(p), p.name);
    const card = sheetCard(p);
    assert.equal(card.copy, p.name);
    assert.equal(card.specs.length, Object.keys(p.attrs).length);
    const { selected } = readConditions(sheets, p.typeId, new URLSearchParams(card.query));
    assert.ok(selection(sheets, p.typeId, selected, '').matches.includes(p));
    for (const { product } of card.others) {
      assert.notEqual(p.id, product.id);
      assert.deepEqual(p.dimensions, product.dimensions);
      assert.equal(p.typeId, product.typeId);
    }
  }
});

test('Порядок размеров, точная марка стали, профиль, поиск и счётчики вида', () => {
  for (const q of ['2,5×1250×2500', '2.5 X 1250х2500 мм', ' 2,5  1250  2500 ']) {
    assert.deepEqual(find(q), select(0, cut).matches);
  }
  assert.equal(find('1250×2500').length, 63);
  assert.equal(find('2500 1250 2,5').length, 0);
  assert.deepEqual(kindOptions(sheets, sheets.kinds, cut, '').map(o => o.count), [3,3,3,0,0,0,0,0]);
  const steel = { ...cut, grade: ['3ПС5/СП5'] };
  assert.deepEqual(select(3, steel).matches.map(p => p.id), ['L04', 'L05']);
  assert.equal(select(3, { ...steel, pattern: ['Ромб'] }).matches[0].id, 'L04');
  assert.deepEqual(find('Лист рифленый 2.5x1250x2500 Чечевица 3пс5/сп5').map(p => p.id), ['L05']);
  assert.deepEqual(find('08пс'), all.filter(p => p.attrs.grade === '08ПС'));
  assert.deepEqual(find('08пс-6'), all.filter(p => p.attrs.grade === '08ПС-6'));
  assert.deepEqual(find('НС35'), all.filter(p => p.attrs.deck === 'НС35'));
  assert.deepEqual(find('С8 0.32х1150х1200').map(p => p.id), ['L09']);
  assert.equal(find('RAL6005').length, 1);
});

test('Два ГОСТа одной позиции дают два счётчика, но не две строки', () => {
  const standard = ['ГОСТ 17066-94', 'ГОСТ 19903-2015'];
  const { fields, matches } = select(1, { standard });
  const options = fields.find(f => f.key === 'standard').options;
  assert.deepEqual(standard.map(v => options.find(o => o.value === v).count), [2,7]);
  assert.equal(matches.length, 7);
  assert.equal(find('ГОСТ17066-94').length, 2);
  assert.ok(matches.find(p => p.id === 'L02').name.includes(standard.join(' · ')));
});

test('ПВЛ: маркировка, толщина и раскрой независимы, исполнение не делится по запятой', () => {
  const pvl = ['406'];
  const rows = select(4, { pvl }).matches;
  assert.equal(rows.length, 7);
  assert.deepEqual(find('пвл406'), rows);
  assert.equal(find('406×1000×2900').length, 0);
  assert.deepEqual(find('ПВЛ 406 1000×2900').map(p => p.id), ['L06']);
  const [withoutCut] = select(4, { pvl, thickness: ['4'] }).matches;
  assert.deepEqual(withoutCut.dimensions, [4]);
  assert.equal(withoutCut.attrs.width, undefined);
  assert.equal(select(4, { pvl, thickness: ['4'], width: ['1000'] }).matches.length, 0);
  assert.equal(select(4, { variant: ['ПВ2, обрезь'] }).matches.length, 4);
  assert.equal(select(4, { variant: ['обрезь'] }).matches.length, 0);
});

test('Смена вида переносит все совместимые ИЛИ, закладка восстанавливает единственный вид', () => {
  const { typeId, selected } = readConditions(sheets, '', new URLSearchParams(
    'type=black-sheets-07&deck=С8&thickness=0,32&width=1150&length=1200'));
  assert.equal(typeId, kind(7));
  assert.deepEqual(selection(sheets, typeId, selected, '').matches.map(p => p.id), ['L09']);
  const next = switchSelection(sheets, kind(8), selected, '');
  assert.deepEqual(next.selected, { deck:['С8'], width:['1150'], length:['1200'] });
  assert.deepEqual(next.removed, ['thickness']);
  assert.deepEqual(select(8, next.selected).matches.map(p => p.id), ['L10']);
  const inherited = { width: ['1250'], length: ['2500'], standard: ['ГОСТ 14918'] };
  const flat = switchSelection(sheets, kind(5), { ...inherited, width: ['1000','1250'] }, '');
  assert.deepEqual(flat.selected, inherited);
  assert.equal(select(5, flat.selected).matches.length, 6);
  assert.deepEqual(switchSelection(sheets, '', flat.selected, '').selected, inherited);
  const multi = switchSelection(sheets, kind(3), { ...cut, thickness: ['0.5','2.5','3'] }, '');
  assert.deepEqual(multi.selected.thickness, ['2.5','3']);
  assert.equal(select(3, multi.selected).matches.length, 5);
  assert.equal(select(5, { coating: ['Zn140'] }).matches.length, 6);
  assert.equal(select(5, { coating: ['Класс 2'] }).matches.length, 7);
});
