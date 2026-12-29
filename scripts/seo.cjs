const root = 'https://cynderen.github.io/';
const person = {
  '@type': 'Person',
  '@id': root + '#ce-cao',
  name: 'Ce Cao',
  url: root,
  jobTitle: 'Gameplay Programmer',
  knowsAbout: ['Gameplay programming', 'Game AI', 'Character animation', 'Unreal Engine', 'Unity'],
  sameAs: ['https://github.com/cyndereN', 'https://medium.com/@angellovercc']
};

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

const pages = [
  {
    file: 'index.html',
    type: 'ProfilePage',
    title: 'Ce Cao | Gameplay Programmer & Game Developer',
    description: 'Explore Ce Cao’s gameplay programming work on Dead Island 2 and Canal Towns, plus independent games and experiments in AI, combat and character animation.'
  },
  {
    file: 'experience.html',
    id: 'Experience',
    type: 'WebPage',
    title: 'Experience | Ce Cao',
    description: 'Ce Cao’s work at Dambuster Studios and Coconut Island, founding European Chinese in Games, research, education and awards.'
  },
  {
    file: 'portfolio.html',
    id: 'Portfolio',
    type: 'CollectionPage',
    title: 'Game Portfolio | Ce Cao',
    description: 'Browse Ce Cao’s console, PC, mobile and tabletop games, from Dead Island 2 and Canal Towns to game jam entries and AI prototypes.'
  },
  {
    file: 'about.html',
    id: 'Contact',
    type: 'AboutPage',
    title: 'About Ce Cao | Interests & Contact',
    description: 'Explore Ce Cao’s reading list, writing on game design and programming, and interests in music and travel. Find contact details and social profiles.'
  }
];

function pageUrl({ file }) {
  return file === 'index.html' ? root : root + file;
}

function metadata(entry) {
  const { title, description, type } = entry;
  const url = pageUrl(entry);
  const image = root + 'images/ce-cao-gameplay.jpg';
  const alt = 'Ce Cao, Gameplay Programmer. A red-cloaked explorer overlooks a moonlit mountain valley.';
  const page = {
    '@context': 'https://schema.org',
    '@type': type,
    url, name: title, description, inLanguage: 'en', image,
    isPartOf: { '@type': 'WebSite', name: 'Ce Cao', url: root }
  };
  if (type === 'CollectionPage') page.author = person;
  else page.mainEntity = person;

  const tags = [
    `<title>${escape(title)}</title>`,
    `<link rel="canonical" href="${url}" />`,
    '<meta name="author" content="Ce Cao" />',
    `<meta name="description" content="${escape(description)}" />`,
    '<meta name="robots" content="max-image-preview:large" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Ce Cao" />',
    `<meta property="og:url" content="${url}" />`,
    '<meta property="og:image:type" content="image/jpeg" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />'
  ];
  for (const [key, value] of Object.entries({ title, description, image, 'image:alt': alt })) {
    tags.push(`<meta property="og:${key}" content="${escape(value)}" />`,
      `<meta name="twitter:${key}" content="${escape(value)}" />`);
  }
  tags.push(`<script type="application/ld+json">${JSON.stringify(page).replaceAll('<', '\\u003c')}</script>`);
  return tags.join('\n\t\t');
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(page => `  <url><loc>${pageUrl(page)}</loc></url>`).join('\n')}
</urlset>
`;

const robots = `User-agent: *
Allow: /

Sitemap: ${root}sitemap.xml
`;

module.exports = { escape, metadata, pages, robots, sitemap };
