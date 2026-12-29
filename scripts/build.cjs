const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const sass = require('sass');
const categories = require('./projects.json');
const { escape, pages, metadata, robots, sitemap } = require('./seo.cjs');

process.chdir(path.join(__dirname, '..'));

function renderText(value) {
  if (typeof value === 'string') return escape(value);

  const { before = '', text, href, after = '', newTab } = value;
  if (!/^https?:\/\//.test(href)) throw new Error(`Unexpected URL: ${href}`);
  const attributes = newTab ? ' target="_blank" rel="noopener"' : '';
  return `${escape(before)}<a href="${escape(href)}"${attributes}>${escape(text)}</a>${escape(after)}`;
}

const imageSources = new Map();

async function renderImage({ file, alt, caption }) {
  if (!/^[^/\\]+\.(png|jpe?g|webp)$/i.test(file) || !alt) throw new Error(`Invalid image: ${file}`);
  const original = `images/${file}`;
  const image = sharp(original);
  let { width, height, format } = await image.metadata();
  let src = original;

  // Keep small originals. A few legacy files have the wrong extension.
  if (fs.statSync(original).size > 140000 || path.extname(file).toLowerCase().replace('.jpg', '.jpeg') !== '.' + format) {
    src = `images/portfolio/${path.parse(file).name}.webp`;
    if (imageSources.has(src) && imageSources.get(src) !== file) {
      throw new Error(`Duplicate WebP filename: ${src}`);
    }
    imageSources.set(src, file);
    if (format === 'webp') {
      fs.copyFileSync(original, src);
    } else {
      ({ width, height } = await image.rotate().resize({ width: 1120, withoutEnlargement: true })
        .webp({ quality: 85 }).toFile(src));
    }
  }

  const lines = [
    '<figure class="image main">',
    `\t<img src="${escape(src)}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="${escape(alt)}" />`
  ];
  if (caption) lines.push(`\t<figcaption>${renderText(caption)}</figcaption>`);
  lines.push('</figure>');
  return lines;
}

// The same articles power the standalone pages and the original fragment links.
function renderSection(html, id) {
  const article = [...html.matchAll(/<article id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g)]
    .find(match => match[1] === id);
  if (!article) throw new Error(`Missing section: ${id}`);
  const content = article[0]
    .replace('class="close" href="#"', `class="close" href="index.html#nav-${id}"`)
    .replace('<h2 ', '<h1 ').replace('</h2>', '</h1>');
  return html.replace('<body>', '<body class="section-page">')
    .replace(/<header id="header">[\s\S]*?<\/footer>/, () =>
      `<main id="main">\n\t\t\t\t\t\t\t${content}\n\t\t\t\t\t</main>`);
}

// Only publish assets the page uses. The source image directory also contains private documents.
function stageSite(html) {
  const files = new Set([
    'assets/css/main.css', 'assets/js/main.js', 'images/ce-cao-gameplay.jpg',
    'images/overlay.png', 'images/nip1.jpg'
  ]);
  for (const [, src] of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) {
    if (!/^images\/(?:portfolio\/)?[^/\\]+\.(png|jpe?g|webp)$/i.test(src)) {
      throw new Error(`Unexpected image path: ${src}`);
    }
    files.add(src.replaceAll('&amp;', '&'));
  }

  const output = path.resolve(__dirname, '../dist');
  fs.rmSync(output, { recursive: true, force: true });
  for (const file of files) {
    const target = path.join(output, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target);
  }
  fs.writeFileSync(path.join(output, 'robots.txt'), robots);
  fs.writeFileSync(path.join(output, 'sitemap.xml'), sitemap);
  for (const page of pages) {
    const content = page.id ? renderSection(html, page.id) : html;
    const rendered = content.replace('<!-- Metadata -->', () => metadata(page));
    fs.writeFileSync(path.join(output, page.file), rendered);
    fs.writeFileSync(page.file, rendered);
  }
  console.log('Built home, experience, portfolio and about in dist/');
}

async function build() {
  const html = fs.readFileSync('src/index.html', 'utf8');
  const region = '<!-- Portfolio -->';
  if (html.split(region).length !== 2) throw new Error('Expected one Portfolio marker in src/index.html');

  fs.mkdirSync('images/portfolio', { recursive: true });
  const lines = ['<!-- Generated from scripts/projects.json by pnpm build -->'];
  for (const { id, title, label, projects } of categories) {
    const attr = label ? ` data-label="${escape(label)}"` : '';
    lines.push(`<section class="category-group" data-category="${escape(id)}"${attr}>`,
      `\t<h3 class="major">${escape(title)}</h3>`);
    for (const { name, summary, items, images } of projects) {
      lines.push(`\t<h3>${escape(name)}</h3>`, `\t<h4>${renderText(summary)}</h4>`);
      if (items) {
        lines.push('\t<ul>', ...items.map(item => `\t\t<li>${escape(item)}</li>`), '\t</ul>');
      }
      for (const image of images) {
        const figure = await renderImage(image);
        lines.push(...figure.map(line => '\t' + line));
      }
    }
    lines.push('</section>');
  }
  const css = sass.compile('assets/sass/main.scss').css;
  fs.writeFileSync('assets/css/main.css', (css + '\n').replaceAll('\n', '\r\n'));
  const separator = html.includes('\r\n') ? '\r\n' : '\n';
  const page = html.replace(region, () => lines.join(separator + '\t'.repeat(8)));
  stageSite(page);
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
