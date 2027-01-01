// Cave bugs. Each act(G, b, dt) owns the whole behaviour of its bug. No DOM, all state on b is JSON safe.
const BUGDATA = (() => {
  const W = 9, REACH = 6;
  const dist = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
  const taken = (G, t, b) => G.s.bugs.some(o => o !== b && o.r === t.r && o.c === t.c);
  // Every tile in the rows close to the bottom of the tunnel.
  function zone(G, test) {
    const low = G.low(), o = [];
    for (let r = Math.max(0, low - REACH); r <= low + 1; r++) for (let c = 0; c < W; c++) { const t = G.at(r, c); if (t && test(t)) o.push(t); }
    return o;
  }
  const nearest = (b, a) => a.reduce((m, t) => !m || dist(b, t) < dist(b, m) ? t : m, null);
  function move(b, t) { b.pr = b.r; b.pc = b.c; b.r = t.r; b.c = t.c; }
  function leave(G, b) { G.s.bugs = G.s.bugs.filter(q => q !== b); G.emit('gone', { r: b.r, c: b.c, kind: b.kind }); }
  function blink(G, b, far) {
    const o = zone(G, t => t.open && !taken(G, t, b) && dist(t, b) >= (far || 0) && dist(t, G.s.miner) > 1);
    const a = o.length ? o : zone(G, t => t.open && !taken(G, t, b) && dist(t, b) > 0);
    if (!a.length) return false;
    const from = { r: b.r, c: b.c }; move(b, G.pick(a)); b.lay = b.chew = b.fuse = null;
    G.emit('blink', { r: b.r, c: b.c, fr: from.r, fc: from.c, kind: b.kind }); return true;
  }
  // Runs first in every act. A bug left far behind digs its way back to the bottom.
  function wake(G, b, dt) {
    b.age = (b.age || 0) + dt;
    if (b.r < G.low() - 7) { blink(G, b); b.wait = .6; }
    if (!b.lay) b.wait = Math.max(0, b.wait - dt);
  }
  // speed is seconds per step. prefer is a tile to head for, or a function that scores a tile (lowest wins).
  function walk(G, b, speed, prefer) {
    if (b.wait > 0) return false;
    b.wait = speed;
    const low = G.low(), ok = G.near({ r: b.r, c: b.c }).filter(t => t.open && !taken(G, t, b));
    let go = ok.filter(t => t.r >= low - REACH);
    if (!go.length) go = ok.filter(t => t.r >= b.r);
    if (!go.length) return false;
    const down = go.filter(t => t.r > b.r);
    if (b.r < low - 3 && down.length && typeof prefer !== 'function') go = down;
    else if (prefer && G.rnd() > .15) {
      const f = typeof prefer === 'function' ? prefer : t => dist(t, prefer) * 10 + Math.abs(t.r - prefer.r) + Math.abs(t.c - prefer.c);
      const best = Math.min(...go.map(f)); go = go.filter(t => f(t) === best);
    }
    move(b, G.pick(go)); return true;
  }
  // Returns 'busy' while shaking a tile, 'laid' or 'miss' when that ends, '' when the bug is free to walk.
  function layCycle(G, b, dt, rate, chance) {
    if (b.lay) {
      b.left -= dt; if (b.left > 0) return 'busy';
      const t = G.at(b.lay.r, b.lay.c); b.lay = null; b.left = 0; b.wait = 2.5 * (rate || 1);
      if (!t || t.open || t.flag || t.tip || t.mine || t.loot || !G.setMine(t)) return 'miss';
      t.fresh = 4; b.laid = (b.laid || 0) + 1; G.emit('laid', { r: t.r, c: t.c }); return 'laid';
    }
    if (b.wait > 0) return '';
    const sp = G.canLay(b) || [];
    if (!sp.length || G.rnd() >= (chance || .45)) return '';
    const t = G.pick(sp); b.lay = { r: t.r, c: t.c }; b.full = b.left = G.stat('layTime') * (rate || 1);
    G.emit('laying', { r: t.r, c: t.c }); return 'busy';
  }
  function layer(G, b, dt, speed, rate) {
    wake(G, b, dt);
    const x = layCycle(G, b, dt, rate);
    if (x === 'laid' && b.laid >= 3) return leave(G, b);
    if (!x) walk(G, b, speed);
  }
  // Shared by the two bugs that eat a tile: head for food, then chew it with a visible countdown.
  function feast(G, b, dt, secs, speed, food, bite) {
    if (b.chew) {
      const t = G.at(b.chew.r, b.chew.c);
      if (!t || !food(t) || dist(t, b) > 1) { b.chew = null; b.wait = 1; return; }
      b.chew.left -= dt; if (b.chew.left > 0) return;
      b.chew = null; b.wait = 1.8; b.ate = (b.ate || 0) + 1; bite(t); G.s.stuck = 0; // the core looks again for a provable move
      if (b.ate >= 3) leave(G, b);
      return;
    }
    if (b.wait > 0) return;
    const t = G.near({ r: b.r, c: b.c }).find(food);
    if (t) { b.chew = { r: t.r, c: t.c, left: secs, full: secs }; G.emit('chewing', { r: t.r, c: t.c, kind: b.kind }); return; }
    if (b.age > 26) return leave(G, b);
    walk(G, b, speed, nearest(b, zone(G, q => food(q) && G.reach(q))));
  }
  const hurtNow = b => { const was = b.seen == null ? b.max || b.hp : b.seen; b.seen = b.hp; return b.hp < was; };

  return {
    layer: { name: 'Cave bug', note: 'Shakes a tile, then leaves a mine in it. Swat it or dig the tile first.', hp: 1, ore: 1, boss: false,
      act(G, b, dt) { layer(G, b, dt, .55, 1); } },

    chewer: { name: 'Flag chewer', note: 'Eats your flags. The mine under the flag stays.', hp: 1, ore: 2, boss: false,
      act(G, b, dt) {
        wake(G, b, dt);
        feast(G, b, dt, 2, .5, t => t.flag && !t.open, t => { t.flag = false; G.emit('chewed', { r: t.r, c: t.c }); });
      } },

    leech: { name: 'Air leech', note: 'Follows you and drinks your air while it is beside you.', hp: 1, ore: 2, boss: false,
      act(G, b, dt) {
        wake(G, b, dt);
        const m = G.s.miner, v = G.s.v; b.on = dist(b, m) <= 1;
        if (b.on) {
          // Paid in one second sips. Only one leech can drink in any second, and each one leaves when full.
          b.sip = (b.sip || 0) + dt;
          if (b.sip >= 1) {
            b.sip -= 1;
            if (v.leechAt == null || G.s.time - v.leechAt >= .95 || G.s.time < v.leechAt) {
              v.leechAt = G.s.time; b.drunk = (b.drunk || 0) + 1.5; G.emit('sip', { r: b.r, c: b.c });
              G.hurt(1.5, 'a leech drank the last of your air');
            }
          }
          if ((b.drunk || 0) >= 15) leave(G, b);
          return;
        }
        b.sip = 0;
        if (b.age > 40) return leave(G, b);
        walk(G, b, .7, m);
      } },

    glutton: { name: 'Glutton', note: 'Sniffs out hidden ore and eats it. Swat it to get double back.', hp: 2, ore: 2, boss: false,
      act(G, b, dt) {
        wake(G, b, dt); if (b.ore == null) b.ore = 2;
        if (hurtNow(b)) b.chew = null;
        feast(G, b, dt, 3, .65, t => !t.open && t.loot === 'ore', t => {
          t.loot = null; b.ore += 2 * Math.max(1, Math.round(G.stat('oreGain') || 1)); G.emit('ate', { r: t.r, c: t.c });
        });
      } },

    armor: { name: 'Plated bug', note: 'Takes two swats and lays mines faster.', hp: 2, ore: 3, boss: false,
      act(G, b, dt) { layer(G, b, dt, .6, .65); } },

    moth: { name: 'Dust moth', note: 'Dims your lamp while it flies. It never lays mines.', hp: 1, ore: 2, boss: false,
      act(G, b, dt) {
        wake(G, b, dt); G.s.v.dim = 1;
        if (b.age > 16) { leave(G, b); if (!G.s.bugs.some(o => o.kind === 'moth')) G.s.v.dim = 0; return; }
        walk(G, b, .16 + G.rnd() * .22);
      } },

    bomber: { name: 'Bomber', note: 'Swells up and blasts one tile open. Stand back or swat it early.', hp: 1, ore: 4, boss: false,
      act(G, b, dt) {
        wake(G, b, dt);
        const wall = () => G.near({ r: b.r, c: b.c }).filter(t => !t.open && !t.flag);
        if (b.fuse) {
          b.fuse.left -= dt; if (b.fuse.left > 0) return;
          let t = G.at(b.fuse.r, b.fuse.c); if (!t || t.open || t.flag) t = G.pick(wall());
          const close = dist(b, G.s.miner) <= 1;
          G.s.bugs = G.s.bugs.filter(q => q !== b); G.emit('bomb', { r: b.r, c: b.c, tr: t ? t.r : b.r, tc: t ? t.c : b.c });
          if (t) { G.clear(t); G.settle(); }
          if (close) G.hurt(10, 'a bomber went off beside you');
          return;
        }
        if (b.wait > 0) return;
        const w = b.age > 4 ? wall() : [];
        if (w.length) { const t = G.pick(w); b.fuse = { r: t.r, c: t.c, left: 3, full: 3 }; G.emit('fuse', { r: b.r, c: b.c }); return; }
        if (b.age > 30) return leave(G, b);
        walk(G, b, .5);
      } },

    golden: { name: 'Golden beetle', note: 'Runs from you and leaves after 9 seconds. Worth 12 ore.', hp: 1, ore: 12, boss: false,
      act(G, b, dt) {
        wake(G, b, dt); b.life = Math.max(0, 9 - b.age);
        if (!b.life) return leave(G, b);
        const m = G.s.miner; walk(G, b, .34, t => -(Math.abs(t.r - m.r) + Math.abs(t.c - m.c)));
      } },

    queen: { name: 'Bug queen', note: 'Lays mines and calls more bugs until you swat her five times.', hp: 5, ore: 25, boss: true,
      act(G, b, dt) {
        wake(G, b, dt);
        b.brood = (b.brood == null ? 7 : b.brood) - dt;
        if (b.brood <= 0) {
          b.brood = 7;
          if (!(G.s.quiet > 0) && G.s.bugs.filter(o => o !== b).length < 3) { G.emit('brood', { r: b.r, c: b.c }); G.spawn('layer'); }
        }
        if (!layCycle(G, b, dt, 1)) walk(G, b, .7);
      } },

    shellback: { name: 'Shellback', note: 'Its shell stops every swat. It opens up just after it lays.', hp: 6, ore: 30, boss: true,
      act(G, b, dt) {
        wake(G, b, dt);
        if (b.open > 0) { b.open -= dt; b.shut = false; if (b.open <= 0) { b.open = 0; b.shut = true; b.idle = 0; b.wait = .5; G.emit('shell', { r: b.r, c: b.c, shut: true }); } return; }
        b.shut = true;
        const was = b.busy, x = layCycle(G, b, dt, .9, .6); b.busy = x === 'busy';
        b.idle = b.busy ? 0 : (b.idle || 0) + dt;
        // Also opens when you dig out the tile it was working on, or when it has had nowhere to lay for a while.
        if (x === 'laid' || x === 'miss' || was && !b.busy || b.idle > 6) {
          b.open = 2.5; b.idle = 0; b.busy = false; b.shut = false; G.emit('shell', { r: b.r, c: b.c, shut: false }); return;
        }
        if (!x) walk(G, b, .8);
      } },

    lanternmoth: { name: 'Lantern moth', note: 'Blinks away when hit and sheds smaller moths.', hp: 7, ore: 40, boss: true,
      act(G, b, dt) {
        wake(G, b, dt);
        if (hurtNow(b)) {
          blink(G, b, 3); b.wait = 1;
          b.shed = b.shed || 0;
          const due = [5, 3, 1].filter(n => b.hp <= n).length;
          while (b.shed < due) { b.shed++; if (G.s.bugs.length < 5) G.spawn('moth'); }
          return;
        }
        if (!layCycle(G, b, dt, 1.1, .3)) walk(G, b, .4);
      } },
  };
})();
if (typeof module !== 'undefined') module.exports = BUGDATA;
