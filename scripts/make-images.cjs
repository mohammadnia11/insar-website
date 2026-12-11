/**
 * Raster images generated from the built site: favicon PNGs and social preview cards.
 * Needs Playwright (npm i -D playwright) and a running preview:  npm run build && npm run preview
 * Then:  node scripts/make-images.cjs http://localhost:4321
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const base = process.argv[2] || 'http://localhost:4321';
const pub = path.join(__dirname, '..', 'public');
const favicon = fs.readFileSync(path.join(pub, 'favicon.svg'), 'utf8');
const mark = fs.readFileSync(path.join(pub, 'brand', 'sarv-mark-on-dark.svg'), 'utf8');

(async () => {
  const b = await chromium.launch();

  // Favicons
  const icons = [
    ['favicon-32.png', 32, 'transparent', 1],
    ['apple-touch-icon.png', 180, '#0a101c', 0.66],
    ['icon-192.png', 192, '#0a101c', 0.66],
    ['icon-512.png', 512, '#0a101c', 0.66],
  ];
  for (const [file, size, bg, k] of icons) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    const svg = (bg === 'transparent' ? favicon : mark).replace('<svg ', `<svg width="${size * k}" height="${size * k}" `);
    await p.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${bg}">${svg}</body></html>`);
    await p.screenshot({ path: path.join(pub, file), omitBackground: bg === 'transparent' });
    await p.close();
  }

  // Social cards (1200 x 630) from the live hero map
  for (const lang of ['en', 'fa']) {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const res = await p.goto(`${base}${lang === 'fa' ? '/fa/' : '/'}`, { waitUntil: 'networkidle' });
    if (!res || !res.ok()) {
      // The Persian pages are switched off (SITE.persian = false): keep the existing og-fa.jpg.
      console.log(`skipped og-${lang}.jpg (page not built)`);
      await p.close();
      continue;
    }
    await p.addStyleTag({
      content: `.hdr,.scope,.collar,.card,.ring,.skip{display:none!important}
        .hero{min-height:630px!important;height:630px}
        .hero-copy{padding-block:0!important;align-items:center}
        .hero-text{width:min(100%,600px)!important}
        .hero-text .h1{font-size:64px!important}
        .hero-text .lead{font-size:21px;max-width:34ch}
        .og-logo{position:absolute;top:44px;inset-inline-start:max(5vw,16px);height:40px;z-index:5}
        .og-logo img{height:100%;width:auto}`,
    });
    await p.evaluate((l) => {
      const d = document.createElement('div');
      d.className = 'og-logo';
      d.innerHTML = `<img src="/brand/${l === 'fa' ? 'sarv-logo-fa-on-dark.svg' : 'sarv-logo-on-dark.svg'}" alt="">`;
      document.querySelector('.hero')?.appendChild(d);
    }, lang);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: path.join(pub, `og-${lang}.jpg`), type: 'jpeg', quality: 84 });
    await p.close();
  }
  await b.close();
  console.log('images written to public/');
})();
