import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archivedProducts, assortment, inventory, productById, properties } from '../src/entities/catalog/model/assortment.js';
import { sections } from '../src/entities/catalog/model/ranges/sections.js';
import { facets, readConditions, selection, switchSelection } from '../src/entities/catalog/model/filters.js';
import { sectionCard } from '../src/entities/catalog/model/sectionCard.js';
import { searchInventory } from '../src/entities/catalog/model/localSearch.js';
import { resultPage } from '../src/views/catalog/model/pages.js';

const rows = assortment(sections.id);
const kind = path => sections.kinds.find(k => k.path === path)?.id ?? '';
const find = (path, selected, query = '') => selection(sections, kind(path), selected, query).matches;
const move = (path, selected, from = '', query = '') => switchSelection(sections, kind(path), selected, query, undefined, undefined, kind(from));
const ids = rows => rows.map(p => p.id);

test('516 исполнений без дублей, 23 вида, пять примеров, три цены, 104 страницы', () => {
  assert.equal(rows.length, 516);
  assert.equal(new Set(rows.map(p => p.name)).size, 516);
  assert.deepEqual(sections.kinds.map(k => assortment(sections.id, k.id).length),
    [30,30,30,21,27,30,30,30,20,1,30,30,30,30,30,30,30,30,9,2,10,4,2]);
  assert.deepEqual(ids(rows.slice(0, sections.limit)), ['S01','S02','S09','S04','S05']);
  assert.deepEqual(rows.filter(p => p.price).map(p => [p.id, p.price, p.priceUnit]),
    [['S01',64990,'т'],['S02',128000,'т'],['S05',110900,'т']]);
  const last = resultPage(rows, '', 105, sections.limit);
  assert.equal(last.pages, 104);
  assert.equal(last.rows.length, 1);
  assert.deepEqual(facets(sections, '').map(f => f.label), ['Размер, мм','Профиль','Длина, м','Марка металла','ГОСТ / ТУ / СТО']);
  assert.deepEqual(facets(sections, kind('heat-resistant-round')), []);
});

test('Архив доступен только по идентификатору, а старые параметры не подменяют позицию', () => {
  assert.equal(archivedProducts.length, 18);
  for (let i = 1; i <= 76; i++) {
    const p = productById(`S${String(i).padStart(2, '0')}`);
    assert.equal(p.sectionId, sections.id);
    assert.equal(inventory.includes(p), !p.archived);
    if (p.archived) assert.deepEqual(sectionCard(p).others, []);
  }
  assert.equal(productById('S06').name, 'Арматура стальная Ø6 мм · А500С');
  const old = new URLSearchParams({ height: 60, flange: 32, thickness: '2,5', grade: '09Г2С' });
  const { selected } = readConditions(sections, kind('bent-channels'), old);
  assert.deepEqual(ids(find('bent-channels', selected)), ['S43']);
});

test('Полный размер переносится в оси и обратно, разные формы и профили не смешиваются', () => {
  const size = { size: ['50 × 50 × 5 мм'] };
  assert.equal(find('', size).length, 7);
  const angle = move('angles', size);
  assert.deepEqual(angle.selected, {legA:['50'],legB:['50'],thickness:['5']});
  assert.equal(find('angles', angle.selected).length, 5);
  const steel = { ...angle.selected, steel: ['09Г2С'] };
  assert.deepEqual(move('', steel, 'angles').selected, { ...size, grade: ['09Г2С'] });
  assert.equal(find('angles', steel).length, 2);
  assert.deepEqual(ids(find('angles', {...steel, length:['6000']})), ['S141']);
  assert.deepEqual(move('galvanized-angles', size).selected, {legA:['50'],thickness:['5']});
  const equal = move('angles', {legA:['63'],thickness:['5']}, 'galvanized-angles');
  assert.deepEqual(equal.selected, {legA:['63'],legB:['63'],thickness:['5']});
  assert.ok(find('angles',equal.selected).every(p => p.attrs.legB === 63));
  for (const [value, key] of [['Ø10 мм','diameter'],['Под ключ 10 мм','acrossFlats'],['10 × 10 мм','side']]) {
    const results = find('', {size:[value]});
    assert.ok(results.length && results.every(r => r.attrs[key] === 10));
  }
  for (const [name, path] of [['Балка № 10','beams'],['Швеллер № 10','channels']]) {
    const common = {designation:[name]};
    const matches = find('', common);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].typeId, kind(path));
    assert.deepEqual(move(path,common).selected, {profile:['10']});
    assert.deepEqual(move('',{profile:['10']},path).selected, common);
  }
  assert.deepEqual(move('channels',{profile:['10']},'beams').selected, {});
  assert.deepEqual(move('bent-channels',{profile:['22У'],steel:['09Г2С']},'channels'),
    {selected:{steel:['09Г2С']},removed:['profile'],query:''});
});

