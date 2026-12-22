import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assortment } from '../src/entities/catalog/model/assortment.js';
import { pipeRow } from '../src/entities/catalog/model/pipeRow.js';

const pipes = assortment('black-pipes');
const row = id => pipeRow(pipes.find(p => p.id === id));

test('Строка: название без марки и стандарта, пустое поле не меняет значение колонки', () => {
  assert.equal(row('P03').title, 'Труба электросварная Ø57 × 3,5 мм');
  assert.equal(row('P03').title, row('b05').title);
  assert.deepEqual(row('P03').fields, [
    ['Наружный диаметр', '57 мм'], ['Толщина стенки', '3,5 мм'],
    ['Марка стали', 'Ст3сп'], ['Стандарт', 'ГОСТ 10705-80'],
  ]);
  assert.deepEqual(row('b05').fields[3], ['Стандарт', 'ГОСТ 10704-91']);
  assert.deepEqual(row('P30').fields[3], ['Стандарт', null]);
  assert.deepEqual(row('P05').fields[0], ['Условный проход', 'Ду 20']);
  assert.deepEqual(row('P10').fields[0], ['Диаметр', 'Ду 25']);
  assert.deepEqual(row('P22').fields[0], ['Диаметр', 'Ø57 мм']);
  assert.deepEqual(row('P23').fields[3], ['Стандарт', 'ГОСТ 10704-91 · ГОСТ 10705-80']);
  assert.deepEqual(row('P37').fields[2], ['Группа прочности', 'К']);
  assert.match(row('D21ed74b5be85').note, /Исполнение: а/);
  assert.deepEqual(row('P24').fields.map(([, v]) => v), ['DN 100', 'С ЦПП', 'ВЧШГ', '6 м']);
  assert.deepEqual(row('P25').fields[1], ['Внутреннее покрытие', 'Без ЦПП']);
});

test('13 схем: все 395 строк различимы по видимым данным без ID, цены и фото', () => {
  const columns = new Map(), seen = new Map();
  for (const p of pipes) {
    const row = pipeRow(p);
    const labels = row.fields.map(([key]) => key);
    assert.equal(labels.length, 4);
    if (!columns.has(p.typeId)) columns.set(p.typeId, labels);
    assert.deepEqual(labels, columns.get(p.typeId));
    assert.ok(p.name.startsWith(row.title));
    const signature = JSON.stringify(row);
    assert.ok(!seen.has(signature), `${p.id} и ${seen.get(signature)} неразличимы`);
    seen.set(signature, p.id);
  }
  assert.equal(columns.size, 13);
  assert.equal(seen.size, 395);
});
