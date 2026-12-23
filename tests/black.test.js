import { test } from 'node:test';
import assert from 'node:assert/strict';
import tree from '../src/entities/catalog/model/tree.json' with { type: 'json' };
import { assortment, inventory, properties, ranges, fieldLabel } from '../src/entities/catalog/model/assortment.js';
import { compatible, facets, fits } from '../src/entities/catalog/model/filters.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { resultPage } from '../src/views/catalog/model/pages.js';
import { quantityError, requestUnits, units } from '../src/entities/draft/index.js';

const ids = rows => rows.map(p => p.id);
const select = (section, type, conditions = {}, search = '') =>
  searchInventory(assortment('black-' + section, type ? `black-${section}-${type}` : ''), search)
    .filter(p => fits(p, conditions));
const fields = (section, type, selected) => facets(ranges.find(r => r.id === `black-${section}`),
  type ? `black-${section}-${type}` : '', selected).map(f => f.key);

test('Все 97 видов имеют адрес и схему, каждый артикул встречается в разделе один раз', () => {
  assert.equal(ranges.length, 7);
  assert.equal(ranges.flatMap(r => r.kinds).length, 97);
  assert.equal(new Set(ids(inventory)).size, inventory.length);
  for (const range of ranges) {
    const section = tree[0].sections.find(s => s.id === range.id);
    assert.deepEqual(ids(range.kinds), ids(section.groups.flatMap(g => g.types)));
    assert.equal(new Set(range.kinds.map(k => k.path)).size, range.kinds.length);
    for (const kind of range.kinds) {
      assert.match(kind.path, /^[a-z0-9-]+$/);
      assert.ok(kind.fields.every(key => fieldLabel(key, range, kind.id)));
      for (const facet of facets(range, kind.id)) {
        assert.ok(facet.options.length > 1);
        for (const option of facet.options) {
          assert.ok(option.label && !option.label.includes('undefined') && option.value !== '—');
          assert.ok(assortment(range.id, kind.id).some(p => fits(p, { [facet.key]: option.value })));
        }
      }
    }
  }
  for (const p of inventory) {
    assert.ok(p.typeTitle && properties(p).length && units.includes(p.unit));
    assert.equal(requestUnits(p.unit, p.sectionId)[0], p.unit);
    assert.deepEqual(ids(searchInventory([p], p.name)), [p.id]);
  }
});

test('02.3.1 / 02.3.2: профильные поля и два рифления при одном размере', () => {
  assert.deepEqual(fields('sheets'), ['thickness', 'width', 'length', 'grade', 'standard']);
  assert.deepEqual(fields('sheets', '03'), ['thickness', 'width', 'length', 'grade', 'pattern']);
  const rows = select('sheets', '03', { grade: '3ПС5/СП5' }, '2.5 × 1250х2500');
  assert.deepEqual(rows.map(p => p.attrs.pattern), ['Ромб', 'Чечевица']);
  assert.equal(select('sheets', '03').length, 30);
});

test('Смена вида сохраняет совместимые параметры, зависимые размеры разделены', () => {
  const hardware = ranges.find(r => r.id === 'black-hardware');
  const nuts = compatible(hardware, 'black-hardware-03', { thread: '12', length: '60', kit: 'С гайкой' });
  assert.deepEqual(nuts, { thread: '12' });
  assert.deepEqual(ids(select('hardware', '03', nuts)), ['M03']);
  assert.deepEqual(fields('pipes', '04'), ['diameter', 'wall', 'grade', 'standard']);
  assert.deepEqual(fields('pipes', '07'), ['cross', 'wall', 'grade', 'standard']);
  assert.ok(!fields('mesh', '03').includes('panel'));
  assert.ok(fields('mesh', '03', { supply: 'Карта' }).includes('panel'));
  assert.ok(!fields('mesh', '03', { supply: 'Рулон' }).includes('panel'));
  assert.deepEqual(ids(select('fittings', '09')), ['F02', 'F12', 'F13', 'F79', 'F80', 'F81', 'F82', 'F83']);
  assert.equal(select('fittings', '', { size: 'DN 15' }).some(p => p.attrs.diameter), false);
});

