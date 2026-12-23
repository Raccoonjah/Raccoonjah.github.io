import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assortment, inventory, ranges } from '../src/entities/catalog/model/assortment.js';
import { dependentFields, facets, fits, kindOptions, readConditions, selection, switchSelection } from '../src/entities/catalog/model/filters.js';
import { pickRequest } from '../src/entities/catalog/model/pick.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';

const [pipes, sheets, sections, hardware, mesh, fittings, steel] = ranges;
const kind = (range, n) => n ? range.kinds[n - 1].id : '';
const select = (r, n, filters = {}, query = '') => selection(r, kind(r, n), filters, query);
const change = (r, n, filters, query = '', parent, value) => switchSelection(r, kind(r, n), filters, query, parent, value);
const ids = results => results.matches.map(row => row.id);
const enabled = (results, key) => results.fields.find(f => f.key === key).options.filter(o => !o.disabled).map(o => o.value);

test('Все варианты достижимы в обе стороны, для одного исполнения нет пустых полей', () => {
  for (const range of ranges) {
    for (const { id } of range.kinds) {
      const { scope, fields } = selection(range, id, {}, '');
      if (id === 'black-sections-10') {
        assert.deepEqual(scope.map(p => p.id), ['S17']);
        assert.deepEqual(fields, []);
        continue;
      }
      assert.ok(new Set(scope.map(x => x.id)).size > 1, id);
      assert.ok(fields.length, id);
      for (const first of fields) for (const option of first.options) {
        assert.equal(option.disabled, false);
        const selected = { [first.key]: option.value };
        const { matches, fields: next } = selection(range, id, selected, '');
        assert.ok(matches.length, `${id} ${first.key} ${option.value}`);
        for (const field of next) for (const { value, disabled, count } of field.options) {
          const children = dependentFields(id, field.key);
          const reset = children.length && (!range.multiSelect || children.includes(first.key));
          const other = reset ? {} : selected;
          const found = scope.filter(row => fits(row, { ...other, [field.key]: value })).length;
          assert.equal(count, found, `${id} ${first.key} → ${field.key} ${value}`);
          assert.equal(disabled, !found, `${id} ${first.key} → ${field.key} ${value}`);
        }
      }
    }
  }
});

test('03.2: четыре эталонных сочетания и отдельная b05, независимая смена ГОСТа, стенки и марки', () => {
  assert.equal(select(pipes, 4).matches.length, 45);
  const d = { diameter: '57' };
  assert.equal(select(pipes, 4, d).matches.length, 14);
  assert.deepEqual(enabled(select(pipes, 4, d), 'wall'), ['3', '3.5', '4', '4.5', '5']);
  const size = { ...d, wall: '3.5' };
  const standards = ['ГОСТ 10704-91', 'ГОСТ 10705-80'];
  assert.deepEqual(ids(select(pipes, 4, size)), ['P03', 'b05', 'E11', 'E12', 'E13']);
  assert.deepEqual(enabled(select(pipes, 4, { ...size, grade: '10-20' }), 'standard'), standards);
  assert.deepEqual(ids(select(pipes, 4, { ...size, grade: '10-20', standard: standards[0] })), ['E13']);
  assert.deepEqual(enabled(select(pipes, 4, { ...size, grade: '09Г2С' }), 'standard'), [standards[1]]);
  assert.deepEqual(enabled(select(pipes, 4, { ...d, wall: '4.5' }), 'grade'), ['10-20']);
  const original = result => ids(result).filter(id => !id.startsWith('D'));
  assert.deepEqual(original(select(pipes, 5, { standard: standards[1] })), ['P23']);
  assert.deepEqual(original(select(pipes, 5, { standard: standards[0] })), ['P22', 'P23']);
  for (const resistance of ['Хладостойкая', 'Коррозионностойкая']) {
    assert.deepEqual(original(select(pipes, 13, { resistance })), ['P41', 'P42']);
  }
});

