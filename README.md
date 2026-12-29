# Ce Cao’s portfolio

## Publish changes

Push source changes to `master`. [GitHub Actions](https://github.com/cyndereN/cyndereN.github.io/actions/workflows/pages.yml) generates the portfolio, optimizes images, compiles Sass and tests the result in Chrome. Only a successful build of `master` can deploy [the site](https://cynderen.github.io/). Pull requests run the build and tests without publishing.

- **Portfolio** — Edit `scripts/projects.json`. Copy a project, update its details, and add source images under `images/` with a descriptive alt for each. Give different images distinct filename stems.
- **Experience and About** — Edit `src/index.html`. Each section with `class="category-group"`, a unique `data-category` within the article, and an `h3` automatically gets a filter. Set `data-label` for a shorter button label.
- **Styles and behavior** — Edit `assets/sass/main.scss`, its partials and `assets/js/main.js`.

The build generates `index.html`, `assets/css/main.css` and `images/portfolio/` locally. Git ignores these files. The deployment contains only the files staged in `dist/`. This repository is public, so keep sensitive files out of Git even if the site does not reference them.

## Optional local preview

Use Node.js 24, pnpm 11.25.0 and Chrome. From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm test
```

Open `dist/index.html` to preview the tested site. Rebuild after changing source files. To test with Edge instead of Chrome, set `BROWSER_CHANNEL` to `msedge`.

## Deployment settings

Under **Settings → Pages → Build and deployment**, keep **Source** set to **GitHub Actions**. To rebuild without a commit, use **Run workflow** on `master` in the Actions tab. The workflow uses the built-in GitHub token and does not commit generated files.
