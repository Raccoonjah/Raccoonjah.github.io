import test from 'node:test';
import assert from 'node:assert/strict';
import { assortment, properties, ranges } from '../src/entities/catalog/model/assortment.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { selection } from '../src/entities/catalog/model/filters.js';
import records from '../src/entities/catalog/model/ranges/pipe-demo.json' with { type: 'json' };

const [pipes] = ranges;
const rows = assortment(pipes.id);
const kind = path => pipes.kinds.find(k => k.path === path)?.id;
const find = (q, path, choices = {}) => selection(pipes, kind(path), choices, q).matches;

test('Сверенный ассортимент: 64 прежних и 331 новый, уникальные названия и различимые строки с фото', () => {
  assert.equal(rows.length, 395);
  assert.equal(records.length, 331);
  assert.deepEqual(pipes.kinds.map(k => assortment(pipes.id, k.id).length), [28, 30, 30, 45, 33, 28, 34, 31, 29, 31, 15, 30, 31]);
  assert.equal(new Set(rows.map(p => p.name)).size, rows.length);
  const photos = rows.map(p => JSON.stringify([p.title, properties(p, {summary:true}).slice(0, 4)]));
  assert.equal(new Set(photos).size, rows.length);
  assert.doesNotMatch(JSON.stringify(records), /https?:|source_id|Источник|price|image/);
  for (const { id } of records) {
    const p = rows.find(row => row.id === id);
    assert.equal(p.image, `${p.typeId}.png`);
    assert.equal(p.price, undefined);
    assert.ok(Object.values(p.attrs).every(value => value !== '' && value != null && value !== 0));
  }
});

test('Ни вид, ни марка, ни стенка не подменяются соседней позицией', () => {
  const expected = rows.filter(p => p.attrs.cross);
  assert.equal(expected.length, 65);
  for (const q of ['профильные', 'профильные трубы']) assert.deepEqual(find(q), expected);
  for (const q of ['40x20x2', '40х20х2', '40 × 20 × 2']) {
    assert.equal(find(q).length, 5);
    assert.equal(find(q, 'steel-profile').length, 3);
    assert.equal(find(q, 'galvanized-profile').length, 2);
    assert.equal(find(q, 'welded').length, 0);
  }
  assert.equal(find('33,4×4,55')[0].attrs.wall, 4.55);
  assert.equal(find('33,4×4,5').length, 0);
  assert.equal(find('08пс').length, 6);
  assert.equal(find('20x20x1,5')[0].attrs.grade, '3сп/пс, 10-20');
  for (const q of ['33.7x3.5', '33,7×3,5', '33,7 х 3,5 мм']) {
    const hot = find(q, 'hot-rolled');
    assert.deepEqual(hot.map(p => [p.attrs.grade, p.attrs.standard]), [
      ['09Г2С', 'ТУ 14-3Р-1430-2007'], ['20', 'ГОСТ 8732-78'],
    ]);
    assert.deepEqual(find(q, 'hot-rolled', { grade: ['09Г2С'] }), [hot[0]]);
    assert.deepEqual(find(`сталь 20 ${q}`), [hot[1]]);
  }
});

test('159×4,5: два разных стандарта у одной марки не объединяют строки', () => {
  const welded = find('159×4,5', 'welded');
  assert.equal(welded.length, 3);
  const pair = welded.filter(p => p.attrs.grade === '10-20');
  assert.equal(pair.length, 2);
  for (const spec of ['ГОСТ 10705-80', 'ТУ 14-3Р-1430-2007']) {
    const exact = pair.filter(p => p.attrs.standard === spec);
    assert.equal(exact.length, 1);
    assert.deepEqual(find('159x4.5', 'welded', { standard: [spec], grade: ['10-20'] }), exact);
    assert.deepEqual(find(`${spec} 159х4,5 10-20`), exact);
  }
});

test('Явные признаки в любом порядке действуют одновременно в общем и локальном поиске', () => {
  const steel = rows.filter(p => p.attrs.grade === '09Г2С');
  assert.equal(steel.length, 71);
  for (const q of ['09Г2С', 'Сталь 09Г2С', '09г2с сталь']) {
    assert.deepEqual(find(q), steel);
    for (const k of pipes.kinds) assert.deepEqual(find(q, k.path), steel.filter(p => p.typeId === k.id));
  }
  for (const grade of ['20', '10-20']) {
    for (const q of [`сталь ${grade}`, `${grade} сталь`]) assert.deepEqual(find(q), rows.filter(p => p.attrs.grade === grade));
  }
  assert.equal(find('Ø20').length, 8);
  assert.equal(find('Ду20').length, 7);
  assert.deepEqual(find('Ду20'), find('DN 20'));
  assert.ok(find('DN 20').every(p => !find('Ø20').includes(p)));
});

test('НКТ 73: К — группа прочности; отсутствие исполнения не равно «исп. а»', () => {
  const tubing = find('НКТ 73');
  assert.equal(tubing.length, 3);
  const groupK = tubing.filter(p => p.attrs.strength === 'К');
  assert.deepEqual(groupK.map(p => p.attrs.variant), [undefined, 'а']);
  assert.equal(groupK[0].id, 'P37');
  assert.match(groupK[1].name, /исп\. а/);
  for (const q of ['НКТ 73 группа К', 'группа К НКТ73', 'К группа прочности 73×5,5 НКТ']) {
    assert.deepEqual(searchInventory(rows, q), groupK);
    assert.deepEqual(find(q, 'tubing'), groupK);
  }
  assert.deepEqual(find('НКТ 73 группа К исп. а'), [groupK[1]]);
  assert.deepEqual(find('НКТ 73 группа Л').map(p => p.id), ['P38']);
  assert.equal(find('НКТ 73 группа Д').length, 0);
  assert.equal(find('НКТ 5').length, 0); // 5 is a wall thickness, not an НКТ diameter
  assert.equal(find('НКТ 73 исп. б').length, 0);
  assert.equal(find('НКТ 73 группа Л исп. а').length, 0);
});

test('Чугунные трубы: две разные строки DN 80 без вымышленной стенки', () => {
  const cast = find('DN 80', 'cast-iron');
  assert.deepEqual(cast.map(p => p.attrs.lining), ['С ЦПП', 'Без ЦПП']);
  for (const p of cast) {
    assert.equal(p.attrs.wall, undefined);
    assert.equal(p.attrs.lengthText, '6 м');
    assert.ok(p.title.includes(p.attrs.lining));
    assert.deepEqual(find(`DN80 ${p.attrs.lining}`, 'cast-iron'), [p]);
  }
});
