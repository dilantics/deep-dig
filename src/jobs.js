// Optional side jobs, one per layer. `job` is {id, n, failed} plus small notes of its own (t, a, r, c), all plain JSON.
// Flag jobs are only judged on leaving the layer, so progress never tells whether a flag is right.
const JOBS = (() => {
  const secs = (job, dt) => { job.t = (job.t || 0) + dt; return Math.floor(job.t); };
  const once = (job, x) => { job.a = job.a || []; if (!job.a.includes(x)) job.a.push(x); job.n = job.a.length; };
  // How many times something happened in the last `span` seconds; keeps the best count.
  const burst = (G, job, span) => { const now = G.s.time; job.a = (job.a || []).filter(x => now - x <= span); job.a.push(now); job.n = Math.max(job.n, job.a.length); };
  const safe = t => !t.boom && !t.beam;
  const add = ok => (G, a, job) => { if (ok(a, G)) job.n++; };
  const fail = (G, a, job) => { job.failed = true; };
  const zero = (G, a, job) => { job.n = 0; };
  const finish = (G, a, job) => { if (!job.failed) job.n = 1; };
  const J = (id, text, goal, min, reward, on, can) => ({ id, text, goal, min, reward, on, ...(can ? { can } : {}) });
  // can(G), where present, says whether this kind of layer has what the job needs.
  const bugs = G => G.def().bugs > 0, hard = G => G.def().hard >= .08;
  return [
    J('ore5', 'Dig up 5 ore tiles', 5, 0, { ore: 6 }, { loot: add(t => t.was === 'ore') }),
    J('air2', 'Open 2 air pockets', 2, 0, { ore: 6 }, { loot: add(t => t.was === 'air') }),
    J('four', 'Open a safe tile showing 4 or more', 1, 0, { ore: 6 }, { open: add((t, G) => safe(t) && G.count(t) >= 4) }),
    J('five', 'Open a safe tile showing 5 or more', 1, 3, { ore: 14 }, { open: add((t, G) => safe(t) && G.count(t) >= 5) }),
    J('threes', 'Dig 8 safe tiles showing 3 or more', 8, 1, { ore: 10 }, { dig: add((t, G) => safe(t) && G.count(t) >= 3) }),
    J('streak15', 'Dig 15 tiles in a row without hitting a mine', 15, 0, { air: 20 }, { dig: add(safe), blast: zero }),
    J('streak30', 'Dig 30 tiles in a row without hitting a mine', 30, 2, { gear: 'uncommon' }, { dig: add(safe), blast: zero }),
    J('fast', 'Dig 10 safe tiles within 10 seconds', 10, 0, { air: 20 }, { dig(G, t, job) { if (safe(t)) burst(G, job, 10); } }),
    J('rush', 'Get 8 rows into the layer within 20 seconds', 8, 0, { air: 25 }, {
      tick(G, dt, job) { if (secs(job, dt) >= 20) job.failed = true; },
      open(G, t, job) { if (!job.failed) job.n = Math.max(job.n, t.r - G.s.g.layers[G.s.layer].start); } }),
    J('sprint', 'Finish the layer within 75 seconds', 1, 1, { gear: 'uncommon' }, { tick(G, dt, job) { if (secs(job, dt) >= 75) job.failed = true; }, layer: finish }),
    J('columns', 'Dig a safe tile in all 9 columns', 9, 0, { ore: 7 }, { dig(G, t, job) { if (safe(t)) once(job, t.c); } }),
    J('walls', 'Dig 8 safe tiles along the side walls', 8, 0, { ore: 7 }, { dig: add((t, G) => safe(t) && (t.c === 0 || t.c === G.s.W - 1)) }),
    J('plumb', 'Dig 4 safe tiles in a row straight down', 4, 1, { ore: 9 }, { dig(G, t, job) {
      job.n = !safe(t) ? 0 : job.n && t.c === job.c && t.r === job.r + 1 ? job.n + 1 : 1; job.r = t.r; job.c = t.c; } }),
    J('hard3', 'Break 3 hard tiles', 3, 1, { ore: 9 }, { open: add(t => t.cracked && !t.boom) }, hard),
    J('flags8', 'Leave the layer with 8 flags on real mines', 8, 0, { ore: 10 }, { layer(G, a, job) { job.n = a.good; } }),
    J('flagsall', 'Leave with 6 or more flags and none wrong', 1, 1, { air: 25 }, { layer(G, a, job) { if (a.good >= 6 && !a.bad) job.n = 1; } }),
    J('noflags', 'Finish the layer without placing a flag', 1, 2, { gear: 'uncommon' }, { flag(G, t, job) { if (t.flag) job.failed = true; }, layer: finish }),
    J('clean', 'Finish the layer without hitting a mine', 1, 2, { gear: 'rare' }, { blast: fail, layer: finish }),
    J('kill3', 'Kill 3 bugs', 3, 1, { ore: 8 }, { kill: add(() => true) }, bugs),
    J('double', 'Kill 2 bugs within 10 seconds', 2, 2, { ore: 12 }, { kill(G, b, job) { burst(G, job, 10); } }, bugs),
    J('pacifist', 'Finish the layer without killing a bug', 1, 1, { air: 30 }, { kill: fail, layer: finish }, bugs),
    J('nolay', 'Go 25 seconds without a new mine being laid', 25, 1, { ore: 9 }, { tick(G, dt, job) { job.n = secs(job, dt); }, laid(G, t, job) { job.t = 0; job.n = 0; } }, bugs),
    J('tools2', 'Use 2 tools', 2, 0, { ore: 8 }, { tool: add(() => true) }),
    J('kinds2', 'Use 2 different kinds of tool', 2, 1, { ore: 11 }, { tool(G, id, job) { once(job, id); } }),
    J('notools', 'Finish the layer without using a tool', 1, 1, { ore: 10 }, { tool: fail, layer: finish }),
    J('breath', 'Stay above 50 air for 40 seconds in a row', 40, 1, { ore: 10 }, { tick(G, dt, job) { if (G.s.air <= 50) job.t = 0; else job.t = (job.t || 0) + dt; job.n = Math.floor(job.t); } }),
  ];
})();
if (typeof module !== 'undefined') module.exports = JOBS;
