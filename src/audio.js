// Deep Dig sound: everything is synthesised with WebAudio. No files. Every public call is safe with no AudioContext.
const AUDIO = (() => {
  const SFX_VOL = .8, MUS_VOL = .3, MAX_VOICES = 36;
  let ac = null, master, sfx, mus, echo, padG, padF, noise, muted = false, paused = false, asked = 0, voices = 0;
  const last = {}, combo = { n: 0, t: -9 };
  const m = { next: 0, step: 0, kind: -1, deg: 4, bar: 0 };
  const safe = f => (...a) => { try { return f(...a) } catch (e) { return undefined } };
  const num = (v, d) => { v = Number(v); return Number.isFinite(v) ? v : d };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);

  function build() {
    const C = typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext);
    if (!C) return false;
    const c = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g };
    master = gain(muted ? 0 : .7);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
    master.connect(comp); comp.connect(c.destination);
    sfx = gain(SFX_VOL); sfx.connect(master);
    mus = gain(paused ? 0 : MUS_VOL); mus.connect(master);
    // Shared echo for plucks.
    echo = c.createDelay(1.5); echo.delayTime.value = .4;
    const fb = gain(.38), lp = c.createBiquadFilter(), wet = gain(.45);
    lp.type = 'lowpass'; lp.frequency.value = 1800;
    echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(wet); wet.connect(mus);
    // Two seconds of noise, reused by every noisy sound and the pad.
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true;
    padF = c.createBiquadFilter(); padF.type = 'bandpass'; padF.frequency.value = 300; padF.Q.value = 1.2;
    padG = gain(0); src.connect(padF); padF.connect(padG); padG.connect(mus); src.start();
    ac = c; return true;
  }
  const ready = () => ac && (ac.state === 'running' || Date.now() - asked < 800);

  function finish(src, g, extra) {
    voices++;
    src.onended = () => { voices--; try { src.disconnect(); g.disconnect(); if (extra) extra.disconnect() } catch (e) {} };
  }
  function env(g, t, d, v, a) {
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(Math.max(.0002, v), t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
  }
  // One pitched voice: 2 nodes.
  function tone(t, f, d, type, v, to, bus, a = .004) {
    if (voices > MAX_VOICES) return null;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    env(g, t, d, v, a); o.connect(g); g.connect(bus || sfx); finish(o, g); o.start(t); o.stop(t + d + a + .03); return g;
  }
  // One noise voice: 3 nodes.
  function hiss(t, d, type, f, v, to, bus, a = .003) {
    if (voices > MAX_VOICES) return;
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, t); q.Q.value = .9;
    if (to) q.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d);
    env(g, t, d, v, a); s.connect(q); q.connect(g); g.connect(bus || sfx); finish(s, g, q);
    s.start(t, Math.random() * 1.5); s.stop(t + d + a + .03);
  }
  const run = (t, notes, gap, d, type, v, p) => notes.forEach((n, i) => tone(t + i * gap, hz(n) * p, d, type, v));

  // Each effect gets (start time, small random pitch factor, options).
  const FX = {
    dig(t, p) { hiss(t, .06, 'bandpass', 900 * p, .32, 350); tone(t, 180 * p, .06, 'square', .06, 85) },
    ore(t, p) {
      combo.n = t - combo.t < .9 ? Math.min(combo.n + 1, 14) : 0; combo.t = t;
      const s = [0, 2, 4, 7, 9], f = hz(79 + s[combo.n % 5] + 12 * Math.floor(combo.n / 5));
      tone(t, f, .13, 'triangle', .15); tone(t + .045, f * 1.5, .16, 'sine', .09);
    },
    air(t, p) { tone(t, 400 * p, .25, 'sine', .2, 780 * p); tone(t + .08, 560 * p, .2, 'sine', .1, 1050 * p); hiss(t, .25, 'highpass', 2500, .05, 6000) },
    boom(t, p) { hiss(t, .7, 'lowpass', 2600 * p, .75, 90); tone(t, 125 * p, .55, 'sawtooth', .24, 32); tone(t, 70, .7, 'sine', .45, 28) },
    dud(t, p) { hiss(t, .22, 'highpass', 4200, .12, 1500); tone(t + .18, 320 * p, .12, 'triangle', .16, 210) },
    tnt(t, p) { hiss(t, .9, 'lowpass', 3400 * p, .8, 70); tone(t, 95 * p, .8, 'sine', .5, 25); hiss(t + .14, .5, 'bandpass', 700, .3, 160) },
    flag(t, p) { tone(t, 620 * p, .06, 'triangle', .17, 800 * p); hiss(t, .03, 'highpass', 3000, .07) },
    unflag(t, p) { tone(t, 520 * p, .07, 'triangle', .14, 340 * p) },
    bug(t, p) { for (let i = 0; i < 3; i++) tone(t + i * .06, (250 + i * 35) * p, .045, 'sawtooth', .07, 380 * p) },
    laying(t, p) { tone(t, 200 * p, .09, 'sawtooth', .045, 230 * p) },
    laid(t, p) { tone(t, 165 * p, .28, 'square', .11, 70); tone(t + .05, 820 * p, .05, 'sine', .12, 420) },
    swat(t, p) { hiss(t, .06, 'bandpass', 1700 * p, .4, 700); tone(t, 340 * p, .08, 'square', .09, 170) },
    kill(t, p) { hiss(t, .1, 'bandpass', 1300 * p, .45, 400); tone(t, 520 * p, .16, 'square', .1, 110); tone(t + .07, 780 * p, .1, 'triangle', .12, 1040 * p) },
    bosshit(t, p) { hiss(t, .16, 'lowpass', 1500 * p, .5, 200); tone(t, 150 * p, .22, 'sawtooth', .17, 60); tone(t, 610 * p, .12, 'square', .05, 300) },
    clang(t, p) { tone(t, 730 * p, .3, 'square', .05); tone(t, 1130 * p, .38, 'triangle', .11); tone(t, 1870 * p, .22, 'sine', .08); hiss(t, .03, 'highpass', 4000, .15) },
    tip(t, p) { tone(t, 1500 * p, .09, 'sine', .13, 2000 * p); tone(t + .11, 1700 * p, .12, 'sine', .13, 2300 * p) },
    no(t, p) { tone(t, 120 * p, .07, 'square', .07); tone(t + .08, 95 * p, .09, 'square', .07) },
    buy(t, p) { run(t, [77, 81, 84], .06, .14, 'triangle', .15, p); hiss(t, .04, 'highpass', 5000, .09) },
    layer(t) { run(t, [60, 67, 72, 76], .11, .4, 'triangle', .16, 1); tone(t, 65, .7, 'sine', .25) },
    crate(t, p) { hiss(t, .09, 'bandpass', 600 * p, .5, 250); run(t + .1, [72, 76, 79], .06, .18, 'triangle', .14, 1) },
    gem(t, p) { run(t, [84, 88, 91, 96], .055, .28, 'sine', .14, p) },
    shrine(t) { run(t, [50, 57, 62, 65], .13, 1, 'sine', .17, 1); hiss(t, 1, 'bandpass', 500, .08, 1400, null, .3) },
    geode(t, p) { hiss(t, .1, 'bandpass', 1500 * p, .45, 500); run(t + .07, [86, 93, 89, 98], .05, .24, 'sine', .11, p) },
    mushroom(t, p) { tone(t, 230 * p, .16, 'sine', .25, 460 * p); tone(t + .13, 310 * p, .18, 'sine', .18, 190 * p) },
    egg(t, p) { hiss(t, .05, 'highpass', 2200, .25); tone(t + .05, 190 * p, .25, 'sawtooth', .09, 420 * p) },
    hurt(t, p) { tone(t, 300 * p, .22, 'sawtooth', .13, 110); hiss(t, .1, 'lowpass', 1200, .25, 300) },
    revive(t) { run(t, [55, 60, 64, 67, 72], .09, .35, 'triangle', .16, 1); hiss(t, .5, 'highpass', 1200, .1, 6000, null, .15) },
    over(t) { run(t, [67, 63, 60, 55], .2, .5, 'triangle', .17, 1); tone(t + .75, 90, 1.1, 'sine', .3, 34) },
    relic(t) { run(t, [69, 73, 76, 81, 85], .08, .45, 'triangle', .14, 1); tone(t, hz(45), .9, 'sine', .2) },
    setbonus(t) { run(t, [67, 71, 74, 79], .07, .3, 'square', .055, 1); [79, 83, 86].forEach(n => tone(t + .32, hz(n), .8, 'triangle', .11)) },
    tick(t, p) { tone(t, 1050 * p, .03, 'square', .05) },
  };
  const ALIAS = { dynamite: 'tnt', drill: 'tnt', arrive: 'layer' };

  // Per layer: root note, scale, beats per minute, pluck wave, bass wave, pad pitch, pluck chance.
  const MIN = [0, 3, 5, 7, 10], MAJ = [0, 2, 4, 7, 9], SUS = [0, 2, 5, 7, 10], HIR = [0, 2, 3, 7, 8], INS = [0, 1, 5, 7, 8], BLU = [0, 3, 6, 7, 10];
  const S = [
    [45, MIN, 84, 'triangle', 'triangle', 320, .5], [48, MAJ, 78, 'sine', 'triangle', 480, .5],
    [43, SUS, 88, 'triangle', 'sine', 260, .45], [50, MAJ, 92, 'sine', 'sine', 900, .6],
    [41, HIR, 72, 'triangle', 'triangle', 220, .4], [46, MAJ, 96, 'triangle', 'square', 600, .55],
    [40, INS, 68, 'sine', 'sawtooth', 180, .32], [45, BLU, 100, 'square', 'sawtooth', 420, .5],
    [52, SUS, 74, 'sine', 'sine', 1400, .45], [38, MIN, 104, 'sawtooth', 'sawtooth', 340, .45],
    [47, HIR, 80, 'triangle', 'sine', 700, .5], [42, INS, 90, 'square', 'triangle', 280, .4],
    [44, BLU, 66, 'sine', 'triangle', 160, .35], [36, HIR, 108, 'triangle', 'sawtooth', 520, .55],
  ];
  const LOUD = { sine: .22, triangle: .2, square: .055, sawtooth: .065 };
  function index(k) {
    if (typeof k === 'string' && !Number.isFinite(Number(k))) { let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 9973; k = h }
    k = Math.floor(num(k, 0)); return ((k % S.length) + S.length) % S.length;
  }
  // Called for each half beat. Nodes per beat: bass 2, plucks 4, heartbeat 4 or boss drums 5. At most 11.
  function half(t, i, s, danger, boss, len) {
    const [root, sc, , wave, bw, padHz, chance] = s, beat = i >> 1, on = !(i & 1);
    if (on) {
      if (beat % 4 === 0) { m.bar++; m.root = root + (m.bar % 4 === 3 ? sc[3] - 12 : m.bar % 4 === 0 ? sc[2] - 12 : 0) }
      tone(t, hz(m.root), len * (beat % 4 === 0 ? 1.5 : .7), bw, LOUD[bw] * (beat % 2 ? 1 : 1.6), 0, mus, .015);
      // The pad fades by itself if music() is no longer called.
      padF.frequency.setTargetAtTime(padHz * (1 + .3 * Math.sin(m.bar * 1.3)) * (1 + danger * .6), t, 1.2);
      padG.gain.cancelScheduledValues(t); padG.gain.setTargetAtTime(.16 + danger * .06, t, 1); padG.gain.setTargetAtTime(0, t + len * 5, .5);
      if (boss) {
        if (beat % 2) hiss(t, .13, 'bandpass', 1700, .5, 900, mus); else tone(t, 135, .2, 'sine', .75, 42, mus);
      } else if (danger > .35) {
        const v = .8 * Math.min(1, (danger - .35) / .5);
        tone(t, 62, .13, 'sine', v, 40, mus); tone(t + Math.min(.2, len * .55), 54, .15, 'sine', v * .7, 36, mus);
      }
    } else if (boss) tone(t, beat % 4 === 3 ? 110 : 82, .12, 'sine', .4, 45, mus);
    if (Math.random() < chance * (on ? .85 : .55)) {
      m.deg = Math.max(0, Math.min(11, m.deg + Math.round(rnd(-2.4, 2.4))));
      const f = hz(root + 24 + sc[m.deg % 5] + 12 * Math.floor(m.deg / 5));
      const g = tone(t + rnd(0, .012), f, .55, wave, LOUD[wave] * rnd(.6, 1), 0, mus); if (g) g.connect(echo);
    }
  }
  function music(layerKind, danger, boss) {
    if (!ac || paused || muted || ac.state !== 'running') return;
    const now = ac.currentTime; if (m.next > now + .18) return;
    const k = index(layerKind), s = S[k]; danger = Math.max(0, Math.min(1, num(danger, 0)));
    const len = 30 / (s[2] * (1 + danger * .18) * (boss ? 1.25 : 1));
    if (k !== m.kind) { m.kind = k; m.step = 0; m.bar = 0; m.deg = 4; echo.delayTime.setTargetAtTime(len * 1.5, now, .1) }
    if (m.next < now) m.next = now + .05; // first call, or the tab was asleep: never catch up in a burst
    for (let n = 0; m.next <= now + .18 && n < 2; n++) { half(m.next, m.step, s, danger, !!boss, len); m.next += len; m.step = (m.step + 1) % 8 }
  }
  return {
    unlock: safe(() => {
      if (!ac && !build()) return false;
      asked = Date.now();
      if (ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}) }
      return true;
    }),
    play: safe((name, opt) => {
      if (muted || !ready()) return;
      name = String(name); if (Object.hasOwn(ALIAS, name)) name = ALIAS[name];
      if (name === 'flag' && opt && opt.on === false) name = 'unflag';
      if (name === 'swat' && opt && opt.dead) name = 'kill';
      if (!Object.hasOwn(FX, name)) return;
      const t = ac.currentTime + .003, l = last[name];
      if (l !== undefined && t - l < .03) return; // a flood of the same event is one sound
      last[name] = t; FX[name](t, rnd(.94, 1.06), opt || {});
    }),
    music: safe(music),
    pause: safe(v => { paused = !!v; if (ac) mus.gain.setTargetAtTime(paused ? 0 : MUS_VOL, ac.currentTime, .06) }),
    mute: safe(v => { muted = !!v; if (ac) master.gain.setTargetAtTime(muted ? 0 : .7, ac.currentTime, .02) }),
    names: Object.keys(FX),
  };
})();
if (typeof module !== 'undefined') module.exports = AUDIO;
