// node tests/browser/sections.mjs <Astro preview or Pages root>
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const site = new URL(process.argv[2] || 'http://127.0.0.1:4321/');
const root = new URL('catalog/black/sections/', site);
const browser = await chromium.launch({ channel: 'chrome' });
const type = n => `black-sections-${String(n).padStart(2,'0')}`;

async function scenario(title, width, run) {
  await test(`${width} · ${title}`, async () => {
    const mobile = width <= 700;
    const ctx = await browser.newContext({ viewport: {width, height: mobile ? 844 : 900}, locale: 'ru-RU',
      hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
    const errors = [];
    ctx.setDefaultTimeout(20000);
    ctx.on('weberror', event => errors.push(event.error().message));
    ctx.on('request', r => { if (!['GET','HEAD'].includes(r.method())) errors.push(r.method()); });
    const page = await ctx.newPage();
    const $ = s => page.locator(s);
    const click = s => mobile ? $(s).tap() : $(s).click();
    const ready = async () => {
      await page.waitForSelector('#check:enabled, [data-pipe-product] [data-added], [data-line]');
      await page.evaluate(() => document.fonts.ready);
    };
    const go = async path => {
      const response = await page.goto(new URL(path,root).href);
      assert.equal(response.status(),200);
      await ready();
    };
    const count = async n => assert.equal(parseInt(await $('#pipe-count').innerText()),n,page.url());
    const ids = () => $('[data-row]:visible').evaluateAll(nodes => nodes.map(n=>n.id));
    const keys = () => $('[data-filter]').evaluateAll(nodes => nodes.map(n=>n.dataset.filter));
    const option = (key,value) => `[data-facet]:has([data-filter="${key}"]) input[value="${value}"]`;
    const choose = async (key,value) => {
      await click(`[data-filter="${key}"]`);
      await click(option(key,value));
      if (key !== 'type') await page.keyboard.press('Escape');
    };
    const kind = n => choose('type',type(n));
    const clear = key => click(`[data-facet]:has([data-filter=${key}]) [data-clear-filter]`);
    const reset = () => click('[data-result-body]>div>[data-reset]');
    const search = async text => {await $('#pipe-query').fill(text);await $('#pipe-query').press('Enter');};
    const bounds = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),page.url());
    try {
      await run({page,ctx,$,click,ready,go,count,ids,keys,option,choose,kind,clear,reset,search,bounds});
      assert.deepEqual(errors,[]);
    } finally { await ctx.close(); }
  });
}

