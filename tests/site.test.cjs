const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const projects = require('../scripts/projects.json');

const dist = path.resolve(__dirname, '../dist');
const home = pathToFileURL(path.join(dist, 'index.html')).href;
let browser;

before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
});
after(async () => browser?.close());

async function open(t, fragment = '', options = {}) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => {
    if (request.url().startsWith('file:')) errors.push(request.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(4000);
  await page.route('https://**', route => route.abort());
  await page.goto(home + fragment);
  return page;
}

async function checkView(page, id) {
  const visible = page.locator('#main article:visible');
  assert.deepEqual(await visible.evaluateAll(nodes => nodes.map(node => node.id)), id ? [id] : []);
  assert.equal(await page.locator('#header').isVisible(), !id);
}

test('publish only the page, runtime assets and referenced images', async t => {
  const page = await open(t);
  const images = await page.evaluate(() => [...document.images].map(i => i.getAttribute('src')));
  const expected = new Set([
    'index.html', 'assets/js/main.js', 'assets/css/main.css',
    'images/overlay.png', 'images/nip1.jpg', ...images
  ]);
  const files = fs.readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter(entry => !entry.isDirectory())
    .map(entry => path.relative(dist, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  assert.deepEqual(new Set(files), expected);
});

test('rapid back, forward, Escape, outside click and malformed fragments', async t => {
  const page = await open(t);
  await page.click('[href="#Portfolio"]');
  await page.goBack();
  await page.waitForTimeout(500); // Check again after the former opening delay.
  await checkView(page);
  await page.goForward();
  await checkView(page, 'Portfolio');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#header:visible');
  await checkView(page);
  await page.waitForSelector('[href="#Portfolio"]:focus');
  await page.keyboard.press('Enter');
  await checkView(page, 'Portfolio');
  await page.keyboard.press('Tab');
  await page.waitForSelector('#Portfolio .close:focus');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#header:visible');
  await page.click('[href="#Contact"]');
  await page.mouse.click(4, 4);
  await page.waitForSelector('#header:visible');
  await page.goto(home + '#Experience?');
  await checkView(page);
});

test('native navigation and content remain usable without scripts', async t => {
  const page = await open(t, '#Experience', { javaScriptEnabled: false });
  await checkView(page, 'Experience');
  await page.click('#Experience .close');
  await checkView(page);
  await page.click('[href="#Portfolio"]');
  await checkView(page, 'Portfolio');
  assert.equal(await page.locator('#Portfolio section:visible').count(), projects.length);
});

test('every category has a working filter on a narrow screen', async t => {
  const page = await open(t, '', { viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' });
  for (const id of ['Experience', 'Portfolio', 'Contact']) {
    await page.click(`[href="#${id}"]`);
    await checkView(page, id);
    const article = page.locator('#' + id);
    const groups = await article.locator('section').evaluateAll(nodes => nodes.map(n => n.dataset.category));
    for (const filter of [...groups, 'all']) {
      await article.locator(`[data-filter="${filter}"]`).click();
      const visible = await article.locator('section:visible').evaluateAll(nodes => nodes.map(n => n.dataset.category));
      assert.deepEqual(visible, filter === 'all' ? groups : [filter]);
      assert.equal(await article.locator('[aria-pressed=true]').getAttribute('data-filter'), filter);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    }
    await article.locator('.close').click();
  }
});

test('home defers images and all published images decode at the declared sizes', async t => {
  const page = await open(t);
  const deferred = await page.evaluate(() => [...document.images].every(i => i.loading === 'lazy' && !i.currentSrc));
  assert.equal(deferred, true);
  const titles = await page.locator('#Portfolio h3:not(.major)').allTextContents();
  assert.deepEqual(titles, projects.flatMap(group => group.projects.map(p => p.name)));
  const invalid = await page.evaluate(async () => {
    const images = [...document.images];
    await Promise.all(images.map(i => {
      i.loading = 'eager';
      return i.decode();
    }));
    return images.filter(i => !i.alt || i.naturalWidth !== Number(i.getAttribute('width')) ||
      i.naturalHeight !== Number(i.getAttribute('height'))).map(i => i.src);
  });
  assert.deepEqual(invalid, []);
});
