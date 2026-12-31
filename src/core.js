// Deep Dig rules. No DOM in here, so the same file runs in the page and in node tests.
const DeepDig = (() => {
  const W = 9;
  const STRATA = [
    { id:'topsoil', name:'Topsoil', note:'Soft ground and no bugs yet.', mines:0.195, ore:.07, air:.022, bugs:0, every:99, drain:1 },
    { id:'clay', name:'Red clay', note:'Cave bugs live here. Swat them before they lay.', mines:0.210, ore:.08, air:.022, bugs:1, every:9, drain:1 },
    { id:'gas', name:'Gas seam', note:'Air burns 35% faster, but there are far more air pockets.', mines:0.210, ore:.07, air:.05, bugs:1, every:10, drain:1.35 },
    { id:'crystal', name:'Crystal vein', note:'Twice the ore, and more mines around it.', mines:0.240, ore:.15, air:.022, bugs:2, every:10, drain:1 },
    { id:'warren', name:'Bug warren', note:'The queen nests here. Three swats and she drops 15 ore.', mines:0.210, ore:.08, air:.03, bugs:3, every:6, drain:1, queen:true },
    { id:'black', name:'Blackstone', note:'Too dark to see ore or air until your tunnel is close.', mines:0.230, ore:.11, air:.04, bugs:2, every:8, drain:1, dark:true },
  ];
  // kind: gear works by itself, tool is used from the belt
  const GEAR = [
    { id:'tank', name:'Bigger tank', text:'Hold 20 more air, and fill it now.', cost:12, max:4 },
    { id:'filter', name:'Air filter', text:'Air runs out 10% slower.', cost:14, max:4 },
    { id:'suit', name:'Padded suit', text:'Mines knock out 30% less air.', cost:12, max:2 },
    { id:'fuse', name:'Fuse cutter', text:'The first mine you hit in each new layer does nothing.', cost:18, max:1 },
    { id:'nose', name:'Ore nose', text:'Every ore vein pays 1 more.', cost:14, max:2 },
    { id:'lungs', name:'Deep breaths', text:'Air pockets give 5 more air.', cost:12, max:3 },
    { id:'swatter', name:'Bug jar', text:'Every bug you swat gives 4 air.', cost:10, max:2 },
    { id:'detector', name:'Mine detector', text:'Flags 3 mines for you in each new layer.', cost:14, max:2 },
    { id:'boots', name:'Heavy boots', text:'Bugs take twice as long to lay a mine.', cost:11, max:1 },
    { id:'reserve', name:'Reserve bottle', text:'Run out of air once and wake up with 40.', cost:22, max:1 },
    { id:'dynamite', name:'TNT x2', text:'Clears a 3 by 3 patch, mines and all.', cost:10, tool:'dynamite', n:2 },
    { id:'drill', name:'Drill x2', text:'Bores 4 tiles straight down, through anything.', cost:11, tool:'drill', n:2 },
    { id:'canary', name:'Canary seed x3', text:'The canary points out a safe tile when you ask.', cost:8, tool:'canary', n:3 },
    { id:'spray', name:'Bug spray', text:'Clears every bug and keeps them away for 25 seconds.', cost:7, tool:'spray', n:1 },
  ];
  const BLAST = 16, POCKET = 12, LAYER_AIR = 30;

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
  const reach = (g, t) => !t.open && near(g, t.r, t.c).some(q => q.open);

  // The shaft is one grid that only ever grows. A layer is a run of rows added to the bottom of it, starting
  // with a timbered row that holds no mines.
  function addLayer(s) {
    const g = s.g, i = g.layers.length, kind = i % STRATA.length, def = STRATA[kind], lap = Math.floor(i / STRATA.length);
    const h = 14 + Math.min(i, 13) * 2, dens = Math.min(.27, def.mines + lap * .02), start = g.h;
    g.layers.push({ start, kind, lap }); g.h += h;
    for (let k = 0; k < h; k++) for (let c = 0; c < W; c++) {
      const t = { r: start + k, c, k: kind, beam: !k, mine: false, open: false, flag: false, loot: null, tip: false, fresh: 0, boom: false };
      if (k > 0) {
        const x = rnd(s);
        if (x < def.ore) t.loot = 'ore';
        else if (x < def.ore + def.air) t.loot = 'air';
        else if (rnd(s) < dens && !(k <= 2 && c >= 3 && c <= 5)) t.mine = true;
      }
      g.t.push(t);
    }
  }

  // Ore and air pockets are always safe. In dark rock they only show close to the tunnel.
  function seen(g, t) {
    if (!t.loot || t.open) return false;
    if (!STRATA[t.k].dark) return true;
    for (let y = t.r - 2; y <= t.r + 2; y++) for (let x = t.c - 2; x <= t.c + 2; x++) { const q = at(g, y, x); if (q && q.open) return true; }
    return false;
  }

  // What can a careful player prove from the open numbers? Returns {safe, mines} as Sets of tile indexes.
  function prove(g, from = 0) {
    const id = t => t.r * W + t.c, safe = new Set(), mines = new Set();
    const all = from > 0 ? g.t.slice(from * W) : g.t;
    for (const t of all) if (!t.open && (seen(g, t) || t.tip)) safe.add(id(t));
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

  function create(seed) {
    const s = { rng: seed | 0, W, phase: 'ready', air: 110, cap: 110, ore: 0, oreAll: 0, depth: 0, layer: 0, laid: 0, paid: 0, time: 0,
      gear: {}, tools: { dynamite: 1, drill: 0, canary: 1, spray: 0 }, bugs: [], nextBug: 6, quiet: 0, bugId: 1,
      swats: 0, hits: 0, fuse: false, stuck: 0, offers: [], miner: { r: 0, c: 4 }, cause: '', g: { h: 0, t: [], layers: [] } };
    addLayer(s); addLayer(s);
    return wrap(s);
  }

  function wrap(s) {
    let ev = [];
    const emit = (t, o) => ev.push({ t, ...o });
    const own = id => s.gear[id] || 0;
    const here = () => s.g.layers[s.layer];
    const def = () => STRATA[here().kind];
    const drain = () => def().drain * Math.pow(1.15, s.layer) * Math.pow(.9, own('filter'));
    const blast = () => Math.round((BLAST + s.layer) * Math.pow(.7, own('suit')));
    const breathe = n => { s.air = Math.min(s.cap, s.air + n); };

    function openOne(t) {
      t.open = true; t.flag = false; t.tip = false; t.fresh = 0;
      if (t.r) s.depth = Math.max(s.depth, t.r);
      if (t.loot === 'ore') { const n = 1 + own('nose') + Math.floor(s.layer / 4); s.ore += n; s.oreAll += n; emit('ore', { r: t.r, c: t.c, n }); }
      if (t.loot === 'air') { const n = POCKET + 5 * own('lungs'); breathe(n); emit('air', { r: t.r, c: t.c, n }); }
      t.loot = null;
    }
    // Zeros open their neighbours. Also run after a mine disappears, since that can turn a number into a zero.
    function settle() {
      const q = s.g.t.filter(t => t.open && count(s.g, t) === 0);
      while (q.length) {
        const t = q.pop();
        for (const n of near(s.g, t.r, t.c)) if (!n.open && !n.flag && !n.mine) { openOne(n); if (count(s.g, n) === 0) q.push(n); }
      }
    }
    function after() {
      settle(); s.stuck = 0;
      // Break through to the next timbered row and the dig simply carries on into the next layer.
      while (s.phase === 'dig') {
        const n = s.g.layers[s.layer + 1].start;
        if (!s.g.t.slice((n - 1) * W, (n + 1) * W).some(t => t.open)) break;
        arrive(n);
      }
    }
    function arrive(n) {
      const fl = s.g.t.slice(s.paid * W, n * W).filter(t => t.flag), good = fl.filter(t => t.mine).length, bad = fl.length - good;
      const pay = Math.max(0, good - bad * 2); s.ore += pay; s.oreAll += pay; s.paid = n;
      breathe(LAYER_AIR); s.layer++; addLayer(s); emit('arrive', { r: n, c: 4, good, bad, pay }); begin(n); settle();
    }
    function boom(t) {
      t.mine = false; t.boom = true; openOne(t); s.hits++; 
      if (own('fuse') && s.fuse) { s.fuse = false; emit('dud', { r: t.r, c: t.c }); return; }
      const n = blast(); s.air -= n; s.cause = 'a mine took the last of your air';
      emit('boom', { r: t.r, c: t.c, n });
      if (s.air <= 0) out();
    }
    function out() {
      if (own('reserve')) { s.gear.reserve = 0; s.used = true; s.air = 40; emit('revive', {}); return; }
      s.air = 0; s.phase = 'over'; emit('over', {});
    }
    function hit(t) { if (t.mine) boom(t); else openOne(t); }

    function dig(r, c) {
      const t = at(s.g, r, c);
      if (s.phase !== 'dig' || !t) return false;
      if (t.open) return chord(t);
      if (t.flag || !reach(s.g, t)) { emit('no', { r, c }); return false; }
      for (const b of s.bugs) if (b.lay && b.lay.r === r && b.lay.c === c) { b.lay = null; b.wait = 3; }
      s.idle = false; s.miner = { r, c }; emit('dig', { r, c }); hit(t); after(); return true;
    }
    function chord(t) {
      const ns = near(s.g, t.r, t.c), n = count(s.g, t), shut = ns.filter(q => !q.open && !q.flag);
      if (!n || !shut.length || ns.filter(q => q.flag).length !== n) { s.miner = { r: t.r, c: t.c }; return false; }
      s.miner = { r: t.r, c: t.c }; emit('dig', { r: t.r, c: t.c });
      for (const q of shut) if (s.phase === 'dig') hit(q);
      after(); return true;
    }
    function flag(r, c) {
      const t = at(s.g, r, c);
      if (s.phase !== 'dig' || !t || t.open) return false;
      t.flag = !t.flag; emit('flag', { r, c, on: t.flag }); return true;
    }
    function swat(id) {
      const b = s.bugs.find(b => b.id === id);
      if (s.phase !== 'dig' || !b) return false;
      s.miner = { r: b.r, c: b.c }; b.hp--; b.lay = null; b.wait = 1.6;
      emit('swat', { r: b.r, c: b.c, dead: b.hp <= 0 });
      if (b.hp <= 0) {
        s.bugs = s.bugs.filter(q => q !== b); s.swats++;
        const n = b.kind === 'queen' ? 15 : 1; s.ore += n; s.oreAll += n; emit('ore', { r: b.r, c: b.c, n });
        if (own('swatter')) breathe(4 * own('swatter'));
      }
      return true;
    }
    function use(id, r, c) {
      if (s.phase !== 'dig' || !s.tools[id]) return false;
      if (id === 'dynamite' || id === 'drill') {
        const t = at(s.g, r, c);
        if (!t || !(t.open || reach(s.g, t))) { emit('no', { r, c }); return false; }
        const area = id === 'dynamite' ? [t, ...near(s.g, r, c)] : [0, 1, 2, 3].map(d => at(s.g, r + d, c)).filter(Boolean);
        s.idle = false; s.tools[id]--; emit(id, { r, c });
        s.bugs = s.bugs.filter(b => !area.some(q => q.r === b.r && q.c === b.c) || (s.swats++, false));
        for (const q of area) if (!q.open) { q.mine = false; openOne(q); }
        const last = area.reduce((a, q) => q.r > a.r ? q : a); s.miner = { r: last.r, c }; after(); return true;
      }
      if (id === 'canary') { if (!point()) return false; s.tools.canary--; return true; }
      if (id === 'spray') { s.tools.spray--; s.bugs = []; s.quiet = 25; emit('spray', {}); return true; }
      return false;
    }
    // Nobody is ever forced to guess: with nothing provable near the bottom, the canary marks a safe tile for free.
    const lowest = () => s.g.t.reduce((m, t) => t.open ? Math.max(m, t.r) : m, 0);
    function point() {
      const known = prove(s.g, lowest() - 30).safe;
      const front = s.g.t.filter(t => reach(s.g, t) && !t.tip).sort((a, b) => b.r - a.r);
      let t = front.find(t => !t.mine && !t.flag && !known.has(t.r * W + t.c)) || front.find(t => !t.mine);
      if (!t) { t = front[0]; if (!t) return false; t.mine = false; }
      t.flag = false; t.tip = true; emit('tip', { r: t.r, c: t.c }); return true;
    }
    function hasMove() {
      const { safe } = prove(s.g, lowest() - 30), low = lowest() - 4;
      return s.g.t.some(t => t.r >= low && safe.has(t.r * W + t.c) && reach(s.g, t));
    }

    function stock() {
      const pool = GEAR.filter(x => x.tool || own(x.id) < x.max && !(x.id === 'reserve' && s.used)), gearLeft = pool.some(x => !x.tool), o = [];
      while (o.length < 4) { const x = pick(s, pool); if (!o.some(q => q.id === x.id) && !(gearLeft && o.length === 3 && o.every(q => GEAR.find(z => z.id === q.id).tool) && x.tool)) o.push({ id: x.id, sold: false }); }
      s.offers = [{ id: 'air', sold: false }, ...o];
    }
    const item = id => id === 'air' ? { id, name: 'Air bottle', text: 'Breathe in 30 air right now.', cost: 6 } : GEAR.find(x => x.id === id);
    const price = id => { const x = item(id); return x.cost + (x.max ? own(id) * 6 : 0) + s.layer * (id === 'air' ? 1 : 0); };
    function buy(k) {
      const o = s.offers[k];
      if (s.phase !== 'dig' || !o || o.sold || s.ore < price(o.id)) return false;
      s.ore -= price(o.id); o.sold = true; const x = item(o.id);
      if (o.id === 'air') breathe(30);
      else if (x.tool) s.tools[x.tool] += x.n;
      else { s.gear[o.id] = own(o.id) + 1; if (o.id === 'tank') { s.cap += 20; s.air = s.cap; } }
      emit('buy', {}); return true;
    }
    function reroll() { if (s.phase !== 'dig' || s.ore < 3) return false; s.ore -= 3; const a = s.offers[0]; stock(); s.offers[0] = a; return true; }
    function begin(row) {
      s.fuse = !!own('fuse'); s.laid = 0; s.nextBug = def().every * .7; s.stuck = 0; stock();
      for (let c = 0; c < W; c++) openOne(s.g.t[row * W + c]);
      let k = 3 * own('detector');
      for (const t of s.g.t.slice((row + 2) * W)) if (k && t.mine) { t.flag = true; k--; }
      if (def().queen) spawn('queen', row);
    }
    function start() { if (s.phase !== 'ready') return; s.phase = 'dig'; s.idle = true; begin(0); settle(); emit('layer', {}); }

    // ---- bugs: walk the tunnel, pick a wall tile, shake it for a while, then leave a mine in it
    function spots(b) {
      const low = lowest();
      return near(s.g, b.r, b.c).filter(t => !t.open && !t.mine && !t.flag && !t.loot && !t.tip && t.r >= low - 5
        && near(s.g, t.r, t.c).every(q => !q.open || count(s.g, q) < 5)
        && !s.bugs.some(o => o.lay && o.lay.r === t.r && o.lay.c === t.c));
    }
    function spawn(kind, row) {
      const open = s.g.t.filter(t => t.open && Math.abs(t.r - s.miner.r) + Math.abs(t.c - s.miner.c) > 2 && !s.bugs.some(b => b.r === t.r && b.c === t.c));
      if (!open.length) return;
      const low = lowest(), close = open.filter(t => t.r >= low - 6), t = row != null ? s.g.t[row * W + (s.miner.c < 4 ? 7 : 1)] : pick(s, close.length ? close : open);
      const b = { id: s.bugId++, kind, r: t.r, c: t.c, pr: t.r, pc: t.c, hp: kind === 'queen' ? 3 : 1, wait: 1.2, lay: null, left: 0, laid: 0 };
      s.bugs.push(b); emit('bug', { r: b.r, c: b.c, kind });
    }
    function moveBug(b, dt) {
      if (b.lay) {
        b.left -= dt; if (b.left > 0) return;
        const t = at(s.g, b.lay.r, b.lay.c); b.lay = null; b.wait = 2.5;
        if (t.open || t.flag || t.tip || t.mine) return;
        t.mine = true; t.fresh = 4; b.laid++; s.laid++; s.stuck = 0; emit('laid', { r: t.r, c: t.c });
        if (b.laid >= 3 && b.kind !== 'queen') { s.bugs = s.bugs.filter(q => q !== b); emit('gone', { r: b.r, c: b.c }); }
        return;
      }
      b.wait -= dt; if (b.wait > 0) return;
      const cap = 5 + s.layer, sp = s.laid < cap ? spots(b) : [];
      if (sp.length && rnd(s) < .45) { const t = pick(s, sp); b.lay = { r: t.r, c: t.c }; b.full = b.left = 3.4 * (own('boots') ? 2 : 1); emit('laying', { r: t.r, c: t.c }); return; }
      const go = near(s.g, b.r, b.c).filter(t => t.open && !s.bugs.some(o => o.r === t.r && o.c === t.c));
      const low = lowest(), down = go.filter(t => t.r > b.r && b.r < low - 3), t = go.length && pick(s, down.length ? down : go);
      b.pr = b.r; b.pc = b.c; if (t) { b.r = t.r; b.c = t.c; } b.wait = .55;
    }

    function tick(dt) {
      if (s.phase !== 'dig' || s.idle) return; // the clock waits for the first dig
      s.time += dt; s.air -= drain() * dt;
      for (const t of s.g.t) if (t.fresh > 0) t.fresh = Math.max(0, t.fresh - dt);
      if (s.air <= 0) { s.cause = 'your air ran out'; out(); if (s.phase !== 'dig') return; }
      if (s.quiet > 0) s.quiet -= dt;
      else if (def().bugs) {
        s.nextBug -= dt;
        if (s.nextBug <= 0) { s.nextBug = def().every; if (s.bugs.length < def().bugs + here().lap) spawn('layer'); }
      }
      for (const b of [...s.bugs]) moveBug(b, dt);
      // Checked once per change, a moment after it, so the canary arrives as help and not as a spoiler.
      if (s.stuck >= 0) { s.stuck += dt; if (s.stuck > 1) { if (!hasMove()) point(); s.stuck = -1; } }
    }
    return { s, start, dig, flag, swat, use, buy, reroll, tick, item, price, own, drain, blast, def,
      events() { const e = ev; ev = []; return e; } };
  }
  return { W, STRATA, GEAR, create, wrap, prove, count, near, reach, seen, at };
})();
if (typeof module !== 'undefined') module.exports = DeepDig;
