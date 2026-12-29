# Ce Cao’s portfolio

## Publish changes

Push source changes to `master`. [GitHub Actions](https://github.com/cyndereN/cyndereN.github.io/actions/workflows/pages.yml) generates the portfolio, optimizes images, compiles Sass and tests the result in Chrome. Only a successful build of `master` can deploy [the site](https://cynderen.github.io/). Pull requests run the build and tests without publishing.

- **Portfolio** — Edit `scripts/projects.json` and add source images under `images/` with distinct filename stems and descriptive alt text. All projects appear together on the Portfolio page.
- **Search and sharing** — `scripts/seo.cjs` defines the titles and descriptions for the homepage, `experience.html`, `portfolio.html` and `about.html`. All four share the cover `images/ce-cao-gameplay.jpg` (1200 × 630). The build generates `sitemap.xml` and `robots.txt`. Legacy links such as `#Portfolio` still open the selected section.
- **Experience and About** — Edit `src/index.html`. Each section with `class="category-group"`, a unique `data-category` within the article, and an `h3` automatically gets a filter. Set `data-label` for a shorter button label.
- **Styles and behavior** — Edit `assets/sass/main.scss`, its partials and `assets/js/main.js`.

The build generates the four HTML pages, `assets/css/main.css` and `images/portfolio/` locally. Git ignores these files. The deployment contains only the files staged in `dist/`. This repository is public, so keep sensitive files out of Git even if the site does not reference them.

## Optional local preview

Use Node.js 24, pnpm 11.25.0 and Chrome. From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm test
```

Open `dist/index.html` to preview the tested site, or run `pnpm preview` and visit [the local card gallery](http://127.0.0.1:4174/preview.html). The gallery reads the built Open Graph metadata and is excluded from deployment. Rebuild after changing source files and restart the preview server when adding or removing files. To test with Edge instead of Chrome, set `BROWSER_CHANNEL` to `msedge`.

## Deployment settings

Under **Settings → Pages → Build and deployment**, keep **Source** set to **GitHub Actions**. To rebuild without a commit, use **Run workflow** on `master` in the Actions tab. The workflow uses the built-in GitHub token and does not commit generated files.
