// Drives the live site (animation loop on) through the main paths and fails on page errors.
//   node tools/check.cjs [out folder]      (serve the site first: tools/serve.sh)
const { chromium } = require('playwright');
const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const out = process.argv[2] || '.';
  const base = process.env.SITE || 'http://localhost:8803/';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const page = async (opts = {}) => {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 }, ...opts });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('requestfailed', (r) => errors.push(`request failed ${r.url()}`));
    p.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) errors.push(`third-party request ${r.url()}`); });
    return p;
  };
  const wait = (p, f, t = 60000) => p.waitForFunction(f, null, { timeout: t });

  // Intro, drop, far view
  let p = await page();
  await p.goto(base);
  await wait(p, () => window.sq);
  assert(await p.evaluate(() => document.body.classList.contains('is-intro')), 'intro shows on a plain visit');
  await p.click('#intro');
  await wait(p, () => !document.body.classList.contains('is-intro'), 30000);
  assert(await p.evaluate(() => window.sq.mode === 'far'), 'the planet lands in the far view');
  await p.screenshot({ path: `${out}/live-far.png` });
  // Tap the top of the planet: lands on Home
  const box = await p.evaluate(() => { const r = window.sq.renderer.domElement.getBoundingClientRect(); return { x: r.width / 2, y: r.height * 0.36 }; });
  await p.mouse.click(box.x, box.y);
  await wait(p, () => location.hash === '#home');
  await wait(p, () => window.sq.mode === 'face', 30000);
  assert(await p.evaluate(() => window.sq.face === 'home'), 'tapping the top lands on Home');
  // Edge button and arrow keys
  await p.click('#edge-next', { force: true });
  await wait(p, () => location.hash === '#news' && window.sq.mode === 'face', 30000);
  assert(true, 'the right edge goes to News');
  await p.keyboard.press('ArrowRight');
  await wait(p, () => location.hash === '#fighters' && window.sq.mode === 'face', 30000);
  assert(true, 'the arrow key goes to Fighters');
  await p.evaluate(() => document.querySelector('#fighter-list button[data-fighter="punkie"]').click());
  await p.waitForTimeout(1500);
  assert(await p.evaluate(() => document.getElementById('fc-name').textContent === 'Punkie'), 'choosing a fighter updates the card');
  await p.screenshot({ path: `${out}/live-fighters-punkie.png` });
  // Browser back
  await p.goBack();
  await wait(p, () => location.hash === '#news' && window.sq.face === 'news' && window.sq.mode === 'face', 30000);
  assert(true, 'browser back returns to News');
  // Article reader by link
  await p.evaluate(() => { location.hash = '#news/gamerfest-dublin-first-alpha'; });
  await wait(p, () => !document.getElementById('p-reader').hidden);
  assert(await p.evaluate(() => document.getElementById('reader-title').textContent.includes('GamerFest')), 'an article opens by its link');
  await p.screenshot({ path: `${out}/live-reader.png` });
  await p.keyboard.press('Escape');
  await wait(p, () => document.getElementById('panels').hidden && location.hash === '#news');
  assert(true, 'Escape closes the reader and stays on News');
  await p.click('#out');
  await wait(p, () => location.hash === '#planet' && window.sq.mode === 'far', 30000);
  assert(true, 'the back button returns to the planet');
  await p.click('#menu-btn');
  await wait(p, () => !document.getElementById('p-menu').hidden);
  await p.click('#p-menu a[data-panel="legal"]');
  await wait(p, () => !document.getElementById('p-legal').hidden);
  assert(await p.evaluate(() => document.querySelector('#p-legal .todo') !== null), 'legal panel shows the company detail placeholders');
  await p.screenshot({ path: `${out}/live-legal.png` });
  await p.close();

  // Deep link on a phone: no intro, straight to the face
  p = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await p.goto(`${base}#seasons`);
  await wait(p, () => window.sq && window.sq.face === 'seasons', 60000);
  assert(await p.evaluate(() => !document.body.classList.contains('is-intro')), 'a link to a face skips the intro');
  await p.evaluate(() => { location.hash = '#season/lucha'; });
  await wait(p, () => !document.getElementById('p-season').hidden);
  await p.screenshot({ path: `${out}/live-season-m.png` });
  await p.close();

  // Reduced motion
  p = await page({ reducedMotion: 'reduce' });
  await p.goto(base);
  await wait(p, () => window.sq && window.sq.mode === 'far');
  assert(await p.evaluate(() => !document.body.classList.contains('is-intro')), 'reduced motion: no intro drop');
  await p.evaluate(() => { location.hash = '#town'; });
  await wait(p, () => window.sq.face === 'town', 5000);
  assert(true, 'reduced motion: faces change without travel');
  await p.close();

  // No WebGL
  p = await page({ viewport: { width: 390, height: 844 } });
  await p.goto(`${base}?nogl`);
  await wait(p, () => document.body.classList.contains('no-gl'));
  assert(await p.evaluate(() => document.querySelectorAll('#story-list a').length > 0), 'no WebGL: the stories are listed as a page');
  await p.screenshot({ path: `${out}/nogl-m.png`, fullPage: true });
  await p.close();

  await b.close();
  assert(!errors.length, `no page errors or third-party requests${errors.length ? ': ' + errors.join(' | ') : ''}`);
})();
