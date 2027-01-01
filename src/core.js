// Deep Dig rules. No DOM in here, so the same file runs in the page and in node tests.
const DeepDig = (() => {
  const node = typeof module !== 'undefined', W = 9;
  const { LAYERS, TILES } = node ? require('./layers.js') : LAYERDATA;
  const { GEAR, SETS } = node ? require('./gear.js') : GEARDATA;
  const BUGS = node ? require('./bugs.js') : BUGDATA;
  const MT = node ? require('./meta.js') : META;
  const TUN = node ? require('./forks.js') : TUNNELS;
  const JOBL = node ? require('./jobs.js') : JOBS;
  // A cracked vein pays more with every hit, and each hit is likelier to bring the roof down.
  const VEIN = { pay: [2, 3, 4, 6, 8, 11, 15, 20], risk: [0, .1, .2, .3, .4, .5, .6, .7] };
  const GEARBY = Object.fromEntries(GEAR.map(x => [x.id, x]));
  const BOTTLE = { id: 'air', name: 'Air bottle', text: 'Breathe in 30 air right now.', cost: 6, rarity: 'common', tags: ['air'] };
  const GROW = L => Math.pow(1.18, L) * Math.pow(1.01, L * L); // how much faster air runs out in layer L

  function rnd(s) { // mulberry32 with its state kept in s, so a saved game carries on identically
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  const at = (g, r, c) => r >= 0 && r < g.h && c >= 0 && c < W ? g.t[r * W + c] : null;
  function near(g, r, c) {
    const o = [];
    for (let y = Math.max(0, r - 1); y <= Math.min(g.h - 1, r + 1); y++)
      for (let x = Math.max(0, c - 1); x <= Math.min(W - 1, c + 1); x++)
        if (y !== r || x !== c) o.push(g.t[y * W + x]);
    return o;
  }
  const count = (g, t) => near(g, t.r, t.c).reduce((n, q) => n + (q.mine ? 1 : 0), 0);
  // solid tiles can't be dug the normal way: wall, gate (a tunnel door), lock (behind a door) or vein
  const reach = (g, t) => !t.open && !t.solid && near(g, t.r, t.c).some(q => q.open);

  // The shaft is one grid that only ever grows. A layer is a run of rows added to the bottom of it, starting
  // with a timbered row that holds no mines.
  function addLayer(s) {
    const g = s.g, i = g.layers.length, kind = i % LAYERS.length, def = LAYERS[kind], lap = Math.floor(i / LAYERS.length);
    const h = 14 + Math.min(i, 13) * 2, dens = Math.min(.28, def.mines + lap * .02), start = g.h;
    const L = { start, kind, lap }; g.layers.push(L); g.h += h;
    // Most layers after the first open with a fork: two doors, two tunnels four wide, and a wall between them.
    const fork = i > 0 && (i === 1 || !g.layers[i - 1].fork || rnd(s) < .75), len = 8 + Math.min(4, Math.floor(i / 3)), ids = [];
    if (fork) {
      for (const risky of rnd(s) < .5 ? [0, 1] : [1, 0]) ids.push(pick(s, TUN.filter(t => t.risky === !!risky && !(g.seen || []).includes(t.id))).id);
      g.seen = ids; L.fork = { ids, top: start + 3, end: start + 3 + len, chosen: -1 };
    }
    for (let k = 0; k < h; k++) for (let c = 0; c < W; c++) {
      const t = { r: start + k, c, k: kind, beam: !k, mine: false, open: false, flag: false, loot: null, tip: false, fresh: 0, boom: false, hard: 0 };
      const split = fork && k > 0 && k < 3 + len, side = c < 4 ? 0 : 1, tun = split && c !== 4 ? TUN.find(q => q.id === ids[side]) : null;
      if (split && !tun) t.solid = 'wall';
      else if (split && k < 3) { t.solid = 'gate'; t.side = side; }
      else if (k > 0) {
        let x = rnd(s);
        const loot = tun && tun.loot ? { ...def.loot, ...tun.loot } : def.loot, rate = tun ? Math.max(.08, Math.min(.3, dens + tun.mines)) : dens;
        // the first row behind a door always has a clear middle, so every tunnel opens without a guess
        const clearing = tun ? k === 3 && c !== 0 && c !== 8 && c !== 3 && c !== 5 : !fork && k <= 2 && c >= 3 && c <= 5;
        if (tun) { t.solid = 'lock'; t.side = side; }
        for (const id in loot) { if (x < loot[id]) { t.loot = id; break; } x -= loot[id]; }
        if (!t.loot) {
          if (rnd(s) < rate && !clearing) t.mine = true;
          if (def.hard && k > 2 && rnd(s) < def.hard) t.hard = 1;
        }
      }
      g.t.push(t);
    }
    // Cracked veins stand in for wall, so they never hide a mine and never get in the way of the numbers.
    const vein = (r, c, n) => { const t = g.t[r * W + c]; t.solid = 'vein'; t.vein = n; t.mine = false; t.loot = null; t.hard = 0; };
    if (fork) {
      ids.forEach((id, side) => { const q = TUN.find(t => t.id === id); for (let n = 0; n < (q.veins || 0); n++) { const r = L.fork.top + 1 + Math.floor((n + .5) * (len - 1) / q.veins), c = side ? 8 : 0; vein(r, c, q.rich || 0); g.t[r * W + c].side = side; } });
      if (rnd(s) < .6) vein(L.fork.top + 1 + Math.floor(rnd(s) * (len - 2)), 4, 0);
    } else if (i > 0) vein(start + 4 + Math.floor(rnd(s) * (h - 6)), rnd(s) < .5 ? 0 : 8, 0);
  }

  // Only air pockets show through the rock, and they are always safe. In dark rock they only show close to the
  // tunnel. Ore and every other treasure is a surprise, found by digging. None of it ever sits on a mine.
  function seen(g, t) {
    if (t.loot !== 'air' || t.open) return false;
    if (!LAYERS[t.k].dark) return true;
    const L = g.lamp || 2;
    for (let y = t.r - L; y <= t.r + L; y++) for (let x = t.c - L; x <= t.c + L; x++) { const q = at(g, y, x); if (q && q.open) return true; }
    return false;
  }

  // What can a careful player prove from the open numbers? Returns {safe, mines} as Sets of tile indexes.
  function prove(g, from = 0) {
    const id = t => t.r * W + t.c, safe = new Set(), mines = new Set();
    const all = from > 0 ? g.t.slice(from * W) : g.t;
    for (const t of all) if (!t.open && (seen(g, t) || t.tip || (t.solid && t.solid !== 'lock'))) safe.add(id(t));
    let cons = [];
    for (const t of all) if (t.open) {
      const v = near(g, t.r, t.c).filter(q => !q.open).map(id);
      if (v.length) cons.push({ v, n: count(g, t) });
    }
    const reduce = () => {
      let moved = true;
      while (moved) {
        moved = false;
        for (const k of cons) {
          k.v = k.v.filter(i => { if (safe.has(i)) return false; if (mines.has(i)) { k.n--; return false; } return true; });
          if (!k.v.length) continue;
          if (k.n === 0) { k.v.forEach(i => safe.add(i)); moved = true; }
          else if (k.n === k.v.length) { k.v.forEach(i => mines.add(i)); k.n = 0; k.v = []; moved = true; }
        }
        cons = cons.filter(k => k.v.length);
      }
    };
    reduce();
    // Split what is left into independent groups and try every arrangement of each small group.
    const by = new Map();
    cons.forEach((k, j) => k.v.forEach(i => by.has(i) ? by.get(i).push(j) : by.set(i, [j])));
    const done = new Set();
    for (const start of by.keys()) {
      if (done.has(start)) continue;
      const vars = [], ks = new Set(), queue = [start]; done.add(start);
      while (queue.length) {
        const i = queue.shift(); vars.push(i);
        for (const j of by.get(i)) if (!ks.has(j)) { ks.add(j); for (const q of cons[j].v) if (!done.has(q)) { done.add(q); queue.push(q); } }
      }
      const left = {}, room = {};
      ks.forEach(j => { left[j] = cons[j].n; room[j] = cons[j].v.length; });
      const val = new Map(), can0 = new Set(), can1 = new Set(); let steps = 0;
      const go = n => {
        if (++steps > 40000) return;
        if (n === vars.length) { val.forEach((v, i) => (v ? can1 : can0).add(i)); return; }
        const i = vars[n], js = by.get(i);
        for (const v of [0, 1]) {
          js.forEach(j => { left[j] -= v; room[j]--; });
          if (js.every(j => left[j] >= 0 && left[j] <= room[j])) { val.set(i, v); go(n + 1); }
          js.forEach(j => { left[j] += v; room[j]++; });
        }
      };
      go(0);
      if (steps <= 40000) for (const i of vars) { if (!can1.has(i)) safe.add(i); else if (!can0.has(i)) mines.add(i); }
    }
    return { safe, mines };
  }

  function create(seed, o = {}) {
    const s = { rng: seed | 0, W, phase: 'ready', air: 110, cap: 110, ore: o.startOre || 0, oreAll: 0, depth: 0, layer: 0, laid: 0, paid: 0, time: 0,
      gear: {}, tools: { dynamite: 1, canary: 1 }, bugs: [], nextBug: 6, quiet: 0, bugId: 1, v: {},
      swats: 0, hits: 0, bosses: 0, flagsRight: 0, relicsFound: 0, stuck: 0, offers: [], miner: { r: 0, c: 4 }, cause: '',
      minerId: o.minerId || MT.MINERS[0].id, perks: o.perks || [], daily: !!o.daily, g: { h: 0, t: [], layers: [], lamp: 2 } };
    addLayer(s); addLayer(s);
    const m = MT.MINERS.find(m => m.id === s.minerId) || MT.MINERS[0];
    for (const kit of [m.tools || {}, o.startTools || {}]) for (const k in kit) s.tools[k] = (s.tools[k] || 0) + kit[k];
    for (const k in m.gear || {}) s.gear[k] = m.gear[k];
    const G = wrap(s); s.air = s.cap; return G;
  }

  function wrap(s) {
    let ev = [], deep = 0, dirty = false;
    const g = s.g, G = { s };
    const emit = (t, o) => { ev.push({ ...o, t }); };
    const own = id => s.gear[id] || 0;
    const here = () => g.layers[s.layer], def = () => LAYERS[here().kind];
    // the tunnel you are in, if the shaft has split
    const tunnel = () => s.in ? TUN.find(t => t.id === s.in.id) : null;
    const miner = MT.MINERS.find(m => m.id === s.minerId) || MT.MINERS[0];
    const tagged = tag => Object.keys(s.gear).filter(id => s.gear[id] && GEARBY[id] && (GEARBY[id].tags || []).includes(tag)).length;
    const sets = () => SETS.filter(x => tagged(x.tag) >= x.need);
    // Everything that can change a number or react to an event: the layer, the miner, permanent upgrades, gear and sets.
    let list = null, listFor = -1;
    function sources() {
      if (list && listFor === s.layer) return list;
      const tun = tunnel(); list = [[def(), 1], ...(tun ? [[tun, 1]] : []), [miner, 1], ...s.perks.map(p => [MT.PERKS.find(q => q.id === p.id) || {}, p.n]),
        ...Object.keys(s.gear).filter(id => s.gear[id] && GEARBY[id]).map(id => [GEARBY[id], s.gear[id]]), ...sets().map(x => [x, 1])];
      listFor = s.layer; return list;
    }
    const BASE = { drain: 1, cap: 110, pocket: 12, oreGain: 1, price: 1, layerAir: 35, flagPay: 1, offers: 4, luck: 0, layTime: 3.4, bugEvery: 1, swatDamage: 1, swatOre: 0, lamp: 2 };
    function stat(k) {
      let v = k === 'blast' ? 16 + s.layer : BASE[k];
      for (const [x, n] of sources()) if (x.mod && x.mod[k]) v = x.mod[k](v, n, G);
      return v;
    }
    // One optional side job per layer. It pays the moment it is done, and nothing is lost by ignoring it.
    function work(k, a) {
      const j = s.job, d = j && JOBL.find(x => x.id === j.id); if (!d || j.done || j.failed || !d.on[k]) return;
      d.on[k](G, a, j); if (j.failed || j.n < d.goal) return;
      j.done = true; s.jobs = (s.jobs || 0) + 1; const w = d.reward, got = [];
      if (w.ore) { gain(w.ore); got.push('+' + w.ore + ' ore'); }
      if (w.air) { breathe(w.air); got.push('+' + w.air + ' air'); }
      emit('job', { r: s.miner.r, c: s.miner.c, text: d.text }); say('Job done', got.length ? got.join(' and ') : 'You earned new gear.');
      if (w.gear) give(rollGear(w.gear));
    }
    function newJob() {
      const pool = JOBL.filter(d => s.layer >= d.min && (!s.job || d.id !== s.job.id) && (!d.can || d.can(G)));
      s.job = pool.length ? { id: pick(s, pool).id, n: 0, failed: false } : null;
    }
    const jobInfo = () => { const d = s.job && JOBL.find(x => x.id === s.job.id); return d ? { ...s.job, text: d.text, goal: d.goal, reward: d.reward } : null; };
    function hook(k, a) {
      if (k !== 'layer' && k !== 'dying') work(k, a);
      if (deep > 5 && k !== 'dying') return false; // gear that sets off other gear stops after a few links
      deep++; let hit = false;
      for (const [x, n] of [...sources()]) if (x.on && x.on[k]) { hit = x.on[k](G, a, n) === true || hit; if (hit && k === 'dying') break; }
      deep--; return hit;
    }
    function changed() {
      list = null; s.cap = Math.max(20, Math.round(stat('cap'))); s.air = Math.min(s.air, s.cap); g.lamp = Math.round(stat('lamp'));
      s.v.sets = s.v.sets || []; for (const x of sets()) if (!s.v.sets.includes(x.id)) { s.v.sets.push(x.id); emit('setbonus', { r: s.miner.r, c: s.miner.c }); say(x.name, x.text); }
    }
    const say = (title, text) => emit('say', { title, text });
    const pop = (r, c, text, color) => emit('pop', { r, c, text, color });
    const breathe = n => { s.air = Math.min(s.cap, s.air + n); };
    const gain = (n, r = s.miner.r, c = s.miner.c) => { n = Math.max(0, Math.round(n)); if (!n) return; s.ore += n; s.oreAll += n; emit('ore', { r, c, n }); };
    function hurt(n, cause) { if (s.phase !== 'dig') return; s.air -= n; s.cause = cause || 'your air ran out'; if (s.air <= 0) out(); }
    function out() {
      if (hook('dying')) { s.air = Math.max(1, s.air); changed(); emit('revive', {}); return; }
      s.air = 0; s.phase = 'over'; emit('over', {});
    }

    function openOne(t) {
      if (t.open || t.solid) return;
      t.open = true; t.flag = false; t.tip = false; t.fresh = 0; t.hard = 0;
      if (!t.beam) s.depth = Math.max(s.depth, t.r);
      const id = t.loot; t.loot = null; t.was = id;
      hook('open', t);
      if (id) { if (id !== 'air') emit('gift', { r: t.r, c: t.c, id }); TILES[id].open(G, t); if (id !== 'ore' && id !== 'air') emit('loot', { r: t.r, c: t.c, id }); hook('loot', t); }
    }
    const lowest = () => { for (let i = g.t.length - 1; i > 0; i--) if (g.t[i].open) return g.t[i].r; return 0; };
    // Zeros open their neighbours. Also run after a mine disappears, since that can turn a number into a zero.
    function settle() {
      const q = g.t.slice(Math.max(0, lowest() - 60) * W).filter(t => t.open && count(g, t) === 0);
      while (q.length) {
        const t = q.pop();
        for (const n of near(g, t.r, t.c)) if (!n.open && !n.flag && !n.mine && !n.solid) { openOne(n); if (count(g, n) === 0) q.push(n); }
      }
    }
    // Picking a door seals the other tunnel, so it is a real choice. Nothing already dug is ever closed.
    function choose(t) {
      const f = (g.layers.find(l => l.fork && l.fork.top - 2 <= t.r && t.r < l.fork.end) || {}).fork, side = t.side; if (!f || f.chosen >= 0) return false;
      f.chosen = side; s.in = { id: f.ids[side], end: f.end }; list = null;
      for (const q of g.t.slice((f.top - 2) * W, f.end * W)) {
        if (q.side == null) continue;
        if (q.side === side) { if (q.solid !== 'vein') q.solid = null; }
        else { q.solid = 'wall'; q.sealed = true; q.mine = false; q.loot = null; q.flag = false; q.vein = null; }
      }
      const q = tunnel(); emit('enter', { r: t.r, c: t.c, id: q.id }); say(q.name, q.text); changed(); if (q.start) q.start(G);
      for (const q of g.t.slice((f.top - 2) * W, f.top * W)) if (q.side === side) openOne(q);
      return true;
    }
    function leave() {
      const q = tunnel(); s.in = null; list = null; changed(); emit('out', { r: s.miner.r, c: s.miner.c, id: q.id }); if (q.end) q.end(G);
    }
    const veinAt = t => ({ pay: VEIN.pay[Math.min(t.vein, 7)] + Math.floor(s.layer / 3), risk: VEIN.risk[Math.min(t.vein, 7)] });
    function hitVein(t) {
      const v = veinAt(t); s.idle = false; s.stuck = 0; emit('dig', { r: t.r, c: t.c });
      if (rnd(s) < v.risk) { t.solid = 'wall'; t.sealed = true; t.vein = null; const n = 12 + s.layer; emit('cave', { r: t.r, c: t.c, n }); hurt(n, 'the roof came down on you'); return true; }
      t.vein++; gain(v.pay, t.r, t.c); emit('vein', { r: t.r, c: t.c }); return true;
    }
    function after() {
      dirty = false; settle(); s.stuck = 0;
      if (s.in && s.phase === 'dig' && g.t.slice(s.in.end * W, (s.in.end + 1) * W).some(t => t.open)) { leave(); settle(); }
      // Break through to the next timbered row and the dig simply carries on into the next layer.
      while (s.phase === 'dig') {
        const n = g.layers[s.layer + 1].start;
        if (!g.t.slice((n - 1) * W, (n + 1) * W).some(t => t.open)) break;
        arrive(n);
      }
    }
    function arrive(n) {
      const fl = g.t.slice(s.paid * W, n * W).filter(t => t.flag), good = fl.filter(t => t.mine).length, bad = fl.length - good;
      const pay = Math.max(0, Math.round(good * stat('flagPay')) - bad * 2), air = Math.round(stat('layerAir'));
      s.ore += pay; s.oreAll += pay; s.paid = n; s.flagsRight += good;
      work('layer', { good, bad, pay });
      breathe(air); s.layer++; addLayer(s); list = null; emit('arrive', { r: n, c: 4, good, bad, pay, air }); begin(n, { good, bad, pay }); settle();
    }
    function begin(row, info) {
      s.laid = 0; s.nextBug = def().every * .7; s.stuck = 0; changed(); stock();
      for (let c = 0; c < W; c++) openOne(g.t[row * W + c]);
      if (here().fork) emit('fork', { r: row, c: 4 });
      hook('layer', info || { good: 0, bad: 0, pay: 0 });
      newJob();
      if (def().boss) spawn(def().boss, row);
    }
    function detonate(t) {
      if (!t.mine || t.open || t.solid) return;
      t.mine = false; t.boom = true; openOne(t); s.hits++;
      if (hook('blast', t)) { emit('dud', { r: t.r, c: t.c }); return; }
      const n = Math.max(1, Math.round(stat('blast')));
      emit('boom', { r: t.r, c: t.c, n }); hurt(n, 'a mine took the last of your air');
    }
    function clear(t) { if (!t || t.open || t.solid) return; t.mine = false; t.flag = false; openOne(t); dirty = true; }
    function unMine(t) { if (t && t.mine) { t.mine = false; dirty = true; s.stuck = 0; } }

    function dig(r, c) {
      const t = at(g, r, c);
      if (s.phase !== 'dig' || !t) return false;
      if (t.open) return chord(t);
      if ((t.solid === 'gate' || t.solid === 'vein') && near(g, r, c).some(q => q.open)) {
        if (t.solid === 'vein') return hitVein(t);
        s.idle = false; if (choose(t)) { s.miner = { r, c }; after(); return true; }
      }
      if (t.flag || !reach(g, t)) { emit('no', { r, c }); return false; }
      for (const b of s.bugs) if (b.lay && b.lay.r === r && b.lay.c === c) { b.lay = null; b.wait = 3; }
      s.idle = false; s.miner = { r, c }; emit('dig', { r, c });
      if (t.hard > 0 && !t.mine) { t.hard--; t.cracked = true; emit('crack', { r, c }); return true; }
      if (t.mine) detonate(t); else openOne(t);
      hook('dig', t); after(); return true;
    }
    function chord(t) {
      const ns = near(g, t.r, t.c), n = count(g, t), shut = ns.filter(q => !q.open && !q.flag && !q.solid);
      s.miner = { r: t.r, c: t.c };
      if (!n || !shut.length || ns.filter(q => q.flag).length !== n) return false;
      s.idle = false; emit('dig', { r: t.r, c: t.c });
      for (const q of shut) if (s.phase === 'dig' && !q.open && !q.flag) { if (q.mine) detonate(q); else openOne(q); hook('dig', q); }
      after(); return true;
    }
    function flag(r, c) {
      const t = at(g, r, c);
      if (s.phase !== 'dig' || !t || t.open || t.solid) return false;
      t.flag = !t.flag; if (!t.flag) dirty = true; emit('flag', { r, c, on: t.flag }); hook('flag', t); return true;
    }
    function kill(b) {
      if (!s.bugs.includes(b)) return;
      const d = BUGS[b.kind]; s.bugs = s.bugs.filter(q => q !== b); s.swats++;
      gain((b.ore ?? d.ore) + stat('swatOre'), b.r, b.c); emit('kill', { r: b.r, c: b.c, kind: b.kind });
      if (d.boss) { s.bosses++; const id = rollGear('rare'); say(d.name + ' beaten', 'It was guarding a relic. You take it.'); give(id); }
      hook('kill', b); changed(); // some gear grows with kills
    }
    function swat(id) {
      const b = s.bugs.find(b => b.id === id);
      if (s.phase !== 'dig' || !b) return false;
      s.miner = { r: b.r, c: b.c };
      if (b.shut) { emit('clang', { r: b.r, c: b.c }); return true; }
      b.hp -= stat('swatDamage'); b.lay = null; b.chew = null; b.fuse = null; b.wait = Math.max(1, b.wait);
      emit('swat', { r: b.r, c: b.c, dead: b.hp <= 0, boss: BUGS[b.kind].boss });
      if (b.hp <= 0) kill(b);
      hook('swat', b); if (dirty) after(); return true;
    }
    function use(id, r, c) {
      const x = GEARBY[id]; if (s.phase !== 'dig' || !s.tools[id] || !x || !x.use) return false;
      const t = r == null ? null : at(g, r, c); if (x.aim && !t) return false; if (t && t.solid) { emit('no', { r, c }); return false; }
      s.idle = false;
      if (!x.use(G, t)) { if (t) emit('no', { r, c }); return false; }
      s.tools[id]--; if (t && t.open) s.miner = { r, c };
      hook('tool', id); after(); return true;
    }
    // Nobody is ever forced to guess: with nothing provable near the bottom, the canary marks a safe tile for free.
    function point() {
      const low = lowest(), known = prove(g, low - 30).safe;
      const all = g.t.slice(Math.max(0, low - 60) * W).filter(t => reach(g, t) && !t.tip).sort((a, b) => b.r - a.r);
      // Only look near the bottom. If mines wall off the whole tunnel there, the last one is made safe instead.
      const deep = all.filter(t => t.r >= low - 4), front = deep.length ? deep : all;
      let t = front.find(t => !t.mine && !t.flag && !known.has(t.r * W + t.c)) || front.find(t => !t.mine);
      if (!t) { t = front[0]; if (!t) return false; t.mine = false; dirty = true; }
      t.flag = false; t.tip = true; emit('tip', { r: t.r, c: t.c }); return true;
    }
    function hasMove() {
      const f = here().fork; if (f && f.chosen < 0) return true; // the doors are always a move
      const low = lowest(), { safe } = prove(g, low - 30);
      return g.t.slice(Math.max(0, low - 4) * W).some(t => safe.has(t.r * W + t.c) && reach(g, t));
    }

    // ---- gear
    const free = x => x.tool || (own(x.id) < (x.max || 1) && !(x.id === 'reserve' && s.used));
    function rollGear(rarity) {
      const luck = stat('luck') + Math.min(.3, s.layer * .03);
      const want = rarity || (z => z < .02 + luck * .12 ? 'legendary' : z < .12 + luck * .4 ? 'rare' : z < .42 + luck * .4 ? 'uncommon' : 'common')(rnd(s));
      const pool = GEAR.filter(x => x.rarity === want && free(x));
      if (pool.length) return pick(s, pool).id;
      return want === 'cursed' ? rollGear('rare') : 'canary';
    }
    function own1(id) { const x = GEARBY[id]; if (x.tool) s.tools[id] = (s.tools[id] || 0) + (x.uses || 1); else s.gear[id] = Math.min(x.max || 1, own(id) + 1); s.relicsFound += x.tool ? 0 : 1; changed(); hook('got', id); }
    function give(id) { if (!GEARBY[id]) return; own1(id); emit('relic', { r: s.miner.r, c: s.miner.c, id }); }
    function stock() {
      const keep = s.offers.filter(o => o.free && !o.sold), n = Math.max(1, Math.round(stat('offers'))), o = [];
      for (let i = 0; i < 60 && o.length < n; i++) { const id = rollGear(); if (!o.some(q => q.id === id)) o.push({ id, sold: false }); }
      s.offers = [{ id: 'air', sold: false }, ...o, ...keep];
    }
    const item = id => id === 'air' ? BOTTLE : GEARBY[id];
    const price = (id, isFree) => { if (isFree) return 0; const x = item(id); return Math.max(1, Math.round((x.cost * (1 + (x.tool ? 0 : own(id) * .4) + s.layer * .12)) * stat('price'))); };
    function buy(k) {
      const o = s.offers[k];
      if (s.phase !== 'dig' || !o || o.sold || s.ore < price(o.id, o.free) || (o.id !== 'air' && !free(GEARBY[o.id]))) return false;
      s.ore -= price(o.id, o.free); o.sold = true;
      if (o.id === 'air') { breathe(30); hook('buy', 'air'); } else { own1(o.id); hook('buy', o.id); }
      emit('buy', { r: s.miner.r, c: s.miner.c }); return true;
    }
    function reroll() { if (s.phase !== 'dig' || s.ore < 3) return false; s.ore -= 3; const a = s.offers[0]; stock(); s.offers[0] = a; return true; }
    function start() { if (s.phase !== 'ready') return; s.phase = 'dig'; s.idle = true; begin(0); emit('layer', {}); after(); }

    // ---- bugs: what each kind does lives in bugs.js, what they may do to the rock lives here
    const plain = t => !t.open && !t.solid && !t.mine && !t.flag && !t.loot && !t.tip && !t.beam && near(g, t.r, t.c).every(q => !q.open || count(g, q) < 5);
    const canLay = b => s.laid >= 5 + s.layer ? [] : near(g, b.r, b.c).filter(t => plain(t) && t.r >= lowest() - 5 && !s.bugs.some(o => o !== b && o.lay && o.lay.r === t.r && o.lay.c === t.c));
    function setMine(t) { if (!t || !plain(t) || s.laid >= 5 + s.layer) return false; t.mine = true; s.laid++; s.stuck = 0; hook('laid', t); return true; }
    function spawn(kind, row) {
      const d = BUGS[kind], low = lowest(), mid = row ?? low, open = g.t.slice(Math.max(0, mid - 6) * W, (mid + 7) * W).filter(t => t.open && !s.bugs.some(b => b.r === t.r && b.c === t.c));
      if (!open.length) return;
      const far = open.filter(t => Math.abs(t.r - s.miner.r) + Math.abs(t.c - s.miner.c) > 2 && (row == null || Math.abs(t.r - row) < 3)), t = pick(s, far.length ? far : open);
      const b = { id: s.bugId++, kind, r: t.r, c: t.c, pr: t.r, pc: t.c, hp: d.hp, max: d.hp, wait: 1.2, lay: null, left: 0, full: 1, laid: 0 };
      s.bugs.push(b); emit('bug', { r: b.r, c: b.c, kind }); return b;
    }
    function newKind() {
      const k = def().kinds || { layer: 1 }; let z = rnd(s) * Object.values(k).reduce((a, b) => a + b, 0);
      for (const id in k) if ((z -= k[id]) < 0) return id;
      return 'layer';
    }

    function tick(dt) {
      if (s.phase !== 'dig' || s.idle) return; // the clock waits for the first dig
      s.time += dt;
      if (s.v.spring > 0) { s.v.spring -= dt; breathe(2 * dt); }
      if (s.v.freeze > 0) s.v.freeze -= dt;
      else hurt((def().drain || 1) * stat('drain') * GROW(s.layer) * dt, 'your air ran out');
      if (s.phase !== 'dig') return;
      for (const t of g.t.slice(Math.max(0, lowest() - 20) * W)) if (t.fresh > 0) t.fresh = Math.max(0, t.fresh - dt);
      if (s.quiet > 0) s.quiet -= dt;
      else if (def().bugs) {
        s.nextBug -= dt;
        if (s.nextBug <= 0) { s.nextBug = def().every * stat('bugEvery'); if (s.bugs.length < def().bugs + here().lap) spawn(newKind()); }
      }
      if (s.v.dim) s.v.dim = 0; // every living moth sets this again below
      for (const b of [...s.bugs]) if (s.phase === 'dig' && s.bugs.includes(b)) BUGS[b.kind].act(G, b, dt);
      if (ev.some(e => e.t === 'chewed')) dirty = true;
      if (s.phase === 'dig') hook('tick', dt);
      if (dirty && s.phase === 'dig') after();
      // Checked once per change, a moment after it, so the canary arrives as help and not as a spoiler.
      if (s.phase === 'dig' && s.stuck >= 0) { s.stuck += dt; if (s.stuck > 1) { if (!hasMove()) point(); s.stuck = -1; } }
    }
    Object.assign(G, { job: jobInfo, tunnel, veinAt, start, dig, flag, swat, use, buy, reroll, tick, item, price, own, def, stat, emit, say, pop, breathe, hurt, gain, clear, settle, detonate, setMine, unMine, spawn, kill, canLay, give, rollGear, sets, miner,
      tip: point, low: lowest, rnd: () => rnd(s), pick: a => pick(s, a), at: (r, c) => at(g, r, c), near: t => near(g, t.r, t.c), count: t => count(g, t), reach: t => reach(g, t),
      events() { const e = ev; ev = []; return e; } });
    changed(); return G;
  }
  return { W, TUNNELS: TUN, LAYERS, TILES, GEAR, BUGS, create, wrap, prove, count, near, reach, seen, at };
})();
if (typeof module !== 'undefined') module.exports = DeepDig;
