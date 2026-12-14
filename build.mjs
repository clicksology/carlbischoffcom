// Builds the site: src/pages/**/*.html + partials/* -> dist/
// Run with:  node build.mjs     (Cloudflare Pages build command; output directory: dist)
// Also generates: dist/sitemap.xml, dist/robots.txt and the {{sitemap}} list used by /sitemap/
import fs from "node:fs";
import path from "node:path";

const SITE_URL = "https://carlbischoff.com"; // used in sitemap.xml and robots.txt

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const read = (...p) => fs.readFileSync(path.join(root, ...p), "utf8");
const layout = read("partials", "layout.html");
const header = read("partials", "header.html");
const footer = read("partials", "footer.html");
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, "public"), dist, { recursive: true });

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

// ---- pass 1: read every page ----
const pagesDir = path.join(root, "src", "pages");
const pages = walk(pagesDir).filter((f) => f.endsWith(".html")).map((file) => {
  const rel = path.relative(pagesDir, file).replace(/\\/g, "/");      // e.g. blog/index.html
  const raw = fs.readFileSync(file, "utf8");
  const meta = {};
  const content = raw.replace(/<!--(\w+):\s*([\s\S]*?)-->\n?/g, (_, k, v) => { meta[k] = v.trim(); return ""; });
  const url = "/" + rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "/");   // "/blog/" or "/"
  return { file, rel, meta, content, url, lastmod: fs.statSync(file).mtime.toISOString().slice(0, 10) };
});

// ---- sitemap data ----
const listed = pages.filter((p) => !p.meta.noindex);                       // pages search engines may index
const cleanTitle = (p) => (p.meta.title || p.meta.hero || p.url).replace(/\s+-\s+Carl Bischoff Marketing$/, "")
  .replace(/&(?!(#\d+|\w+);)/g, "&amp;");   // escape bare ampersands for HTML
const display = (p) => (p.url === "/" ? "Home" : cleanTitle(p));
const sortByTitle = (a, b) => display(a).localeCompare(display(b));

const xmlPages = listed.filter((p) => p.url !== "/sitemap/").sort((a, b) => a.url.localeCompare(b.url));
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlPages.map((p) => `  <url>\n    <loc>${SITE_URL}${p.url}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n  </url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), xml);
fs.writeFileSync(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

const isPost = (p) => p.url.startsWith("/blog/") && p.url !== "/blog/";
const isLegal = (p) => ["/privacy-policy/", "/cookie-policy/"].includes(p.url);
const group = (title, items) => items.length
  ? `<h2>${title}</h2>\n<ul class="ticks">\n${items.sort(sortByTitle).map((p) => `<li><a href="${p.url}">${display(p)}</a></li>`).join("\n")}\n</ul>`
  : "";
const sitemapHtml = [
  group("Pages", listed.filter((p) => !isPost(p) && !isLegal(p) && p.url !== "/sitemap/")),
  group("Blog posts", listed.filter(isPost)),
  group("Legal", listed.filter(isLegal)),
].join("\n");

// ---- pass 2: write every page ----
let count = 0;
for (const { rel, meta, content, url } of pages) {
  // mark the current page in the menu
  const nav = header.replace(/<a href="([^"]+)">/g, (m, href) =>
    href === url && href !== "/" ? `<a href="${href}" aria-current="page">` : m);

  const page = layout
    .replace("{{title}}", () => meta.title || "Carl Bischoff")
    .replace("{{description}}", () => meta.description || "")
    .replace("{{robots}}", () => (meta.noindex ? '<meta name="robots" content="noindex">\n' : ""))
    .replace("{{extra}}", () => (meta.css ? `<link rel="stylesheet" href="${meta.css}">\n` : ""))
    .replace("{{header}}", () => (meta.layout === "landing" || meta.header === "none" ? "" : nav))
    .replace("{{hero}}", () => (meta.hero ? `<section class="band"><h1>${meta.hero}</h1></section>` : ""))
    .replace("{{content}}", () => content.trim().replace("{{sitemap}}", () => sitemapHtml))
    .replace("{{footer}}", () => (meta.layout === "landing" || meta.footer === "none" ? "" : footer));

  const out = rel === "index.html" ? path.join(dist, "index.html")
    : rel.endsWith("/index.html") ? path.join(dist, rel)
    : path.join(dist, rel.replace(/\.html$/, ""), "index.html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, page);
  count++;
}
console.log(`Built ${count} pages into dist/ (+ sitemap.xml with ${xmlPages.length} URLs, robots.txt)`);
