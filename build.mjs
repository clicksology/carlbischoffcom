// Builds the site: src/pages/**/*.html + partials/* -> dist/
// Run with:  node build.mjs     (Cloudflare Pages build command; output directory: dist)
import fs from "node:fs";
import path from "node:path";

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

const pagesDir = path.join(root, "src", "pages");
let count = 0;
for (const file of walk(pagesDir).filter((f) => f.endsWith(".html"))) {
  const rel = path.relative(pagesDir, file).replace(/\\/g, "/");      // e.g. blog/index.html
  const raw = fs.readFileSync(file, "utf8");
  const meta = {};
  const content = raw.replace(/<!--(\w+):\s*([\s\S]*?)-->\n?/g, (_, k, v) => { meta[k] = v.trim(); return ""; });

  // url of this page, e.g. "/blog/" or "/"
  const url = "/" + rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "/");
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
    .replace("{{content}}", () => content.trim())
    .replace("{{footer}}", () => (meta.layout === "landing" || meta.footer === "none" ? "" : footer));

  const out = rel === "index.html" ? path.join(dist, "index.html")
    : rel.endsWith("/index.html") ? path.join(dist, rel)
    : path.join(dist, rel.replace(/\.html$/, ""), "index.html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, page);
  count++;
}
console.log(`Built ${count} pages into dist/`);
