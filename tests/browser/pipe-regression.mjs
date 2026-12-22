// As in pipe-selection.mjs, pass the Astro preview or GitHub Pages root as argv[2].
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const site = new URL(process.argv[2] || 'http://127.0.0.1:4321/');
const pipes = new URL('catalog/black/pipes/', site);
const request = new URL('request/', site);
const browser = await chromium.launch({ channel: 'chrome' });

async function check(name, run) {
  await test(name, async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    context.setDefaultTimeout(18000);
    const errors = [];
    context.on('weberror', e => errors.push(e.error().message));
    context.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) errors.push(r.method()); });
    try {
      await run(await context.newPage(), context);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}
const ready = async page => {
  await page.locator('#check:enabled, [data-pipe-product] [data-added]').first().waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
};
async function open(page, path) {
  await page.goto(new URL(path, pipes).href);
  await ready(page);
}
async function add(page, id, value) {
  await page.fill(`#${id} [data-volume]`, value);
  await page.click(`#${id} [data-add]`);
}
const count = (page, n) => page.waitForFunction(n => document.querySelector('[data-count]')?.textContent === String(n || ''), n);
const saved = (page, selector, quantity, unit = 'м') => page.waitForFunction(([s, q, u]) => {
  const row = document.querySelector(s);
  return row?.querySelector('[data-volume]')?.value === q && row.querySelector('[data-unit]').value === u;
}, [selector, quantity, unit]);
const five = 'welded/?diameter=57&wall=3.5#table';

