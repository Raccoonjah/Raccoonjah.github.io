// Same setup as pipe-selection.mjs: node tests/browser/sheets.mjs <preview or Pages root>
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = new URL('catalog/black/sheets/', process.argv[2] || 'http://127.0.0.1:4321/');
const browser = await chromium.launch({ channel: 'chrome' });
const type = n => `black-sheets-0${n}`;
const fields = ['type', 'thickness', 'width', 'length', 'grade', 'standard'];
const dimension = '2,5×1250×2500';
const paths = ['hot-rolled', 'cold-rolled', 'riflenye-listy', 'expanded', 'galvanized', 'polymer', 'galvanized-decking', 'painted-decking'];
const totals = [30, 30, 30, 30, 26, 6, 30, 30];

async function scenario(name, width, run) {
  await test(`${width} · ${name}`, async () => {
    const mobile = width < 700;
    const context = await browser.newContext({ locale: 'ru-RU', reducedMotion: 'reduce', isMobile: mobile, hasTouch: mobile,
      viewport: { width, height: mobile ? 844 : width === 1280 ? 768 : 900 } });
    const errors = [];
    context.on('weberror', e => errors.push(e.error().message));
    context.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) errors.push(r.method()); });
    context.setDefaultTimeout(16000);
    const page = await context.newPage();
    const $ = selector => page.locator(selector);
    const click = selector => mobile ? $(selector).tap() : $(selector).click();
    const ready = async () => {
      await page.waitForFunction(() => document.querySelector('#check:enabled, [data-pipe-product] [data-added]'));
      await page.evaluate(() => document.fonts.ready);
    };
    const go = async path => {
      const response = await page.goto(new URL(path, root).href);
      assert.equal(response.status(), 200);
      await ready();
    };
    const count = async n => assert.equal(parseInt(await $('#pipe-count').innerText()), n, page.url());
    const ids = () => $('[data-row]:visible').evaluateAll(rows => rows.map(row => row.id));
    const keys = () => $('[data-filter]').evaluateAll(list => list.map(el => el.dataset.filter));
    const search = async query => {
      await $('#pipe-query').fill(query);
      await $('#pipe-query').press('Enter');
    };
    const option = (key, value) => `[data-facet]:has([data-filter="${key}"]) [data-option] input[value="${value}"]`;
    const choose = async (key, value) => {
      await click(`[data-filter="${key}"]`);
      await click(option(key, value));
      if (key !== 'type') await page.keyboard.press('Escape');
    };
    const kind = n => choose('type', type(n));
    const reset = () => click('#table > [data-result-body] > div > [data-reset]');
    const add = async (id, amount, unit) => {
      await $(`#${id} [data-unit]`).selectOption(unit);
      await $(`#${id} [data-volume]`).fill(amount);
      await click(`#${id} [data-add]`);
      assert.equal(await $(`#${id} [data-add] span`).innerText(), 'В заявке');
    };
    const bounds = async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `${page.url()} overflow ${overflow}px`);
    };
    try {
      await run({ page, $, click, ready, go, count, ids, keys, search, option, choose, kind, reset, add, bounds, context });
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}

