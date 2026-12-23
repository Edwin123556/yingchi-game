// 螢池：遊戲規則（純邏輯，不碰畫面）
// 座標固定在 400 x 600 的池塘裡，狀態全是可以存成 JSON 的資料。
const Pond = (() => {
  const W = 400, H = 600, SPEED = 54, HIT = 9;
  // 四種蓮花：一般、蜜蓮（長得快）、螺蓮（難攻）、風蓮（派出的蟲飛得快）
  const TYPES = {
    lotus: { grow: 1, guard: 1, fly: 1 },
    honey: { grow: 1.9, guard: 1, fly: 1 },
    snail: { grow: .8, guard: 2, fly: 1 },
    wind:  { grow: 1, guard: 1, fly: 1.7 },
  };
  const SIZES = { s: { r: 23, cap: 30, rate: .7 }, m: { r: 28, cap: 50, rate: 1 }, l: { r: 34, cap: 80, rate: 1.4 } };

  function rnd(s) { // mulberry32，種子放在狀態裡
    s.rs = (s.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rs ^ (s.rs >>> 15), 1 | s.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // lv: {n 蓮花數, e 對手數, d 難度 0~1, f 特色陣列, seed}
  function create(lv, up = {}) {
    const s = { t: 0, rs: lv.seed | 0, d: lv.d, nodes: [], units: [], frogs: [], streams: [], ev: [], over: 0,
      fog: 0, gust: 0, think: [0, 0, 0, 0, 0], sent: 0, lost: 0, auto: !!lv.auto,
      mods: { grow: 1 + .06 * (up.grow || 0), speed: 1 + .05 * (up.speed || 0), start: 2 * (up.start || 0), cap: 1 + .08 * (up.cap || 0) } };
    const f = lv.f || [], starts = lv.e + 1;
    const homes = [[], [], [[200, 535], [200, 65]], [[200, 540], [70, 80], [330, 80]], [[75, 530], [325, 70], [75, 70], [325, 530]]][starts];
    homes.forEach(([x, y], i) => s.nodes.push({ x: x + (rnd(s) - .5) * 40, y: y + (rnd(s) - .5) * 24, size: 'm', type: 'lotus', owner: i + 1 }));
    // 其餘蓮花成對擺放（點對稱），兩邊機會才公平
    let gap = 92, tries = 0;
    const fits = p => p.x > 42 && p.x < W - 42 && p.y > 46 && p.y < H - 46 && s.nodes.every(n => dist(n, p) > gap);
    while (s.nodes.length < lv.n && tries++ < 4000) {
      if (tries % 400 === 0) gap -= 4;
      const p = { x: 42 + rnd(s) * (W - 84), y: 46 + rnd(s) * (H - 92) }, q = { x: W - p.x, y: H - p.y };
      if (!fits(p)) continue;
      const k = rnd(s), size = k < .35 ? 's' : k < .8 ? 'm' : 'l';
      s.nodes.push({ ...p, size, type: 'lotus', owner: 0 });
      if (s.nodes.length < lv.n && fits(q)) s.nodes.push({ ...q, size, type: 'lotus', owner: 0, twin: 1 });
    }
    const free = s.nodes.filter(n => !n.owner);
    for (const kind of ['honey', 'snail', 'wind']) if (f.includes(kind)) {
      const want = Math.max(1, Math.round(free.length * .2));
      const pool = free.filter(n => n.type === 'lotus');
      for (let i = 0; i < want && pool.length; i++) pool.splice(Math.floor(rnd(s) * pool.length), 1)[0].type = kind;
    }
    for (const n of s.nodes) {
      const z = SIZES[n.size], mine = n.owner === 1;
      n.r = z.r; n.cap = Math.round(z.cap * (mine ? s.mods.cap : 1)); n.rate = z.rate * TYPES[n.type].grow;
      n.n = n.owner ? (mine ? 14 + s.mods.start : Math.round(11 + lv.d * 24)) : Math.round((n.size === 's' ? 5 : n.size === 'm' ? 10 : 17) + rnd(s) * 6 + lv.d * 9);
      n.out = null; n.pop = 0; n.turn = rnd(s) * 6.28;
    }
    if (f.includes('frog')) {
      const many = f.includes('frogs') ? 2 : 1;
      for (let k = 0, g = 0; k < many && g < 900; g++) {
        const need = g < 500 ? 66 : 56;
        const p = { x: 60 + rnd(s) * (W - 120), y: 150 + rnd(s) * (H - 300) };
        if (s.nodes.some(n => dist(n, p) < need) || s.frogs.some(q => dist(q, p) < 130)) continue;
        s.frogs.push({ ...p, reach: 62, cd: 0, full: 0, nap: 0, tx: 0, ty: 0, tt: 0 }); k++;
      }
    }
    if (f.includes('stream')) {
      const y = 200 + rnd(s) * 200, a = (rnd(s) - .5) * .5, dir = rnd(s) < .5 ? -1 : 1, vert = rnd(s) < .4;
      s.streams.push(vert ? { x: 130 + rnd(s) * 140, y: H / 2, dx: Math.sin(a), dy: dir * Math.cos(a), w: 46 } : { x: W / 2, y, dx: dir * Math.cos(a), dy: Math.sin(a), w: 46 });
    }
    return s;
  }

  // 派兵：從 a 派出 share 比例的蟲到 b
  function send(s, a, b, share = 1) {
    const n = s.nodes[a];
    if (a === b || !n || !n.owner) return false;
    const left = Math.floor(n.n * share);
    if (left < 1) return false;
    n.out = { to: b, left, cd: 0 };
    s.ev.push({ k: 'send', x: n.x, y: n.y, o: n.owner });
    return true;
  }

  function pushAt(s, u) { // 水流：順流快、逆流慢
    let k = 1;
    for (const c of s.streams) {
      const off = Math.abs((u.x - c.x) * -c.dy + (u.y - c.y) * c.dx);
      if (off < c.w) k *= 1 + .75 * (u.dx * c.dx + u.dy * c.dy);
    }
    return Math.max(.4, k);
  }

  function step(s, dt) {
    if (s.over) return;
    s.t += dt; s.ice = Math.max(0, (s.ice || 0) - dt); s.dome = Math.max(0, (s.dome || 0) - dt); s.fog = Math.max(0, s.fog - dt); s.gust = Math.max(0, s.gust - dt);
    const N = s.nodes;
    N.forEach((n, i) => {
      n.pop = Math.max(0, n.pop - dt * 3);
      if (n.owner) {
        const k = n.owner === 1 ? (s.auto ? 1 : s.mods.grow) : (s.fog || s.ice ? 0 : s.auto ? 1 : .68 + s.d * .78);
        if (n.n < n.cap) n.n = Math.min(n.cap, n.n + n.rate * k * dt); else if (!(s.boost && n.owner === 1)) n.n = Math.max(n.cap, n.n - 1.5 * dt);
      }
      const o = n.out;
      if (o && !(s.ice && n.owner !== 1)) {
        o.cd -= dt;
        while (o && o.cd <= 0) {
          const row = Math.min(5, o.left, Math.floor(n.n));
          if (row < 1) { n.out = null; break; }
          const t = N[o.to], L = dist(n, t), dx = (t.x - n.x) / L, dy = (t.y - n.y) / L;
          const v = SPEED * TYPES[n.type].fly * (n.owner === 1 && !s.auto ? s.mods.speed : 1);
          for (let j = 0; j < row; j++) {
            const lane = (j - (row - 1) / 2) * 9;
            s.units.push({ x: n.x, y: n.y, ox: n.x, oy: n.y, dx, dy, d: n.r * .6 - Math.abs(lane) * .3, L, v, o: n.owner, to: o.to, lane, ph: rnd(s) * 6.28 });
          }
          n.n -= row; o.left -= row; o.cd += o.left > 70 ? .11 : .17;
          if (n.owner === 1) s.sent += row;
          if (o.left < 1) { n.out = null; break; }
        }
      }
    });
    const grid = new Map();
    for (const u of s.units) {
      const frozen = s.fog && u.o !== 1;
      if (!(s.ice && u.o !== 1)) u.d += u.v * pushAt(s, u) * (u.o === 1 && s.gust ? 1.9 : 1) * (frozen ? .35 : 1) * dt;
      const spread = Math.min(1, Math.min(u.d, u.L - u.d) / 34), w = u.lane * Math.max(0, spread);
      u.x = u.ox + u.dx * u.d - u.dy * w; u.y = u.oy + u.dy * u.d + u.dx * w;
      const key = (u.x / 14 | 0) * 100 + (u.y / 14 | 0);
      let c = grid.get(key); if (!c) grid.set(key, c = []); c.push(u);
    }
    // 空中相遇：不同陣營一換一
    for (const u of s.units) {
      if (u.dead) continue;
      const cx = u.x / 14 | 0, cy = u.y / 14 | 0;
      scan: for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = grid.get((cx + i) * 100 + cy + j); if (!c) continue;
        for (const v of c) if (!v.dead && v.o !== u.o && Math.hypot(u.x - v.x, u.y - v.y) < HIT) {
          u.dead = v.dead = 1; s.ev.push({ k: 'clash', x: (u.x + v.x) / 2, y: (u.y + v.y) / 2, o: u.o, p: v.o }); break scan;
        }
      }
    }
    for (const g of s.frogs) {
      g.tt = Math.max(0, g.tt - dt * 5);
      if (g.nap > 0) { g.nap -= dt; if (g.nap <= 0) g.full = 0; continue; }
      g.cd -= dt;
      if (g.cd > 0) continue;
      let best = null, bd = g.reach;
      for (const u of s.units) if (!u.dead) { const d = dist(u, g); if (d < bd) { bd = d; best = u; } }
      if (best) {
        best.dead = 1; g.cd = .3; g.tt = 1; g.tx = best.x; g.ty = best.y; g.full++;
        s.ev.push({ k: 'gulp', x: best.x, y: best.y, o: best.o });
        if (g.full >= 14) { g.nap = 6; s.ev.push({ k: 'burp', x: g.x, y: g.y }); }
      }
    }
    for (const u of s.units) if (!u.dead) {
      const t = N[u.to];
      if (u.d < u.L - t.r * .55) continue;
      u.dead = 1;
      if (t.owner === u.o) { t.n++; continue; }
      if (s.dome && t.owner === 1) { t.pop = Math.max(t.pop, .2); s.ev.push({ k: 'clash', x: u.x, y: u.y, o: u.o, p: 1 }); continue; }
      t.n -= 1 / TYPES[t.type].guard; t.pop = Math.max(t.pop, .35);
      if (t.n < 0) {
        const was = t.owner; t.owner = u.o; t.n = 1; t.out = null; t.pop = 1;
        t.cap = Math.round(SIZES[t.size].cap * (u.o === 1 && !s.auto ? s.mods.cap : 1));
        s.ev.push({ k: 'take', x: t.x, y: t.y, o: u.o, was });
        if (was === 1) s.lost++;
      }
    }
    s.units = s.units.filter(u => !u.dead);
    for (let o = s.auto ? 1 : 2; o <= 4; o++) {
      if ((s.fog || s.ice) && o !== 1) continue;
      s.think[o] -= dt;
      if (s.think[o] <= 0) { s.think[o] = (3.3 - 2.55 * s.d) * (.75 + rnd(s) * .5); think(s, o, s.d); }
    }
    const alive = new Set(); N.forEach(n => n.owner && alive.add(n.owner)); s.units.forEach(u => alive.add(u.o));
    if (alive.size === 1 && alive.has(1)) s.over = 1; else if (!alive.has(1) && !s.auto) s.over = 2; else if (alive.size <= 1) s.over = 1;
  }

  // 對手的腦袋：挑「值得又打得下」的蓮花，難度越高越會合擊、守家、避開青蛙
  function think(s, o, d) {
    const N = s.nodes, coming = N.map(() => ({ mine: 0, foe: 0 }));
    for (const u of s.units) u.o === o ? coming[u.to].mine++ : coming[u.to].foe++;
    N.forEach(n => { if (n.out) n.owner === o ? coming[n.out.to].mine += n.out.left : coming[n.out.to].foe += n.out.left; });
    const mine = N.map((n, i) => i).filter(i => N[i].owner === o && !N[i].out);
    if (!mine.length) return;
    const spare = i => Math.max(0, N[i].n - (d > .3 ? coming[i].foe * 1.05 : 0) - 1 - (o === 1 ? 0 : d * 7));
    if (d > .3) for (const i of mine) { // 守家
      const gap = coming[i].foe - N[i].n - coming[i].mine;
      if (gap > 0 && gap < 40) {
        const h = mine.filter(j => j !== i && spare(j) > gap + 2).sort((a, b) => dist(N[a], N[i]) - dist(N[b], N[i]))[0];
        if (h != null) { send(s, h, i, Math.min(1, (gap + 3) / N[h].n)); return; }
      }
    }
    const plans = [];
    N.forEach((t, k) => {
      if (t.owner === o) return;
      const near = mine.slice().sort((a, b) => dist(N[a], t) - dist(N[b], t));
      const guard = TYPES[t.type].guard, team = d < .3 ? 1 : d < .6 ? 2 : 4;
      let have = 0, use = [], need = 0;
      for (const i of near.slice(0, team)) {
        const L = dist(N[i], t);
        const frog = d > .5 ? s.frogs.reduce((m, g) => m + (g.nap <= 0 && lineGap(N[i], t, g) < g.reach - 8 ? 12 : 0), 0) : 0;
        need = (t.n + (t.owner ? t.rate * L / SPEED * .8 : 0)) * guard + frog + 3 - coming[k].mine;
        if (spare(i) < 4) continue;
        use.push(i); have += spare(i);
        if (have >= need) break;
      }
      if (need <= 0 || have < need || !use.length) return;
      const L = dist(N[use[0]], t);
      plans.push({ k, use, need, have, score: (t.rate * 22 + (t.owner ? 9 : 0) + (t.owner === 1 ? d * 4 : 0)) / (need + L * .07 + 6) * (1 + (rnd(s) - .5) * (1.1 - d)) });
    });
    if (plans.length) {
      const p = plans.sort((a, b) => b.score - a.score)[0], share = Math.min(1, p.need * 1.15 / p.have);
      for (const i of p.use) send(s, i, p.k, Math.min(1, spare(i) * share / N[i].n));
      return;
    }
    // 滿了又沒目標：往前線送
    const full = mine.filter(i => N[i].n > N[i].cap * .92);
    if (full.length) {
      const foe = N.map((n, i) => i).filter(i => N[i].owner && N[i].owner !== o); if (!foe.length) return;
      const edge = i => Math.min(...foe.map(j => dist(N[i], N[j])));
      const front = mine.slice().sort((a, b) => edge(a) - edge(b))[0], i = full[Math.floor(rnd(s) * full.length)];
      if (i !== front && N[front].n < N[front].cap * 1.5) send(s, i, front, .7);
      else send(s, i, foe.sort((a, b) => N[a].n * TYPES[N[a].type].guard - N[b].n * TYPES[N[b].type].guard)[0], 1);
    }
  }
  function lineGap(a, b, p) {
    const vx = b.x - a.x, vy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y);
  }

  // 三個技能
  const SKILLS = {
    dew:  s => s.nodes.forEach(n => { if (n.owner === 1) { n.n = Math.min(n.cap * 1.2, n.n + 8); n.pop = .8; } }),
    fog:  s => { s.fog = 5; },
    gust: s => { s.gust = 6; },
  };
  const skill = (s, k) => { SKILLS[k](s); s.ev.push({ k: 'skill', id: k }); };

  // 四種道具：不限次數、沒有冷卻
  const ITEMS = {
    aid:  s => { s.boost = 1; s.nodes.forEach(n => { if (n.owner === 1) { n.n = Math.max(n.n, Math.min(150, n.n + 10)); n.pop = .8; } }); },
    ice:  s => { s.ice = 6; },
    dome: s => { s.dome = 6; },
    rain: s => s.nodes.forEach(n => { if (n.owner > 1) { n.n = Math.max(0, n.n - 10); n.pop = .5; } }),
  };
  const item = (s, k) => { ITEMS[k](s); s.ev.push({ k: 'item', id: k }); };

  // 40 關
  const NAMES = '初夏,雨後,蛙聲,小橋,月牙,蜜香,晚風,石階,浮萍,轉彎,慢螺,藕田,細雨,三岔,湧泉,蘆葦,雙蛙,霧起,竹影,回流,乘風,荷塘,夜釣,星落,急彎,深水,四方,舊船,蟬鳴,滿月,漩渦,露重,風口,獨木,寒潭,長夜,群蛾,暗湧,破曉,螢海'.split(',');
  // 種子與三星時間（秒）由 pick.js 模擬挑出
  const SEEDS = [1181,1167,1283,1412,1476,1527,1591,1616,1784,1874,1886,1950,2040,2182,2194,2245,2309,2464,2541,2618,2630,2772,2810,2887,2990,3002,3118,3195,3311,3336,3387,3464,3580,3722,3695,3876,3901,4017,4068,4080],
    PARS = [55,45,70,55,70,60,60,70,65,75,90,55,60,60,75,60,85,85,70,85,70,60,90,70,95,85,90,60,115,85,110,90,100,85,110,95,115,105,100,115];
  const LEVELS = NAMES.map((name, i) => {
    const k = i + 1, f = [];
    if (k === 3 || (k > 3 && k % 3 === 0)) f.push('frog');
    if (k >= 17 && k % 6 === 5) f.push('frog', 'frogs');
    if (k === 6 || (k > 6 && k % 2 === 0)) f.push('honey');
    if (k === 11 || (k > 11 && k % 3 === 1)) f.push('snail');
    if (k === 15 || k === 20 || (k > 20 && k % 5 === 1)) f.push('stream');
    if (k === 21 || (k > 21 && k % 4 === 0)) f.push('wind');
    const e = k < 8 ? 1 : k === 14 || k === 27 || (k > 27 && k % 4 === 3) ? 3 : k % 3 === 2 || k > 30 ? 2 : 1;
    const n = Math.min(17, k === 1 ? 5 : k === 2 ? 6 : 7 + Math.floor(k / 5) + e);
    const d = Math.min(1, k < 4 ? .02 + k * .04 : .14 + k * .022 - (e - 1) * .06);
    return { k, name, n, e, d, f, seed: SEEDS[i], par: PARS[i] };
  });
  const NEWS = {
    1: ['拖一下就出發', '按住你的蓮花，拖到另一朵再放開。對方數字歸零，花就換你開。'],
    2: ['一次拖過好幾朵', '手指經過自己的蓮花，它們會一起出兵。'],
    3: ['小心胖蛙', '牠會吃掉飛過圈內的蟲，不分敵我。吃飽 14 隻會打嗝睡 6 秒。'],
    4: ['學會「露珠」', '按下後，你的每朵蓮花立刻多 8 隻。'],
    6: ['蜜蓮長得快', '花上有蜜滴，繁殖速度將近兩倍，先搶先贏。'],
    8: ['兩群對手，還有「晨霧」', '晨霧讓所有對手停止繁殖 5 秒，飛行也變慢。'],
    11: ['螺蓮很硬', '葉上趴著田螺，要用兩隻才抵得掉一隻。'],
    12: ['學會「順風」', '6 秒內，你的蟲飛行速度快將近一倍。'],
    15: ['池裡有水流', '順流飛得快，逆流飛得慢，看好方向再派。'],
    21: ['風蓮起飛快', '蜻蜓停著的花，派出的蟲比別人快七成。'],
  };
  const UNLOCK = { dew: 4, fog: 8, gust: 12 };
  return { W, H, TYPES, SIZES, LEVELS, NEWS, UNLOCK, create, step, send, skill, item, think, dist, lineGap };
})();
if (typeof module !== 'undefined') module.exports = Pond;
