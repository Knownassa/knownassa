# Knownassa landing page

A static page: HTML, CSS and one script, with no dependencies.

- `src/` holds the page. Edit the words in `src/index.html`.
- `node build.mjs` writes the finished site to `dist/`. It needs the site address, from `SITE_URL` or from Vercel.
- To see it locally: `SITE_URL=https://example.com node build.mjs && npx serve dist`

To host it on Vercel, import this repository and set the root directory to `site`. The build picks up the project's production domain for the canonical address, sitemap and structured data, so redeploy after adding a custom domain.

The portrait on the ID card is `src/img/sayef.webp`. It isn't in the repository yet; without it the card shows the logo.

The fonts are Anybody and Schibsted Grotesk, under the SIL Open Font License (see `src/fonts`). Map data in the ExposeMap picture is © OpenStreetMap contributors.
