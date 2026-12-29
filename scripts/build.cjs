const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const sass = require('sass');
const categories = require('./projects.json');

process.chdir(path.join(__dirname, '..'));

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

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

// Only publish assets the page uses. The source image directory also contains private documents.
function stageSite(html) {
  const files = new Set([
    'index.html', 'assets/css/main.css', 'assets/js/main.js',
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
  console.log(`Staged ${files.size} files for GitHub Pages in dist/`);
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
  fs.writeFileSync('index.html', page);
  stageSite(page);
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
