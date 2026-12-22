import test from 'node:test';
import assert from 'node:assert/strict';
import { assortment } from '../src/entities/catalog/model/assortment.js';
import { pipeCard, samePipeSize } from '../src/entities/catalog/model/pipeCard.js';
import { readConditions, selection } from '../src/entities/catalog/model/filters.js';
import { pipes } from '../src/entities/catalog/model/ranges/pipes.js';

const rows = assortment(pipes.id);
const find = id => rows.find(row => row.id === id);
const card = id => pipeCard(find(id));
const others = id => card(id).others.map(({ product }) => product.id);

test('Ø57 × 3,5: четыре других исполнения, точное название и единственный диаметр', () => {
  const p = card('P03');
  assert.equal(p.title, 'Труба электросварная Ø57 × 3,5 мм');
  assert.equal(p.copy, 'Труба электросварная Ø57 × 3,5 мм · Ст3сп · ГОСТ 10705-80');
  assert.equal(p.more, 'Все электросварные трубы Ø57 мм');
  assert.equal(p.query, 'diameter=57');
  assert.equal(p.parent, 'К электросварным трубам');
  assert.deepEqual(others('P03'), ['b05', 'E11', 'E12', 'E13']);
  assert.deepEqual(others('E12'), ['P03', 'b05', 'E11', 'E13']);
  assert.equal(card('E12').subtitle, '10-20 · ГОСТ 10705-80');
  assert.equal(p.specs.length, 4);
  assert.equal(card('P11').others.length, 0);
  assert.doesNotMatch(card('P11').copy, /ГОСТ|ТУ/);
});

test('Совпадают вид и шкала, обе стороны профиля без учёта порядка и стенка', () => {
  const p = find('b02');
  assert.ok(samePipeSize(p, { ...p, attrs: { ...p.attrs, width: 20, height: 40 } }));
  assert.ok(!samePipeSize(p, { ...p, attrs: { ...p.attrs, wall: 3 } }));
  assert.ok(!samePipeSize(p, find('b03')));
  assert.deepEqual(others('b02'), ['b01', 'D476f7f0b867f']);
  assert.deepEqual(others('b03'), ['De9ca7cecf8b3']);
  assert.equal(card('P05').query, 'nominal=20');
  assert.equal(card('P10').query, 'diameter=DN+25');
  assert.equal(card('P22').query, 'diameter=57');
  assert.ok(!samePipeSize(find('P10'), { ...find('P10'), attrs: { diameter: 25, wall: 3.2 } }));
  assert.deepEqual(others('P37'), ['P38', 'D21ed74b5be85']);
  assert.equal(card('P37').query, 'conditional=73');
  assert.equal(card('Ddc20e5946447').size, 'DN 80');
  assert.deepEqual(others('Ddc20e5946447'), ['Db8fbbe2b8b00']);
  assert.equal(card('Db8fbbe2b8b00').query, 'dn=80');
  assert.doesNotMatch(JSON.stringify(card('P24').specs), /стенки|Стандарт|Марка стали/);
});

test('Каждая из 395 карточек: подбор только по основной оси, все исполнения различимы', () => {
  assert.equal(rows.length, 395);
  for (const p of rows) {
    const { copy, query, others } = pipeCard(p);
    assert.ok(copy.startsWith(p.name), p.id);
    const params = new URLSearchParams(query);
    assert.equal(params.size, 1, p.id);
    const { selected } = readConditions(pipes, p.typeId, params);
    assert.equal(Object.keys(selected).length, 1, p.id);
    const { matches } = selection(pipes, p.typeId, selected, '');
    assert.ok(matches.includes(p), p.id);
    const expected = rows.filter(other => other.typeId === p.typeId && other.id !== p.id &&
      other.attrs.nominal === p.attrs.nominal && String(other.dimensions) === String(p.dimensions));
    assert.deepEqual(others.map(o => o.product.id), expected.map(o => o.id), p.id);
    assert.equal(new Set(others.map(o => [o.primary, o.secondary].join(' '))).size, others.length, p.id);
    for (const o of others) assert.ok(o.primary || o.secondary, o.product.id);
  }
});
