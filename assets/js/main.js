(() => {
  const main = document.getElementById('main');
  if (!document.body.classList.contains('section-page')) {
    // Preserve old bookmarks while giving copied links their own share metadata.
    function followBookmark() {
      const link = document.getElementById('nav-' + location.hash.slice(1));
      if (link) location.replace(link.href);
    }
    window.addEventListener('hashchange', followBookmark);
    followBookmark();
    return;
  }

  function addFilters(article) {
    const groups = [...article.querySelectorAll('.category-group')];
    if (groups.length < 2) return;

    const nav = document.createElement('nav');
    nav.className = 'category-filters';
    nav.setAttribute('aria-label', article.querySelector('h1').textContent + ' categories');

    function addButton(filter, label) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button small';
      button.dataset.filter = filter;
      button.textContent = label;
      nav.append(button);
    }

    function select(filter) {
      for (const button of nav.children) {
        const selected = button.dataset.filter === filter;
        button.classList.toggle('primary', selected);
        button.setAttribute('aria-pressed', String(selected));
      }
      for (const group of groups) {
        group.hidden = filter !== 'all' && group.dataset.category !== filter;
      }
    }

    addButton('all', 'All');
    for (const group of groups) {
      addButton(group.dataset.category, group.dataset.label || group.querySelector('h3').textContent);
    }
    nav.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button) select(button.dataset.filter);
    });
    select('all');
    groups[0].before(nav);
  }

  const article = main.querySelector('article');
  const home = article.querySelector('.close');
  addFilters(article);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') home.click();
  });

  document.addEventListener('click', event => {
    if (!article.contains(event.target) && !event.target.closest('a')) home.click();
  });
})();
