/**
 * The site's look for the tablet's sign-in result page (#770), taken from the site itself: its
 * stylesheet, its logo, and the header and footer of the forwarding page. The tablet serves that page
 * from its own address under `default-src 'none'`, so nothing on it may load from elsewhere: the
 * stylesheet goes inline, the logo inline as SVG, and each site path becomes the site's full address
 * (a link, never an asset).
 *
 *   node scripts/site-assets.cjs           writes src/handover/siteAssets.json from site/
 *   node scripts/site-assets.cjs --check   fails when the JSON differs (the site gate, #770)
 *
 * `__tests__/siteAssets.test.ts` checks the same from Device Link's side, so a site change reaches
 * the tablet's page with no hand copy.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../../..');
const OUT = path.join(__dirname, '../src/handover/siteAssets.json');
const SITE = 'https://inktools.martonpaulo.com';

const read = relative => fs.readFileSync(path.join(ROOT, relative), 'utf8');

/** The one element `tag` of class `name` in `html`, whole; throws when the page has none. */
function element(html, tag, name) {
  const start = html.indexOf(`<${tag} class="${name}">`);
  const closing = `</${tag}>`;
  const end = html.indexOf(closing, start);
  if (start < 0 || end < 0) {
    throw new Error(`site-assets: no <${tag} class="${name}"> in the forwarding page`);
  }
  return html.slice(start, end + closing.length);
}

const squeeze = text => text.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();

function siteAssets() {
  const logo = squeeze(read('site/favicon.svg').replace(/<!--[\s\S]*?-->/g, ''))
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace(/ width="\d+" height="\d+"/, ' width="28" height="28"');
  const page = read('site/callback/todoist/index.html');
  // A root-relative link goes to the site; the logo's <img> becomes the drawing itself.
  const local = html =>
    squeeze(html)
      .replace(/href="\//g, `href="${SITE}/`)
      .replace(/<img src="\/favicon\.svg"[^>]*>/, logo);
  return {
    css: read('site/styles/main.css')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/ ?([{};:,>]) ?/g, '$1')
      .trim(),
    header: local(element(page, 'header', 'site-header')),
    footer: local(element(page, 'footer', 'site-footer')),
  };
}

module.exports = {siteAssets, OUT};

if (require.main === module) {
  const made = `${JSON.stringify(siteAssets(), null, 2)}\n`;
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(OUT, 'utf8') !== made) {
      console.error('site-assets: src/handover/siteAssets.json differs from site/; run node plugins/device-link/scripts/site-assets.cjs');
      process.exit(1);
    }
  } else {
    fs.writeFileSync(OUT, made);
  }
}