try {
  await check('Заявка: разные вкладки, одновременное добавление, правки, удаление, история', async (a, ctx) => {
    const b = await ctx.newPage(), list = await ctx.newPage(), editor = await ctx.newPage();
    const tabs = [a, b, list, editor];
    await Promise.all([open(a, 'product/P03/'), open(b, 'product/E12/'), open(list, five), open(editor, request)]);
    await Promise.all([add(a, 'P03', '60'), add(b, 'E12', '12')]);
    await Promise.all(tabs.map(p => count(p, 2)));
    for (const page of tabs) {
      const prefix = page === editor ? '#line-' : '#';
      await saved(page, prefix + 'P03', '60');
      await saved(page, prefix + 'E12', '12');
    }
    await editor.fill('#contact', 'local@example.test');
    await editor.fill('#spec', 'Только в этой вкладке');
    await editor.setInputFiles('#file', { name: 'local.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await a.fill('#P03 [data-volume]', '-5');
    await a.locator('#P03 [data-volume]').blur();
    await b.selectOption('#E12 [data-unit]', 'кг');
    await saved(a, '#E12', '12', 'кг');
    assert.equal(await a.inputValue('#P03 [data-volume]'), '-5');
    assert.equal(await editor.inputValue('#line-P03 [data-volume]'), '60');
    await list.fill('#P03 [data-volume]', '65');
    await list.press('#P03 [data-volume]', 'Enter');
    await saved(editor, '#line-P03', '65');
    await saved(a, '#P03', '65');
    await Promise.all([a.reload(), b.reload()]);
    await saved(b, '#P03', '65');
    await saved(a, '#E12', '12', 'кг');
    await a.click('#P03 [data-add]');
    await saved(a, '#line-P03', '65');
    assert.equal(await a.inputValue('#contact'), '');
    assert.equal(await a.inputValue('#spec'), '');
    assert.ok(await a.locator('#attached').isHidden());
    assert.equal(await editor.inputValue('#contact'), 'local@example.test');
    assert.equal(await editor.textContent('#filename'), 'local.pdf');
    await b.fill('#P03 [data-volume]', '99');
    await editor.click('#line-P03 [data-remove]');
    await Promise.all(tabs.map(p => count(p, 1)));
    await b.locator('#P03 [data-volume]').blur();
    await a.goBack();
    await saved(a, '#P03', '');
    await list.fill('#pipe-help [data-volume]', '15');
    await list.click('#fit');
    await saved(editor, '[data-line^="pick:"]', '15');
    await b.reload();
    await count(b, 2);
    await saved(b, '#P03', '');
    assert.equal(await b.innerText('#P03 [data-add]'), 'В заявку');
    assert.equal(await editor.locator('[data-line]').count(), 2);
  });

  await check('Старая заявка переносится один раз, удаление не отменяется старой вкладкой', async (a, ctx) => {
    const b = await ctx.newPage();
    for (const tab of [a, b]) {
      await open(tab, site);
      await tab.evaluate(() => sessionStorage.setItem('polar:pilot:lines', JSON.stringify([
        { id: 'P03', quantity: '60', unit: 'м' }, { id: 'E12', quantity: '12', unit: 'м' },
      ])));
    }
    await open(a, request);
    await saved(a, '#line-P03', '60');
    await a.click('#line-E12 [data-remove]');
    await a.fill('#line-P03 [data-volume]', '70');
    await a.press('#line-P03 [data-volume]', 'Enter');
    await open(b, request);
    await saved(b, '#line-P03', '70');
    assert.equal(await b.locator('[data-line]').count(), 1);
    assert.equal(await b.locator('#continue').evaluate(a => a.pathname), new URL('catalog/', site).pathname);
  });

  await check('F5 в заявке: раздельные пути назад и возврат через другое исполнение', async (a, ctx) => {
    const b = await ctx.newPage();
    await open(a, '?q=40x20x2&view=photo&limit=2&page=2&sort=reverse#table');
    await open(b, 'cast-iron/?q=DN+80#table');
    await add(a, await a.locator('[data-row]:visible').first().getAttribute('id'), '8');
    const visit = async (page, n) => {
      const path = page.url();
      await page.locator('[data-row]:visible').last().evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const y = await page.evaluate(() => scrollY);
      await page.click('[data-request]');
      await page.waitForSelector('#continue');
      await page.reload();
      await ready(page);
      await page.click('#continue');
      await page.waitForSelector('[data-option-count]:not(:empty)', { state: 'attached' });
      assert.equal(parseInt(await page.innerText('#pipe-count')), n);
      assert.equal(page.url(), path);
      await page.waitForFunction(y => Math.abs(scrollY - y) < 3, y);
    };
    await Promise.all([visit(a, 5), visit(b, 2)]);
    assert.equal(await a.inputValue('#pipe-sort'), 'reverse');
    assert.equal(await a.inputValue('#pipe-limit'), '2');
    assert.equal(await a.getAttribute('#table', 'data-pipe-view'), 'photo');
    await open(a, 'welded/?diameter=57&wall=3.5&grade=Ст3сп&grade=09Г2С&q=57#table');
    const path = a.url();
    await a.click('#P03 h3 a');
    await a.click('#E12 a');
    await a.waitForSelector('[data-pipe-product=E12]');
    await a.click('[data-request]');
    await a.waitForSelector('#continue');
    await a.reload();
    await ready(a);
    await a.click('#continue');
    await a.waitForSelector('[data-pipe-product=E12]');
    await a.click('#pipe-back');
    await a.waitForSelector('#P03 h3');
    assert.equal(a.url(), path);
    assert.equal(await a.locator('#filters input:checked').count(), 4);
  });

  await check('Цена P03, единая область названия, клавиатура и Ctrl + клик', async page => {
    await open(page, 'welded/');
    assert.equal((await page.locator('#P03').boundingBox()).height, 144);
    assert.equal(await page.locator('#P03 strong').evaluate(el => {
      const range = new Range();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    }), 1);
    for (const [path, id] of [['welded/', 'P03'], ['water-gas/', 'P05']]) {
      await open(page, path);
      const link = page.locator(`#${id} h3 a`);
      const href = new URL(`product/${id}/`, pipes).href;
      const { height } = await link.boundingBox();
      assert.ok(await link.evaluate(el => {
        const r = el.getBoundingClientRect();
        for (let y = r.top + 1; y < r.bottom; y++) {
          if (document.elementFromPoint(r.left + 4, y)?.closest('a') !== el) return false;
        }
        return true;
      }));
      if (id === 'P05') {
        assert.equal(height, 48);
        const rows = page.locator('[data-row]:visible');
        assert.deepEqual(await rows.evaluateAll(list => list.slice(0, 5).map(row => row.offsetHeight)), [144, 144, 144, 144, 144]);
        assert.equal(await rows.nth(1).locator('dl > div:last-child dd').innerText(), 'Не указан');
      }
      for (const y of [5, 24, 38].filter(y => y < height)) {
        await link.click({ position: { x: 5, y } });
        await page.waitForURL(href);
        await page.waitForSelector(`[data-pipe-product=${id}]`);
        await page.goBack();
        await link.waitFor();
      }
      await link.press('Enter');
      await page.waitForSelector(`#pipe-back`);
      assert.equal(page.url(), href);
      await page.click('#pipe-back');
      await link.waitFor();
      const popup = page.context().waitForEvent('page');
      await link.click({ modifiers: ['Control'] });
      const tab = await popup;
      await tab.waitForURL(href);
      await add(tab, id, '4');
      await saved(page, `#${id}`, '4');
      await tab.close();
      assert.equal(page.url(), new URL(path, pipes).href);
      await page.click('[data-view=photo]');
      await page.click(`#${id} a img`);
      await page.waitForURL(href);
    }
  });

  await check('Шапка: мессенджеры не сжимаются по обе стороны 700 px', async page => {
    for (const path of ['welded/', site, request]) {
      await open(page, path);
      for (const width of [700, 701, 720, 744, 768]) {
        await page.setViewportSize({ width, height: 900 });
        for (const name of ['Telegram', 'MAX']) {
          const icon = page.locator(`#header [data-notice=${name}]`);
          assert.equal((await icon.locator('img').boundingBox()).width, 25, `${path} ${width} ${name}`);
          assert.ok((await icon.boundingBox()).width >= 25);
        }
      }
    }
  });

  await check('Панель Б5: переносы только по словам', async page => {
    await open(page, 'resistant/');
    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      // A resize and both scrolls in a single frame produce one scroll event.
      // Wait for the downward movement to reach the bar before reversing it.
      await page.evaluate(async () => {
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        scrollTo({ top: 0, behavior: 'instant' });
        await frame();
        await frame();
        scrollTo({ top: 1200, behavior: 'instant' });
        await frame();
        await frame();
      });
      assert.ok(await page.locator('#kinds-button').evaluate(el => el.getBoundingClientRect().bottom <= 0));
      await page.evaluate(() => scrollBy({ top: -100, behavior: 'instant' }));
      const title = page.locator('#kinds-bar[data-floating] strong');
      await title.waitFor();
      assert.ok(await title.evaluate(el => {
        const range = new Range();
        const start = el.textContent.indexOf('коррозионностойкие');
        range.setStart(el.firstChild, start);
        range.setEnd(el.firstChild, el.textContent.length);
        return range.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth;
      }), `${width} px`);
    }
  });
} finally {
  await browser.close();
}
