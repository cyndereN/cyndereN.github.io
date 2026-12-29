// Native fragment links and CSS :target handle navigation, even without JavaScript.
(() => {
  const main = document.getElementById('main');
  const activeArticle = () => main.querySelector('article:target');

  function addFilters(article) {
    const groups = [...article.querySelectorAll('.category-group')];
    if (groups.length < 2) return;

    const nav = document.createElement('nav');
    nav.className = 'category-filters';
    nav.setAttribute('aria-label', article.querySelector('h2').textContent + ' categories');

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

  main.querySelectorAll('article').forEach(addFilters);

  let previous = activeArticle();
  window.addEventListener('hashchange', () => {
    const article = activeArticle();
    const returnLink = [...document.querySelectorAll('#header nav a')]
      .find(link => previous && link.hash === '#' + previous.id);
    // A fast Tab can already have moved focus inside the new article.
    if (!article?.contains(document.activeElement)) {
      (article || returnLink)?.focus({ preventScroll: true });
    }
    if (!article || CSS.supports('selector(:has(*))')) window.scrollTo(0, 0);
    previous = article;
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeArticle()) location.hash = '';
  });

  document.addEventListener('click', event => {
    const article = activeArticle();
    if (article && !article.contains(event.target) && !event.target.closest('a')) {
      location.hash = '';
    }
  });
})();
