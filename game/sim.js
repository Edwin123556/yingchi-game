// 讓一個「普通玩家」機器人打完 40 關，看難度曲線
const P = require('./engine.js');
const RUNS = +process.argv[2] || 12, skillD = +process.argv[3] || .55, gap = +process.argv[4] || 1.7;
let dewTotal = 0; const rows = [];
for (const lv of P.LEVELS) {
  // 模擬玩家邊打邊升級：大約每 3 關加 1 級
  const u = Math.min(10, Math.floor(lv.k / 5)), up = { grow: u, speed: Math.floor(u / 2), start: u, cap: Math.floor(u / 2) };
  let win = 0, ts = [], stuck = 0;
  for (let r = 0; r < RUNS; r++) {
    const s = P.create(lv, up); s.rs = r * 9973 + 5; let next = 1.5, cd = 0;
    while (!s.over && s.t < 420) {
      P.step(s, 1 / 30); s.ev.length = 0;
      if ((next -= 1 / 30) <= 0) { next = gap; P.think(s, 1, skillD); }
      if ((cd -= 1 / 30) <= 0 && lv.k >= 4 && s.t > 12) { cd = 32; P.skill(s, 'dew'); }
    }
    if (s.over === 1) { win++; ts.push(s.t); } else if (!s.over) stuck++;
  }
  ts.sort((a, b) => a - b);
  const s = P.create(lv), med = ts[ts.length >> 1] || 0;
  rows.push([lv.k, lv.name, 'n' + s.nodes.length + '/' + lv.n, 'e' + lv.e, 'd' + lv.d.toFixed(2), 'win ' + Math.round(win / RUNS * 100) + '%', 'med ' + Math.round(med), 'stuck ' + stuck, s.frogs.length ? 'frog' + s.frogs.length : '', lv.f.join('+')].join('\t'));
}
console.log(rows.join('\n'));