test('Мультивыбор сохраняет только реальные сочетания, включая корреляцию полок и толщины', () => {
  const sizes = {size:['50 × 50 × 4 мм','63 × 63 × 5 мм']};
  const next = move('angles', sizes);
  assert.deepEqual(ids(find('angles',next.selected)), ids(find('',sizes).filter(p => p.typeId === kind('angles'))));
  const bent = {height:['100'],width:['50'],thickness:['3']};
  assert.equal(find('bent-channels',bent).length,4);
  assert.equal(find('bent-channels',{...bent,length:['12000']}).length,3);
  assert.equal(find('bent-channels',{...bent,length:['12000'],steel:['09Г2С']}).length,1);
  assert.equal(find('channels',{profile:['22У','22П']}).length,2);
  assert.equal(find('beams',{profile:['20Ш1']}).length,4);
  assert.equal(find('beams',{profile:['20Ш1'],standard:['СТО АСЧМ 20-93','ГОСТ Р 57837-2017']}).length,2);
  assert.equal(find('',{standard:['ГОСТ 9.307-86']}).length,0);
});

test('Точная длина, диапазон, бухта и примечания к длине различаются', () => {
  assert.deepEqual(ids(find('calibrated-round',{diameter:['7.3'],length:['2600–2700']})),['S260']);
  assert.deepEqual(find('calibrated-round',{diameter:['7.3'],length:['2600']}),[]);
  assert.ok(properties(productById('S260')).some(([k,v])=>k==='Длина' && v==='2,6–2,7 м'));
  const a = {diameter:['6'],class:['А500С']};
  assert.deepEqual(ids(find('rebar',a)),['S77','S79']);
  assert.deepEqual(ids(find('rebar',{...a,length:['3000']})),['S77']);
  assert.deepEqual(ids(find('rebar',{...a,supply:['Бухта']})),['S79']);
  assert.equal(find('wire',{diameter:['5'],productType:['ВР-1']}).length,2);
  assert.ok(find('',{length:['6000']}).every(p=>p.attrs.length===6000));
  assert.deepEqual(ids(find('barriers',{barrierSize:['500'],length:['8000']})),['S528','S529']);
});

test('Поиск понимает знак диаметра, дробные размеры, профиль и отдельный документ', () => {
  for (const q of ['50x50x5','50х50х5','50 × 50 × 5 мм']) assert.equal(searchInventory(rows,q).length,7);
  for (const q of ['Ø7,3','⌀ 7.3']) assert.deepEqual(ids(searchInventory(rows,q)),['S260','S261']);
  assert.deepEqual(ids(searchInventory(rows,'№ 10')),ids(rows.filter(p=>p.attrs.profile==='10')));
  assert.deepEqual(ids(searchInventory(rows,'ГОСТ 535')),ids(find('',{standard:['ГОСТ 535']})));
  assert.deepEqual(ids(searchInventory(rows,'22П')),['S12']);
  assert.deepEqual(ids(searchInventory(rows,'22У')),['S11']);
});

test('Карточка ведёт к своему сечению, все ссылки на альтернативы различают исполнения', () => {
  for (const p of rows) {
    const card = sectionCard(p);
    assert.ok(card.copy.includes(p.title));
    assert.equal(new Set(card.others.map(o => [o.primary,o.secondary].join('|'))).size,card.others.length);
    for (const {product} of card.others) {
      assert.notEqual(p.id,product.id);
      assert.equal(product.typeId,p.typeId);
      assert.deepEqual(product.dimensions,p.dimensions);
      assert.equal(product.attrs.profile,p.attrs.profile);
    }
  }
});
