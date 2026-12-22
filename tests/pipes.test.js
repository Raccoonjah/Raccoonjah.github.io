import test from 'node:test';
import assert from 'node:assert/strict';
import { assortment } from '../src/entities/catalog/model/assortment.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { defaultSize, pageNumbers, resultPage as pipePage } from '../src/views/catalog/model/pages.js';

const products = assortment('black-pipes').filter(p => p.id.startsWith('b')).sort((a, b) => a.id.localeCompare(b.id));
const ids = (result) => result.rows.map((p) => p.id);

test('Первая страница не дополняется отсутствующими товарами', () => {
  assert.equal(defaultSize, 10);
  const result = pipePage(products, '', 1, defaultSize);
  assert.equal(result.last, products.length);
  assert.deepEqual(result.rows, products);
});

test('Поиск в разделе по номеру ГОСТа без года, но не с произвольным годом', () => {
  const find = (query) => searchInventory(products, query).map((p) => p.id);
  assert.deepEqual(find('ГОСТ 8645'), ['b01', 'b02', 'b03']);
  assert.deepEqual(find('10704'), ['b05']);
  assert.deepEqual(find('ГОСТ 8645-6'), []);
});

test('Реальные исполнения: три страницы по два, последняя неполная', () => {
  const first = pipePage(products, '', 0, 2);
  const second = pipePage(products, '', 2, 2);
  const last = pipePage(products, '', 99, 2);
  assert.deepEqual([first.first, first.last, second.first, second.last, last.first, last.last], [1, 2, 3, 4, 5, 5]);
  assert.deepEqual([first.page, second.page, last.page], [1, 2, 3]);
  assert.deepEqual([...first.rows, ...second.rows, ...last.rows], products);
});

test('Сортировка предшествует разбиению на страницы и не меняет исходный порядок', () => {
  const before = [...products];
  const result = pipePage(products, 'large', 1, 2);
  assert.deepEqual(ids(result), ['b05', 'b04']);
  assert.deepEqual(products, before);
  const matches = searchInventory(products, '40×20×2 ГОСТ 8645-68');
  assert.equal(pipePage(matches, 'name', 1, 2).total, 3);
  assert.equal(pipePage(matches, 'reverse', 2, 2).rows.length, 1);
});

test('Нет результатов — нет страниц и диапазона 1–0', () => {
  const result = pipePage([], '', 3, 10);
  assert.deepEqual([result.pages, result.total, result.first, result.last], [0, 0, 0, 0]);
  assert.deepEqual(pageNumbers(result.page, result.pages), []);
});

test('Номера страниц с пропусками в начале, середине и конце', () => {
  assert.deepEqual(pageNumbers(1, 1), [1]);
  assert.deepEqual(pageNumbers(1, 47), [1, 2, 3, null, 47]);
  assert.deepEqual(pageNumbers(9, 47), [1, null, 8, 9, 10, null, 47]);
  assert.deepEqual(pageNumbers(47, 47), [1, null, 45, 46, 47]);
});
