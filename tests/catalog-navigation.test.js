import test from 'node:test';
import assert from 'node:assert/strict';
import tree from '../src/entities/catalog/model/tree.json' with { type: 'json' };
import { catalogRoutes } from '../src/entities/catalog/model/routes.ts';

for (const root of ['/catalog/', '/PolarMetal/catalog/']) {
  const { directionPath, sectionPath, catalogLocation } = catalogRoutes(root, tree);
  const resolve = (path) => catalogLocation(new URL(path, 'https://example.org'));

  test(`${root} — выбор металла определяется адресом, по умолчанию чёрный`, () => {
    for (const suffix of ['', '?metal=', '?metal=unknown', '?other=1#top']) {
      assert.equal(resolve(root + suffix).direction.id, 'black');
    }
    for (const d of tree) {
      assert.equal(directionPath(d.id), `${root}?metal=${d.id}`);
      assert.equal(resolve(directionPath(d.id)).direction, d);
    }
    assert.equal(directionPath('colour'), `${root}?metal=nonferrous`);
    assert.equal(directionPath('inox'), `${root}?metal=stainless`);
    assert.equal(resolve('/').direction, undefined);
  });

  test(`${root} — устарел только точный адрес направления, с конечным слешем и без`, () => {
    for (const d of tree) {
      for (const suffix of ['', '/', '/?metal=other#top']) {
        const route = resolve(root + d.id + suffix);
        assert.equal(route.legacy, true);
        assert.equal(route.direction, d);
      }
      assert.ok(!resolve(`${root}${d.id}-other/`).legacy);
      assert.ok(!resolve(`${root}${d.id}/future-section/`).legacy);
    }
  });

  test(`${root} — все разделы и подгруппы возвращают свой раздел и направление независимо от фильтров`, () => {
    for (const d of tree) for (const s of d.sections) {
      const path = `${root}${d.id}/${s.slug}/`;
      assert.equal(sectionPath(s), path);
      for (const url of [path, path.slice(0, -1), `${path}profile/?coating=zinc`, `${path}?metal=black#need`]) {
        const route = resolve(url);
        assert.equal(route.direction, d);
        assert.equal(route.section, s);
        assert.equal(route.legacy, false);
      }
    }
  });
}
