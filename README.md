# carlbischoff.com (static HTML/CSS)

- `src/pages/` - one file per page (just the page content; title/description/hero go in the `<!--key: value-->` lines at the top)
- `partials/header.html`, `partials/footer.html` - the one shared header and footer (edit the menu here)
- `partials/layout.html` - the `<head>` and page wrapper
- `public/` - `style.css` and images, copied as-is
- `build.mjs` - stitches everything into `dist/`

Build: `node build.mjs` (no dependencies). Cloudflare Pages: build command `node build.mjs`, output directory `dist`.
