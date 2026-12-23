// 用遊戲自己的畫筆畫圖示：胖蛙坐在荷葉上，旁邊兩隻螢火蟲
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), D = __dirname + '/../game/';
const html = fs.readFileSync(D + 'index.html', 'utf8').replace('window.__t = {', 'window.__t = { frog, bug, pad, flower,');
const srv = http.createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end(html); } else if (q.url === '/engine.js') { r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(D + 'engine.js')); } else { r.statusCode = 404; r.end(); } }).listen(8125, '127.0.0.1');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage(); await p.goto('http://127.0.0.1:8125/', { waitUntil: 'domcontentloaded' });
  const r = await p.evaluate(() => {
    const T = __t, mk = (px, fn) => { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 108, px / 108); fn(g); return c.toDataURL('image/png').split(',')[1]; };
    const at = (g, x, y, m, f) => { g.save(); g.translate(x, y); g.scale(m, m); f(); g.restore(); };
    const bg = g => { const w = g.createLinearGradient(0, 0, 0, 108); w.addColorStop(0, '#2a7a74'); w.addColorStop(1, '#0d3c40'); g.fillStyle = w; g.fillRect(0, 0, 108, 108); at(g, 54, 74, 1, () => T.pad(g, 47, 5.2)); };
    const fg = g => { at(g, 54, 61, 1.2, () => T.frog(g, { lx: .7, ly: -.7, belly: .3 })); at(g, 30, 33, 1.25, () => { g.rotate(.5); T.bug(g, 1, 0); }); at(g, 80, 40, 1.05, () => { g.rotate(-2.4); T.bug(g, 1, 0); }); };
    const old = px => { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.beginPath(); g.roundRect(0, 0, px, px, px * .24); g.clip(); g.scale(px / 76, px / 76); g.translate(-16, -16); bg(g); fg(g); return c.toDataURL('image/png').split(',')[1]; };
    return { bg: mk(432, bg), fg: mk(432, fg), x3: old(192), x2: old(144), big: old(512) };
  });
  const w = (f, d) => fs.writeFileSync(f, Buffer.from(d, 'base64')); w('res/drawable/icon_bg.png', r.bg); w('res/drawable/icon_fg.png', r.fg); w('res/mipmap-xxxhdpi/icon.png', r.x3); w('res/mipmap-xxhdpi/icon.png', r.x2); w('icon_preview.png', r.big);
  await b.close(); srv.close();
})();
