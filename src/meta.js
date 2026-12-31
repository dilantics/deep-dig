// Progress between runs: miners, permanent upgrades, goals. Saved in localStorage.
const META = (() => {
  const KEY = 'deepdig-meta', VERSION = 1;
  const HATS = '#f2b632';

  // ---- playable miners. unlock(d) returns [current, target]
  const MINERS = [
    {id:'digger', name:'The Digger', text:'A steady all-rounder. Starts with 1 extra dynamite and gets 5 more air at every new layer.',
      look:{hat:HATS, shirt:'#3a78c2', beard:'#8a5a34'}, need:'Always ready', unlock:() => [1, 1],
      tools:{dynamite:1}, gear:{}, mod:{layerAir:v => v + 5}, on:{}},
    {id:'surveyor', name:'The Surveyor', text:'Right flags pay 2 more ore, and you start with 2 extra canaries. Air pockets give 3 less air.',
      look:{hat:'#f4f0e6', shirt:'#2f9e7d', beard:'#c9c2b4'}, need:'Place 60 right flags in total', unlock:d => [d.flags, 60],
      tools:{canary:2}, gear:{}, mod:{flagPay:v => v + 2, pocket:v => v - 3}, on:{}},
    {id:'diver', name:'The Diver', text:'Starts with a bigger tank and 25 more room for air. Breathes 12% faster.',
      look:{hat:'#38b6d8', shirt:'#e8743b', beard:'#40302a'}, need:'Reach 60 m', unlock:d => [d.best, 60],
      tools:{}, gear:{tank:1}, mod:{cap:v => v + 25, drain:v => v * 1.12}, on:{}},
    {id:'swatter', name:'The Exterminator', text:'Swats hit 1 harder and every bug killed gives 2 air. Bugs turn up more often.',
      look:{hat:'#7bc043', shirt:'#6b4a2f', beard:'#d9812e'}, need:'Swat 25 bugs in total', unlock:d => [d.swats, 25],
      tools:{spray:1}, gear:{}, mod:{swatDamage:v => v + 1, bugEvery:v => v * .75}, on:{kill:G => G.breathe(2)}},
    {id:'blaster', name:'The Blaster', text:'Starts with 3 extra dynamite, and mines hurt 25% less. Has 15 less room for air.',
      look:{hat:'#e0483e', shirt:'#4b4350', beard:'#1f1a1c'}, need:'Hit 40 mines in total', unlock:d => [d.hits, 40],
      tools:{dynamite:3}, gear:{}, mod:{blast:v => v * .75, cap:v => v - 15}, on:{}},
    {id:'prospector', name:'The Prospector', text:'Every ore tile gives 1 more ore. Mines hurt 30% more, and new layers give 6 less air.',
      look:{hat:'#a8763e', shirt:'#c23f52', beard:'#f1e6d2'}, need:'Collect 600 ore in total', unlock:d => [d.ore, 600],
      tools:{}, gear:{}, mod:{oreGain:v => v + 1, blast:v => v * 1.3, layerAir:v => v - 6}, on:{}},
    {id:'night', name:'The Night Miner', text:'Sees much further in the dark and finds rarer gear. Starts with 2 drills, but gear costs 15% more.',
      look:{hat:'#5b4bb5', shirt:'#2b2f52', beard:'#8f88b8'}, need:'Reach 150 m', unlock:d => [d.best, 150],
      tools:{drill:2}, gear:{}, mod:{lamp:v => v + 3, luck:v => v + .15, price:v => v * 1.15}, on:{}}
  ];

  // ---- permanent upgrades. n is the level owned
  const PERKS = [
    {id:'lungs', name:'Deep breaths', text:'4 more room for air per level.', costs:[8, 16, 30, 50, 80], mod:{cap:(v, n) => v + 4 * n}},
    {id:'purse', name:'Pocket money', text:'Start each dig with 3 ore per level.', costs:[6, 14, 26, 45], start:{ore:3}},
    {id:'padding', name:'Padded vest', text:'Mines hurt 4% less per level.', costs:[10, 20, 38, 60, 90], mod:{blast:(v, n) => v * (1 - .04 * n)}},
    {id:'calm', name:'Steady breathing', text:'Use air 2% slower per level.', costs:[14, 28, 50, 85], mod:{drain:(v, n) => v * (1 - .02 * n)}},
    {id:'pockets', name:'Good nose for air', text:'Air pockets give 1 more air per level.', costs:[10, 20, 36, 60], mod:{pocket:(v, n) => v + n}},
    {id:'haggle', name:'Friendly prices', text:'Gear costs 3% less per level.', costs:[12, 24, 44, 70], mod:{price:(v, n) => v * (1 - .03 * n)}},
    {id:'welcome', name:'Fresh air', text:'2 more air at every new layer, per level.', costs:[10, 22, 40, 65], mod:{layerAir:(v, n) => v + 2 * n}},
    {id:'luck', name:'Lucky charm', text:'Slightly better odds of rare gear per level.', costs:[18, 36, 65], mod:{luck:(v, n) => v + .04 * n}},
    {id:'slowbugs', name:'Loud boots', text:'Bugs take 6% longer to lay a mine per level.', costs:[12, 26, 48], mod:{layTime:(v, n) => v * (1 + .06 * n)}},
    {id:'crate', name:'Packed lunchbox', text:'Start each dig with 1 more canary per level.', costs:[20, 45, 90], start:{tools:{canary:1}}}
  ];

  // ---- goals. prog(d) gives [current, target] for the progress bar
  const life = (id, name, text, key, n, amber) => ({id, name, text, amber, prog:d => [d[key], n], test:d => d[key] >= n});
  const once = (id, name, text, amber, f) => ({id, name, text, amber, test:(d, s) => !!s && f(s, d)});
  const GOALS = [
    life('first', 'First shift', 'Finish a dig.', 'digs', 1, 5),
    life('d30', 'Below the roots', 'Reach 30 m.', 'best', 30, 5),
    life('d75', 'Long way down', 'Reach 75 m.', 'best', 75, 10),
    life('d150', 'No daylight', 'Reach 150 m.', 'best', 150, 20),
    life('d300', 'Bottomless', 'Reach 300 m.', 'best', 300, 40),
    life('digs10', 'Regular', 'Finish 10 digs.', 'digs', 10, 10),
    life('digs50', 'Lifer', 'Finish 50 digs.', 'digs', 50, 30),
    life('far', 'Marathon', 'Dig 1000 m in total.', 'metres', 1000, 25),
    life('bugs10', 'Shoo', 'Swat 10 bugs in total.', 'swats', 10, 5),
    life('bugs100', 'Bug problem solved', 'Swat 100 bugs in total.', 'swats', 100, 25),
    life('flags50', 'Careful hands', 'Place 50 right flags in total.', 'flags', 50, 8),
    life('flags300', 'Flag factory', 'Place 300 right flags in total.', 'flags', 300, 30),
    life('ore250', 'Shiny', 'Collect 250 ore in total.', 'ore', 250, 8),
    life('ore2000', 'Rich seam', 'Collect 2000 ore in total.', 'ore', 2000, 35),
    life('boss1', 'Queen down', 'Beat a boss.', 'bosses', 1, 15),
    life('boss10', 'Royal pest', 'Beat 10 bosses in total.', 'bosses', 10, 50),
    life('relics', 'Collector', 'Find 20 relics in total.', 'relics', 20, 20),
    life('daily', 'Clocked in', 'Finish a daily dig.', 'dailies', 1, 10),
    once('clean', 'Not a scratch', 'Reach 40 m in one dig without hitting a mine.', 20, s => num(s.depth) >= 40 && !num(s.hits)),
    {id:'crew', name:'Whole crew', text:'Finish a dig with every miner.', amber:40,
      prog:d => [MINERS.filter(m => d.used[m.id]).length, MINERS.length], test:d => MINERS.every(m => d.used[m.id])}
  ];

  // ---- saving
  const num = v => Array.isArray(v) ? v.length : Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const NUMS = ['amber', 'digs', 'best', 'bestLayer', 'metres', 'swats', 'hits', 'ore', 'bosses', 'flags', 'relics', 'time', 'dailies'];
  const run = x => ({depth:num(x.depth), layer:num(x.layer), miner:String(x.miner || 'digger'), time:num(x.time), ore:num(x.ore), daily:!!x.daily, at:num(x.at)});
  const list = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object').slice(0, 10).map(run);
  const flags = (v, items) => { const o = {}; v = obj(v); for (const i of items) if (v[i.id]) o[i.id] = true; return o; };
  function clean(raw) {
    raw = obj(raw);
    const d = {v:VERSION};
    for (const k of NUMS) d[k] = num(raw[k]);
    d.perks = {};
    for (const p of PERKS) { const n = Math.min(num(obj(raw.perks)[p.id]), p.costs.length); if (n) d.perks[p.id] = n; }
    d.goals = flags(raw.goals, GOALS);
    d.miners = flags(raw.miners, MINERS);
    d.used = flags(raw.used, MINERS);
    d.miners[MINERS[0].id] = true;
    d.miner = d.miners[raw.miner] ? raw.miner : MINERS[0].id;
    d.runs = list(raw.runs);
    d.top = list(raw.top).slice(0, 5);
    return d;
  }
  function load() { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return clean({}); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
  const data = load();

  const minerOf = id => MINERS.find(m => m.id === id) || MINERS[0];
  const level = id => data.perks[id] || 0;

  function setup() {
    const miner = minerOf(data.miner), perks = [], startTools = {};
    let startOre = 0;
    for (const p of PERKS) {
      const n = level(p.id);
      if (!n) continue;
      perks.push({id:p.id, n});
      if (p.start) {
        startOre += (p.start.ore || 0) * n;
        for (const k in p.start.tools || {}) startTools[k] = (startTools[k] || 0) + p.start.tools[k] * n;
      }
    }
    return {minerId:miner.id, miner, perks, startOre, startTools}; // the miner's own tools and gear are on miner
  }

  function end(s) {
    const out = {amber:0, goals:[], miners:[]};
    if (!s || typeof s !== 'object') return out;
    if (s.v && s.v.metaDone) return out; // never pay twice for one run
    if (s.v) s.v.metaDone = true;
    const depth = num(s.depth), bosses = num(s.bosses);
    out.amber = Math.floor(depth / 8) + bosses * 5;
    data.digs++;
    data.metres += depth;
    data.best = Math.max(data.best, depth);
    data.bestLayer = Math.max(data.bestLayer, num(s.layer));
    data.swats += num(s.swats);
    data.hits += num(s.hits);
    data.ore += num(s.oreAll);
    data.bosses += bosses;
    data.flags += num(s.flagsRight);
    data.relics += num(s.relicsFound);
    data.time += num(s.time);
    if (s.daily) data.dailies++;
    const id = minerOf(s.minerId || data.miner).id;
    data.used[id] = true;
    const r = run({depth, layer:s.layer, miner:id, time:s.time, ore:s.oreAll, daily:s.daily, at:Date.now()});
    data.runs = [r, ...data.runs].slice(0, 10);
    data.top = [...data.top, r].sort((a, b) => b.depth - a.depth).slice(0, 5);
    for (const g of GOALS) {
      if (data.goals[g.id]) continue;
      let ok = false;
      try { ok = g.test(data, s); } catch (e) {}
      if (ok) { data.goals[g.id] = true; out.goals.push(g.name); out.amber += g.amber; }
    }
    for (const m of MINERS) {
      const [a, b] = m.unlock(data);
      if (!data.miners[m.id] && a >= b) { data.miners[m.id] = true; out.miners.push(m.name); }
    }
    data.amber += out.amber;
    save();
    return out;
  }

  function buy(id) {
    const p = PERKS.find(x => x.id === id), cost = p && p.costs[level(id)];
    if (!cost || data.amber < cost) return false;
    data.amber -= cost;
    data.perks[id] = level(id) + 1;
    save();
    return true;
  }
  function choose(id) {
    if (!data.miners[id]) return false;
    data.miner = id;
    save();
    return true;
  }

  // ---- panel
  const css = `
.sheet>div.meta{align-self:start;text-align:left}
.meta-head{display:flex;justify-content:space-between;align-items:center;gap:12px}
.meta-head h2{margin:0}
.meta-amber{font:400 20px/1 'Bowlby One',Figtree,sans-serif;color:#ffc04d;white-space:nowrap}
.meta-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:14px 0}
.meta-tabs button{padding:8px 4px;font-size:15px}
.meta-tabs button[aria-selected=true]{background:var(--ore);color:#0c2a25}
.meta-list{display:grid;gap:8px;margin:0 0 16px}
.meta-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;align-items:center;width:100%;text-align:left;padding:10px 14px;border-radius:10px;background:#3a2331}
button.meta-item{background:#4a2d3f}
.meta-item.face{grid-template-columns:48px minmax(0,1fr)}
.meta-item svg{width:48px;height:48px;display:block}
.meta-item strong{display:block;font-weight:800;font-size:16px;line-height:1.25}
.meta-item span{display:block;font-weight:500;font-size:14px;line-height:1.35;color:#e6d3c6}
.meta-item em{font:400 17px/1 'Bowlby One',Figtree,sans-serif;color:#ffc04d;text-align:right}
.meta-item .meta-note{color:var(--ore);font-weight:700}
.meta-item[aria-checked=true]{box-shadow:inset 0 0 0 3px var(--ore)}
.meta button.meta-item:disabled{color:#d8c3b8}
.meta button.meta-item:disabled em{color:#bfa58a!important}
.meta-locked svg{filter:brightness(.35)}
.meta-bar{height:8px;border-radius:4px;background:#160b14;overflow:hidden;margin-top:6px}
.meta-bar i{display:block;height:100%;border-radius:4px;background:var(--ore)}
.meta-done{background:#17463d}
.meta h3{font:400 19px/1.2 'Bowlby One',Figtree,sans-serif;margin:18px 0 8px}
.meta-foot{position:sticky;bottom:-16px;margin-bottom:-18px;padding:8px 0 24px;background:var(--dark)}
.meta-foot .go{width:100%}
`;
  function mk(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function face(look) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('aria-hidden', 'true');
    const p = (d, fill) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('fill', fill); svg.append(e); };
    p('M6 48c0-9 7-13 18-13s18 4 18 13z', look.shirt);
    p('M13 17h22v13a11 11 0 0 1-22 0z', '#f0b48c');
    p('M12 26c5 3 8 0 12 0s7 3 12 0c1 10-4 17-12 17s-13-7-12-17z', look.beard);
    p('M18 21h3v4h-3zM27 21h3v4h-3z', '#21141f');
    p('M8 19c0-10 6-16 16-16s16 6 16 16z', look.hat);
    p('M20 8h8v8h-8z', '#fff6cf');
    return svg;
  }
  const bar = (a, b) => { const o = mk('div', 'meta-bar'), i = mk('i'); i.style.width = Math.min(100, 100 * a / b) + '%'; o.append(i); return o; };

  function open(el, tab, onClose) {
    if (typeof document === 'undefined' || !el) return;
    const TABS = [['miners', 'Miners'], ['workshop', 'Workshop'], ['goals', 'Goals']];
    let cur = TABS.some(t => t[0] === tab) ? tab : 'miners';
    const before = document.activeElement;
    const box = mk('div', 'meta'), head = mk('div', 'meta-head'), title = mk('h2'), amber = mk('div', 'meta-amber');
    const tabs = mk('div', 'meta-tabs'), body = mk('div'), foot = mk('div', 'meta-foot'), shut = mk('button', 'go', 'Close');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    title.id = 'meta-title';
    box.setAttribute('aria-labelledby', title.id);
    tabs.setAttribute('role', 'tablist');
    body.id = 'meta-body';
    body.setAttribute('role', 'tabpanel');
    head.append(title, amber);
    foot.append(shut);
    box.append(head, tabs, body, foot);
    const tabBtns = TABS.map(([id, name]) => {
      const b = mk('button', '', name);
      b.id = 'meta-tab-' + id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', body.id);
      b.onclick = () => { cur = id; draw(); el.scrollTop = 0; };
      tabs.append(b);
      return b;
    });

    function drawMiners() {
      const l = mk('div', 'meta-list');
      l.setAttribute('role', 'radiogroup');
      l.setAttribute('aria-label', 'Choose a miner');
      for (const m of MINERS) {
        const have = !!data.miners[m.id], on = data.miner === m.id;
        const b = mk('button', 'meta-item face' + (have ? '' : ' meta-locked')), t = mk('div');
        b.dataset.k = m.id;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', on);
        b.disabled = !have;
        t.append(mk('strong', '', m.name), mk('span', '', m.text));
        if (on) t.append(mk('span', 'meta-note', 'Digging next'));
        if (!have) {
          const [a, n] = m.unlock(data);
          t.append(mk('span', 'meta-note', 'Locked. ' + m.need + ' (' + Math.min(a, n) + ' of ' + n + ')'), bar(a, n));
        }
        b.append(face(m.look), t);
        b.onclick = () => { choose(m.id); draw(m.id); };
        l.append(b);
      }
      body.append(l);
    }
    function drawShop() {
      body.append(mk('p', '', 'Spend amber on upgrades you keep forever. You earn amber by digging deep, beating bosses and reaching goals.'));
      const l = mk('div', 'meta-list');
      for (const p of PERKS) {
        const n = level(p.id), cost = p.costs[n], b = mk('button', 'meta-item'), t = mk('div');
        b.dataset.k = p.id;
        b.disabled = !cost || data.amber < cost;
        t.append(mk('strong', '', p.name), mk('span', '', p.text), mk('span', 'meta-note', 'Level ' + n + ' of ' + p.costs.length));
        b.append(t, mk('em', '', cost ? cost + ' amber' : 'Full'));
        b.onclick = () => { if (buy(p.id)) draw(p.id); };
        l.append(b);
      }
      body.append(l);
    }
    function drawRuns(name, runs) {
      body.append(mk('h3', '', name));
      const l = mk('div', 'meta-list');
      for (const r of runs) {
        const o = mk('div', 'meta-item'), t = mk('div');
        const time = Math.floor(r.time / 60) + ':' + String(r.time % 60).padStart(2, '0');
        t.append(mk('strong', '', minerOf(r.miner).name + (r.daily ? ', daily dig' : '')), mk('span', '', r.ore + ' ore, time ' + time));
        o.append(t, mk('em', '', r.depth + ' m'));
        l.append(o);
      }
      if (!runs.length) l.append(mk('p', '', 'No digs yet.'));
      body.append(l);
    }
    function drawGoals() {
      body.append(mk('p', '', Object.keys(data.goals).length + ' of ' + GOALS.length + ' goals done.'));
      const l = mk('div', 'meta-list');
      for (const g of GOALS) {
        const done = !!data.goals[g.id], o = mk('div', 'meta-item' + (done ? ' meta-done' : '')), t = mk('div');
        t.append(mk('strong', '', g.name), mk('span', '', g.text));
        if (!done && g.prog) { const [a, n] = g.prog(data); t.append(mk('span', 'meta-note', Math.min(a, n) + ' of ' + n), bar(a, n)); }
        o.append(t, mk('em', '', done ? 'Done' : g.amber + ' amber'));
        l.append(o);
      }
      body.append(l);
      drawRuns('Best digs', data.top);
      drawRuns('Last 10 digs', data.runs);
    }
    function draw(focus) {
      const i = TABS.findIndex(t => t[0] === cur);
      title.textContent = TABS[i][1];
      amber.textContent = data.amber + ' amber';
      tabBtns.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });
      body.setAttribute('aria-labelledby', tabBtns[i].id);
      body.textContent = '';
      (cur === 'miners' ? drawMiners : cur === 'workshop' ? drawShop : drawGoals)();
      if (focus) {
        const b = [...body.querySelectorAll('button')].find(x => x.dataset.k === focus);
        (b && !b.disabled ? b : tabBtns[i]).focus({preventScroll:true});
      }
    }
    function close() {
      el.removeEventListener('keydown', keys);
      el.hidden = true;
      el.textContent = '';
      if (before && before.isConnected && before.focus) before.focus({preventScroll:true});
      if (onClose) onClose();
    }
    function keys(e) {
      e.stopPropagation(); // keep the game's own keys quiet
      const i = tabBtns.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (i >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        const b = tabBtns[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
        b.click();
        b.focus({preventScroll:true});
      } else if (e.key === 'Tab') {
        const f = [...box.querySelectorAll('button')].filter(b => !b.disabled && b.tabIndex >= 0), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    }
    if (el._metaKeys) el.removeEventListener('keydown', el._metaKeys);
    el._metaKeys = keys;
    el.addEventListener('keydown', keys);
    shut.onclick = close;
    el.textContent = '';
    el.append(box);
    el.hidden = false;
    draw();
    el.scrollTop = 0;
    tabBtns.find(b => b.tabIndex === 0).focus({preventScroll:true});
  }

  return {MINERS, PERKS, GOALS, data, setup, end, buy, choose, css, open};
})();
if (typeof module !== 'undefined') module.exports = META;
