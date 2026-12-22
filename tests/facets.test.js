import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ranges } from '../src/entities/catalog/model/assortment.js';
import { changeFacet, readConditions, selection } from '../src/entities/catalog/model/filters.js';
import { conditionText, pickRequest } from '../src/entities/catalog/model/pick.js';

const pipes = ranges.find(r => r.id === 'black-pipes');
const kind = path => pipes.kinds.find(k => k.path === path)?.id;
const select = (values = {}, path, query = '') => selection(pipes, kind(path), values, query);
const keys = result => result.fields.map(f => f.key).join(' ');
const options = (result, key) => result.fields.find(f => f.key === key).options;
const counts = (result, key) => Object.fromEntries(options(result, key).map(o => [o.value, o.count]));
const ids = result => result.matches.map(p => p.id);

test('Все трубы: постоянные пять полей, без выбора вида, с точными значениями до пагинации', () => {
  assert.deepEqual(ranges.filter(r => r.multiSelect), [pipes]);
  const all = select();
  assert.equal(all.matches.length, 64);
  assert.deepEqual(all.fields.map(f => f.label), ['Высота, мм', 'Стенка, мм', 'Сплав / Марка стали', 'ГОСТ / ТУ', 'Диаметр, мм']);
  assert.deepEqual(counts(all, 'height'), { 20: 6, 40: 2 });
  assert.equal(counts(all, 'diameter')[20], 2); // not Ду 20 or the side of a profile
  assert.equal(counts(all, 'diameter')[57], 19);
  assert.equal(options(all, 'wall')[0].label, '0,8');
  assert.equal(keys(select({ height: ['40'] })), keys(all));
  assert.equal(keys(select({}, undefined, 'нет такого размера')), keys(all));
});

test('13 схем показывают в том числе единственное известное значение, не придумывают недостающие', () => {
  const round = 'wall grade standard diameter';
  const profile = 'height wall grade standard';
  assert.deepEqual(pipes.kinds.map(k => keys(select({}, k.path))), [
    round, round, round, round, 'pipeKind legacySize wall grade standard', 'dn lining standard',
    profile, profile, 'nominal wall coating grade standard', round, 'conditional wall strength variant standard',
    round, 'diameter wall resistance grade standard',
  ]);
  assert.deepEqual(counts(select({}, 'galvanized-profile'), 'height'), { 20: 4 });
  assert.deepEqual(counts(select({}, 'tubing'), 'wall'), { '5.5': 2 });
  for (const [path, field] of [['cast-iron', 'standard'], ['water-gas', 'coating'], ['tubing', 'variant']]) {
    assert.deepEqual(options(select({}, path), field), []);
  }
});

test('ИЛИ в поле, И между полями: счётчики исключают только своё условие, нули заблокированы', () => {
  const height = ['20', '40'];
  assert.equal(select({ height }).matches.length, 8);
  const result = select({ height, wall: ['2', '3'] });
  assert.deepEqual(ids(result), ['b04', 'b03', 'P07', 'b01', 'b02', 'P28']);
  assert.deepEqual(counts(result, 'height'), { 20: 4, 40: 2 });
  assert.equal(counts(result, 'wall')['1.5'], 2);
  assert.equal(counts(result, 'wall')['2'], 5);
  assert.equal(counts(result, 'grade')['Ст3сп'], 4);
  assert.ok(options(result, 'diameter').every(o => o.disabled && o.count === 0));
  const more = select({ height, wall: ['2', '3'], grade: ['09Г2С', 'Ст3сп'] });
  assert.equal(more.matches.length, 5);
  assert.equal(counts(more, 'wall')['1.5'], 0);
});

test('Совместный поиск: запрос ограничивает и совпадения, и каждый счётчик, не меняя схему', () => {
  for (const path of [undefined, 'welded']) {
    const result = select({ grade: ['09Г2С', '10-20'] }, path, 'Ø57 × 3,5');
    assert.deepEqual(ids(result), ['E11', 'E12', 'E13']);
    assert.equal(counts(result, 'grade')['Ст3сп'], 2);
    assert.equal(counts(result, 'diameter')['57'], 3);
    assert.equal(counts(result, 'wall')['4'], 0);
    assert.equal(counts(result, 'standard')['ГОСТ 10704-91'], 1);
    assert.equal(keys(result), keys(select({}, path)));
  }
});

test('Два ГОСТа или два свойства одного изделия дают одну позицию в выдаче', () => {
  const standards = ['ГОСТ 10704-91', 'ГОСТ 10705-80'];
  const zinc = select({ standard: standards }, 'galvanized');
  assert.deepEqual(ids(zinc), ['P22', 'P23']);
  assert.equal(counts(zinc, 'standard')[standards[0]], 2);
  assert.equal(counts(zinc, 'standard')[standards[1]], 1);
  assert.equal(counts(zinc, 'wall')['3.5'], 2);
  const resistant = select({ resistance: ['Хладостойкая', 'Коррозионностойкая'] }, 'resistant');
  assert.deepEqual(ids(resistant), ['P41', 'P42']);
  assert.deepEqual(counts(resistant, 'resistance'), { Хладостойкая: 2, Коррозионностойкая: 2 });
});

test('Оцинкованные трубы: при смене типа меняется только размер, Ду и Ø не смешиваются', () => {
  const path = 'galvanized';
  const vgp = { pipeKind: ['ВГП'], nominal: ['15'] };
  const first = select(vgp, path);
  assert.equal(keys(first), 'pipeKind nominal wall grade standard');
  assert.equal(counts(first, 'pipeKind')['Электросварные'], 2);
  assert.equal(counts(first, 'wall')['3.5'], 0);
  const next = changeFacet(kind(path), vgp, 'pipeKind', ['Электросварные']);
  assert.deepEqual(next, { pipeKind: ['Электросварные'] });
  assert.equal(keys(select(next, path)), 'pipeKind diameter wall grade standard');
  assert.deepEqual(ids(select({ ...next, diameter: ['76'] }, path)), ['P23']);
  assert.deepEqual(ids(select({ legacySize: ['du15', '57'] }, path)), ['P21', 'P22']);
  assert.deepEqual(ids(first), ['P21']); // preview did not mutate the applied selection
  assert.deepEqual(changeFacet(kind(path), { ...vgp, wall: ['2.5'] }, 'pipeKind', []), { wall: ['2.5'] });
});

test('Повторяющиеся параметры ссылки и заявки не теряются, старые закладки не подменяют общие фильтры', () => {
  const params = new URLSearchParams('wall=3,5&wall=4&wall=3.5&diameter=57&limit=5&sort=name&view=photo');
  const { selected } = readConditions(pipes, '', params);
  assert.deepEqual(selected.wall, ['3.5', '4']);
  assert.equal(select(selected).matches.length, 11);
  const pick = pickRequest(pipes, '', selected, '');
  assert.equal(pick.id, 'pick:black-pipes:diameter=57&wall=3.5&wall=4');
  assert.equal(pick.id, pickRequest(pipes, '', { diameter: ['57'], wall: ['4', '3.5'] }, '').id);
  assert.equal(conditionText(pipes, '', 'wall', selected.wall), 'Стенка: 3,5 мм или 4 мм');
  const legacy = readConditions(pipes, '', new URLSearchParams('type=black-pipes-04&size=57&wall=3,5'));
  assert.equal(legacy.typeId, '');
  const result = select(legacy.selected);
  assert.equal(keys(result), keys(select()));
  assert.deepEqual(ids(result), ['P03', 'b05', 'E11', 'E12', 'E13']);
});
