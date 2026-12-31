// Layers in descent order and what every special tile does. No DOM. Scratch state lives in s.v.
const LAYERDATA = (() => {
  const val = (G, k) => (G.s && G.s.v && G.s.v[k]) || 0;
  const reset = G => { const v = G.s.v; v.evL = G.s.layer; v.ev = null; v.warned = false; v.leak = 0; v.still = 0; v.steps = 0; v.rings = 0; v.soft = 0; };
  // A repeating event: a warning first, then the event itself a few seconds later.
  function event(G, dt, every, warn, title, text, fire) {
    const v = G.s.v;
    if (v.evL !== G.s.layer) reset(G);
    if (v.ev == null) v.ev = every * (.7 + G.rnd() * .5);
    v.ev -= dt;
    if (!v.warned && v.ev <= warn) { v.warned = true; G.say(title, text); }
    if (v.ev <= 0) { v.ev = every * (.85 + G.rnd() * .4); v.warned = false; fire(); }
  }
  // Undug tiles beside the lower part of the tunnel.
  function front(G, ok) {
    const low = G.low(), out = [];
    for (let r = Math.max(0, low - 7); r <= low + 1; r++) for (let c = 0; c < 9; c++) {
      const t = G.at(r, c);
      if (t && !t.open && G.reach(t) && (!ok || ok(t))) out.push(t);
    }
    return out;
  }
  function openSafe(G, n) {
    let did = 0;
    for (let i = 0; i < n; i++) {
      const a = front(G, t => !t.mine && !t.flag);
      if (!a.length) break;
      const t = G.pick(a); G.clear(t); did++;
    }
    if (did) G.settle();
    return did;
  }
  const below = (G, n, color) => { const m = G.s.miner; G.pop(m.r, m.c, n, color); };
  const leak = x => (d, n, G) => val(G, 'leak') > 0 ? d * x : d;
  const cool = (G, dt) => { const v = G.s.v; if (v.leak > 0) v.leak = Math.max(0, v.leak - dt); };

  const LAYERS = [
    { id: 'topsoil', name: 'Topsoil', note: 'No bugs. The soft ground swallows the first mine you hit.', pal: ['#8a5a2e', '#b98145', '#5c3a1c', '#24170d'],
      mines: .195, loot: { ore: .07, air: .024, mushroom: .006, crate: .003 }, hard: 0, bugs: 0, every: 99, kinds: {}, drain: 1, dark: false, boss: null,
      on: { layer: reset, blast(G, t) { if (G.s.v.soft) return; G.s.v.soft = 1; G.say('Soft ground', 'The soil soaked up that blast. The next one will hurt.'); return true; } } },

    { id: 'clay', name: 'Red clay', note: 'Some clay needs two digs. Bugs work slower in it.', pal: ['#b5432f', '#e0694a', '#7a2819', '#2b100b'],
      mines: .205, loot: { ore: .08, air: .024, crate: .005, shrine: .003, fossil: .004 }, hard: .1, bugs: 1, every: 9, kinds: { layer: 4, chewer: 1 }, drain: 1, dark: false, boss: null,
      mod: { layTime: x => x * 1.25 }, on: { layer: reset } },

    { id: 'gas', name: 'Gas seam', note: 'Air runs out faster, and gas leaks make it worse. Air pockets are everywhere.', pal: ['#7f9a1f', '#b4d136', '#53660f', '#1a2006'],
      mines: .205, loot: { ore: .07, air: .055, spring: .006, shrine: .003 }, hard: 0, bugs: 1, every: 10, kinds: { layer: 3, bomber: 1, leech: 1 }, drain: 1.2, dark: false, boss: null,
      mod: { drain: leak(1.6) },
      on: { layer: reset, tick(G, dt) {
        cool(G, dt);
        event(G, dt, 26, 5, 'You smell gas', 'A leak starts in 5 seconds. Find an air pocket.', () => { G.s.v.leak = 7; G.say('Gas leak', 'Air burns much faster for 7 seconds. Air pockets stop the leak.'); });
      }, loot(G, t) { if (t.was === 'air' && G.s.v.leak > 0) { G.s.v.leak = 0; G.pop(t.r, t.c, 'leak sealed', '#d9ff66'); } } } },

    { id: 'crystal', name: 'Crystal vein', note: 'Lots of ore and more mines. Every fourth ore rings out a safe tile.', pal: ['#2f7fc4', '#63c1f5', '#1c4f85', '#08192c'],
      mines: .235, loot: { ore: .13, gem: .016, air: .024, geode: .008, shrine: .003 }, hard: .05, bugs: 2, every: 10, kinds: { layer: 3, glutton: 2, armor: 1 }, drain: 1, dark: false, boss: null,
      on: { layer: reset, loot(G, t) { if (t.was !== 'ore' && t.was !== 'gem') return; const v = G.s.v; v.rings = (v.rings || 0) + 1; if (v.rings % 4 === 0) { G.pop(t.r, t.c, 'ring', '#c8f1ff'); G.tip(); } } } },

    { id: 'warren', name: 'Bug warren', note: 'The queen nests here. Every bug you swat pays 1 more ore.', pal: ['#a8457e', '#dd6fae', '#6e2850', '#260c1b'],
      mines: .205, loot: { ore: .08, air: .032, egg: .012, crate: .004, mushroom: .006 }, hard: 0, bugs: 3, every: 6, kinds: { layer: 5, chewer: 2, leech: 1, armor: 1 }, drain: 1, dark: false, boss: 'queen',
      mod: { swatOre: x => x + 1 }, on: { layer: reset } },

    { id: 'black', name: 'Blackstone', note: 'Too dark to see far. Ore here pays 1 more.', pal: ['#4a4f6b', '#747ca6', '#2e3147', '#0a0b14'],
      mines: .225, loot: { ore: .1, air: .042, gem: .008, crate: .005, shrine: .004 }, hard: .08, bugs: 2, every: 8, kinds: { layer: 3, moth: 3, armor: 1 }, drain: 1, dark: true, boss: null,
      mod: { oreGain: x => x + 1 }, on: { layer: reset } },

    { id: 'flood', name: 'Flooded caverns', note: 'Surges cost a little air but wash safe tiles open.', pal: ['#127f8c', '#2fc0c4', '#0a5160', '#041d25'],
      mines: .215, loot: { ore: .08, air: .05, spring: .012, crate: .006, fossil: .004 }, hard: 0, bugs: 2, every: 9, kinds: { layer: 3, leech: 3 }, drain: 1.1, dark: false, boss: null,
      on: { layer: reset, tick(G, dt) {
        event(G, dt, 24, 5, 'Water is rising', 'A surge hits in 5 seconds. It takes 5 air and opens safe tiles.', () => { G.hurt(5, 'the flood took the last of your air'); if (G.s.air > 0) openSafe(G, 4); });
      } } },

    { id: 'ice', name: 'Deep ice', note: 'A quarter of the ice needs two digs. Any blast melts the ice around it.', pal: ['#6fa9d8', '#b5e2fb', '#44739c', '#10263a'],
      mines: .22, loot: { ore: .09, air: .035, gem: .01, geode: .005, fossil: .008 }, hard: .25, bugs: 2, every: 11, kinds: { layer: 3, armor: 2, golden: 1 }, drain: 1, dark: false, boss: null,
      mod: { layTime: x => x * 1.4 },
      on: { layer: reset, blast(G, t) {
        for (let r = t.r - 3; r <= t.r + 3; r++) for (let c = t.c - 3; c <= t.c + 3; c++) { const q = G.at(r, c); if (q && !q.open) q.hard = 0; }
        G.pop(t.r, t.c, 'melt', '#e6f8ff');
      } } },

    { id: 'fungus', name: 'Fungus forest', note: 'Mushrooms do something good. Eating one also clears a spore cloud.', pal: ['#7b3fb0', '#b673ea', '#4d2375', '#190a28'],
      mines: .215, loot: { ore: .075, air: .032, mushroom: .045, egg: .004, shrine: .004 }, hard: 0, bugs: 3, every: 8, kinds: { layer: 2, moth: 2, leech: 2, glutton: 1 }, drain: 1, dark: false, boss: null,
      mod: { drain: leak(1.7) },
      on: { layer: reset, tick(G, dt) {
        cool(G, dt);
        event(G, dt, 28, 5, 'The caps are swelling', 'Spores burst in 5 seconds. A mushroom clears them.', () => { G.s.v.leak = 8; G.say('Spore cloud', 'Air burns much faster for 8 seconds.'); });
      }, loot(G, t) { if (t.was === 'mushroom' && G.s.v.leak > 0) { G.s.v.leak = 0; G.pop(t.r, t.c, 'spores cleared', '#e9c8ff'); } } } },

    { id: 'fossil', name: 'Fossil beds', note: 'Three fossils earn a prize. Tremors shake safe tiles open.', pal: ['#b89a5e', '#ecd291', '#7d6538', '#2a210f'],
      mines: .225, loot: { ore: .08, air: .034, fossil: .04, crate: .004, shrine: .003 }, hard: .15, bugs: 2, every: 9, kinds: { layer: 3, armor: 3, chewer: 1 }, drain: 1, dark: false, boss: 'shellback',
      on: { layer: reset, tick(G, dt) {
        event(G, dt, 25, 4, 'The ground rumbles', 'A tremor is close. It only opens safe tiles.', () => { const n = openSafe(G, 5); if (n) below(G, 'tremor', '#ffe9b0'); });
      } } },

    { id: 'magma', name: 'Magma shelf', note: 'Stand still for 4 seconds and the heat burns your air. Ore pays 1 more.', pal: ['#c43a12', '#ff7a2b', '#7d1f08', '#2a0903'],
      mines: .225, loot: { ore: .1, air: .055, gem: .012, spring: .006, crate: .004 }, hard: .1, bugs: 2, every: 9, kinds: { layer: 2, bomber: 3, golden: 1 }, drain: 1.1, dark: false, boss: null,
      mod: { oreGain: x => x + 1, drain: (d, n, G) => val(G, 'still') > 4 ? d * 1.6 : d },
      on: { layer: reset, dig(G) { G.s.v.still = 0; }, flag(G) { G.s.v.still = Math.min(G.s.v.still || 0, 2); }, tick(G, dt) {
        const v = G.s.v, was = v.still || 0; v.still = was + dt;
        if (was <= 4 && v.still > 4) below(G, 'too hot, move', '#ffd0a0');
      } } },

    { id: 'works', name: 'Old workings', note: 'Miners left crates here, and old charges that blow safe holes in the rock.', pal: ['#8f6a3d', '#d39a4e', '#594026', '#1c140c'],
      mines: .235, loot: { ore: .085, air: .036, crate: .024, shrine: .005, egg: .003 }, hard: .08, bugs: 3, every: 8, kinds: { layer: 3, glutton: 2, chewer: 2, golden: 1 }, drain: 1, dark: false, boss: null,
      on: { layer: reset, tick(G, dt) {
        event(G, dt, 30, 4, 'An old fuse is burning', 'A charge clears a patch in 4 seconds. It will not hurt you.', () => {
          const a = front(G, t => !t.flag); if (!a.length) return;
          const t = G.pick(a); G.emit('dynamite', { r: t.r, c: t.c });
          for (const q of [t, ...G.near(t)]) if (!q.open) G.clear(q);
          G.settle();
        });
      } } },

    { id: 'echo', name: 'Echo caves', note: 'Dark. Every tenth dig, the echo points out a safe tile.', pal: ['#3f57b8', '#7591f2', '#27367a', '#0a0e26'],
      mines: .235, loot: { ore: .1, air: .045, gem: .012, crate: .005, shrine: .005, spring: .005 }, hard: .05, bugs: 3, every: 8, kinds: { layer: 2, moth: 4, leech: 1 }, drain: 1, dark: true, boss: 'lanternmoth',
      on: { layer: reset, dig(G, t) { const v = G.s.v; v.steps = (v.steps || 0) + 1; if (v.steps % 10 === 0) { G.pop(t.r, t.c, 'echo', '#cdd8ff'); G.tip(); } } } },

    { id: 'geode', name: 'Geode cathedral', note: 'Gems and geodes everywhere. Mines hit harder, and geysers blow fresh air.', pal: ['#c22f8f', '#ff7fd0', '#7a1a68', '#260822'],
      mines: .25, loot: { ore: .09, gem: .035, geode: .022, air: .038, shrine: .005, crate: .005 }, hard: .12, bugs: 3, every: 8, kinds: { layer: 3, armor: 2, golden: 2, bomber: 1 }, drain: 1.05, dark: false, boss: null,
      mod: { blast: x => x * 1.25 },
      on: { layer: reset, tick(G, dt) {
        event(G, dt, 24, 4, 'Air is hissing below', 'A geyser is about to blow. It gives you air.', () => { G.breathe(12); below(G, '+12 air', '#c9f7ff'); });
      } } },
  ];

  const rich = G => Math.floor(G.s.layer / 4);
  const TILES = {
    ore: { name: 'Ore', text: 'Money for the shop.', open(G, t) { G.gain(Math.max(1, Math.round(G.stat('oreGain'))) + rich(G), t.r, t.c); } },
    air: { name: 'Air pocket', text: 'A breath of fresh air.', open(G, t) { const n = Math.round(G.stat('pocket')); G.breathe(n); G.emit('air', { r: t.r, c: t.c, n }); } },
    gem: { name: 'Gem', text: 'Worth about five ore.', open(G, t) { G.gain(4 + Math.max(1, Math.round(G.stat('oreGain'))) + rich(G), t.r, t.c); } },
    crate: { name: 'Crate', text: 'Holds a free piece of gear.', open(G, t) {
      const id = G.rollGear();
      if (id) { G.give(id); G.say('Crate opened', 'You found free gear. It is already working or on your belt.'); } else G.gain(8, t.r, t.c);
    } },
    fossil: { name: 'Fossil', text: 'Collect three for a prize.', open(G, t) {
      const v = G.s.v; v.fossils = (v.fossils || 0) + 1;
      if (v.fossils < 3) { G.pop(t.r, t.c, 'fossil ' + v.fossils + ' of 3', '#fff0c4'); return; }
      v.fossils -= 3; G.gain(12, t.r, t.c);
      const id = G.rollGear('rare') || G.rollGear(); if (id) G.give(id);
      G.say('Skeleton complete', id ? 'Three fossils earned you 12 ore and free gear.' : 'Three fossils earned you 12 ore.');
    } },
    shrine: { name: 'Shrine', text: 'Offers strong gear with a catch, for free.', open(G, t) {
      const id = G.rollGear('cursed');
      if (!id) { G.gain(6, t.r, t.c); return; }
      G.s.offers.push({ id, free: true, sold: false });
      G.say('Shrine found', 'It offers cursed gear for free. Look in Gear if you want it.');
    } },
    geode: { name: 'Geode', text: 'Cracks open and clears every tile around it.', open(G, t) {
      G.pop(t.r, t.c, 'crack', '#ffd3f2');
      for (const q of G.near(t)) if (!q.open) G.clear(q);
      G.settle();
    } },
    spring: { name: 'Air spring', text: 'Gives 2 air a second for 10 seconds.', open(G, t) { G.s.v.spring = (G.s.v.spring || 0) + 10; G.pop(t.r, t.c, 'air spring', '#c4f6ff'); } },
    mushroom: { name: 'Mushroom', text: 'Does one good thing. You never know which.', open(G, t) {
      const x = Math.floor(G.rnd() * 5);
      if (x === 0) { G.breathe(18); G.pop(t.r, t.c, '+18 air', '#c4f6ff'); }
      else if (x === 1) G.gain(4 + rich(G), t.r, t.c);
      else if (x === 2) { G.s.quiet = Math.max(G.s.quiet || 0, 15); G.pop(t.r, t.c, 'no new bugs for 15s', '#e9c8ff'); }
      else if (x === 3) { G.tip(); G.pop(t.r, t.c, 'safe tile marked', '#fff3a0'); }
      else {
        for (let r = t.r - 4; r <= t.r + 4; r++) for (let c = 0; c < 9; c++) { const q = G.at(r, c); if (q && !q.open) q.hard = 0; }
        G.breathe(6); G.pop(t.r, t.c, '+6 air, rock softened', '#d8ffb8');
      }
    } },
    egg: { name: 'Golden egg', text: 'Hatches a golden bug. Swat it for ore.', open(G, t) { G.spawn('golden', t.r); G.pop(t.r, t.c, 'it hatched', '#ffe27a'); } },
  };
  return { LAYERS, TILES };
})();
if (typeof module !== 'undefined') module.exports = LAYERDATA;
