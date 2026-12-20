# Site map

`npm run build` regenerates `public/sitemap.xml` and `public/robots.txt` through `scripts/generate-sitemap.mjs`.

## Public routes

- `/`
- `/services`
- `/portfolio`
- `/portfolio/:slug`
- `/process`
- `/start`
- `/about`
- `/blog`
- `/blog/:slug`
- `/privacy`
- `/terms`
- `/sitemap`

Dynamic slugs are read from the seed files at build time; no database request is made.

- Portfolio slugs: `src/data/fallback/public-content.ts` (`portfolio_items`)
- Blog slugs: `src/data/fallback/blog-posts.ts`

## Sitemap output

- Every public route has one entry per language (`?lang=en` and `?lang=ar`).
- Each entry includes `<lastmod>`, `<changefreq>`, `<priority>`, `en`/`ar` alternates and an `x-default` link.
- `robots.txt` disallows `/admin`, `/portal` and `/health`, and points to `/sitemap.xml`.

## Human-readable index

`/sitemap` groups the public routes into Studio, Services, Work, Resources and Legal. Inner public routes also emit a `BreadcrumbList` JSON-LD block.

## Maintenance

When adding a public page, add it to `staticRoutes` in `scripts/generate-sitemap.mjs`, to the footer or sitemap groups where relevant, and to `publicPaths` in `src/hooks/use-document-title.ts`. Keep the matching labels in `src/locales/en.json` and `src/locales/ar.json`.
