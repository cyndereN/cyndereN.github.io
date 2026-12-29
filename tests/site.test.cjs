const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const sharp = require('sharp');
const projects = require('../scripts/projects.json');
const sections = { Experience: 'experience.html', Portfolio: 'portfolio.html', Contact: 'about.html' };
const site = 'https://cynderen.github.io/';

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
    // Changing pages can cancel in-flight requests, including legacy redirects.
    if (request.url().startsWith('file:') && request.failure()?.errorText !== 'net::ERR_ABORTED') {
      errors.push([request.url(), request.failure()?.errorText]);
    }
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
    'images/overlay.png', 'images/nip1.jpg', ...images,
    'robots.txt', 'sitemap.xml', 'images/ce-cao-gameplay.jpg',
    ...Object.values(sections)
  ]);
  const files = fs.readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter(entry => !entry.isDirectory())
    .map(entry => path.relative(dist, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  assert.deepEqual(new Set(files), expected);
});

test('only the homepage and three sections have independent sharing metadata', async t => {
  const page = await open(t, '', { javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  const links = await page.locator('#header nav a').evaluateAll(nodes =>
    nodes.map(a => a.getAttribute('href')));
  assert.deepEqual(links, Object.values(sections));
  const xml = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
  const urls = await page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    return [...doc.querySelectorAll('urlset > url > loc')].map(node => node.textContent);
  }, xml);
  assert.deepEqual(urls, [site, ...links.map(file => site + file)]);
  assert.ok(fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8').includes('Sitemap: ' + site + 'sitemap.xml'));

  const titles = new Set();
  const descriptions = new Set();
  for (const [index, url] of urls.entries()) {
    if (index) await page.goto(new URL(links[index - 1], home).href);
    await checkView(page, Object.keys(sections)[index - 1]);
    const { tags, canonical, schema, title, width } = await page.evaluate(() => ({
      tags: Object.fromEntries([...document.head.querySelectorAll('meta[content]')].map(tag =>
        [tag.name || tag.getAttribute('property'), tag.content])),
      canonical: document.querySelector('link[rel=canonical]').href,
      schema: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
      title: document.title,
      width: document.documentElement.scrollWidth
    }));
    assert.equal(width, 375, url);
    assert.equal(canonical, url);
    assert.equal(tags['og:url'], url);
    assert.equal(schema.url, url);
    assert.equal((schema.mainEntity || schema.author).name, 'Ce Cao');
    titles.add(title);
    descriptions.add(tags.description);
    assert.equal(tags['twitter:card'], 'summary_large_image');
    assert.equal(tags['og:title'], title);
    assert.equal(tags['og:description'], tags.description);
    for (const key of ['title', 'description', 'image', 'image:alt']) {
      assert.ok(tags['og:' + key]);
      assert.equal(tags['twitter:' + key], tags['og:' + key]);
    }
    const image = tags['og:image'];
    assert.ok(image.startsWith(site + 'images/'));
    assert.equal(image, site + 'images/ce-cao-gameplay.jpg');
    const info = await sharp(path.join(dist, image.slice(site.length))).metadata();
    assert.deepEqual([info.format, info.width, info.height], ['jpeg', 1200, 630]);
    assert.equal(await page.locator('a[href*="projects/"]').count(), 0);
  }
  assert.equal(titles.size, 4);
  assert.equal(descriptions.size, 4);
});

test('legacy links open the equivalent shareable section', async t => {
  const page = await open(t);
  for (const [id, file] of Object.entries(sections)) {
    await page.goto(home + '#' + id);
    await page.waitForURL(new URL(file, home).href);
    await checkView(page, id);
  }
});

test('rapid back, forward, Escape, outside click and malformed fragments', async t => {
  const page = await open(t);
  await page.click('#nav-Portfolio');
  await page.goBack();
  await page.waitForTimeout(500); // Check again after the former opening delay.
  await checkView(page);
  await page.goForward();
  await checkView(page, 'Portfolio');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#header:visible');
  await checkView(page);
  await page.waitForSelector('#nav-Portfolio:focus');
  await page.keyboard.press('Enter');
  await page.waitForURL(new URL(sections.Portfolio, home).href);
  await checkView(page, 'Portfolio');
  await page.keyboard.press('Tab');
  await page.waitForSelector('#Portfolio .close:focus');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#header:visible');
  await page.click('#nav-Contact');
  await page.waitForURL(new URL(sections.Contact, home).href, { waitUntil: 'domcontentloaded' });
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
  await page.click('#nav-Portfolio');
  await checkView(page, 'Portfolio');
  assert.equal(await page.locator('#Portfolio section:visible').count(), projects.length);
});

test('every category has a working filter on a narrow screen', async t => {
  const page = await open(t, '', { viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' });
  for (const id of ['Experience', 'Portfolio', 'Contact']) {
    await page.click(`#nav-${id}`);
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
