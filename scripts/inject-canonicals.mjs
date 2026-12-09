/**
 * Post-build step: gives every public route its own static HTML file with the
 * page's <title>, description, canonical, Open Graph, Twitter and hreflang
 * tags already filled in.
 *
 * Link-preview bots (WhatsApp, Facebook, LinkedIn) and crawlers that don't run
 * JavaScript only ever see this static HTML, never what useDocumentMeta sets
 * at runtime. The texts come from the English locale, the same source
 * useDocumentMeta uses, so the two cannot drift apart.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const BASE_URL = 'https://manuelaklenke.com';

const ROUTES = [
  '/',
  '/about',
  '/portfolio',
  '/events',
  '/contact',
  '/privacy',
  '/imprint',
];

const { meta } = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../src/i18n/locales/en/common.json'), 'utf-8'),
);

const escapeHtml = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

// Replaces the value between the two capture groups of `pattern`. Fails the
// build if the tag is missing, so an edit to index.html can't silently drop it.
function setValue(html, pattern, value, label) {
  let found = 0;
  const result = html.replace(pattern, (_match, before, after) => {
    found += 1;
    return before + escapeHtml(value) + after;
  });
  if (found === 0) {
    throw new Error(`inject-canonicals: ${label} not found in dist/index.html`);
  }
  return result;
}

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');

for (const route of ROUTES) {
  const url = `${BASE_URL}${route}`;
  // Same rule as useDocumentMeta: routes without their own texts use the home ones.
  const page = meta.pages[route === '/' ? 'home' : route.slice(1)] ?? meta.pages.home;

  let html = template;
  html = setValue(html, /(<title>)[^<]*(<\/title>)/, page.title, 'title');
  html = setValue(html, /(<meta name="description" content=")[^"]*(")/, page.description, 'description');
  html = setValue(html, /(<link rel="canonical" href=")[^"]*(")/, url, 'canonical');
  html = setValue(html, /(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(")/g, url, 'hreflang');
  html = setValue(html, /(<meta property="og:url" content=")[^"]*(")/, url, 'og:url');
  html = setValue(html, /(<meta property="og:title" content=")[^"]*(")/, page.title, 'og:title');
  html = setValue(html, /(<meta property="og:description" content=")[^"]*(")/, page.description, 'og:description');
  html = setValue(html, /(<meta name="twitter:title" content=")[^"]*(")/, page.title, 'twitter:title');
  html = setValue(html, /(<meta name="twitter:description" content=")[^"]*(")/, page.description, 'twitter:description');

  const dir = route === '/' ? distDir : path.join(distDir, route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log(`✓ ${route} → ${page.title}`);
}

console.log('Page meta injection complete.');
