// Drawing only. Every canvas function takes the 2d context first and leaves it as it found it.
const ART = (() => {
  const TAU = Math.PI * 2, INK = '#120a11', CREAM = '#fff1dc', {sin, cos, abs, floor, min, max, PI} = Math;
  const h = (a, b) => { let n = Math.imul((a | 0) + 11, 374761393) ^ Math.imul((b | 0) + 7, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const wrap = f => (x, ...a) => { x.save(); try { return f(x, ...a); } finally { x.restore(); } };
  const dot = (x, a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, max(0, r), 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, f, q = 0) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, rx, ry, q, 0, TAU); x.fill(); };
  const rect = (x, a, b, w, t, f) => { x.fillStyle = f; x.fillRect(a, b, w, t); };
  const box = (x, a, b, w, t, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, t, r); x.fill(); };
  // points are flat [x,y,x,y..] in local units
  const poly = (x, p, f) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
  const line = (x, p, w, s) => { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
  const arc = (x, a, b, r, p, q, w, s) => { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.arc(a, b, r, p, q); x.stroke(); };
  const unit = (x, a, b, z) => { x.translate(a, b); x.scale(z, z); x.lineCap = x.lineJoin = 'round'; };

  // ---- loot, drawn in a -.5 to .5 box
  const shadow = (x, w = .28) => oval(x, 0, .33, w, .06, '#160b1455');
  const loot = {
    ore(x) { poly(x, [-.28, .14, -.1, -.22, .04, .14], '#1fae93'); poly(x, [-.05, .2, .12, -.28, .28, .16], '#3fe6c4'); poly(x, [.06, .06, .12, -.28, .15, .1], '#d2fff4'); },
    air(x, c) { const y = sin(c * 2) * .03; for (const [p, q, r] of [[-.08, .05, .21], [.17, -.14, .12], [.19, .17, .08]]) { dot(x, p, y + q, r, '#a9defa'); dot(x, p - r * .3, y + q - r * .35, r * .35, '#fff'); } },
    gem(x, c) { shadow(x, .2); poly(x, [-.27, -.06, -.14, -.24, .14, -.24, .27, -.06, 0, .3], '#ff5f8f'); poly(x, [.08, -.06, .27, -.06, 0, .3], '#c22e63'); poly(x, [-.27, -.06, -.14, -.24, -.08, -.06], '#ffc4d6'); poly(x, [-.08, -.06, 0, -.24, .08, -.06], '#ff9dbb');
      const k = max(0, sin(c * 2.2)) * .13; if (k > .02) poly(x, [.2, -.26 - k, .2 + k * .25, -.26 - k * .25, .2 + k, -.26, .2 + k * .25, -.26 + k * .25, .2, -.26 + k, .2 - k * .25, -.26 + k * .25, .2 - k, -.26, .2 - k * .25, -.26 - k * .25], '#fff'); },
    crate(x) { shadow(x, .32); box(x, -.28, -.24, .56, .54, .05, '#8a5a36'); rect(x, -.23, -.19, .46, .44, '#b98352'); line(x, [-.2, .22, .2, -.16], .09, '#8a5a36'); rect(x, -.28, -.24, .56, .09, '#d9a56c'); rect(x, -.28, .2, .56, .1, '#6b4226'); for (const a of [-.22, .22]) { dot(x, a, -.19, .025, '#5e3a22'); dot(x, a, .25, .025, '#d9a56c'); } },
    fossil(x) { oval(x, 0, .03, .31, .29, '#7c6650'); oval(x, -.02, 0, .29, .27, '#eadcbc'); x.strokeStyle = '#9b8160'; x.lineWidth = .055; x.beginPath(); for (let i = 0; i <= 26; i++) { const q = i * .52, r = .025 + i * .0085; x.lineTo(-.02 + cos(q) * r, sin(q) * r); } x.stroke(); for (let i = 0; i < 9; i++) { const q = i * .7; line(x, [-.02 + cos(q) * .2, sin(q) * .19, -.02 + cos(q) * .27, sin(q) * .25], .03, '#c0a881'); } },
    shrine(x, c) { shadow(x, .32); rect(x, -.29, .2, .58, .11, '#6d6280'); rect(x, -.24, .12, .48, .09, '#978bab'); box(x, -.19, -.25, .38, .39, [.18, .18, 0, 0], '#978bab'); box(x, -.12, -.16, .24, .3, [.12, .12, 0, 0], '#2a1836'); const f = sin(c * 9) * .02; poly(x, [-.07, .08, -.06, -.02, f, -.13, .07, -.01, .06, .08], '#b06bff'); poly(x, [-.03, .08, f * .5, -.03, .035, .08], '#f2dcff'); },
    geode(x) { shadow(x); oval(x, 0, .02, .31, .27, '#5d5268'); oval(x, -.03, -.02, .27, .23, '#877a94'); oval(x, .03, .03, .22, .18, '#f3e6ff'); oval(x, .03, .03, .19, .15, '#6b2fb0'); for (let i = 0; i < 7; i++) { const q = i * TAU / 7; poly(x, [.03 + cos(q - .35) * .19, .03 + sin(q - .35) * .15, .03 + cos(q) * .05, .03 + sin(q) * .04, .03 + cos(q + .35) * .19, .03 + sin(q + .35) * .15], i % 2 ? '#a55cf0' : '#d3a4ff'); } },
    spring(x, c) { oval(x, 0, .2, .33, .13, '#6f7f94'); oval(x, 0, .18, .28, .09, '#2f8fe0'); oval(x, -.05, .16, .15, .035, '#8fd3ff'); for (const m of [-1, 1]) { x.strokeStyle = '#5fbcff'; x.lineWidth = .07; x.beginPath(); x.moveTo(0, .16); x.quadraticCurveTo(m * .02, -.38, m * .2, .06); x.stroke(); } for (let i = 0; i < 3; i++) { const q = (c * .9 + i / 3) % 1; dot(x, (i - 1) * .13 * (1 + q), -.12 - sin(q * PI) * .16, .035, '#d8f2ff'); } },
    mushroom(x) { shadow(x, .24); box(x, .1, .06, .1, .24, .04, '#e8d6b4'); oval(x, .15, .07, .14, .09, '#e0483c'); box(x, -.14, -.02, .17, .33, .07, '#fff1dc'); rect(x, -.02, .05, .05, .22, '#d9c39c'); x.fillStyle = '#ff5a4d'; x.beginPath(); x.ellipse(-.055, .03, .27, .3, 0, PI, TAU); x.fill(); x.fillStyle = '#b8322c'; x.fillRect(-.325, .02, .54, .035); dot(x, -.16, -.08, .05, CREAM); dot(x, .01, -.16, .055, CREAM); dot(x, .11, -.03, .04, CREAM); },
    egg(x, c) { shadow(x, .22); x.rotate(sin(c * 7) * (sin(c * 1.3) > .5 ? .1 : 0)); oval(x, 0, .02, .21, .28, '#a8c94a'); oval(x, -.03, -.01, .17, .24, '#d5ef7c'); dot(x, -.07, .08, .05, '#7d9c2c'); dot(x, .07, -.04, .06, '#7d9c2c'); dot(x, .05, .16, .035, '#7d9c2c'); dot(x, -.05, -.12, .035, '#7d9c2c'); oval(x, -.1, -.08, .03, .06, '#fff', .4); },
  };
  const tile = wrap((x, id, cx, cy, z, clock = 0) => { const f = loot[id]; if (f) { unit(x, cx, cy, z); f(x, clock + cx * .01); } });

  // ---- undug rock, one texture per layer kind. l lit, d shade, a..e hashes, coordinates 0 to 1
  const tex = [
    (x, l, d, a, b, c) => { x.strokeStyle = d; x.lineWidth = .05; for (let i = 0; i < 2; i++) { const s = .25 + i * .4 + a * .15; x.beginPath(); x.moveTo(s, .12); x.quadraticCurveTo(s + (b - .5) * .5, .4, s + (c - .5) * .3, .55 + b * .25); x.stroke(); line(x, [s + (b - .5) * .2, .36, s + (a < .5 ? .15 : -.15), .52], .035, d); } dot(x, .2 + c * .6, .76, .045, l); },
    (x, l, d, a, b) => { for (let i = 0; i < 3; i++) { const y = .34 + i * .19; x.strokeStyle = i === 1 ? l : d; x.lineWidth = .07; x.beginPath(); x.moveTo(.08, y); x.quadraticCurveTo(.3, y + (a - .5) * .16, .5, y); x.quadraticCurveTo(.7, y - (b - .5) * .16, .92, y); x.stroke(); } },
    (x, l, d, a, b, c) => { for (const [p, q, r] of [[.27 + a * .1, .42, .1], [.65, .35 + b * .12, .07], [.6 + c * .12, .7, .11], [.3, .75, .05]]) { dot(x, p, q, r, l); dot(x, p + .018, q + .018, r * .8, d); } },
    (x, l, d, a, b) => { poly(x, [.12, .85, .2 + a * .1, .35, .42, .85], d); poly(x, [.5, .88, .62 + b * .15, .28, .86, .88], d); poly(x, [.2 + a * .1, .35, .31, .6, .42, .85], l); poly(x, [.62 + b * .15, .28, .74, .55, .86, .88], l); },
    (x, l, d, a, b) => { const p = .34 + a * .3, q = .46 + b * .14; oval(x, p, q - .02, .2, .17, l); oval(x, p, q + .01, .17, .14, d); oval(x, p + .01, q + .03, .11, .09, '#160b1488'); dot(x, .8 - a * .5, .78, .05, d); },
    (x, l, d, a, b) => { poly(x, [.08, .3, .45, .22, .55 + a * .1, .55, .3, .7], d); poly(x, [.6, .25, .9, .35, .85, .7, .62 + a * .1, .55], d); line(x, [.09, .3, .45, .22, .55 + a * .1, .55, .85, .7 + b * .1], .035, l); },
    (x, l, d, a, b) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(x, .1 + j * .42 - (i % 2) * .02, .24 + i * .22, .36 + (a - .5) * .06, .15, .05, (i + j + (b > .5)) % 2 ? d : l + '99'); },
    (x, l, d, a) => { for (let i = 0; i < 4; i++) line(x, a > .5 ? [.12, .4 + i * .15, .3 + i * .18, .2 + i * .05] : [.88, .4 + i * .15, .7 - i * .18, .2 + i * .05], .05, i % 2 ? l : d); },
    (x, l, d, a, b, c) => { line(x, [.1, .3 + a * .3, .4, .5, .55, .35 + b * .3, .9, .6 + c * .2], .1, d); line(x, [.1, .28 + a * .3, .4, .48, .55, .33 + b * .3, .9, .58 + c * .2], .045, l); },
    (x, l, d, a, b) => { for (let i = 0; i < 9; i++) dot(x, .16 + (i % 3) * .32 + h(i, a * 99) * .1, .32 + floor(i / 3) * .22 + h(i, b * 99) * .06, .025 + h(i, 5 + a * 9) * .035, i % 3 ? d : l); },
    (x, l, d, a, b) => { const p = .4 + a * .2, q = .5 + b * .1; for (const r of [.3, .2, .1]) arc(x, p, q, r, .3 + a, 5 + a, .05, r === .2 ? l : d); },
    (x, l, d, a, b) => { poly(x, [.3 + a * .1, .28, .55, .5, .3, .82, .1, .55], d); poly(x, [.3 + a * .1, .28, .55, .5, .3, .5], l); poly(x, [.72, .4 + b * .1, .88, .62, .7, .86, .56, .66], d); },
    (x, l, d, a, b) => { for (let i = 0; i < 4; i++) { const p = .15 + i * .22; rect(x, p, .26, .035, .6, i % 2 ? l : d); line(x, [p + .02, .4 + h(i, a * 50) * .2, p + .13, .5 + h(i, b * 50) * .2], .035, d); } },
    (x, l, d, a, b, c) => { for (let i = 0; i < 4; i++) { const p = .25 + (i % 2) * .45 + a * .08, q = .38 + floor(i / 2) * .32, r = .11 + h(i, c * 40) * .04; dot(x, p, q, r, d); arc(x, p, q, r, PI, PI * 1.7, .04, l); } },
  ];
  const rock = wrap((x, t, px, py, z, pal, near) => {
    const [m, l, d] = pal, a = h(t.r, t.c), b = h(t.c * 5 + 3, t.r * 11), c = h(t.r * 7 + 1, t.c * 3);
    rect(x, px, py, z, z, d); box(x, px + 1, py + 1, z - 2, z - 4, z * .16, m); box(x, px + 1, py + 1, z - 2, z * .15, z * .1, l);
    x.translate(px, py); x.scale(z, z); x.lineCap = x.lineJoin = 'round';
    x.globalAlpha = .62; tex[((t.k | 0) % 14 + 14) % 14](x, l, d, a, b, c); x.globalAlpha = 1;
    if (t.hard > 0) { box(x, .04, .04, .92, .88, .14, '#cfd8e633'); const p = [.5, .08, .42 + a * .14, .32, .56, .5, .44, .7, .54, .92]; line(x, p, .075, '#120a11cc'); line(x, [.56, .5, .78, .42 + b * .1, .92, .54], .05, '#120a11cc'); if (t.hard > 1) { line(x, [.44, .32, .22, .4, .08, .34], .05, '#120a11cc'); line(x, [.44, .7, .24, .78], .05, '#120a11cc'); } for (const [u, v] of [[.12, .14], [.88, .14], [.12, .84], [.88, .84]]) dot(x, u, v, .045, '#e6edf5'); }
    if (!near) rect(x, 0, 0, 1, 1, '#160b1466');
  });

  // ---- bugs. Local units, head up. leg wiggle comes from k
  const legs = (x, k, w = .36, n = 3, s = .11) => { for (let i = 0; i < n; i++) for (const m of [-1, 1]) { const y = (i - (n - 1) / 2) * s + .04; line(x, [m * .1, y, m * w * .7, y - .03, m * w, y + .06 + sin(k + i * 2 + m) * .05], .05, INK); } };
  const eyes = (x, y = -.27, w = .06, r = .05) => { for (const m of [-1, 1]) { dot(x, m * w, y, r, '#fff'); dot(x, m * w, y - .01, r * .5, INK); } };
  const half = (x, rx, ry, y, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(0, y, rx, ry, 0, -PI / 2, PI / 2); x.fill(); };
  const wing = (x, k, w, t, f, y = -.04) => { const s = .55 + abs(sin(k)) * .45; for (const m of [-1, 1]) { oval(x, m * w * s * .8, y - .06, w * s, t, f, m * -.45); oval(x, m * w * s * .65, y + .15, w * .65 * s, t * .75, f, m * .5); } };
  const art = {
    layer(x, k) { legs(x, k); oval(x, 0, .07, .23, .27, '#ff6fae'); half(x, .23, .27, .07, '#b83377'); rect(x, -.02, -.18, .04, .5, '#7d1f4f'); dot(x, -.11, .04, .05, CREAM); dot(x, .1, .16, .045, CREAM); dot(x, 0, -.23, .14, '#3a1230'); eyes(x); },
    chewer(x, k) { legs(x, k, .34); box(x, -.2, -.12, .4, .46, .14, '#ff9a3d'); rect(x, .03, -.06, .17, .34, '#c9631a'); rect(x, -.2, .04, .4, .05, '#8a3f12'); rect(x, -.2, .17, .4, .05, '#8a3f12'); box(x, -.2, -.3, .4, .24, .1, '#7a3310'); const j = abs(sin(k * .7)) * .07; for (const m of [-1, 1]) poly(x, [m * .19, -.28, m * (.17 + j), -.47, m * (.01 + j), -.42, m * .07, -.28], '#ffe9c4'); eyes(x, -.2, .09, .05); },
    leech(x, k) { x.strokeStyle = '#3b1f66'; x.lineWidth = .25; const p = i => sin(k * .5 + i) * .09; x.beginPath(); x.moveTo(p(0), -.24); x.bezierCurveTo(p(1) * 2, -.05, p(2) * 2, .12, p(3), .3); x.stroke(); x.strokeStyle = '#8f5be0'; x.lineWidth = .18; x.stroke(); x.strokeStyle = '#c9a4ff'; x.lineWidth = .05; x.setLineDash([.02, .1]); x.stroke(); x.setLineDash([]); dot(x, p(0), -.29, .14, '#8f5be0'); dot(x, p(0), -.33, .085, '#3a0d2e'); for (let i = 0; i < 5; i++) { const q = i * TAU / 5; dot(x, p(0) + cos(q) * .065, -.33 + sin(q) * .065, .022, '#fff'); } },
    glutton(x, k) { legs(x, k, .44, 3, .15); oval(x, 0, .07, .35, .33, '#7ccf4a'); half(x, .35, .33, .07, '#4c9628'); oval(x, 0, .02, .22, .15 + sin(k * .4) * .03, '#3a1230'); for (let i = -2; i < 3; i++) poly(x, [i * .075 - .03, -.09, i * .075 + .03, -.09, i * .075, -.02], '#fff'); oval(x, 0, .11, .1, .045, '#ff6f7f'); eyes(x, -.23, .1, .075); },
    armor(x, k) { legs(x, k, .37); box(x, -.26, -.17, .52, .5, .16, '#8fa1b8'); box(x, 0, -.17, .26, .5, [0, .16, .16, 0], '#5d6f88'); rect(x, -.26, -.02, .52, .04, '#36435a'); rect(x, -.26, .14, .52, .04, '#36435a'); for (const m of [-1, 1]) { dot(x, m * .18, -.09, .03, '#e9f1fb'); dot(x, m * .18, .08, .03, '#e9f1fb'); } poly(x, [-.15, -.15, -.13, -.33, 0, -.48, .13, -.33, .15, -.15], '#36435a'); eyes(x, -.24, .065, .045); },
    moth(x, k) { wing(x, k * .8, .26, .17, '#d9b98c'); for (const m of [-1, 1]) dot(x, m * .22, -.1, .055, '#8a5a36'); box(x, -.07, -.17, .14, .43, .07, '#8a6a4a'); for (const y of [0, .1]) rect(x, -.07, y, .14, .035, '#5e4430'); dot(x, 0, -.2, .1, '#fff1dc'); for (const m of [-1, 1]) line(x, [m * .04, -.28, m * .1, -.38, m * .19, -.41], .035, '#5e4430'); eyes(x, -.21, .045, .035); },
    bomber(x, k) { legs(x, k, .37); dot(x, 0, .08, .27, '#8c7a96'); dot(x, .015, .095, .245, '#574560'); dot(x, -.09, -.03, .06, '#b9a8c2'); rect(x, -.26, .07, .52, .07, '#ff5a4d'); box(x, -.08, -.27, .16, .1, .02, '#8c7a86'); x.strokeStyle = '#d9b98c'; x.lineWidth = .045; x.beginPath(); x.moveTo(0, -.27); x.quadraticCurveTo(.02, -.42, .15, -.39); x.stroke(); dot(x, .16, -.39, .07 + sin(k * 2) * .02, '#ff8a3d'); dot(x, .16, -.39, .035, '#fff3a8'); eyes(x, -.05, .09, .055); },
    golden(x, k) { legs(x, k, .35); oval(x, 0, .07, .23, .27, '#ffd23f'); half(x, .23, .27, .07, '#e0a11b'); line(x, [0, -.17, 0, .32], .035, '#9a6410'); oval(x, -.1, -.02, .04, .1, '#fffbe0', .3); dot(x, 0, -.23, .13, '#9a6410'); eyes(x); for (let i = 0; i < 3; i++) { const q = max(0, sin(k * .25 + i * 2.1)) * .09, a = [-.33, .34, .2][i], b = [-.2, -.05, .38][i]; poly(x, [a, b - q, a + q * .3, b, a, b + q, a - q * .3, b], '#fffbe0'); poly(x, [a - q, b, a, b - q * .3, a + q, b, a, b + q * .3], '#fffbe0'); } },
    queen(x, k) { x.scale(1.22, 1.22); wing(x, k * .7, .2, .1, '#fff1dc99'); legs(x, k, .34); oval(x, 0, .14, .2, .28, '#ffcf5a'); half(x, .2, .28, .14, '#c98a1b'); for (const y of [.06, .17, .28]) rect(x, -.15, y, .3, .04, '#7a3a10'); dot(x, 0, -.17, .15, '#b83377'); eyes(x, -.18, .065, .05); poly(x, [-.14, -.27, -.17, -.44, -.06, -.35, 0, -.48, .06, -.35, .17, -.44, .14, -.27], '#3fe6c4'); dot(x, 0, -.32, .03, '#ff5a4d'); },
    shellback(x, k, b) { if (!b.shut) { legs(x, k, .4); dot(x, 0, -.27, .13, '#7fd6b0'); eyes(x, -.3); } oval(x, 0, .06, .31, .28, '#1f6b58'); oval(x, -.02, .03, .27, .24, '#35a184'); poly(x, [-.1, -.08, .06, -.08, .14, .04, .06, .16, -.1, .16, -.18, .04], '#1f6b58'); poly(x, [-.08, -.05, .04, -.05, .1, .04, .04, .13, -.08, .13, -.14, .04], '#6fd9b4'); for (const p of [[-.08, -.08, -.12, -.17], [.06, -.08, .11, -.16], [.14, .04, .25, .05], [.06, .16, .1, .25], [-.1, .16, -.13, .24]]) line(x, p, .035, '#1f6b58'); },
    lanternmoth(x, k) { const g = .3 + sin(k * .2) * .03; dot(x, 0, .18, g, '#ffe27a22'); wing(x, k * .8, .27, .15, '#4a5fb8'); for (const m of [-1, 1]) dot(x, m * .22, -.1, .06, '#9fe8ff'); box(x, -.07, -.18, .14, .28, .07, '#26305e'); oval(x, 0, .2, .13, .16, '#ffd23f'); oval(x, -.02, .18, .07, .1, '#fffbe0'); rect(x, -.11, .06, .22, .045, '#26305e'); dot(x, 0, -.21, .1, '#26305e'); eyes(x, -.22, .05, .042); for (const m of [-1, 1]) line(x, [m * .04, -.29, m * .13, -.4], .035, '#9fe8ff'); },
  };
  const bug = wrap((x, b, cx, cy, z, clock) => {
    if (b.lay || b.chew) cx += sin(clock * 40) * z * .03;
    unit(x, cx, cy, z); oval(x, 0, .36, .25, .05, '#160b1444');
    x.save(); (art[b.kind] || art.layer)(x, clock * 14 + (b.id | 0), b); x.restore();
    if (b.shut && b.kind !== 'shellback') { oval(x, 0, .05, .34, .32, '#9fb4cc88'); arc(x, 0, .05, .32, PI, PI * 1.6, .05, '#e9f1fb'); }
    const n = min(12, b.max | 0); if (n > 1) { const g = min(.13, .8 / n); box(x, -g * n / 2 - .02, .395, g * n + .04, .13, .06, '#120a11cc'); for (let i = 0; i < n; i++) dot(x, (i - (n - 1) / 2) * g, .46, min(.045, g * .42), i < b.hp ? '#ff5a4d' : '#6b4a5c'); }
  });

  const miner = wrap((x, cx, cy, z, clock, swing = 0, look) => {
    const L = {hat: '#ffd23f', shirt: '#3d74c9', beard: '#8a3f22', ...(look || {})};
    unit(x, cx, cy, z); oval(x, 0, .4, .26, .07, '#0006'); x.translate(0, sin(clock * 3) * .015);
    x.save(); x.translate(.26, .04); x.rotate(swing > 0 ? -.9 + swing * 5 : .3); rect(x, -.03, -.3, .06, .5, '#b98352'); x.fillStyle = '#dfe6ee'; x.beginPath(); x.moveTo(-.24, -.2); x.quadraticCurveTo(0, -.44, .24, -.2); x.quadraticCurveTo(0, -.31, -.24, -.2); x.fill(); x.restore();
    box(x, -.15, .28, .13, .12, .04, '#3a2430'); box(x, .03, .28, .13, .12, .04, '#3a2430');
    box(x, -.19, .02, .38, .32, .09, L.shirt); box(x, .04, .04, .15, .3, .06, '#0003'); rect(x, -.19, .22, .38, .05, '#3a2430'); rect(x, -.03, .215, .06, .06, '#ffd23f');
    dot(x, 0, -.08, .18, '#f0b88c'); x.fillStyle = L.beard; x.beginPath(); x.arc(0, -.02, .17, .1, 3.04); x.fill(); oval(x, 0, -.03, .04, .03, '#d9966a');
    dot(x, -.06, -.09, .025, '#21141f'); dot(x, .07, -.09, .025, '#21141f');
    x.fillStyle = L.hat; x.beginPath(); x.arc(0, -.14, .21, PI, 0); x.fill(); x.fillStyle = '#0002'; x.beginPath(); x.arc(0, -.14, .21, -PI / 2.6, 0); x.lineTo(.07, -.14); x.fill();
    box(x, -.26, -.17, .52, .06, .03, L.hat); box(x, -.26, -.14, .52, .03, .015, '#0003'); dot(x, 0, -.24, .075, '#fffbe0');
  });

  // ---- faint floor marks in dug tunnel
  const floorArt = [
    x => { line(x, [.24, .7, .7, .8], .06, CREAM); for (const [a, b] of [[.22, .67], [.23, .74], [.72, .77], [.71, .84]]) dot(x, a, b, .045, CREAM); },
    x => { for (let i = 0; i < 3; i++) line(x, [.15, .7 + i * .08, .4, .74 + i * .08, .85, .69 + i * .08], .03, CREAM); },
    x => { for (const [a, b, r] of [[.25, .75, .08], [.45, .82, .05], [.75, .72, .1]]) arc(x, a, b, r, 0, TAU, .03, '#b8ffb0'); },
    x => { poly(x, [.15, .88, .24, .62, .33, .88], '#9fe8ff'); poly(x, [.68, .88, .8, .55, .88, .88], '#9fe8ff'); },
    x => { for (const a of [.2, .34, .75]) { rect(x, a - .015, .76, .03, .12, CREAM); oval(x, a, .76, .07, .04, '#ffb0d0'); } },
    x => { line(x, [.12, .8, .35, .72, .5, .84, .85, .74], .035, '#ff8a3d'); },
    x => { oval(x, .5, .8, .33, .07, '#7cc8ff'); oval(x, .42, .78, .14, .02, '#fff'); },
    x => { for (const [a, b] of [[.2, .8], [.42, .7], [.64, .84], [.82, .72]]) dot(x, a, b, .035, '#ff8a3d'); },
    x => { dot(x, .3, .74, .1, CREAM); rect(x, .24, .78, .12, .08, CREAM); dot(x, .265, .74, .025, INK); dot(x, .335, .74, .025, INK); },
  ];
  const back = wrap((x, k, px, py, z, r, c) => { const q = h(r * 3 + 5, c * 7 + 2); if (q > .115) return; x.translate(px, py); x.scale(z, z); x.lineCap = 'round'; x.globalAlpha = .1; floorArt[(k | 0) % 9](x); });

  // ---- drifting air. mode by layer kind, positions come only from the clock
  const DRIFT = ['dust', 'dust', 'bubble', 'spark', 'spore', 'ember', 'bubble', 'ember', 'spore', 'snow', 'spark', 'dust', 'ember', 'snow'];
  const TINT = {dust: '#ffe6bd', bubble: '#a9e8d0', spark: '#bfeaff', spore: '#c8f08a', ember: '#ff9a3d', snow: '#ffffff'};
  const ambient = wrap((x, k, vw, vh, clock) => {
    const m = DRIFT[(k | 0) % 14], n = min(30, 10 + floor(vw * vh / 40000)), up = m === 'bubble' || m === 'ember' ? -1 : 1; x.fillStyle = x.strokeStyle = TINT[m]; x.lineWidth = 1.2;
    for (let i = 0; i < n; i++) { const a = h(i, 41), b = h(i, 97), s = 8 + b * 22, H = vh + 40, y = (((b * H + up * clock * s) % H) + H) % H - 20, X = a * vw + sin(clock * (.3 + a * .6) + i) * 18, r = 1 + h(i, 3) * 2;
      x.globalAlpha = (m === 'spark' ? max(0, sin(clock * 2 + i * 1.7)) : .6 + .4 * sin(clock + i)) * .4; x.beginPath(); if (m === 'spark') { x.moveTo(X, y - r * 2); x.lineTo(X + r, y); x.lineTo(X, y + r * 2); x.lineTo(X - r, y); x.fill(); } else { x.arc(X, y, m === 'bubble' ? r * 1.7 : r, 0, TAU); m === 'bubble' ? x.stroke() : x.fill(); } }
  });

  // ---- wall features, drawn in a 0..1 square and fitted to w,h
  const feats = [
    (x, l, d) => { arc(x, .5, .5, .36, 0, TAU, .16, d); arc(x, .48, .48, .35, 0, TAU, .1, l); x.strokeStyle = l; x.lineWidth = .06; x.beginPath(); for (let i = 0; i < 20; i++) x.lineTo(.48 + cos(i * .6) * i * .012, .48 + sin(i * .6) * i * .012); x.stroke(); for (let i = 0; i < 12; i++) { const q = i * TAU / 12; line(x, [.48 + cos(q) * .3, .48 + sin(q) * .3, .48 + cos(q) * .39, .48 + sin(q) * .39], .025, d); } },
    x => { rect(x, .3, 0, .16, .62, '#6f7f94'); rect(x, .3, 0, .05, .62, '#a9b8ca'); rect(x, .3, .5, .7, .16, '#6f7f94'); rect(x, .38, .5, .62, .05, '#a9b8ca'); rect(x, .26, .2, .24, .07, '#4c596b'); rect(x, .72, .46, .07, .24, '#4c596b'); arc(x, .6, .4, .1, 0, TAU, .04, '#ff5a4d'); rect(x, .585, .4, .03, .12, '#4c596b'); },
    x => { rect(x, .02, .88, .96, .04, '#8c98a8'); poly(x, [.1, .4, .9, .4, .78, .76, .22, .76], '#6b4a3a'); poly(x, [.58, .4, .9, .4, .78, .76, .56, .76], '#4a3128'); rect(x, .07, .36, .86, .07, '#a87450'); for (const [a, b] of [[.25, .34], [.42, .28], [.6, .3], [.75, .35]]) poly(x, [a - .1, .37, a, b - .1, a + .1, .37], '#3fe6c4'); for (const a of [.32, .68]) { dot(x, a, .8, .1, '#2b1a28'); dot(x, a, .8, .04, '#a9b8ca'); } },
    x => { for (const [a, b, w, f, g] of [[.25, .4, .1, '#5a3fb0', '#9a7cf0'], [.75, .35, .1, '#5a3fb0', '#9a7cf0'], [.5, .1, .14, '#7a4fd8', '#c9a4ff'], [.38, .55, .09, '#5a3fb0', '#c9a4ff'], [.64, .55, .08, '#5a3fb0', '#c9a4ff']]) { poly(x, [a - w, .92, a - w, b + .15, a, b, a + w, b + .15, a + w, .92], f); poly(x, [a - w, .92, a - w, b + .15, a, b, a, .92], g); } },
    x => { const c = '#eadcbc'; dot(x, .26, .3, .15, c); rect(x, .2, .38, .15, .1, c); dot(x, .22, .3, .04, INK); dot(x, .32, .3, .035, INK); line(x, [.36, .42, .55, .5, .86, .56], .05, c); for (let i = 0; i < 4; i++) arc(x, .46 + i * .09, .57 + i * .012, .1, -.6, 1.6, .03, c); line(x, [.44, .5, .3, .68, .42, .8], .04, c); line(x, [.86, .56, .8, .76, .94, .86], .045, c); },
    x => { rect(x, .12, .15, .1, .8, '#8a5a36'); rect(x, .78, .15, .1, .8, '#5e3a22'); rect(x, .04, .1, .92, .12, '#a87450'); rect(x, .485, .22, .03, .14, '#2b1a28'); dot(x, .5, .48, .26, '#ffd23f22'); box(x, .4, .36, .2, .24, .04, '#4c596b'); rect(x, .43, .4, .14, .16, '#ffe27a'); },
  ];
  const wall = wrap((x, k, px, py, w, t, seed = 0) => { const q = min(w, t); x.translate(px + (w - q) / 2, py + (t - q) / 2); x.scale(q, q); x.lineCap = x.lineJoin = 'round'; x.globalAlpha = .75; feats[floor(h(seed, (k | 0) + 13) * feats.length)](x, '#eadcbc', '#7c6650'); });

  // ---- gear icons, 28x28
  const P = (d, f) => `<path d="${d}" fill="${f}"/>`, S = (d, c, w = 2.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, C = (a, b, r, f) => `<circle cx="${a}" cy="${b}" r="${r}" fill="${f}"/>`, R = (a, b, w, t, f, r = 0) => `<rect x="${a}" y="${b}" width="${w}" height="${t}" rx="${r}" fill="${f}"/>`;
  const icons = {
    tank: R(8, 7, 12, 18, '#5fbcff', 5) + R(15, 7, 5, 18, '#2f7fc4', 4) + R(11, 3, 6, 4, '#a9b8ca', 1) + R(8, 14, 12, 3, CREAM),
    filter: R(5, 9, 18, 13, '#6f7f94', 4) + S('M9 13v5M14 13v5M19 13v5', '#dfe6ee') + R(10, 5, 8, 4, '#a9b8ca', 1),
    suit: P('M9 4h10l5 6-4 4v11H8V14l-4-4z', '#ff8a3d') + P('M14 4h5l5 6-4 4v11h-6z', '#c9631a') + R(8, 17, 12, 3, '#fff3a8'),
    fuse: C(12, 17, 8, '#4a3546') + C(9, 14, 2, '#8c7a86') + S('M17 10c1-4 4-4 6-3', '#d9b98c') + C(23, 7, 3, '#ff8a3d') + C(23, 7, 1.4, '#fff3a8'),
    nose: P('M12 4c0 7-7 10-7 15 0 4 5 5 8 3 3 3 9 1 9-3 0-5-5-7-6-15z', '#f0b88c') + C(10, 20, 2, '#8a3f22') + C(17, 20, 2, '#8a3f22'),
    lungs: P('M12 9c-5 0-8 7-8 12 0 4 8 3 8-1z', '#ff8fb0') + P('M16 9c5 0 8 7 8 12 0 4-8 3-8-1z', '#d9527c') + S('M14 3v8M14 9l-3 3M14 9l3 3', CREAM, 2),
    swatter: S('M7 25l7-11', '#b98352', 3) + R(11, 2, 12, 13, '#ff5a4d', 3) + S('M15 4v9M19 4v9M13 7h8M13 11h8', '#ffc0b8', 1.2),
    detector: S('M20 3L11 19', '#a9b8ca', 3) + `<ellipse cx="10" cy="21" rx="8" ry="4" fill="#3fe6c4"/><ellipse cx="10" cy="21" rx="4" ry="1.8" fill="#14524a"/>` + S('M18 3h5', '#ff8a3d', 3),
    boots: P('M9 4h8v11l7 4v5H7z', '#a87450') + R(7, 22, 17, 3, '#3a2430', 1) + R(9, 4, 8, 3, '#d9a56c'),
    reserve: R(4, 8, 9, 16, '#5fbcff', 4) + R(15, 8, 9, 16, '#3fe6c4', 4) + S('M8 8V5h11v3', '#a9b8ca'),
    dynamite: R(5, 10, 6, 15, '#ff5a4d', 1) + R(11, 10, 6, 15, '#e0483c', 1) + R(17, 10, 6, 15, '#b8322c', 1) + R(4, 15, 20, 4, CREAM) + S('M14 10c0-5 4-3 5-6', '#d9b98c', 2) + C(19, 4, 2.2, '#ffd23f'),
    drill: P('M8 12h12l-6 14z', '#dfe6ee') + S('M9 16l8-2M11 20l5-2', '#6f7f94', 2) + R(6, 4, 16, 8, '#ff8a3d', 2) + R(6, 9, 16, 3, '#c9631a'),
    canary: `<ellipse cx="13" cy="17" rx="8" ry="7" fill="#ffd83d"/>` + C(18, 10, 5, '#ffd83d') + C(19, 9, 1.3, '#21141f') + P('M22 9l5 2-5 2z', '#ff8a3d') + P('M12 15l-9 3 7 4z', '#e0a800'),
    spray: R(7, 11, 12, 14, '#7ccf4a', 2) + R(10, 6, 6, 5, '#a9b8ca', 1) + R(7, 16, 12, 4, CREAM) + C(21, 6, 1.5, '#dfe6ee') + C(25, 4, 1.5, '#dfe6ee') + C(25, 9, 1.5, '#dfe6ee'),
    air: C(12, 16, 8, '#a9defa') + C(9, 13, 2.5, '#fff') + C(21, 8, 4, '#a9defa') + C(20, 7, 1.3, '#fff'),
    ore: P('M3 22L10 8l6 14z', '#1fae93') + P('M10 23l8-19 7 19z', '#3fe6c4') + P('M16 18l2-14 2 16z', '#d2fff4'),
    bug: S('M5 11l5 3M4 17h6M5 23l5-3M23 11l-5 3M24 17h-6M23 23l-5-3', '#c9a4ff', 2) + `<ellipse cx="14" cy="17" rx="6" ry="8" fill="#ff6fae"/>` + R(13, 10, 2, 15, '#b83377') + C(14, 8, 4, '#8f3a6a') + C(12, 7, 1.2, '#fff') + C(16, 7, 1.2, '#fff'),
    blast: P('M14 2l3 7 7-3-3 7 6 4-7 1 1 8-7-5-7 5 1-8-7-1 6-4-3-7 7 3z', '#ff8a3d') + C(14, 15, 4, '#fff3a8'),
    flag: R(7, 3, 3, 22, CREAM, 1) + P('M10 4l14 6-14 6z', '#ff5a4d'),
    light: R(9, 9, 10, 13, '#ffe27a', 2) + R(7, 21, 14, 4, '#6f7f94', 1) + R(8, 6, 12, 4, '#6f7f94', 1) + S('M10 6c0-5 8-5 8 0', '#a9b8ca', 2) + C(14, 16, 3, '#fff'),
    luck: C(10, 9, 5, '#7ccf4a') + C(18, 9, 5, '#5fb234') + C(10, 17, 5, '#5fb234') + C(18, 17, 5, '#7ccf4a') + S('M14 13c0 6 1 9 4 12', '#4c9628'),
    speed: P('M16 2L5 16h7l-2 10 12-15h-8z', '#ffd23f') + P('M16 2l-2 9h8L10 26l3-12z', '#e0a11b'),
    skull: C(14, 12, 9, '#eadcbc') + R(9, 17, 10, 7, '#eadcbc', 2) + C(10.5, 12, 2.6, '#7a2fb8') + C(17.5, 12, 2.6, '#7a2fb8') + S('M12.5 21v3M15.5 21v3', '#7c6650', 1.3),
    heart: P('M14 25C2 16 3 5 9 5c3 0 5 3 5 3s2-3 5-3c6 0 7 11-5 20z', '#ff5a4d') + C(9, 10, 2, '#ffc0b8'),
    coin: C(14, 14, 10, '#e0a11b') + C(13, 13, 9, '#ffd23f') + R(11.5, 8, 3, 10, '#e0a11b', 1),
    pick: S('M8 24L18 9', '#b98352', 3.5) + P('M6 6Q17 1 25 14Q16 7 6 6z', '#dfe6ee'),
  };
  // loose word matches, so new gear lands on a fitting picture
  const words = [[/dyna|tnt|bomb/, 'dynamite'], [/drill|bore/, 'drill'], [/bird|canar|feather/, 'canary'], [/spray|poison/, 'spray'], [/boot|shoe/, 'boots'], [/lung|breath/, 'lungs'], [/lamp|lantern|torch|candle/, 'light'], [/coin|purse|wallet|bank/, 'coin'], [/heart|life/, 'heart'], [/pick|hammer/, 'pick'], [/clover|charm|dice/, 'luck'], [/suit|vest|plate/, 'suit'], [/skull|bone/, 'skull']];
  const gearIcon = item => { const g = item || {}, id = String(g.id || ''), tags = g.tags || []; let k = icons[id] ? id : (words.find(w => w[0].test(id)) || [])[1]; if (!k && g.rarity === 'cursed') k = 'skull'; if (!k) k = tags.find(t => icons[t]) || 'pick'; return `<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">${icons[k]}</svg>`; };

  return {tile, rock, bug, miner, back, ambient, gearIcon, wall, icons: Object.keys(icons)};
})();
if (typeof module !== 'undefined') module.exports = ART;