test('Счётчики видов не зависят от текущего вида, учитывают поисковый запрос и не размножают фланцы', () => {
  const selected = { standard: 'ГОСТ 8645-68' };
  const counts = kindOptions(pipes, pipes.kinds, selected, '');
  assert.deepEqual(counts.filter(x => x.count).map(x => x.count), [3, 1]);
  assert.equal(counts[3].empty, false);
  assert.deepEqual(change(pipes, 4, selected).removed, ['standard']);
  assert.deepEqual(ids(select(pipes, 8, change(pipes, 8, selected).selected)), ['b03']);
  const flanges = kindOptions(fittings, fittings.kinds, { dn: '15', pn: '16' }, 'фланец');
  assert.deepEqual(flanges.slice(8, 11).map(o => o.count), [1, 1, 0]);
  for (const n of [0, 9, 10]) assert.deepEqual(ids(select(fittings, n, { dn: '15', pn: '16' }, 'фланец')), ['F79']);
});

test('Смена вида сохраняет максимум совместимых условий и при равенстве приоритет нового поля', () => {
  assert.deepEqual(change(sheets, 8, { deck: 'С8', thickness: '0.32', width: '1150', length: '1200' }), {
    selected: { deck: 'С8', width: '1150', length: '1200' }, removed: ['thickness'], query: '',
  });
  // The expanded sample also has 65Г at width 1000; 1500 tests a real conflict.
  assert.deepEqual(change(sheets, 1, { width: '1500', length: '2100', grade: '65Г' }).selected, { length: '2100', grade: '65Г' });
  assert.deepEqual(change(sheets, 1, { length: '2100', width: '1000' }).selected, { width: '1000' });
  assert.deepEqual(change(sheets, 1, { width: '1500' }, '65Г'), { selected: {}, removed: ['width'], query: '65Г' });
  assert.deepEqual(change(sheets, 1, { width: '1000' }, 'Ничего'), { selected: { width: '1000' }, removed: ['q'], query: '' });
  assert.deepEqual(change(steel, 2, { diameter: '40', grade: 'Х12МФ' }).selected, { grade: 'Х12МФ' });
  assert.deepEqual(change(sections, 7, { size: '10 × 10 мм' }).selected, { side: '10' });
  assert.deepEqual(change(sections, 13, { size: 'Ø10 мм' }).selected, {});
  assert.deepEqual(change(fittings, 9, { connection: 'Фланцевое', dn: '15', pn: '16' }).selected, { dn: '15', pn: '16' });
  assert.deepEqual(change(fittings, 0, { dn: '15', pn: '16' }).selected, { size: 'DN 15', pn: '16' });
  assert.deepEqual(change(hardware, 3, { thread: '12', length: '60', kit: 'С гайкой' }).selected, { thread: '12' });
});

test('Составной размер раскладывается по полям вида и собирается обратно только при полном совпадении', () => {
  const strip = { thickness: '3', width: '20' };
  const ends = { largeEnd: '38 × 2', smallEnd: '25 × 1,6' };
  for (const [range, n, size, expected] of [
    [sections, 15, '3 × 20 мм', strip], [fittings, 2, '38 × 2 → 25 × 1,6 мм', ends],
    [sections, 6, '60 × 32 × 2,5 мм', { height: '60', width: '32', thickness: '2.5' }],
  ]) {
    const selection = change(range, n, { size });
    assert.deepEqual(selection.selected, expected);
    assert.deepEqual(selection.removed, []);
    assert.deepEqual(change(range, 0, expected).selected, { size });
    assert.deepEqual(change(range, 0, expected).removed, []);
  }
  assert.deepEqual(change(sections, 0, { thickness: '3' }).selected, {});
  assert.deepEqual(enabled(select(sections, 15, strip), 'width'), ['20', '40']);
  const angle = change(sections, 3, { size: '25 × 25 × 3 мм' }).selected;
  assert.deepEqual(ids(select(sections, 3, angle)), ['S09']);
  const grades = ids(select(sections, 0, { grade: ['Ст20', '20'] }));
  assert.deepEqual(grades.filter(id => /^S[1-6]\d$/.test(id)).sort(), ['S21', 'S50', 'S51', 'S57', 'S61', 'S62']);
});