test('02.5: крепёж, диаметр, комплектность, стандарт и целые размерные токены', () => {
  assert.deepEqual(['01', '02', '03', '04', '05'].map(t => select('hardware', t).length), [4, 3, 2, 3, 3]);
  assert.equal(select('hardware', '', { thread: '12' }).length, 7);
  for (const q of ['M12x60', 'М12 Х 60', ' м 12  × 60 мм '])
    assert.deepEqual(ids(select('hardware', '01', {}, q)), ['M01', 'M06']);
  assert.equal(select('hardware', '', {}, 'M12').length, 7);
  assert.deepEqual(ids(select('hardware', '04', {}, '10')), ['M04', 'M12']);
  assert.deepEqual(ids(select('hardware', '05', {}, 'DIN125 2,5')), ['M05']);
  assert.deepEqual(properties(select('hardware', '05')[0])[0], ['Под крепёж', 'М12']);
  assert.deepEqual(ids(select('mesh', '', {}, '0,5 × 0.5')), ['N09']);
  assert.deepEqual(ids(select('sections', '', {}, '10Х23Н18')), ['S17', 'S54']);
  assert.deepEqual(ids(select('sections', '', {}, '10 × 23')), []);
});

test('Контекст чисел и уточнений не теряется при поиске', () => {
  const find = (slug, query) => ids(select(slug, '', {}, query));
  assert.deepEqual(find('fittings', 'DN 10'), ['F12', 'F13', 'F42', 'F60', 'F61', 'F62', 'F81', 'F116', 'F125']);
  assert.deepEqual(find('fittings', 'Ру 10'), ['F02', 'F25', 'F29', 'F128']);
  assert.deepEqual(find('fittings', 'Ду15 PN10'), ['F02', 'F29']);
  const pipes = assortment('black-pipes');
  assert.deepEqual(find('pipes', 'Ду 20'), ids(pipes.filter(p => p.attrs.nominal === 20)));
  assert.deepEqual(find('pipes', 'Ø 20'), ids(pipes.filter(p => p.attrs.diameter === 20)));
  assert.deepEqual(find('pipes', 'Ø57х3.5'), ids(pipes.filter(p => p.attrs.diameter === 57 && p.attrs.wall === 3.5)));
  assert.deepEqual(find('tool-steel', '⌀40 Х12МФ'), ['T10']);
  assert.deepEqual(find('fittings', 'Ø25'), ['F06', 'F07', 'F56', 'F57', 'F58', 'F59', 'F67', 'F68']);
  assert.deepEqual(find('fittings', 'Ø25 × 1,6'), ['F06', 'F56', 'F58', 'F59']);
  assert.deepEqual(find('mesh', 'Ø 1.8'), ['N01']);
  assert.deepEqual(find('hardware', 'М12 без гайки'), ['M01']);
  assert.deepEqual(find('hardware', 'М12 с гайкой'), ['M06']);
  assert.deepEqual(find('hardware', 'М12 без покрытия'), ['M01', 'M06']);
  assert.deepEqual(find('pipes', 'Труба электросварная Ø57 × 3,5 мм ГОСТ 10704-91'), ['b05', 'E13', 'P22']);
  assert.deepEqual(find('pipes', 'Труба электросварная Ø57 × 3,5 мм Ст3сп ГОСТ 10704-91'), ['b05']);
});

test('02.8: переход круг → полоса, без заимствования ГОСТа и диаметра', () => {
  const steel = ranges.find(r => r.id === 'black-tool-steel');
  assert.deepEqual(['01', '02'].map(t => select('tool-steel', t).length), [8, 7]);
  assert.equal(select('tool-steel', '', {}, 'х12мф').length, 5);
  const strip = compatible(steel, 'black-tool-steel-02', { diameter: '40', grade: 'Х12МФ' });
  assert.deepEqual(strip, { grade: 'Х12МФ' });
  assert.equal(select('tool-steel', '02', strip).length, 4);
  assert.deepEqual(ids(select('tool-steel', '02', { ...strip, thickness: '30' })), ['T05', 'T14']);
  assert.deepEqual(ids(select('tool-steel', '02', { ...strip, thickness: '30', width: '300' })), ['T05']);
  for (const q of ['30х300', '30x300', '30 × 300']) assert.deepEqual(ids(select('tool-steel', '', {}, q)), ['T05']);
  assert.equal(select('tool-steel', '02', {}, 'ГОСТ').length, 0);
});

test('Демо-выборки по 15 без цены. Дробный объём возможен не для штук', () => {
  for (const section of ['hardware', 'tool-steel']) {
    const rows = select(section);
    assert.ok(rows.every(p => p.price == null));
    for (let i = 1; i <= 3; i++) {
      const { first, last, total, pages } = resultPage(rows, '', i, 5);
      assert.deepEqual([first, last, total, pages], [i * 5 - 4, i * 5, 15, 3]);
    }
  }
  assert.ok(quantityError('0,5', 'шт'));
  assert.ok(quantityError('0', 'т'));
  assert.equal(quantityError('0,5', 'кг'), '');
  assert.equal(quantityError('0.5', 'м²'), '');
});
