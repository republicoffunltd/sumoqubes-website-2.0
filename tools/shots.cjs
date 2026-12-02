// Screenshots for review. Serve the site first (tools/serve.sh), then:
//   node tools/shots.cjs <out folder> [views] [sizes]
// views: far,home,news,fighters,town,seasons,factory,turn (turn = halfway from Home to News)
// sizes: d (1440 x 900) and m (390 x 844, phone). Software rendering is slow: a frame can take a minute.
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || '.';
  const views = (process.argv[3] || 'far,home,news,fighters').split(',');
  const sizes = (process.argv[4] || 'd,m').split(',');
  const base = process.env.SITE || 'http://localhost:8803/';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const s of sizes) {
    const [w, h, dsf] = s === 'd' ? [1440, 900, 1] : [390, 844, 2];
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, hasTouch: s === 'm' });
    p.on('pageerror', (e) => console.log('ERR', e.message));
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text()); });
    await p.goto(`${base}index.html?still`);
    await p.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 240000 });
    for (const v of views) {
      const t0 = Date.now();
      await p.evaluate((v) => {
        if (v === 'turn') window.sq.still(null, { turnTo: 'news' });
        else window.sq.still(v === 'far' ? null : v);
        document.body.classList.toggle('is-far', v === 'far');
        document.body.classList.toggle('is-face', v !== 'far' && v !== 'turn');
        document.getElementById('out').hidden = v === 'far';
      }, v);
      await p.waitForTimeout(300);
      await p.evaluate(() => window.sq.render());
      await p.screenshot({ path: `${out}/${v}-${s}.png` });
      console.log(`${v}-${s}`, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
    await p.close();
  }
  await b.close();
})();
