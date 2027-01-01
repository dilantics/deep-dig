// Gear, tools, cursed finds and set bonuses. No DOM. Scratch state lives in G.s.v.
const GEARDATA = (() => {
  const add = k => (v, n) => v + k * n;
  const mul = k => (v, n) => v * Math.pow(k, n);
  // The part of the shaft that belongs to the layer just entered, below its first two rows.
  const fresh = (G, skip = 2) => { const g = G.s.g, l = g.layers[G.s.layer]; return g.t.filter(t => t.r >= l.start + skip && t.r < ((g.layers[G.s.layer + 1] || {}).start || g.h) && !t.solid); };
  const some = (G, list, k) => { const a = list.slice(), o = []; while (a.length && o.length < k) o.push(a.splice(Math.floor(G.rnd() * a.length), 1)[0]); return o; };
  const flagUp = (G, list) => { let k = 0; for (const t of list) if (t.mine && !t.open && !t.flag && !t.solid) { t.flag = true; k++; } return k; };
  const usable = (G, t) => !!t && (t.open || G.reach(t));
  // Counts up to a target, then returns true and starts again.
  const every = (G, key, target) => { const v = G.s.v; v[key] = (v[key] || 0) + 1; if (v[key] < target) return false; v[key] = 0; return true; };
  // Seconds since this was last called, or a big number the first time.
  const gap = (G, key) => { const v = G.s.v, d = v[key] == null ? 999 : G.s.time - v[key]; v[key] = G.s.time; return d; };
  // How many full steps of rows the tunnel has gone since the last call.
  const rows = (G, key, step) => { const v = G.s.v, low = G.low(); if (v[key] == null) v[key] = low; const k = Math.max(0, Math.floor((low - v[key]) / step)); v[key] += k * step; return k; };
  const blow = (G, area) => {
    for (const b of G.s.bugs.slice()) if (area.some(q => q.r === b.r && q.c === b.c)) G.kill(b);
    for (const q of area) if (!q.open) G.clear(q);
    G.settle(); return true;
  };
  const G1 = (id, name, text, rarity, cost, max, tags, x) => ({ id, name, text, rarity, cost, max, tags, ...x });
  const tool = (id, name, text, rarity, cost, uses, aim, tags, use) => ({ id, name, text, rarity, cost, max: 99, tags, tool: true, uses, aim, use });

  const GEAR = [
    // ---- the original kit
    G1('tank', 'Bigger tank', 'Hold 20 more air, and fill it now.', 'common', 12, 4, ['air'], { mod: { cap: add(20) }, on: { got(G, id) { if (id === 'tank') G.breathe(999); } } }),
    G1('filter', 'Air filter', 'Air runs out 10% slower.', 'common', 14, 4, ['air'], { mod: { drain: mul(.9) } }),
    G1('suit', 'Padded suit', 'Mines knock out 30% less air.', 'common', 12, 2, ['blast'], { mod: { blast: mul(.7) } }),
    G1('fuse', 'Fuse cutter', 'The first mine you hit in each new layer does nothing.', 'uncommon', 18, 1, ['blast'], { on: {
      got(G, id) { if (id === 'fuse') G.s.v.fuse = 1; }, layer(G) { G.s.v.fuse = 1; },
      blast(G) { if (!G.s.v.fuse) return false; G.s.v.fuse = 0; return true; } } }),
    G1('nose', 'Ore nose', 'Every ore vein pays 1 more.', 'common', 14, 2, ['ore'], { mod: { oreGain: add(1) } }),
    G1('lungs', 'Deep breaths', 'Air pockets give 5 more air.', 'common', 12, 3, ['air'], { mod: { pocket: add(5) } }),
    G1('swatter', 'Bug jar', 'Every bug you kill gives 4 air.', 'common', 10, 2, ['bug', 'air'], { on: { kill(G, b, n) { G.breathe(4 * n); } } }),
    G1('detector', 'Mine detector', 'Flags 3 mines for you in each new layer.', 'common', 14, 2, ['flag'], { on: { layer(G, i, n) { flagUp(G, fresh(G).filter(t => t.mine && !t.open && !t.flag).slice(0, 3 * n)); } } }),
    G1('boots', 'Heavy boots', 'Bugs take twice as long to lay a mine.', 'common', 11, 1, ['bug'], { mod: { layTime: mul(2) } }),
    G1('reserve', 'Reserve bottle', 'Run out of air once and wake up with 40.', 'rare', 22, 1, ['air'], { on: { dying(G) { if (!G.own('reserve')) return false; G.s.gear.reserve = 0; G.s.used = true; G.s.air = 40; return true; } } }),

    // ---- common
    G1('pail', 'Lunch pail', 'Each new layer gives 10 more air.', 'common', 9, 3, ['air'], { mod: { layerAir: (v, n, G) => G.own('candle') ? 0 : v + 10 * n } }),
    G1('coupon', 'Company scrip', 'Everything for sale costs 10% less.', 'common', 10, 2, ['ore'], { mod: { price: mul(.9) } }),
    G1('ribbon', 'Red ribbon', 'Each right flag pays 1 more ore when you finish a layer.', 'uncommon', 18, 1, ['flag', 'ore'], { mod: { flagPay: add(1) } }),
    G1('pebble', 'Lucky pebble', 'Better gear turns up more often.', 'common', 8, 3, ['luck'], { mod: { luck: add(.1) } }),
    G1('wick', 'Long wick', 'See air pockets 2 tiles farther in dark rock.', 'common', 7, 2, ['light'], { mod: { lamp: add(2) } }),
    G1('kneepads', 'Knee pads', 'Every 6th dig gives 3 air.', 'common', 10, 2, ['speed', 'air'], { on: { dig(G, t, n) { if (every(G, 'knee', 6)) G.breathe(3 * n); } } }),
    G1('three', 'Rule of three', 'Opening a 3 gives 1 air.', 'common', 9, 2, ['air', 'light'], { on: { open(G, t, n) { if (G.count(t) === 3) G.breathe(n); } } }),
    G1('stomper', 'Steel toecaps', 'Your swats hit 1 harder.', 'common', 9, 2, ['bug'], { mod: { swatDamage: add(1) } }),
    G1('bounty', 'Bug bounty', 'Every bug you kill drops 1 more ore.', 'common', 10, 3, ['bug', 'ore'], { mod: { swatOre: add(1) } }),
    G1('scrap', 'Scrap sack', 'Every mine you hit leaves 4 ore behind.', 'common', 8, 2, ['blast', 'ore'], { on: { blast(G, t, n) { G.gain(4 * n, t.r, t.c); } } }),
    G1('plumb', 'Plumb line', 'Every 10 rows deeper gives 8 air.', 'common', 11, 2, ['speed', 'air'], { on: { tick(G, dt, n) { const k = rows(G, 'plumb', 10); if (k) G.breathe(8 * k * n); } } }),
    G1('chalk', 'Chalk stick', 'The canary marks a safe tile when you enter a layer.', 'common', 8, 1, ['light', 'luck'], { on: { layer(G) { G.tip(); } } }),
    G1('stall', 'Wider stall', 'One more thing for sale each time.', 'common', 9, 2, ['luck'], { mod: { offers: add(1) } }),

    // ---- uncommon
    G1('four', 'Four leaf fossil', 'Opening a 4 gives 2 ore.', 'uncommon', 15, 2, ['luck', 'ore'], { on: { open(G, t, n) { if (G.count(t) === 4) G.gain(2 * n, t.r, t.c); } } }),
    G1('chord', 'Taut wire', 'Opening a tile that touches 2 flagged mines gives 1 ore.', 'uncommon', 18, 1, ['flag', 'ore'], { on: { open(G, t) { if (G.near(t).filter(q => q.flag && q.mine).length >= 2) G.gain(1, t.r, t.c); } } }),
    G1('anthill', 'Wasp banner', 'Every bug you kill flags 1 mine near your deepest row.', 'uncommon', 17, 2, ['bug', 'flag'], { on: { kill(G, b, n) { const low = G.low(); flagUp(G, some(G, G.s.g.t.filter(t => t.mine && !t.open && !t.flag && Math.abs(t.r - low) <= 5), n)); } } }),
    G1('metronome', 'Quick hands', 'Dig within 1.5 seconds of your last dig to gain 1 air.', 'uncommon', 18, 1, ['speed', 'air'], { on: { dig(G, t, n) { if (gap(G, 'metro') <= 1.5) G.breathe(n); } } }),
    G1('streak', 'Hot streak', 'Every 15 digs in a row without hitting a mine gives 5 ore.', 'uncommon', 17, 2, ['speed', 'ore'], { on: { dig(G, t, n) { if (!t.boom && every(G, 'streak', 15)) G.gain(5 * n, t.r, t.c); }, blast(G) { G.s.v.streak = 0; } } }),
    G1('patience', 'Slow breather', 'Air runs out 35% slower once you go 4 seconds without digging.', 'uncommon', 19, 1, ['air', 'light'], { mod: { drain: (v, n, G) => G.s.time - (G.s.v.rest == null ? G.s.time : G.s.v.rest) > 4 ? v * .65 : v }, on: { dig(G) { G.s.v.rest = G.s.time; } } }),
    G1('panic', 'Second lung', 'Below 30 air, it runs out 40% slower.', 'uncommon', 20, 1, ['air'], { mod: { drain: (v, n, G) => G.s.air < 30 ? v * .6 : v } }),
    G1('plate', 'Ore plating', 'Mines take 1 less air per 4 ore you hold, up to 12 less.', 'uncommon', 19, 1, ['ore', 'blast'], { mod: { blast: (v, n, G) => Math.max(0, v - Math.min(12, Math.floor(G.s.ore / 4))) } }),
    G1('crater', 'Crater maker', 'Hitting a mine safely clears the tiles around it.', 'uncommon', 20, 1, ['blast'], { on: { blast(G, t) { for (const q of G.near(t)) if (!q.open) G.clear(q); G.settle(); } } }),
    G1('smoke', 'Powder smoke', 'Hitting a mine keeps new bugs away for 20 seconds.', 'uncommon', 14, 1, ['blast', 'bug'], { on: { blast(G) { G.s.quiet = Math.max(G.s.quiet, 20); } } }),
    G1('bandolier', 'Tool loop', 'Using a tool gives 6 air.', 'uncommon', 15, 2, ['air', 'blast'], { on: { tool(G, id, n) { G.breathe(6 * n); } } }),
    G1('receipt', 'Bartered breath', 'Buying anything gives 8 air.', 'uncommon', 16, 2, ['ore', 'air'], { on: { buy(G, id, n) { G.breathe(8 * n); } } }),
    G1('interest', 'Paymaster', 'Each new layer pays 1 ore per 5 you hold, up to 10.', 'uncommon', 18, 1, ['ore'], { on: { layer(G) { const k = Math.min(10, Math.floor(G.s.ore / 5)); if (k) G.gain(k, G.s.miner.r, G.s.miner.c); } } }),
    G1('surveyor', 'Clean survey', 'Finish a layer with 5 right flags and no wrong ones for 25 air.', 'uncommon', 16, 2, ['flag', 'air'], { on: { layer(G, i, n) { if (i && i.good >= 5 && !i.bad) G.breathe(25 * n); } } }),
    G1('nectar', 'Oily rag', 'Ore veins also give 2 air.', 'uncommon', 17, 2, ['ore', 'air'], { on: { loot(G, t, n) { if (t.was === 'ore') G.breathe(2 * n); } } }),
    G1('dust', 'Gold in the lungs', 'Air pockets also give 2 ore.', 'uncommon', 17, 2, ['air', 'ore'], { on: { loot(G, t, n) { if (t.was === 'air') G.gain(2 * n, t.r, t.c); } } }),
    G1('brush', 'Fossil brush', 'Gems, geodes and fossils each give 5 extra ore.', 'uncommon', 16, 2, ['luck', 'ore'], { on: { loot(G, t, n) { if (['gem', 'geode', 'fossil'].includes(t.was)) G.gain(5 * n, t.r, t.c); } } }),
    G1('eggtimer', 'Spoiled nest', 'When a bug lays a mine, there is a 1 in 2 chance it is flagged.', 'uncommon', 15, 1, ['bug', 'flag'], { on: { laid(G, t) { if (!G.s.v.rust && t.mine && !t.open && G.rnd() < .5) t.flag = true; } } }),
    G1('repellent', 'Garlic string', 'New bugs turn up half as often.', 'uncommon', 15, 1, ['bug'], { mod: { bugEvery: mul(2) } }),
    G1('zero', 'Echo whistle', 'Digging a tile with no mines around it gives 2 air.', 'uncommon', 16, 2, ['light', 'air'], { on: { dig(G, t, n) { if (G.count(t) === 0 && !t.boom) G.breathe(2 * n); } } }),
    G1('birdcage', 'Brass birdcage', 'Every 20th dig, the canary marks a safe tile.', 'uncommon', 18, 1, ['light', 'luck'], { on: { dig(G) { if (every(G, 'cage', 20)) G.tip(); } } }),

    // ---- rare
    G1('five', 'High five', 'Opening a 5 or higher gives 8 ore.', 'rare', 24, 2, ['luck', 'ore'], { on: { open(G, t, n) { if (G.count(t) >= 5) G.gain(8 * n, t.r, t.c); } } }),
    G1('furnace', 'Blast furnace', 'Every third mine you hit gives 40 air instead of hurting.', 'rare', 28, 1, ['blast', 'air'], { on: { blast(G) { if (!every(G, 'furnace', 3)) return false; G.breathe(40); return true; } } }),
    G1('coil', 'Spring heels', 'Every 10 rows deeper stops your air running out for 4 seconds.', 'rare', 28, 1, ['speed', 'air'], { on: { tick(G) { const k = rows(G, 'coil', 10); if (k) G.s.v.freeze = (G.s.v.freeze || 0) + 4 * k; } } }),
    G1('flagship', 'Signal corps', 'Flags every mine in the first 8 rows of each new layer.', 'rare', 32, 1, ['flag', 'light'], { on: { layer(G) { const top = G.s.g.layers[G.s.layer].start; flagUp(G, fresh(G, 0).filter(t => t.r < top + 8)); } } }),
    G1('sapper', 'Sapper gloves', 'Every 12th dig also clears the tiles around it, mines and all.', 'rare', 30, 1, ['blast', 'speed'], { on: { dig(G, t) { if (!every(G, 'sapper', 12)) return; for (const q of G.near(t)) if (!q.open) G.clear(q); G.settle(); } } }),
    G1('trophy', 'Trophy wall', 'Every 5 bugs you kill lets you hold 5 more air, up to 50.', 'rare', 26, 1, ['bug', 'air'], { mod: { cap: (v, n, G) => v + Math.min(50, 5 * Math.floor((G.s.v.trophy || 0) / 5)) }, on: { kill(G) { G.s.v.trophy = (G.s.v.trophy || 0) + 1; } } }),
    G1('miser', 'Heavy pockets', 'Air runs out 1% slower per 2 ore you hold, up to 30%.', 'rare', 30, 1, ['ore', 'air'], { mod: { drain: (v, n, G) => v * (1 - Math.min(30, Math.floor(G.s.ore / 2)) / 100) } }),
    G1('toolbelt', 'Tinker kit', 'Each new layer gives you a random tool.', 'rare', 28, 1, ['luck', 'blast'], { on: { layer(G) { G.give(G.pick(['dynamite', 'drill', 'canary', 'spray'])); } } }),
    G1('honey', 'Honey trap', 'A golden bug turns up in every new layer.', 'rare', 24, 1, ['bug', 'luck'], { on: { layer(G) { G.spawn('golden'); } } }),
    G1('magpie', 'Magpie', 'Every 10th dig also finds the nearest treasure or air within 3.', 'rare', 26, 1, ['luck', 'light'], { on: { dig(G, t) { if (!every(G, 'magpie', 10)) return; const q = nearest(G, t, 3); if (q) { G.clear(q); G.settle(); } } } }),
    G1('lastgasp', 'Last gasp', 'Below 20 air, ore veins also give 10 air.', 'rare', 23, 1, ['air', 'ore'], { on: { loot(G, t) { if (t.was === 'ore' && G.s.air < 20) G.breathe(10); } } }),

    // ---- legendary
    G1('heart', 'Heart of the mountain', 'Mines cost half the air, and each one you hit pays 10 ore.', 'legendary', 48, 1, ['blast', 'ore'], { mod: { blast: mul(.5) }, on: { blast(G, t) { G.gain(10, t.r, t.c); } } }),
    G1('phoenix', 'Ember bird', 'Run out of air with 25 ore and it is spent to wake you with 60.', 'legendary', 50, 1, ['air', 'ore'], { on: { dying(G) { if (G.s.ore < 25) return false; G.s.ore -= 25; G.s.air = 60; return true; } } }),
    G1('atlas', 'Map of below', 'Flags half the mines in every new layer.', 'legendary', 52, 1, ['flag', 'light'], { on: { layer(G) { const m = fresh(G, 0).filter(t => t.mine && !t.open); flagUp(G, some(G, m.filter(t => !t.flag), Math.ceil(m.length / 2) - m.filter(t => t.flag).length)); } } }),
    G1('perpetual', 'Perpetual bellows', 'Every 8th dig stops your air running out for 2 seconds.', 'legendary', 50, 1, ['speed', 'air'], { on: { dig(G) { if (every(G, 'bellows', 8)) G.s.v.freeze = (G.s.v.freeze || 0) + 2; } } }),
    G1('crown', 'Bug king crown', 'Swats hit 3 harder, and each kill gives 3 ore and 3 air.', 'legendary', 42, 1, ['bug', 'ore'], { mod: { swatDamage: add(3), swatOre: add(3) }, on: { kill(G) { G.breathe(3); } } }),

    // ---- cursed, free from shrines
    G1('glass', 'Glass helmet', 'Hold 60 more air, but mines knock out twice as much.', 'cursed', 0, 1, ['air'], { mod: { cap: add(60), blast: mul(2) } }),
    G1('greed', 'Greedy idol', 'Ore veins pay 3 more, but air runs out 25% faster.', 'cursed', 0, 1, ['ore'], { mod: { oreGain: add(3), drain: mul(1.25) } }),
    G1('leaky', 'Cracked mask', 'Air pockets give 15 more, but you hold 30 less air.', 'cursed', 0, 1, ['air'], { mod: { pocket: add(15), cap: (v, n) => Math.max(20, v - 30 * n) } }),
    G1('hive', 'Hive heart', 'Bugs drop 4 more ore, but turn up twice as often.', 'cursed', 0, 1, ['bug'], { mod: { swatOre: add(4), bugEvery: mul(.5) } }),
    G1('minefield', 'Rusty crown', 'Right flags pay 2 more ore, but new layers hold up to 8 more mines.', 'cursed', 0, 1, ['flag'], { mod: { flagPay: add(2) }, on: { layer(G) { G.s.v.rust = 1; for (const t of some(G, fresh(G, 3).filter(t => !t.open && !t.mine && !t.loot && !t.flag && !t.tip), 8)) G.setMine(t); G.s.v.rust = 0; } } }),
    G1('deadman', 'Dead man\'s discount', 'Everything costs 40% less, but buying anything takes 8 air.', 'cursed', 0, 1, ['ore'], { mod: { price: mul(.6) }, on: { buy(G, id) { if (id !== 'deadman') G.hurt(8, 'a bad bargain took the last of your air'); } } }),
    G1('candle', 'Black candle', 'Air runs out 30% slower, but new layers give no air.', 'cursed', 0, 1, ['light'], { mod: { drain: mul(.7), layerAir: () => 0 } }),
    G1('shaker', 'Restless bones', 'Every dig gives 1 air, but air runs out 30% faster.', 'cursed', 0, 1, ['speed'], { mod: { drain: mul(1.3) }, on: { dig(G) { G.breathe(1); } } }),

    // ---- tools
    tool('dynamite', 'TNT x2', 'Clears a 3 by 3 patch, mines and all.', 'common', 10, 2, 'tile', ['blast'], (G, t) => {
      if (!usable(G, t)) return false; G.emit('dynamite', { r: t.r, c: t.c }); return blow(G, [t, ...G.near(t)]); }),
    tool('drill', 'Drill x2', 'Bores 4 tiles straight down, through anything.', 'common', 11, 2, 'tile', ['blast', 'speed'], (G, t) => {
      if (!usable(G, t)) return false; const a = [0, 1, 2, 3].map(d => G.at(t.r + d, t.c)).filter(Boolean);
      G.emit('drill', { r: t.r, c: t.c }); G.s.miner = { r: a[a.length - 1].r, c: t.c }; return blow(G, a); }),
    tool('canary', 'Canary seed x3', 'The canary points out a safe tile when you ask.', 'common', 8, 3, null, ['light'], G => G.tip() !== false),
    tool('spray', 'Bug spray', 'Clears every bug and keeps them away for 25 seconds.', 'common', 7, 1, null, ['bug'], G => { G.s.bugs = []; G.s.quiet = Math.max(G.s.quiet, 25); G.emit('spray', {}); return true; }),
    tool('sonar', 'Sonar ping x2', 'Flags every mine in a 5 by 5 patch.', 'uncommon', 14, 2, 'tile', ['flag', 'light'], (G, t) => {
      if (!usable(G, t)) return false; const a = [];
      for (let r = t.r - 2; r <= t.r + 2; r++) for (let c = t.c - 2; c <= t.c + 2; c++) { const q = G.at(r, c); if (q) a.push(q); }
      const k = flagUp(G, a); G.pop(t.r, t.c, k ? k + ' flagged' : 'No new mines', '#9fe0ff'); return true; }),
    tool('grapple', 'Grapple x2', 'Finds the nearest treasure or air within 4 tiles of your aim.', 'uncommon', 13, 2, 'tile', ['luck', 'ore'], (G, t) => {
      if (!usable(G, t)) return false; const q = nearest(G, t, 4); if (!q) return false; G.clear(q); G.settle(); return true; }),
    tool('linecharge', 'Line charge', 'Clears a whole row from wall to wall, mines and all.', 'uncommon', 15, 1, 'tile', ['blast'], (G, t) => {
      if (!usable(G, t)) return false; const a = []; for (let c = 0; c < 9; c++) { const q = G.at(t.r, c); if (q) a.push(q); } return blow(G, a); }),
    tool('decoy', 'Wind-up beetle x2', 'Bugs drop their work and stop walking for 12 seconds.', 'common', 9, 2, null, ['bug'], G => {
      if (!G.s.bugs.length) return false; for (const b of G.s.bugs) { b.lay = b.chew = b.fuse = null; b.wait = 12; } return true; }),
    tool('hourglass', 'Stopped hourglass', 'Your air stops running out for 15 seconds.', 'rare', 22, 1, null, ['air', 'speed'], G => { G.s.v.freeze = (G.s.v.freeze || 0) + 15; return true; }),
    tool('probe', 'Probe rod x3', 'Tests one tile. A mine gets flagged, a safe tile gets opened.', 'uncommon', 13, 3, 'tile', ['flag', 'light'], (G, t) => {
      if (!t || t.open || !G.reach(t)) return false; if (t.mine) { if (t.flag) return false; t.flag = true; } else { G.clear(t); G.settle(); } return true; }),
  ];

  // Closest undug treasure or air pocket to a tile, hidden or not, measured in tiles with diagonals counting as one.
  function nearest(G, t, max) {
    let best = null, far = max + 1;
    for (let r = t.r - max; r <= t.r + max; r++) for (let c = t.c - max; c <= t.c + max; c++) {
      const q = G.at(r, c), d = Math.max(Math.abs(r - t.r), Math.abs(c - t.c));
      if (q && !q.open && !q.solid && q.loot && d < far) { best = q; far = d; }
    }
    return best;
  }

  const S = (id, name, tag, text, x) => ({ id, name, tag, need: 3, text, ...x });
  const SETS = [
    S('set-air', 'Iron lungs', 'air', 'Hold 25 more air, and it runs out 10% slower.', { mod: { cap: v => v + 25, drain: v => v * .9 } }),
    S('set-ore', 'Mother lode', 'ore', 'Ore veins pay 1 more and everything costs 10% less.', { mod: { oreGain: v => v + 1, price: v => v * .9 } }),
    S('set-bug', 'Exterminator', 'bug', 'Swats hit 1 harder, and every kill gives 3 air.', { mod: { swatDamage: v => v + 1 }, on: { kill(G) { G.breathe(3); } } }),
    S('set-blast', 'Demolition crew', 'blast', 'Mines knock out 25% less air and leave 3 ore.', { mod: { blast: v => v * .75 }, on: { blast(G, t) { G.gain(3, t.r, t.c); } } }),
    S('set-flag', 'Survey team', 'flag', 'Each right flag also gives 1 air at the end of a layer.', { on: { layer(G, i) { if (i && i.good) G.breathe(i.good); } } }),
    S('set-speed', 'Runaway cart', 'speed', 'Every 5th dig gives 3 air.', { on: { dig(G) { if (every(G, 'setspeed', 5)) G.breathe(3); } } }),
  ];
  return { GEAR, SETS };
})();
if (typeof module !== 'undefined') module.exports = GEARDATA;