try {
  await scenario('Размер, пересчёт, смена схемы и новый запрос', 1440, async ({ page, $, click, go, count, ids, keys, search, option, choose, kind, reset }) => {
    await go('');
    await count(212);
    await click('a[href="#table"]');
    assert.equal(new URL(page.url()).hash, '#table');
    assert.ok(await page.evaluate(() => document.querySelector('#table').getBoundingClientRect().top >= document.querySelector('#header').getBoundingClientRect().bottom));
    assert.deepEqual(await keys(), fields);
    const geometry = () => $('[data-facet]').evaluateAll(items => items.map(e => [e.offsetLeft, e.offsetWidth, e.offsetHeight]));
    const initial = await geometry();
    assert.deepEqual(initial, [[112,280,48],[408,160,48],[584,160,48],[760,160,48],[936,192,48],[1144,184,48]]);
    await search(dimension);
    await count(9);
    assert.deepEqual(await $('[data-facet]:has([data-filter=type]) [data-option-count]').allTextContents(), ['3','3','3','0','0','0','0','0']);
    await kind(3);
    await count(3);
    assert.equal(new URL(page.url()).pathname, root.pathname);
    assert.deepEqual(await keys(), [...fields.slice(0,5), 'pattern']);
    assert.deepEqual(await geometry(), initial);
    await choose('grade','3ПС5/СП5');
    await count(2);
    await choose('pattern','Ромб');
    assert.deepEqual(await ids(), ['L04']);
    assert.ok(await $(option('grade','3СП/ПС')).isDisabled());
    await search('ПВЛ406');
    await count(7);
    assert.equal(new URL(page.url()).searchParams.has('type'), false);
    await search('нет такого листа');
    await count(0);
    assert.equal(await $('#pipe-query').inputValue(), 'нет такого листа');
    await click('#no-results [data-reset]');
    await count(212);
    assert.equal(await $('#pipe-query').inputValue(), '');
    await choose('width','1250');
    await choose('length','2500');
    await count(63);
    await choose('thickness','2.5');
    await count(9);
    await kind(3);
    await count(3);
    await reset();
    await count(212);
    await go('riflenye-listy/?pattern=Ромб#L04');
    await search(dimension);
    await count(1);
    await reset();
    await count(30);
    assert.deepEqual(await keys(), ['thickness','width','length','grade','pattern']);
  });

  await scenario('ГОСТы, покрытие, отдельный раскрой ПВЛ и цвета', 1280, async ({ $, go, count, ids, keys, choose, option, kind, search, reset }) => {
    await go('#table');
    await choose('standard','ГОСТ 19903-2015');
    await count(7);
    await choose('standard','ГОСТ 17066-94');
    assert.equal(new Set(await ids()).size, 7);
    await choose('standard','ГОСТ 19903-2015');
    await count(2);
    await reset();
    await kind(1);
    await choose('thickness','180');
    await count(1);
    await reset();
    await kind(2);
    await search('0.5x1250х2500');
    await count(4);
    await reset();
    await kind(4);
    assert.deepEqual(await keys(), ['type','pvl','thickness','width','length','grade','variant']);
    await choose('pvl','406');
    await count(7);
    await choose('width','1000');
    await choose('length','2900');
    assert.deepEqual(await ids(), ['L06']);
    assert.ok(await $(option('thickness','4')).isDisabled());
    await choose('width','1000');
    await choose('length','2900');
    await choose('thickness','4');
    await count(1);
    assert.doesNotMatch(await $('[data-row]:visible h3').innerText(), /×/);
    await reset();
    await kind(5);
    await count(26);
    assert.deepEqual(await keys(), ['type','thickness','grade','coating']);
    await choose('coating','Класс 2');
    await count(7);
    await choose('coating','Класс 2');
    await choose('coating','Zn140');
    await count(6);
    await reset();
    await choose('width','1250');
    await choose('length','2500');
    await choose('standard','ГОСТ 14918');
    await kind(5);
    await count(6);
    for (const key of ['width','length','standard']) assert.ok(await $(`[data-condition=${key}]`).isVisible());
    await reset();
    await kind(6);
    await search('0,35 × 1250 × 2000');
    await count(4);
    const titles = await $('[data-row]:visible h3').allTextContents();
    assert.deepEqual(titles.map(t => t.match(/RAL (\d+)/)[1]).sort(), ['3005','6005','8017','9003']);
    await choose('ral','RAL 6005');
    assert.deepEqual(await ids(), ['L37']);
  });

  await scenario('Переход между профнастилами, заявка в двух вкладках и F5', 390, async ({ page, $, click, go, ready, keys, ids, kind, choose, option, add, reset, bounds, context }) => {
    await go('#table');
    const other = await context.newPage();
    await other.goto(new URL('product/L09/', root).href);
    await other.waitForSelector('#L09 [data-added]');
    await kind(7);
    for (const [k,v] of [['deck','С8'], ['width','1150'], ['length','1200'], ['thickness','0.32']]) await choose(k,v);
    assert.deepEqual(await ids(), ['L09']);
    await add('L09','12','шт');
    await other.waitForSelector('#L09 [data-added=true]');
    assert.equal(await other.inputValue('#L09 [data-volume]'), '12');
    assert.equal(await $(option('type',type(8))).isDisabled(), false);
    await kind(8);
    assert.deepEqual(await keys(), ['type','deck','thickness','width','length']);
    assert.deepEqual([...new URL(page.url()).searchParams], [['type',type(8)],['deck','С8'],['width','1150'],['length','1200']]);
    await choose('thickness','0.35');
    assert.deepEqual(await ids(), ['L10']);
    await click('[data-view=photo]');
    await add('L10','1,5','т');
    await bounds();
    await reset();
    await page.reload();
    await ready();
    await click('[data-request]');
    await $('#line-L10').waitFor();
    await page.reload();
    await ready();
    assert.deepEqual(await $('[data-line]').evaluateAll(rows => rows.map(el => [el.dataset.line,el.querySelector('[data-volume]').value,el.querySelector('[data-unit]').value])), [['L09','12','шт'],['L10','1,5','т']]);
    await $('#line-L09 [data-volume]').fill('15');
    await $('#line-L09 [data-volume]').press('Enter');
    await other.waitForFunction(() => document.querySelector('#L09 [data-volume]').value === '15');
    await bounds();
    await click('#continue');
    await $('#pipe-count').waitFor();
    await ready();
    assert.equal(await $('#L09 [data-volume]').inputValue(), '15');
    await bounds();
  });

  await scenario('Фото, страница, сортировка, незавершённый объём, возврат из товара и заявки', 768, async ({ page, $, click, go, ready, count, choose, search, ids, bounds }) => {
    await go('#table');
    await search('1250×2500');
    await choose('thickness','2.5');
    await count(9);
    await $('#pipe-sort').selectOption('reverse');
    await $('#pipe-limit').selectOption('2');
    await click('#pipe-numbers [aria-label="Страница 2"]');
    const rows = await ids();
    const [id] = rows;
    await $(`#${id} [data-unit]`).selectOption('кг');
    await $(`#${id} [data-volume]`).fill('12,5');
    for (const view of ['photo','list','photo']) {
      await click(`[data-view=${view}]`);
      assert.deepEqual(await ids(), rows);
      assert.equal(await $(`#${id} [data-volume]`).inputValue(), '12,5');
      await bounds();
    }
    const url = page.url();
    const link = $(`#${id} h3 a`);
    await link.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    const y = await page.evaluate(() => scrollY);
    await link.press('Enter');
    await $('#pipe-back').waitFor();
    await ready();
    assert.equal(page.url(), new URL(`product/${id}/`, root).href);
    assert.equal(await $(`#${id} [data-volume]`).inputValue(), '12,5');
    await click(`#${id} [data-add]`);
    await bounds();
    const restored = async () => {
      await page.waitForURL(url);
      await ready();
      await count(9);
      await page.waitForFunction(top => Math.abs(scrollY - top) < 2, y);
      assert.deepEqual(await ids(), rows);
      assert.equal(await $(`#${id} [data-unit]`).inputValue(), 'кг');
      assert.equal(await $(`#${id} [data-add] span`).innerText(), 'В заявке');
      assert.equal(await $('#pipe-sort').inputValue(), 'reverse');
      assert.equal(await $('#pipe-limit').inputValue(), '2');
      assert.equal(await $('#pipe-query').inputValue(), '1250×2500');
      assert.equal(await $('#table').getAttribute('data-pipe-view'), 'photo');
    };
    await click('#pipe-back');
    await restored();
    await $('#open-list').evaluate(a => a.click());
    await $('#continue').waitFor();
    await page.reload();
    await ready();
    await click('#continue');
    await restored();
    await choose('thickness','2.5');
    assert.equal(new URL(page.url()).searchParams.has('page'), false);
  });

  for (const width of [1440,1280,768,390]) await scenario('Меню, карточки видов, клавиатура и ширина', width, async ({ page, $, click, go, ready, count, bounds, keys }) => {
    await go('');
    const links = selector => $(selector).evaluateAll(nodes => nodes.map(a => a.href));
    assert.deepEqual(await links('[data-type-card]'), paths.map(path => new URL(`${path}/`,root).href));
    assert.deepEqual(await links('[data-kind]'), await links('[data-type-card]'));
    assert.deepEqual(await $('[data-type-card]').evaluateAll(nodes => nodes.map(a => +a.innerText.match(/\d+/)[0])), totals);
    const menu = async () => {
      if (width < 1352) await $('#kinds-button').press('ArrowDown');
      await $('#kind-links').waitFor();
      await bounds();
    };
    await menu();
    if (width >= 1352) await $('[data-kind]').first().focus();
    await page.keyboard.press('End');
    assert.equal(await $(':focus').getAttribute('data-kind'), type(8));
    if (width < 1352) {
      await page.keyboard.press('Escape');
      assert.equal(await $(':focus').getAttribute('id'), 'kinds-button');
    }
    await click(`[data-type-card=${type(3)}]`);
    await page.waitForURL(new URL('riflenye-listy/',root).href);
    await ready();
    await count(30);
    assert.ok(!(await keys()).includes('type'));
    await menu();
    await click(`[data-kind=${type(4)}]`);
    await page.waitForURL(new URL('expanded/',root).href);
    await ready();
    await count(30);
    assert.deepEqual(await keys(), ['pvl','thickness','width','length','grade','variant']);
    await $('[data-filter=pvl]').press('ArrowDown');
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    assert.equal(await $(':focus').getAttribute('data-filter'), 'pvl');
    await count(2);
    await click('[data-view=photo]');
    await bounds();
    await menu();
    await click('[data-all-pipes]:visible');
    await page.waitForURL(new URL('?view=photo#table',root).href);
    await ready();
    await count(212);
    await bounds();
  });
} finally {
  await browser.close();
}