try {
  await scenario('Общая выдача, оси уголка и новый запрос',1440,async ({page,$,click,go,count,ids,keys,choose,kind,clear,reset,search}) => {
    await go('');
    await click('a[href="#table"]');
    assert.ok(await page.evaluate(() => document.querySelector('#table').getBoundingClientRect().top >= document.querySelector('#header').getBoundingClientRect().bottom));
    await count(516);
    assert.deepEqual(await ids(),['S01','S02','S09','S04','S05']);
    assert.deepEqual(await $('[data-facet]').evaluateAll(els=>els.map(e=>[e.offsetLeft,e.offsetWidth,e.offsetHeight])),
      [[112,280,48],[408,184,48],[608,156,48],[780,144,48],[940,192,48],[1148,180,48]]);
    await click('#pipe-numbers [aria-label="Страница 104"]');
    assert.equal((await ids()).length,1);
    await choose('size','50 × 50 × 5 мм');
    await count(7);
    assert.equal(new URL(page.url()).searchParams.has('page'),false);
    await kind(3);
    await count(5);
    assert.equal(new URL(page.url()).pathname,root.pathname);
    assert.deepEqual(await keys(),['type','legA','legB','thickness','length','steel','standard']);
    assert.deepEqual(await $('#filters input[type=checkbox]:checked').evaluateAll(els=>els.map(e=>e.value)),['50','50','5']);
    await choose('steel','09Г2С');await count(2);
    await choose('length','6000');await count(1);
    assert.deepEqual(await ids(),['S141']);
    assert.match(await $('[data-filter=length]').innerText(),/6 м$/);
    await clear('type');await count(1);
    assert.deepEqual(await keys(),['type','size','designation','length','grade','standard']);
    await search('20Ш1');await count(4);
    await search('несуществующая марка');await count(0);
    await click('#no-results [data-reset]');await count(516);
    assert.equal(await $('#pipe-query').inputValue(),'');
    for (const text of ['50x50x5','50х50х5','50 × 50 × 5']) {await search(text);await count(7);}
    await reset();await count(516);
  });

  await scenario('Профили, совместимость, СББ, длина и ГОСТ',1280,async ({$,go,choose,kind,count,ids,reset,option,search,bounds}) => {
    await go('#table');
    await choose('designation','Балка № 10');assert.deepEqual(await ids(),['S02']);
    await reset();await choose('designation','Швеллер № 10');await count(1);
    await kind(5);await reset();await kind(5);
    await choose('profile','22У');await count(1);
    await choose('profile','22П');await count(2);
    await choose('profile','22П');await choose('steel','09Г2С');
    assert.equal(await $(option('type',type(6))).isDisabled(),false);
    await kind(6);
    assert.equal(await $(option('steel','09Г2С')).isChecked(),true);
    assert.match(await $('#filter-notice').innerText(),/Профиль/);
    await reset();await kind(2);await choose('profile','20Ш1');await count(4);
    await choose('standard','СТО АСЧМ 20-93');await count(2);
    await choose('standard','ГОСТ Р 57837-2017');await count(2);
    await search('Ø7,3');await count(2);
    await choose('length','2600–2700');assert.deepEqual(await ids(),['S260']);
    await reset();await kind(21);await choose('barrierSize','500');await choose('length','8000');await count(2);
    await choose('rows','3');assert.deepEqual(await ids(),['S529']);
    await choose('rows','5');await count(2);
    await choose('rows','3');assert.deepEqual(await ids(),['S528']);await bounds();
  });

  await scenario('Страница гнутых швеллеров, нулевые значения и сброс',768,async ({$,go,choose,keys,option,reset,count,bounds}) => {
    await go('bent-channels/');
    assert.deepEqual(await keys(),['height','width','thickness','length','steel']);
    await choose('height','100');await choose('width','50');await choose('thickness','3');await count(4);
    await choose('length','12000');await count(3);
    await choose('steel','09Г2С');await count(1);
    assert.ok(await $(option('length','11700')).isDisabled());
    await reset();await count(30);await bounds();
    await go('heat-resistant-round/');await count(1);assert.deepEqual(await keys(),[]);
    assert.match(await $('#S17').innerText(),/10Х23Н18/);
  });

  await scenario('Арматура 3 м и бухта: независимые количества, шапка и соседняя вкладка',390,async ({page,ctx,$,click,go,count,ids,choose,clear,reset,bounds}) => {
    await go('rebar/');
    const other = await ctx.newPage();
    await other.goto(new URL('product/S77/',root).href);
    await other.waitForSelector('#S77 [data-added=false]');
    await choose('diameter','6');await count(4);
    await choose('class','А500С');await count(2);
    await choose('length','3000');assert.deepEqual(await ids(),['S77']);
    await $('#S77 [data-unit]').selectOption('м');await $('#S77 [data-volume]').fill('12');await click('#S77 [data-add]');
    await other.waitForSelector('#S77 [data-added=true]');
    await clear('length');await choose('supply','Бухта');assert.deepEqual(await ids(),['S79']);
    await click('[data-view=photo]');await $('#S79 [data-volume]').fill('2,5');await click('#S79 [data-add]');
    await other.waitForSelector('#S79 [data-added=true]');
    await reset();await count(30);assert.equal(await $('[data-count]').textContent(),'2');
    await other.locator('#S77 [data-volume]').fill('15');await other.locator('#S77 [data-volume]').press('Enter');
    await page.waitForFunction(()=>document.querySelector('#S77 [data-volume]').value==='15');
    await click('[data-request]');await $('#line-S79').waitFor();
    assert.equal(await $('#line-S79 [data-volume]').inputValue(),'2,5');
    assert.equal(await $('#line-S77 [data-unit]').inputValue(),'м');
    await $('#line-S79 [data-volume]').fill('3');await $('#line-S79 [data-volume]').press('Enter');
    await other.waitForFunction(()=>document.querySelector('#S79 [data-volume]').value==='3');
    await click('#line-S77 [data-remove]');await other.waitForSelector('#S77 [data-added=false]');
    assert.equal(await other.locator('[data-count]').textContent(),'1');
    await page.reload();await $('#line-S79').waitFor();await bounds();
    await click('#continue');await $('#S79 [data-added=true]').waitFor();
    assert.equal(await $('#S79 [data-volume]').inputValue(),'3');
    assert.equal(await $('#S77 [data-volume]').inputValue(),'');await bounds();
  });

  await scenario('Фото, сортировка, копирование, F5 и возврат на место',768,async ({page,ctx,$,click,go,count,ids,choose,search,ready,bounds}) => {
    await ctx.grantPermissions(['clipboard-read','clipboard-write']);
    await go('#table');await search('50×50×5');await choose('size','50 × 50 × 5 мм');await count(7);
    await $('#pipe-limit').selectOption('2');await click('[data-next]');
    await $('#pipe-sort').selectOption('reverse');assert.ok(!new URL(page.url()).searchParams.has('page'));
    await click('[data-next]');const rows=await ids();const [id]=rows;
    await $(`#${id} [data-unit]`).selectOption('кг');await $(`#${id} [data-volume]`).fill('12,5');
    for (const view of ['photo','list','photo']) {
      await click(`[data-view=${view}]`);assert.deepEqual(await ids(),rows);assert.equal(await $(`#${id} [data-volume]`).inputValue(),'12,5');await bounds();
    }
    const url=page.url();const link=$(`#${id} h3 a`);
    await link.evaluate(a=>a.scrollIntoView({behavior:'instant',block:'center'}));const top=await page.evaluate(()=>scrollY);
    await link.press('Enter');await $('#pipe-back').waitFor();await ready();
    assert.equal(page.url(),new URL(`product/${id}/`,root).href);
    assert.equal(await $(`#${id} [data-volume]`).inputValue(),'12,5');
    await click('#pipe-photo');await $('#pipe-zoom[open]').waitFor();await page.keyboard.press('Escape');
    await click('#pipe-copy');await $('#pipe-copy[data-copied]').waitFor();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(clipboard.replaceAll('\r\n','\n'),await $('#pipe-copy').getAttribute('data-text'));
    await page.reload();await ready();await click('#pipe-back');await page.waitForURL(url);await ready();
    await page.waitForFunction(y=>Math.abs(scrollY-y)<2,top);await count(7);
    assert.deepEqual(await ids(),rows);assert.equal(await $('#pipe-query').inputValue(),'50×50×5');
    assert.equal(await $('#pipe-sort').inputValue(),'reverse');assert.equal(await $('#table').getAttribute('data-pipe-view'),'photo');
    assert.equal(await $(`#${id} [data-volume]`).inputValue(),'12,5');assert.equal(await $(`#${id} [data-unit]`).inputValue(),'кг');
  });

  for (const width of [1440,1280,768,390]) await scenario('Виды проката, клавиатура и возврат с фото',width,async ({page,$,go,click,ready,count,bounds}) => {
    await go('');
    const links = selector => $(selector).evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.deepEqual(await links('[data-kind]'),await links('[data-type-card]'));
    assert.equal(new Set(await links('[data-kind]')).size,23);
    assert.equal(await $('[data-type-card]').evaluateAll(nodes=>nodes.reduce((n,e)=>n+Number(e.innerText.match(/\d+/)[0]),0)),516);
    const menu = async () => {
      if (width<1352) await $('#kinds-button').press('ArrowDown');
      await $('#kind-links').waitFor();await bounds();
      assert.equal(await $('#kinds-dialog').isVisible(),width<=700);
    };
    await menu();if (width>=1352) await $('[data-kind]').first().focus();
    await page.keyboard.press('End');assert.equal(await $(':focus').getAttribute('data-kind'),type(23));
    if (width<1352) {await page.keyboard.press('Escape');assert.equal(await $(':focus').getAttribute('id'),'kinds-button');}
    await click(`[data-type-card=${type(6)}]`);await page.waitForURL(new URL('bent-channels/',root).href);await ready();
    await menu();await click(`[data-kind=${type(21)}]`);await page.waitForURL(new URL('barriers/',root).href);await ready();await count(10);
    await $('[data-filter=rows]').press('ArrowDown');await page.keyboard.press('Space');await page.keyboard.press('Escape');
    assert.equal(await $(':focus').getAttribute('data-filter'),'rows');await click('[data-view=photo]');await menu();
    await click('[data-all-pipes]:visible');await page.waitForURL(new URL('?view=photo#table',root).href);await ready();await count(516);await bounds();
  });
} finally { await browser.close(); }
