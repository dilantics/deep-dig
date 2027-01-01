// Tunnels you choose between where the shaft splits. Each fork offers one calm tunnel and one risky one.
// sign is the short promise painted on the door, and it must be true. text is shown once you are inside.
// mines is added to the layer's mine rate. loot replaces the layer's rates for the kinds it names.
// mod and on work like gear and count only while you are in the tunnel. end runs when you come out of the bottom.
// veins is how many cracked veins stick out of the wall, and rich is how far along their pay already is.
const TUNNELS = (() => {
  const every = (G, k, dt, sec) => { const v = G.s.v; v[k] = (v[k] || 0) + dt; if (v[k] < sec) return false; v[k] = 0; return true; };
  const ore = (G, n) => G.gain(n + Math.floor(G.s.layer / 2));
  return [
    { id: 'quiet', risky: false, name: 'Quiet tunnel', sign: 'Few mines', text: 'Far fewer mines in here.', mines: -.08 },
    { id: 'airy', risky: false, name: 'Airy tunnel', sign: 'Lots of air', text: 'Air bubbles everywhere.', mines: -.02, loot: { air: .12 } },
    { id: 'timber', risky: false, name: 'Propped tunnel', sign: 'Mines hit softer', text: 'Strong props. Mines knock out half as much air.', mines: -.02, mod: { blast: v => v * .5 } },
    { id: 'breeze', risky: false, name: 'Breezy tunnel', sign: 'Air lasts longer', text: 'A draught from above. Air runs out 30% slower.', mines: -.02, mod: { drain: v => v * .7 } },

    { id: 'gems', risky: true, name: 'Gassy gems', sign: 'Gems, but gas', text: 'Full of hidden gems. Air runs out 50% faster.', mines: 0, loot: { gem: .13 }, mod: { drain: v => v * 1.5 } },
    { id: 'powder', risky: true, name: 'Powder store', sign: 'Crates, big blasts', text: 'Hidden crates of gear. Mines hit twice as hard.', mines: 0, loot: { crate: .07 }, mod: { blast: v => v * 2 } },
    { id: 'nest', risky: true, name: 'Bug nest', sign: 'Bugs worth ore', text: 'Bugs keep coming. Each one you swat pays 3 more ore.', mines: -.03, mod: { swatOre: v => v + 3 },
      on: { tick(G, dt) { if (every(G, 'nest', dt, 5) && G.s.bugs.length < 4) G.spawn('layer'); } } },
    { id: 'vault', risky: true, name: 'Mined vault', sign: 'Rare gear, more mines', text: 'Packed with mines. Get through for a rare piece of gear.', mines: .05,
      end(G) { G.give(G.rollGear('rare')); } },
    { id: 'cracked', risky: true, name: 'Cracked tunnel', sign: 'Rich veins, cave-ins', text: 'Three rich veins. Hit them for ore, but they can cave in.', mines: .01, veins: 3, rich: 2 },
    { id: 'hot', risky: true, name: 'Hot seam', sign: 'Ore, but keep moving', text: 'Ore pays 2 more. Stop digging for 4 seconds and you burn.', mines: 0, loot: { ore: .16 }, mod: { oreGain: v => v + 2 }, start(G) { G.s.v.hot = 0; },
      on: { dig(G) { G.s.v.hot = 0; }, tick(G, dt) { if (every(G, 'hot', dt, 4)) { G.pop(G.s.miner.r, G.s.miner.c, '-5 air, hot', '#ff8a7d'); G.hurt(5, 'the heat got you'); } } } },
    { id: 'cursed', risky: true, name: 'Shrine tunnel', sign: 'Cursed gear, more mines', text: 'Hidden shrines offer strong gear with a catch.', mines: .03, loot: { shrine: .07 } },
    { id: 'long', risky: true, name: 'Toll tunnel', sign: 'Lose 20 air, win ore', text: 'It cost you 20 air to get in. Get through for a pile of ore.', mines: 0,
      start(G) { G.hurt(Math.min(20, G.s.air - 1), 'the toll took your air'); }, end(G) { ore(G, 22); } },
  ];
})();
if (typeof module !== 'undefined') module.exports = TUNNELS;