test('Ветка меняется и при выбранном размере, старые дочерние поля снимаются', () => {
  const card = { supply: 'Карта', cell: '50 × 50', panel: '2 × 3' };
  assert.ok(enabled(select(mesh, 3, card), 'supply').includes('Рулон'));
  const roll = change(mesh, 3, card, '', 'supply', 'Рулон');
  assert.deepEqual(roll.selected, { supply: 'Рулон', cell: '50 × 50' });
  assert.deepEqual(enabled(select(mesh, 3, roll.selected), 'roll'), ['0,15 × 25', '0,25 × 25', '0,3 × 50']);
  assert.deepEqual(change(pipes, 5, { pipeKind: 'ВГП', nominal: '15', wall: '2.5' }, '', 'pipeKind', 'Электросварные').selected, { pipeKind: 'Электросварные' });
  assert.deepEqual(change(fittings, 7, { plug: 'Фланцевая', dn: '15', pn: '16' }, '', 'plug', 'Поворотная').selected, { plug: 'Поворотная' });
  assert.deepEqual(enabled(select(fittings, 6, { tee: 'Переходной', main: '25 × 2' }), 'branch'), ['20 × 2']);
  assert.deepEqual(enabled(select(fittings, 7, { plug: 'Фланцевая', dn: '20' }), 'pn'), ['16']);
  assert.deepEqual(facets(mesh, kind(mesh, 2)).map(f => f.key), ['cell', 'pvc']);
});

test('Поиск не разбивает маркировку, номера стандартов, примечания и обозначения профилей', () => {
  const find = (range, q) => searchInventory(assortment(range.id), q).map(p => p.id);
  const rows = assortment(pipes.id);
  assert.deepEqual(find(pipes, 'с ЦПП'), rows.filter(p => p.attrs.lining === 'С ЦПП').map(p => p.id));
  assert.deepEqual(find(pipes, '10-20'), rows.filter(p => p.attrs.grade?.split(', ').includes('10-20')).map(p => p.id));
  assert.deepEqual(find(pipes, '8645-68'), ['b03', 'P07', 'b01', 'b02']);
  assert.deepEqual(find(fittings, 'свм'), ['F123']);
  assert.deepEqual(find(fittings, 'СППК'), ['F30', 'F122']);
  assert.deepEqual(find(sections, '10Б1'), ['S08']);
  assert.ok(!find(sections, '10').includes('S08'));
  for (const q of ['0.5x0.5', '0,5 × 0,5']) assert.deepEqual(find(mesh, q), ['N09']);
  for (const q of ['30х300', '30x300', '30 × 300']) assert.deepEqual(find(steel, q), ['T05']);
});

test('Старые адреса не расширяют выдачу, заявка по размеру не подставляет SKU и свободный текст в ключ', () => {
  const fixed = kind(pipes, 4);
  for (const query of ['wall=0.999', 'type=unknown', 'diameter=57&discontinued=yes', 'size=20&wall=5', 'constructor=0']) {
    const { typeId, selected } = readConditions(pipes, fixed, new URLSearchParams(query));
    assert.deepEqual(ids(selection(pipes, typeId, selected, '')), []);
  }
  const { selected } = readConditions(pipes, fixed, new URLSearchParams('size=57&wall=3,5&view=photo'));
  assert.equal(select(pipes, 4, selected).matches.length, 5);
  const size = pickRequest(pipes, fixed, { wall: '3.5', diameter: '57' }, '');
  assert.equal(size.id, 'pick:black-pipes-04:diameter=57&wall=3.5');
  assert.equal(size.onlySize, true);
  assert.ok(!inventory.some(p => p.id === size.id));
  const missing = pickRequest(pipes, fixed, { diameter: '999' }, 'нет размера');
  assert.equal(missing.id, 'pick:black-pipes-04:diameter=999');
  assert.equal(missing.note, 'Поиск: нет размера');
});
