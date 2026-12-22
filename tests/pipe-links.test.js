import test from 'node:test';
import assert from 'node:assert/strict';
import { assortment, ranges } from '../src/entities/catalog/model/assortment.js';
import { readConditions, selection } from '../src/entities/catalog/model/filters.js';
import { pipeProductPath, profileDestination } from '../src/entities/catalog/model/pipeLinks.js';

const [pipes] = ranges;
const root = '/catalog/black/pipes/';
const url = path => new URL(path, 'https://example.org');
const migrate = suffix => url(profileDestination(root, url(`${root}profile/${suffix}`)));
function results(link) {
  const kind = pipes.kinds.find(k => link.pathname === `${root}${k.path}/`);
  const { typeId, selected } = readConditions(pipes, kind?.id, link.searchParams);
  return selection(pipes, typeId, selected, link.searchParams.get('q') || '').matches;
}

test('Каталог: старый профиль переходит в общую выдачу или в известный вид', () => {
  const all = migrate('');
  assert.equal(all.pathname, root);
  assert.equal(all.searchParams.get('q'), 'профильные');
  assert.deepEqual(results(all), assortment(pipes.id).filter(p => p.attrs.cross));
  const old = migrate('?size=40x20&wall=2#b02');
  assert.equal(old.pathname, `${root}steel-profile/`);
  assert.equal(old.hash, '#b02');
  assert.equal(old.searchParams.has('size'), false);
  assert.equal(old.searchParams.get('cross'), '40 × 20 мм');
  assert.equal(old.searchParams.get('grade'), '09Г2С');
  assert.equal(old.searchParams.get('standard'), 'ГОСТ 8645-68');
  assert.ok(results(old).some(p => p.id === 'b02'));
  assert.equal(migrate('?coating=zinc').pathname, `${root}galvanized-profile/`);
  assert.equal(migrate('?type=black-pipes-07').pathname, `${root}steel-profile/`);
});

test('Один старый размер даёт ровно одно снимаемое условие', () => {
  for (const [size, expected] of [['57', {diameter:['57']}], ['40х20', {cross:['40 × 20 мм']}], ['du20', {diameter:['DN 20']}]]) {
    const {selected} = readConditions(pipes, '', new URLSearchParams({size}));
    assert.deepEqual({...selected}, expected);
  }
});

test('Каждая подсказка открывает свой вид и позицию, не первый похожий размер', () => {
  for (const p of assortment(pipes.id)) {
    const link = url(pipeProductPath(root, p));
    assert.equal(link.hash, `#${p.id}`);
    assert.ok(results(link).includes(p), link.href);
  }
});
