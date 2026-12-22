// Requires Chrome and playwright-core (npm install --no-save playwright-core).
// node tests/browser/pipe-selection.mjs http://127.0.0.1:4321/
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = new URL('catalog/black/pipes/', process.argv[2] || 'http://127.0.0.1:4321/');
const browser = await chromium.launch({ channel: 'chrome' });

async function scenario(width, check) {
  const mobile = width < 700;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const $ = selector => page.locator(selector);
  const click = selector => mobile ? $(selector).tap() : $(selector).click();
  const ready = () => page.waitForFunction(() => document.querySelector('[data-option-count]')?.textContent && document.querySelector('#check:enabled'));
  const local = async text => {
    await $('#pipe-query').fill(text);
    await $('#pipe-query').press('Enter');
  };
  try {
    await page.goto(root.href);
    await ready();
    await check({ page, $, click, ready, local });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function repeatSearch({ page, $, click, ready, local }) {
  // The URL alone used to be correct even when the rows were stale.
  const snapshot = () => page.evaluate(() => ({
    // A client-side transition must keep the same document time origin.
    timeOrigin: performance.timeOrigin, url: location.href, query: document.querySelector('#pipe-query').value,
    total: document.querySelector('#pipe-count').textContent,
    ids: [...document.querySelectorAll('[data-row]:not([hidden])')].map(row => row.id),
    fields: [...document.querySelectorAll('[data-filter]')].map(field => field.textContent.trim()),
    options: [...document.querySelectorAll('[data-option] input')].map(input => [
      input.value, input.checked, input.disabled, input.closest('label').querySelector('[data-option-count]').textContent,
    ]),
  }));
  async function global(text, id) {
    await $('#query').fill(text);
    const link = id ? `[data-suggestion="${id}"]` : '#compare';
    const href = await $(link).evaluate(a => a.href);
    if (id) await click(link);
    else await $('#query').press('Enter');
    await page.waitForURL(href);
    await ready();
    await $('#suggestions').waitFor({ state: 'hidden' });
  }
  for (const [text, id, other] of [
    ['ВГП 20×2,8', 'P05', 'Ду 80'], ['Ø57×3,5 Ст3сп', 'P03', '159×4,5'],
    ['20×40×2', 'b02', '60×40×3'], ['40×20×2', 'b03', '20×20×1,5'],
    ['40×20×2', null, 'Ду 80'],
  ]) {
    await global(text, id);
    const first = await snapshot();
    assert.equal(first.query, id ? '' : text);
    if (id) assert.deepEqual(first.ids, [id]);
    else assert.equal(first.ids.length, 5);
    if (id === 'P05') {
      assert.deepEqual(first.fields, ['Ду 20', 'Стенка 2,8 мм', 'Ст3сп', 'ГОСТ 3262-75']);
      await $('#P05 [data-volume]').fill('60');
      await click('#P05 [data-add]');
      await $('#P05 [data-volume]').fill('65');
    }
    await click('#table [data-reset]:visible');
    await local(other);
    if (id !== 'P05') {
      await click('[data-filter=wall]');
      await click('[data-facet-panel]:visible input[type=checkbox]:enabled >> nth=0');
      await click('[data-filter=wall]');
    }
    const before = await snapshot();
    assert.notDeepEqual(before.ids, first.ids);
    await global(text, id);
    assert.deepEqual(await snapshot(), first, `Повторный переход: ${id ?? text}`);
    if (id) assert.ok(await $(`#${id}:target`).isVisible());
    assert.equal(await $('[data-count]').first().textContent(), '1');
    if (id === 'P05') {
      assert.equal(await $('#P05 [data-volume]').inputValue(), '65');
      await page.goBack();
      await page.waitForURL(before.url);
      // On history traversal the address changes before Astro swaps the DOM.
      await page.waitForFunction(q => document.querySelector('#pipe-query')?.value === q, other);
      await ready();
      assert.deepEqual(await snapshot(), before);
      await page.goForward();
      await page.waitForURL(first.url);
      await $('#P05').waitFor();
      await ready();
      assert.deepEqual(await snapshot(), first);
      // The same URL can also have an unsubmitted local edit.
      await $('#pipe-query').fill(other);
      await global(text, id);
      await page.waitForFunction(() => document.querySelector('#pipe-query')?.value === '');
      await ready();
      assert.deepEqual(await snapshot(), first);
    }
    if (id === 'P03') {
      // Select a different execution from an empty local result, without a reset.
      await local(other);
      assert.equal(await $('#no-results').isVisible(), true);
      await global(text, 'b05');
      const next = await snapshot();
      assert.deepEqual(next.ids, ['b05']);
      assert.equal(next.query, '');
      assert.equal(next.fields.at(-1), 'ГОСТ 10704-91');
    }
  }
  await click('[data-request]');
  assert.equal(await $('#line-P05 [data-volume]').inputValue(), '65');
  assert.equal(await $('#line-P05 [data-unit]').inputValue(), 'м');
}

async function sizeBlock({ page, $, click, ready, local }) {
  const check = async (total, visible) => {
    assert.equal(parseInt(await $('#pipe-count').innerText()), total);
    assert.equal(await $('#pipe-help').isVisible(), visible);
    if (!visible) assert.equal(await $('#pipe-help').boundingBox(), null);
    if (total === 1) {
      const bottom = selector => $(selector).evaluate(el => el.getBoundingClientRect().bottom);
      assert.equal(await bottom('[data-result-body]'), await bottom('#pipe-pages'), 'Нет пустого места под пагинацией');
    }
    assert.equal(await $('[data-row]:visible [data-add]:visible').count(), await $('[data-row]:visible').count());
  };
  const toggle = async (key, value) => {
    await click(`[data-filter=${key}]`);
    const box = await $('[data-facet-panel]:visible').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width, `Список ${key} целиком на экране`);
    await click(`[data-facet-panel]:visible input[value="${value}"]`);
    await click(`[data-filter=${key}]`);
  };
  for (const mode of ['list', 'photo']) {
    await page.goto(new URL(`welded/?view=${mode}&limit=2#table`, root).href);
    await ready();
    assert.equal(await $('#table').getAttribute('data-pipe-view'), mode);
    await check(45, false);
    await toggle('diameter', '57');
    await check(14, false);
    await toggle('wall', '3.5');
    await check(5, true);
    await click('#pipe-numbers [aria-label="Страница 3"]');
    assert.equal(await $('[data-row]:visible').count(), 1);
    await check(5, true);
    await toggle('grade', 'Ст3сп');
    await check(2, true);
    await toggle('standard', 'ГОСТ 10705-80');
    await check(1, false);
    assert.ok(await $('#P03 [data-add]').isVisible());
    await toggle('standard', 'ГОСТ 10705-80');
    await check(2, true);
    await local('ГОСТ 10705-80');
    await check(1, false);
    await local('Ду 80');
    await check(0, false);
    await click('#pipe-clear');
    await check(2, true);
    await toggle('wall', '3');
    await check(3, false);
  }
}

async function changeKind({ page, $, click, ready }) {
  const open = async () => {
    if (await $('#kinds-button').isVisible()) await click('#kinds-button');
    assert.equal(await $('#kind-links [data-kind]:visible').count(), 13);
  };
  await click('[data-view=photo]');
  await open();
  assert.equal(await $('#kind-links [aria-current], #kind-links [data-all-pipes]').count(), 0);
  const targets = selector => $(selector).evaluateAll(links => links.map(a => a.href));
  assert.deepEqual(await targets('[data-kind]'), await targets('[data-pipe-card]'));
  await click('[data-kind=black-pipes-09]');
  await page.waitForURL(new URL('water-gas/?view=photo', root).href);
  await ready();
  const start = new URL('water-gas/?nominal=20&wall=2.8&view=photo#table', root);
  await page.goto(start.href);
  await ready();
  await $('#P05 [data-volume]').fill('12');
  await open();
  await click('#kind-links [aria-current=page]');
  assert.equal(page.url(), start.href);
  assert.equal(await $('[data-row]:visible').count(), 3);
  await open();
  await click('[data-kind][href*="/welded/"]');
  await page.waitForURL(new URL('welded/?view=photo', root).href);
  await ready();
  assert.equal(await $('#filters input:checked').count(), 0);
  assert.equal(await $('#table').getAttribute('data-pipe-view'), 'photo');
  assert.equal(await $('#pipe-count').innerText(), '45 товаров');
  await page.goBack();
  await $('#P05').waitFor();
  await ready();
  assert.equal(page.url(), start.href);
  assert.equal(await $('#P05 [data-volume]').inputValue(), '12');
  assert.equal(await $('[data-row]:visible').count(), 3);
}

async function pipeCard({ page, $, click, ready }) {
  const start = new URL('welded/?diameter=57&wall=3.5&view=photo#table', root);
  await page.goto(start.href);
  await ready();
  const card = async id => {
    await page.waitForURL(new URL(`product/${id}/`, root).href);
    await $(`[data-pipe-product="${id}"] #${id} [data-added]`).waitFor();
    assert.equal(await $('#pipe-kinds, #pipe-help').count(), 0);
  };
  const volume = $('#P03 [data-volume]');
  await volume.fill('21');
  await click('#P03 a img');
  await card('P03');
  assert.equal(await volume.inputValue(), '21');
  await $('#b05 [data-volume]').fill('7');
  await click('#E12 a');
  await card('E12');
  assert.equal(await $('#b05 [data-volume]').inputValue(), '7');
  await click('#pipe-back');
  await page.waitForURL(start.href);
  await ready();
  assert.equal(await $('#b05 [data-volume]').inputValue(), '7');
  assert.equal(await $('[data-count]').first().innerText(), '');
  await click('#P03 h3 a');
  await card('P03');
  assert.deepEqual(await $('[data-product-link]').evaluateAll(links => links.map(a => a.dataset.productLink)),
    ['b05', 'E11', 'E12', 'E13']);
  await volume.fill('60');
  await click('#P03 [data-add]');
  await volume.fill('-5');
  await volume.blur();
  assert.equal(await $('#P03 [data-volume-error]').innerText(), 'Укажите объём больше нуля. Сохранено 60 м.');
  await click('#E12 a');
  await card('E12');
  assert.equal(await volume.inputValue(), '60');
  assert.equal(await $('#E12 strong').innerText(), 'Цена по запросу');
  await click('#E12 [data-add]');
  await page.reload();
  await card('E12');
  assert.equal(await $('#E12 [data-volume]').inputValue(), '');
  assert.equal(await $('[data-count]').first().textContent(), '2');
  await click('#pipe-back');
  await page.waitForURL(start.href);
  await ready();
  assert.equal(await $('[data-row]:visible').count(), 5);
  assert.equal(await volume.inputValue(), '60');
  assert.equal(await $('#E12 [data-add]').innerText(), 'В заявке');
  await click('#P03 h3 a');
  await card('P03');
  await click('#pipe-more');
  await page.waitForURL(new URL('welded/?diameter=57&view=photo#table', root).href);
  await ready();
  assert.deepEqual(await $('#filters input:checked').evaluateAll(a => a.map(i => i.value)), ['57']);
}

async function compareExecutions({ page, $, click, ready }) {
  const width = page.viewportSize().width;
  await page.evaluate(() => document.fonts.ready);
  const menu = await $('#pipe-kinds').boundingBox();
  await click('[data-pipe-card=black-pipes-04]');
  await page.waitForURL(new URL('welded/', root).href);
  await ready();
  await page.evaluate(() => document.fonts.ready);
  if (width >= 1280) {
    const kind = await $('#pipe-kinds').boundingBox();
    assert.equal(menu.y, 244);
    assert.equal(kind.y, menu.y);
    assert.equal(kind.x, width === 1440 ? 112 : 32);
    const box = await $('#P03').boundingBox();
    assert.equal(box.width, width === 1440 ? 864 : 1216);
    assert.equal(box.height, 144);
    assert.equal((await $('#P03 [data-add]').boundingBox()).x, 1168 - (1440 - width) / 2);
  }
  for (const mode of ['list', 'photo']) {
    await page.goto(new URL(`welded/?diameter=57&wall=3.5&view=${mode}#table`, root).href);
    await ready();
    const toggle = async (key, value) => {
      await click(`[data-filter=${key}]`);
      await click(`[data-facet-panel]:visible input[value="${value}"]`);
      await click(`[data-filter=${key}]`);
    };
    const check = async n => {
      assert.equal(await $('[data-row]:visible').count(), n);
      assert.equal(await $('#pipe-help').isVisible(), n > 1);
    };
    await check(5);
    await toggle('grade', 'Ст3сп');
    await check(2);
    if (width === 1440 && mode === 'photo') assert.equal((await $('#P03').boundingBox()).height, 244);
    for (const [id, standard, amount] of [['P03', 'ГОСТ 10705-80', '60'], ['b05', 'ГОСТ 10704-91', '12']]) {
      const link = $(`#${id} h3 a`);
      const title = 'Труба электросварная Ø57 × 3,5 мм';
      assert.equal((await link.innerText()).replaceAll('\u00a0', ' '), title);
      assert.equal(await link.getAttribute('aria-label'), `${title} · Ст3сп · ${standard}`);
      assert.equal(await $(`#${id} dd`).last().innerText(), standard);
      await click(`#${id} ${mode === 'photo' ? 'a img' : 'h3 a'}`);
      await $(`[data-pipe-product=${id}]`).waitFor();
      await click('#pipe-back');
      await link.waitFor();
      await ready();
      await check(2);
      assert.equal(await $('#table').getAttribute('data-pipe-view'), mode);
      await $(`#${id} [data-volume]`).fill(amount);
      await click(`#${id} [data-add]`);
      assert.equal(await $(`#${id} [data-add]`).innerText(), 'В заявке');
    }
    await toggle('standard', 'ГОСТ 10705-80');
    await check(1);
    await toggle('standard', 'ГОСТ 10705-80');
    await check(2);
    await click('#b05 [data-add]');
    await page.waitForURL(new URL('request/#line-b05', root.origin).href);
    await $('#line-b05').waitFor();
    assert.equal(await $('#line-P03 [data-volume]').inputValue(), '60');
    assert.equal(await $('#line-b05 [data-volume]').inputValue(), '12');
    await click('#line-b05 [data-remove]');
    await click('#line-P03 [data-remove]');
  }
}

async function unitList({ page, $, click }) {
  await page.goto(new URL('product/P03/', root).href);
  await page.evaluate(() => document.fonts.ready);
  const unit = $('#P03 [data-unit]');
  if (!await unit.evaluate(el => getComputedStyle(el).appearance === 'base-select')) return;
  for (const height of [768, 900]) {
    await page.setViewportSize({ width: 1280, height });
    await click('#P03 [data-unit]');
    const choices = await unit.locator('option').evaluateAll(options => options.map(o => {
      const { top, bottom } = o.getBoundingClientRect();
      return { value: o.value, top, bottom };
    }));
    assert.deepEqual(choices.map(o => o.value), ['м', 'т', 'кг', 'шт']);
    assert.ok(choices.every(o => o.top >= 0 && o.bottom <= height && o.bottom > o.top),
      `1280 × ${height}: все единицы видны без прокрутки`);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    assert.equal(await unit.inputValue(), 'шт');
  }
}

try {
  await test('1280: список единиц на низком и обычном экранах', () => scenario(1280, unitList));
  for (const width of [1440, 1280, 390]) {
    await test(`${width}: два ГОСТа в обоих режимах, переходы, точные позиции и заявка`, () => scenario(width, compareExecutions));
  }
  for (const width of [1440, 768, 390]) {
    await test(`${width}: карточка, другие исполнения и возврат к пяти товарам`, () => scenario(width, pipeCard));
    await test(`${width}: смена вида и возврат к ВГП`, () => scenario(width, changeKind));
    await test(`${width}: повтор глобального поиска после локального`, () => scenario(width, repeatSearch));
    await test(`${width}: размер и число исполнений до пагинации`, () => scenario(width, sizeBlock));
  }
} finally {
  await browser.close();
}
