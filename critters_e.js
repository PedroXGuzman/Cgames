// The supporting cast of places nineteen to twenty-seven (kites to hive): odd creatures, each built on one idea.
export function createCrittersE(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI, TAU = PI * 2;
  const over = v => 1 + 2.3 * (v - 1) ** 3 + 1.3 * (v - 1) ** 2;                 // arrives fast, overshoots, comes back
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = over(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const hit = m => (m.strike > 0 ? sin(clamp((1 - m.strike) * 1.25) * PI) : 0);   // a bump that rises and falls with a strike
  const blinking = (m, t) => sin(t * 1.9 + m.id * 2.3) > .97;
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', BONE = '#e8dfc4', IRON = '#8a8ea0', GOLD = '#e0ac3c', WOOD = '#8a5a30';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // a round slab lying flat (two turned squares)
  const disc = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 1.85, h, r * 1.85, c, kind], [x, y, z, r * 1.82, h * .94, r * 1.82, c, kind, 0, .785]];
  // one smooth rounded course of a bell or a helmet
  const round = (y, w, h, c, kind = 'metal') => [[0, y, 0, w, h, w * .72, c, kind], [0, y, 0, w * .72, h * .97, w, c, kind], [0, y, 0, w * .9, h * .94, w * .9, c, kind]];
  // a big readable eye looking along +z
  const eye = (j, x, y, z, s, pupil = DARK, white = WHITE, look = 0) => {
    j.glow([[x, y, z, s, s, .03, white], [x - s * .14 + look * s, y + s * .14, z + .032, s * .17, s * .17, .012, WHITE]]);
    j.add([[x + look * s, y - s * .04, z + .018, s * .52, s * .58, .016, pupil]]);
  };
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });
  // a box `len` long pointing out of (0,0,0) along tilt (from straight up) and heading, centred `at` units out
  const spike = (tilt, head, at, w, len, c, kind = 'metal') => [sin(tilt) * sin(head) * at, cos(tilt) * at, sin(tilt) * cos(head) * at, w, len, w, c, kind, tilt, head];

  const C = {};
  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const critter = (scene, id, name, stats, build, hooks) => (C[scene] ??= []).push({ id, name, stats, rig: make(build), ...(hooks ? { hooks } : {}) });

  /* ---------- helpers for hooks (host only) ---------- */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), aim = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const open = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  const clearWay = (ctx, m, x, z) => [.34, .67, 1].every(k => open(ctx, m.x + (x - m.x) * k, m.z + (z - m.z) * k));
  // true once every `period` seconds; each creature starts at its own offset so a crowd never fires together
  const due = (m, step, period) => { const d = m.data; d.cd = (d.cd ?? 1.2 + (m.id % 7) * .3) - step; if (d.cd > 0) return false; d.cd = period; return true; };
  const hurtNow = m => { const before = m.data.hp ?? m.max; m.data.hp = m.hp; return m.hp < before; };
  const note = (m, t) => { if (t) m.data.t = { x: t.x, z: t.z }; };          // death() gets no target, so remember one
  const foe = m => m.data.t ?? { x: m.x + sin(m.face ?? 0) * 3, z: m.z + cos(m.face ?? 0) * 3 };
  // creatures that work together find each other here
  const clubs = {};
  const join = (name, m) => {
    const set = clubs[name] ??= new Map(), now = Date.now();
    set.set(m.id, { m, x: m.x, z: m.z, at: now });
    for (const [id, e] of set) if (now - e.at > 1600) set.delete(id);
    return set;
  };
  const leave = (name, m) => clubs[name]?.delete(m.id);
  const nearest = (set, m, within) => {
    let best = null, at = within;
    for (const [id, e] of set ?? []) if (id !== m.id && Date.now() - e.at < 1600) { const d = dist(m, e); if (d < at) { best = e; at = d; } }
    return best;
  };

  /* =====================================================================================================
     19. THE KITE MONASTERY: a novice stuck in a temple bell, a windsock fish, a wyrm of prayer flags
     ===================================================================================================== */
  critter('kites', 'novice', 'Bellhead Novice', { hp: 80, speed: 1.6, reach: 1.7, wind: .8, rest: 1.5, dmg: 14, r: .45, xp: 17, spin: true, colors: ['#469a88', '#b87c34', '#7a5a9a'] }, (R, c) => {
    const robe = '#ee8a24', skin = '#eab88c';
    const hips = R.joint(R.root, 0, .5, 0);
    hips.add(disc(0, 0, 0, .3, .22, robe, 'cloth'));
    const legs = [-1, 1].map(s => R.joint(R.root, s * .17, .48, 0).add([[0, -.19, 0, .16, .36, .16, robe, 'cloth'], [0, -.43, .05, .21, .09, .32, '#6a4428', 'wood'], [0, -.37, .15, .14, .06, .08, skin]]));
    const bell = R.joint(hips, 0, .1, 0);
    bell.add([...round(.08, 1.02, .11, GOLD), ...round(.18, .88, .1, c, 'plain'), ...round(.41, .72, .38, c, 'plain'), ...round(.66, .63, .13, c, 'plain'), ...round(.77, .46, .1, shade(c, .85), 'plain'), ...round(.57, .745, .045, GOLD),
      [-.1, .9, 0, .07, .18, .09, IRON, 'metal'], [.1, .9, 0, .07, .18, .09, IRON, 'metal'], [0, 1, 0, .27, .07, .09, IRON, 'metal']]);
    for (const x of [-.3, .3]) bell.add([[x * .8, .5, .365, .05, .05, .02, GOLD, 'metal'], [x * .8, .27, .365, .05, .05, .02, GOLD, 'metal']]);
    bell.glow([[-.23, .41, .356, .045, .22, .008, tint(c, WHITE, .55)], [-.23, .25, .356, .045, .035, .008, tint(c, WHITE, .55)]]);
    // the slot he peeks out of
    bell.add([[.03, .36, .37, .44, .19, .08, shade(c, .55), 'metal'], [.03, .36, .405, .35, .12, .03, DARK]]);
    const eyes = R.joint(bell, .03, .36, .428);
    for (const s of [-1, 1]) { eyes.glow([[s * .085, 0, 0, .09, .085, .012, WHITE]]); eyes.add([[s * .07, -.008, .01, .04, .05, .008, DARK]]); }
    const clapper = R.joint(bell, 0, .34, .05);
    clapper.add([[0, -.24, 0, .06, .44, .06, IRON, 'metal'], [0, -.47, 0, .16, .15, .16, GOLD, 'metal']]);
    const arms = [-1, 1].map(s => R.joint(bell, s * .52, .34, .06).add([[s * .05, -.08, 0, .15, .2, .16, robe, 'cloth'], [s * .09, -.23, .03, .11, .11, .11, skin]]));
    arms[1].add([[.1, -.24, .24, .09, .09, .46, WOOD, 'wood'], [.1, -.24, .5, .19, .19, .17, '#6a4024', 'wood'], [.1, -.24, .5, .21, .21, .05, '#c8382a', 'cloth']]);
    const waves = R.joint(bell, 0, .42, 0);
    ring(10, (x, z, a) => waves.glow([[x * .72, 0, z * .72, .26, .05, .035, '#ffe58a', 'plain', 0, a]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), ding = m.strike;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .75 * a; l.rotation.z = (k ? 1 : -1) * (.06 + w * .12); });
      hips.position.y = .5 + abs(sin(g)) * .07 * a - w * .07;
      bell.position.y = .1 + w * .16 + abs(cos(g)) * .05 * a;
      bell.rotation.set(swing(m, .03, -.16, .2), sin(t * .8 + m.id) * .16 * (1 - a) + sin(t * 46) * .12 * ding, sin(g) * .17 * a + sin(t * 1.4 + m.id) * .045 + sin(t * 70) * .14 * ding);
      eyes.visible = !blinking(m, t); eyes.position.x = sin(t * 1.1 + m.id) * .03 * (1 - a);
      clapper.rotation.z = -bell.rotation.z * 2.2 + sin(t * 2.6 + m.id) * .12; clapper.rotation.x = -a * sin(g * 2) * .3 - swing(m, 0, -.3, .6);
      arms[0].rotation.set(sin(g) * .5 * a, 0, -swing(m, .1, 1.2, .5));
      arms[1].rotation.set(sin(g + PI) * .3 * a - w * .3, swing(m, 0, 1.7, -.75), swing(m, -.1, .5, -.1));
      waves.visible = ding > .1; waves.scale.setScalar(1 + (1 - ding) * 1.3); waves.rotation.y = t * 3;
    };
  }, {
    every: .25,
    act(m, ctx) {                                   // every knock makes him ring
      m.data.hush = (m.data.hush ?? 0) - .25;
      if (hurtNow(m) && m.data.hush <= 0) { m.data.hush = .75; ctx.tone(392, 370, .5, 'triangle', .07); ctx.emit(m.x, m.y + 1.2, m.z, ['#ffe58a', WHITE], { n: 9, speed: 3, up: .5, g: 0, life: .35 }); }
    },
    death(m, ctx) {                                 // the bell drops and tolls once more: step in close or stand well back
      ctx.warn({ x: m.x, z: m.z, r: 4.2, width: 2, time: 1.2, color: '#ffd27a', fx: 'wave', dmg: 11, knock: 13 });
      ctx.tone(196, 185, 1.2, 'triangle', .12); ctx.tone(392, 370, .9, 'sine', .08, .05);
    }
  });

  critter('kites', 'koi', 'Windsock Koi', { hp: 36, speed: 2.6, reach: 9, wind: .9, rest: 2.2, dmg: 8, r: .4, xp: 13, ranged: '#e8f6ff', colors: ['#e83a3a', '#2f66e0', '#5a3a8a'] }, (R, c) => {
    const pale = '#fff2dc', fin = tint(c, '#ffd23d', .6);
    const body = R.joint(R.root, 0, 1.02, .12);
    body.add([...lump(0, 0, .04, .6, .58, .42, c, 'scale'), [0, -.24, .04, .42, .1, .4, pale, 'scale'], [0, .29, 0, .2, .06, .3, fin, 'cloth']]);
    body.add([[0, 0, .27, .42, .42, .05, DARK], [0, 0, .272, .42, .42, .045, DARK, 'plain', 0, 0, .785]]);
    ring(10, (x, y, a) => body.add([[x * .29, y * .29, .3, .2, .09, .1, GOLD, 'metal', 0, 0, -a]]));
    for (const s of [-1, 1]) {
      body.glow([[s * .27, .24, .23, .25, .25, .04, WHITE], [s * .27, .24, .23, .25, .25, .035, WHITE, 'plain', 0, 0, .785]]);
      body.add([[s * .28, .23, .256, .13, .15, .02, DARK], [s * .39, -.16, .24, .24, .03, .03, pale, 'cloth', 0, 0, s * -.5], [s * .52, -.26, .22, .14, .025, .025, pale, 'cloth', 0, 0, s * -.9]]);
    }
    // the string it escaped from, with its toggle
    body.add([[0, -.6, .02, .025, .66, .025, BONE], [0, -.94, .02, .2, .07, .07, WOOD, 'wood']]);
    const segs = [];
    let parent = body;
    for (let k = 0; k < 4; k++) {
      const j = R.joint(parent, 0, 0, k ? -.27 : -.15), w = .52 - k * .075, col = k % 2 ? c : pale;
      j.add([[0, 0, -.13, w, w * .9, .3, col, 'scale'], [0, 0, -.13, w * .82, w * 1.04, .28, col, 'scale'], [0, 0, -.27, w * 1.02, w * .92, .04, GOLD, 'cloth'], [0, w * .55, -.13, .04, .1, .22, fin, 'cloth']]);
      segs.push(j); parent = j;
    }
    for (const s of [-1, 1]) segs[3].add([[0, s * .16, -.42, .05, .14, .34, c, 'cloth', s * .6], [0, s * .28, -.58, .04, .1, .18, fin, 'cloth', s * .8]]);
    const puff = R.joint(body, 0, 0, .34);
    puff.glow([[0, .1, .35, .05, .05, .5, '#e8f6ff'], [-.16, -.05, .5, .04, .04, .62, '#c8e8ff'], [.17, -.02, .42, .04, .04, .55, '#e8f6ff'], [0, -.14, .7, .06, .06, .3, WHITE]]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), f = m.strike, beat = t * (5 + a * 3) + m.id;
      body.position.set(sin(t * 1.7 + m.id) * .06, 1.02 + sin(t * 2.3 + m.id) * .09 + w * .1, .12 + swing(m, 0, -.3, .25));
      body.rotation.set(swing(m, a * .12, -.3, .18), sin(beat * .5) * .14, sin(t * 1.3 + m.id) * .1 + sin(t * 38) * .06 * w);
      const fat = 1 + w * .42 - hit(m) * .12;
      body.scale.set(fat, fat, 1 - hit(m) * .15);
      segs.forEach((j, k) => { j.rotation.y = sin(beat - k * .95) * (.2 + a * .14) * (1 - w * .6); j.rotation.x = -.07 + sin(t * 2.1 - k * .7 + m.id) * .09 + w * .1; });
      puff.visible = f > .15; puff.scale.set(1 + (1 - f), 1 + (1 - f), .4 + (1 - f) * 2.2);
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // fills itself and blows a whole gale down the path
      if (!t || dist(m, t) > 8.5 || !due(m, .25, 6.5)) return;
      const dir = aim(m, t);
      m.face = dir;
      ctx.warn({ x: m.x, z: m.z, dir, len: 9, width: 2, time: 1.1, color: '#e8f6ff', dmg: 3, knock: 21 });
      ctx.emit(m.x + sin(dir) * .8, m.y + 1, m.z + cos(dir) * .8, [WHITE, '#c8e8ff'], { n: 22, speed: 2.5, up: .4, g: 0, life: .8 });
      ctx.tone(180, 520, .9, 'sine', .07);
    }
  });

  critter('kites', 'flagwyrm', 'Prayer Flag Wyrm', { hp: 30, speed: 3.2, reach: 1.5, wind: .5, rest: 1.4, dmg: 9, r: .36, xp: 12, weave: true, colors: ['#c8382a', '#d89424', '#24806a'] }, (R, c) => {
    const flags = ['#2a6ae0', '#f4f0e4', '#e8403a', '#2ea85a', '#ffc82a'], dk = shade(c, .66);
    const head = R.joint(R.root, 0, 1.18, .42);
    head.add([...lump(0, .02, 0, .42, .34, .32, c, 'wood'), [0, -.03, .2, .28, .15, .18, c, 'wood'], [0, .16, .14, .44, .07, .1, GOLD, 'metal'], [-.07, .02, .3, .05, .05, .02, DARK], [.07, .02, .3, .05, .05, .02, DARK],
      [-.14, .28, -.04, .06, .24, .06, CREAM, 'bone', -.3, 0, .35], [.14, .28, -.04, .06, .24, .06, CREAM, 'bone', -.3, 0, -.35], [-.22, .0, -.08, .1, .24, .12, '#fff6e8', 'fur', 0, 0, -.4], [.22, .0, -.08, .1, .24, .12, '#fff6e8', 'fur', 0, 0, .4],
      [-.09, -.12, .28, .04, .07, .04, CREAM, 'bone'], [.09, -.12, .28, .04, .07, .04, CREAM, 'bone']]);
    for (const s of [-1, 1]) eye(head, s * .115, .09, .2, .14, DARK, '#ffe86a', -s * .08);
    const jaw = R.joint(head, 0, -.12, .02);
    jaw.add([[0, -.04, .14, .3, .08, .28, dk, 'wood'], [0, .01, .15, .2, .015, .2, '#e8607a'], [0, -.14, .06, .13, .13, .13, GOLD, 'metal'], [0, -.22, .06, .04, .04, .04, IRON, 'metal']]);
    const segs = [];
    let parent = head;
    for (let k = 0; k < 5; k++) {
      const j = R.joint(parent, 0, 0, k ? -.27 : -.18), w = .5 - k * .05;
      j.add([[0, .04, -.13, .04, .04, .28, BONE, 'cloth'], [0, .055, -.13, w, .035, .035, WOOD, 'wood'], [0, -.11, -.15, w - .04, .28, .025, flags[k], 'cloth', .6], [0, .15, -.13, w * .45, .14, .02, flags[(k + 2) % 5], 'cloth', -.5]]);
      j.add([[0, -.1, -.128, .09, .09, .006, k === 1 ? '#e8403a' : '#fff6c8', 'rune', .6]]);
      segs.push(j); parent = j;
    }
    segs[4].add([[0, .03, -.34, .09, .09, .1, GOLD, 'metal'], [-.05, -.02, -.46, .04, .04, .2, '#e8403a', 'cloth', .4, .3], [.05, -.02, -.46, .04, .04, .2, '#e8403a', 'cloth', .4, -.3], [0, -.04, -.47, .04, .04, .22, '#ffc82a', 'cloth', .5]]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), beat = t * (4.2 + a * 2) + m.id;
      head.position.set(sin(beat * .5) * .12, 1.18 + sin(beat) * .08 + swing(m, 0, .32, -.45), .42 + swing(m, 0, -.36, .5));
      head.rotation.set(swing(m, sin(beat) * .06, -.55, .5), sin(beat * .5) * .24 * (1 - w), sin(t * 1.3 + m.id) * .09);
      jaw.rotation.x = swing(m, .1 + Math.max(0, sin(beat * .7)) * .18, .8, .02);
      segs.forEach((j, k) => { j.rotation.y = sin(beat * .8 - k * 1.15) * (.3 + a * .12) * (1 - w * .5); j.rotation.x = sin(beat - k * .9) * .2 + (k === 0 ? swing(m, 0, -.5, .2) : w * .06); j.rotation.z = sin(t * 9 - k * 1.3 + m.id) * .12; });
    };
  }, {
    every: .08,
    act(m, ctx, t) {                                // draws a line across you, then streams straight down it
      const d = m.data, go = d.go;
      if (go) {
        if (go.wait > 0) { go.wait -= .08; m.x = go.x; m.z = go.z; m.face = go.dir; return; }
        const x = m.x + sin(go.dir) * 1.2, z = m.z + cos(go.dir) * 1.2;
        if (go.left <= 0 || !open(ctx, x, z)) { d.go = null; return; }
        m.x = x; m.z = z; go.left -= 1.2;
        ctx.emit(x, m.y + 1.1, z, ['#e8403a', '#ffc82a', '#2a6ae0'], { n: 4, speed: .8, up: .2, g: 0, life: .4 });
        return;
      }
      if (!t || dist(m, t) > 7 || !due(m, .08, 5)) return;
      const dir = aim(m, t), len = Math.min(9, dist(m, t) + 3.5);
      ctx.warn({ x: m.x, z: m.z, dir, len, width: 1, time: .9, color: '#ff8a8a', dmg: 10, knock: 8 });
      ctx.tone(900, 1500, .35, 'sawtooth', .04);
      d.go = { x: m.x, z: m.z, dir, left: len, wait: .9 };
    }
  });

  /* =====================================================================================================
     20. THE BONEYARD OF GODS: a finger that still accuses, a halo that fell, a beetle with a relic ball
     ===================================================================================================== */
  critter('boneyard', 'finger', 'Accusing Finger', { hp: 62, speed: 1.9, reach: 1.8, wind: .8, rest: 1.5, dmg: 15, r: .36, xp: 16, colors: ['#e8a880', '#e4dcc8', '#8cc0ac'] }, (R, c) => {
    const crease = shade(c, .62);
    const base = R.joint(R.root, 0, 0, -.08);
    base.scale.setScalar(1.18);
    base.add([...lump(0, .18, 0, .5, .34, .46, c, 'fur'), [0, .03, 0, .3, .06, .3, BONE, 'bone'], ...disc(0, .11, 0, .26, .09, '#fff6e0', 'cloth'), [.21, .05, .23, .12, .05, .16, '#fff6e0', 'cloth', .3, .5]]);
    const mid = R.joint(base, 0, .32, 0);
    mid.add([[0, .28, 0, .32, .54, .3, c, 'plain'], [0, .28, 0, .36, .54, .22, c, 'plain'], [0, .54, 0, .42, .15, .4, c, 'plain'], [0, .14, 0, .39, .11, .35, '#fbe8d8'], [0, .52, .202, .24, .022, .012, crease], [0, .57, .202, .18, .018, .012, crease]]);
    for (const s of [-1, 1]) { mid.glow([[s * .095, .37, .17, .11, .095, .02, '#ffe58a']]); mid.add([[s * .085, .36, .185, .042, .065, .012, DARK], [s * .1, .445, .18, .16, .045, .04, crease, 'plain', 0, 0, s * .42]]); }
    mid.add([[0, .26, .158, .15, .032, .02, crease, 'plain', 0, 0, .08]]);
    const tip = R.joint(mid, 0, .62, 0);
    tip.add([[0, .2, 0, .3, .42, .27, c, 'plain'], [0, .2, 0, .33, .42, .2, c, 'plain'], [0, .45, -.01, .26, .12, .22, c, 'plain'], [0, .03, .142, .22, .02, .012, crease],
      [0, .29, .15, .25, .34, .04, '#ff8c9c'], [0, .48, .156, .21, .09, .045, '#fff8f0'], [.05, .33, .175, .045, .13, .008, WHITE]]);
    const motes = R.joint(base, 0, .9, 0);
    ring(4, (x, z, a, k) => motes.glow([[x * .52, (k % 2) * .26 - .1, z * .52, .07, .07, .07, '#ffd84a', 'plain', .785, .785]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, curl = (sin(g) * .5 + .5) * a, sway = sin(t * 1.6 + m.id);
      base.position.set(0, abs(cos(g)) * .1 * a, -.08 + sin(g) * .1 * a);
      base.rotation.set(curl * .24 + swing(m, 0, -.32, .12), 0, sway * .04);
      mid.rotation.set(swing(m, .06 + curl * .42 + sway * .05, -.55, .42), sin(t * .8 + m.id) * .2 * (1 - a), sin(t * 1.1 + m.id) * .06);
      tip.rotation.x = swing(m, .12 + curl * .42 + Math.pow(Math.max(0, sin(t * 2.4 + m.id)), 8) * .5 * (1 - a), 1.45, -.12);
      motes.rotation.y = t * 1.4; motes.position.y = .9 + sin(t * 2 + m.id) * .12;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // it points, and something up there still listens
      if (!t || dist(m, t) > 9 || !due(m, .25, 6)) return;
      m.face = aim(m, t);
      ctx.warn({ x: t.x, z: t.z, r: 1.5, time: 1.25, color: '#ffe08a', fx: 'boom', dmg: 15, knock: 10 });
      ctx.emit(m.x, m.y + 1.8, m.z, ['#ffe08a', WHITE], { n: 18, speed: 1, up: 6, g: -2, life: .6 });
      ctx.tone(220, 660, .7, 'square', .05);
    }
  });

  critter('boneyard', 'halo', 'Fallen Halo', { hp: 48, speed: 2.6, reach: 7, wind: .8, rest: 2.2, dmg: 16, r: .42, xp: 15, charge: true, colors: ['#f0bc38', '#d8dce8', '#e8884a'] }, (R, c) => {
    const tilt = R.joint(R.root, 0, .98, 0), spin = R.joint(tilt);
    for (let k = 0; k < 16; k++) {
      if (k === 3) continue;                        // the break
      const a = k / 16 * TAU;
      spin.add([[cos(a) * .58, sin(a) * .58, 0, .15, .25, .15, k % 4 ? c : shade(c, .72), 'metal', 0, 0, a]]);
      if (k % 2 === 0) spin.glow([[cos(a) * .74, sin(a) * .74, 0, .2, .05, .05, '#fff3b0', 'plain', 0, 0, a + .5]]);
    }
    for (const [k, l] of [[2.55, .22], [3.45, .18]]) { const a = k / 16 * TAU; spin.add([[cos(a) * .6, sin(a) * .6, 0, .08, l, .08, c, 'metal', 0, 0, a + 1.1]]); }
    const orb = R.joint(tilt);
    orb.add([...lump(0, 0, 0, .46, .44, .3, '#f4ecdc'), [-.13, -.13, .15, .11, .02, .012, '#c8485a', 'plain', 0, 0, .7], [.14, -.1, .15, .1, .018, .012, '#c8485a', 'plain', 0, 0, -.8]]);
    orb.glow([[0, 0, .162, .22, .22, .02, '#38d0f0'], [0, 0, .163, .22, .22, .016, '#38d0f0', 'plain', 0, 0, .785]]);
    orb.add([[0, 0, .18, .08, .13, .012, DARK]]); orb.glow([[-.05, .06, .19, .045, .045, .008, WHITE]]);
    const lids = [1, -1].map(s => R.joint(orb, 0, s * .17, .17).add([[0, s * .03, 0, .42, .09, .06, shade(c, .8), 'metal']]));
    const wings = [-1, 1].map(s => R.joint(tilt, s * .7, .02, -.04).add([[s * .14, .1, 0, .3, .11, .05, WHITE, 'cloth', 0, 0, s * .55], [s * .2, -.01, 0, .34, .1, .045, '#eef0ff', 'cloth', 0, 0, s * .2], [s * .17, -.12, 0, .26, .09, .04, '#dcdcf4', 'cloth', 0, 0, s * -.15]]));
    const under = R.joint(R.root, 0, .2, 0);
    under.glow([[0, 0, 0, .06, .1, .06, '#ffe58a'], [.2, .12, -.08, .045, .08, .045, '#fff3b0'], [-.18, .2, .06, .04, .07, .04, '#ffd23d']]);
    return (m, t) => {
      const w = ease(clamp(m.wind)), rush = m.charging > 0 ? 1 : 0, saw = Math.max(w, rush, m.strike);
      tilt.position.y = .98 + sin(t * 2.1 + m.id) * .09 * (1 - saw) - saw * .28;
      tilt.rotation.set(saw * 1.25 + sin(t * 1.3 + m.id) * .06, 0, sin(t * 1.7 + m.id) * .1 * (1 - saw));
      spin.rotation.z = t * 1.2 + m.id + w * w * 22 + (rush ? t * 16 : 0) + m.gait * .5;
      orb.rotation.set(-tilt.rotation.x, sin(t * .9 + m.id) * .3 * (1 - saw), 0); orb.position.y = saw * .12; orb.position.z = saw * .08;
      lids[0].scale.y = blinking(m, t) ? 2.6 : 1 + w * .8;
      wings.forEach((g, k) => { g.rotation.z = (k ? 1 : -1) * (sin(t * 6 + m.id) * .3 + saw * .5); });
      under.visible = !rush; under.position.y = .34 - ((t * .5 + m.id) % 1) * .3;
    };
  }, {
    every: .25,
    act(m, ctx, t) { note(m, t); },
    death(m, ctx) {                                 // what goes up comes down, usually on whoever knocked it
      const t = foe(m);
      ctx.warn({ x: t.x, z: t.z, r: 1.35, time: 1.5, color: '#ffd23d', fx: 'boom', dmg: 10, knock: 10 });
      ctx.emit(m.x, m.y + 1, m.z, ['#ffe58a', WHITE], { n: 26, speed: 1.5, up: 11, g: -2, life: .7 });
      ctx.tone(500, 1600, .6, 'triangle', .07);
    }
  });

  critter('boneyard', 'scarab', 'Relic Roller', { hp: 70, speed: 1.8, reach: 1.8, wind: .75, rest: 1.5, dmg: 16, r: .55, xp: 18, guard: true, colors: ['#1f8a72', '#3450b0', '#8a368c'] }, (R, c) => {
    const leg = shade(c, .42), hi = tint(c, WHITE, .35);
    const ball = R.joint(R.root, 0, .46, .38);
    ball.add([...lump(0, 0, 0, .8, .8, .8, '#86684a', 'bone'), [0, 0, 0, .62, .62, .62, '#76583e', 'bone', .785], [0, 0, 0, .62, .62, .62, '#76583e', 'bone', 0, .785], [0, 0, 0, .62, .62, .62, '#94765a', 'bone', 0, 0, .785]]);
    // skulls and odds and ends packed into it
    for (const [x, y, z, rx, ry] of [[0, .16, .34, -.3, 0], [-.3, -.12, .12, .1, -1.2], [.22, .27, -.12, -1, .8], [.3, -.14, .14, .2, 1.3]]) {
      const b = [x, y, z], turn = new THREE.Euler(rx, ry, 0, 'YXZ'), at = (dx, dy, dz) => { const v = new THREE.Vector3(dx, dy, dz).applyEuler(turn); return [b[0] + v.x, b[1] + v.y, b[2] + v.z]; };
      ball.add([[...at(0, .02, .08), .3, .26, .18, '#fff4da', 'bone', rx, ry], [...at(-.068, .03, .172), .085, .095, .02, DARK, 'plain', rx, ry], [...at(.068, .03, .172), .085, .095, .02, DARK, 'plain', rx, ry], [...at(0, -.135, .09), .18, .085, .14, BONE, 'bone', rx, ry]]);
    }
    for (const [x, y, z, rx, rz] of [[-.38, .28, 0, 0, .9], [.4, .1, -.2, .3, -1.3], [-.1, -.3, -.34, .8, .2], [.05, .42, .1, .4, .1]]) ball.add([[x, y, z, .07, .34, .07, BONE, 'bone', rx, 0, rz], [x - sin(rz) * .17, y + cos(rz) * .17, z + sin(rx) * .17, .12, .09, .1, BONE, 'bone', rx, 0, rz]]);
    ball.glow([[-.2, .32, .24, .09, .09, .09, '#ffd84a', 'plain', .785, .785]]);
    const body = R.joint(R.root, 0, .44, -.3);
    body.add([...lump(0, .1, -.08, .66, .42, .58, c, 'metal'), [0, .31, -.08, .03, .025, .52, DARK], [-.16, .3, -.04, .08, .02, .24, hi, 'metal'], [0, .08, .22, .5, .32, .18, shade(c, .75), 'metal']]);
    const head = R.joint(body, 0, .26, .28);
    head.add([[0, .08, 0, .32, .22, .2, shade(c, .6), 'metal'], [0, .23, .05, .08, .18, .07, GOLD, 'metal', .3], [0, .34, .11, .26, .07, .07, GOLD, 'metal'], [-.15, .19, .06, .035, .2, .035, leg, 'metal', .4, 0, .7], [.15, .19, .06, .035, .2, .035, leg, 'metal', .4, 0, -.7]]);
    for (const s of [-1, 1]) { head.glow([[s * .1, .11, .11, .11, .1, .02, '#ffd23d']]); head.add([[s * .085, .1, .126, .04, .06, .012, DARK]]); }
    const arms = [-1, 1].map(s => R.joint(body, s * .3, .14, .2).add([[s * .09, .04, .1, .08, .08, .28, leg, 'metal', -.3, s * .35], [s * .13, .12, .3, .07, .07, .24, leg, 'metal', -.5, s * -.15], [s * .11, .2, .42, .11, .11, .07, leg, 'metal']]));
    const hind = [-1, 1].map(s => R.joint(body, s * .32, 0, -.2).add([[s * .12, -.03, 0, .26, .09, .09, leg, 'metal', 0, 0, s * -.35], [s * .24, -.23, -.02, .08, .34, .08, leg, 'metal', .15], [s * .25, -.4, .06, .1, .07, .2, leg, 'metal']]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      ball.position.set(sin(t * 1.3 + m.id) * .02, swing(m, .55, 1.15, .52) + abs(sin(g)) * .03 * a, swing(m, .38, .05, .78));
      ball.rotation.set(m.gait * 2.6 + sin(t * .9 + m.id) * .12 - w * .8 + hit(m) * 2, 0, sin(g) * .08 * a);
      body.position.set(0, .44 + w * .12 + abs(sin(g)) * .04 * a, swing(m, -.3, -.34, -.08));
      body.rotation.set(swing(m, .12 + sin(t * 2 + m.id) * .03, -.62, .34), sin(g) * .12 * a, 0);
      head.rotation.set(swing(m, sin(t * 2.6 + m.id) * .08, -.3, .2), sin(t * .8 + m.id) * .35 * (1 - a), 0);
      arms.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .25 * a - w * .5 + hit(m) * .6; });
      hind.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .65 * a - swing(m, 0, -.5, .2); });
    };
  }, {
    every: .25,
    act(m, ctx, t) { note(m, t); },
    death(m, ctx) {                                 // the beetle stops. the ball does not
      const dir = aim(m, foe(m));
      ctx.warn({ x: m.x, z: m.z, dir, len: 8, width: 1.3, time: 1.1, color: '#e8dcc0', dmg: 13, knock: 17 });
      ctx.emit(m.x, m.y + .6, m.z, [BONE, '#a8906c'], { n: 24, speed: 4 });
      ctx.tone(90, 60, 1, 'sawtooth', .1);
    }
  });

  /* =====================================================================================================
     21. THE ANVIL OF THE WORLD: a crucible that pours, a hot-nail hedgehog, a hammer on a pogo
     ===================================================================================================== */
  critter('anvil', 'crucible', 'Walking Crucible', { hp: 110, speed: 1.3, reach: 1.7, wind: .9, rest: 1.8, dmg: 17, r: .52, xp: 22, colors: ['#5c5260', '#6e3e34', '#46546a'] }, (R, c) => {
    const iron = shade(c, .62), hot = '#ff8a2a', white = '#ffd84a';
    const hips = R.joint(R.root, 0, .42, 0);
    const legs = [-1, 1].map(s => R.joint(R.root, s * .24, .44, 0).add([[0, -.17, 0, .21, .34, .23, iron, 'metal'], [0, -.37, .06, .29, .12, .38, shade(c, .42), 'metal'], [0, -.04, .12, .08, .08, .03, IRON, 'metal']]));
    const pot = R.joint(hips, 0, .04, 0);
    pot.add([...disc(0, .12, 0, .32, .22, iron, 'metal'), ...disc(0, .36, 0, .4, .3, c, 'stone'), ...disc(0, .62, 0, .46, .24, c, 'stone'), ...disc(0, .5, 0, .47, .07, IRON, 'metal'),
      [0, .79, .45, .86, .12, .11, iron, 'metal'], [0, .79, -.45, .86, .12, .11, iron, 'metal'], [-.45, .79, 0, .11, .12, .82, iron, 'metal'], [.45, .79, 0, .11, .12, .82, iron, 'metal'], [0, .77, .57, .24, .09, .2, iron, 'metal']]);
    pot.glow([[0, .76, 0, .8, .05, .8, hot], [-.12, .79, .06, .36, .02, .28, white, 'plain', 0, .4], [.17, .79, -.16, .2, .02, .2, white, 'plain', 0, -.3]]);
    pot.add([[0, .4, .53, .54, .2, .08, shade(c, .5), 'metal'], [0, .18, .46, .38, .14, .07, DARK]]);
    for (const s of [-1, 1]) { pot.glow([[s * .12, .4, .578, .15, .085, .02, white]]); pot.add([[s * .13, .47, .585, .21, .06, .04, iron, 'metal', 0, 0, s * .32], [s * .1, .395, .592, .04, .07, .008, DARK]]); }
    pot.glow([[-.11, .19, .5, .055, .11, .012, hot], [0, .19, .5, .055, .11, .012, hot], [.11, .19, .5, .055, .11, .012, hot]]);
    const arms = [-1, 1].map(s => R.joint(pot, s * .55, .52, 0).add([[s * .05, 0, 0, .14, .16, .16, IRON, 'metal'], [s * .14, -.16, .04, .1, .28, .1, iron, 'metal'], [s * .15, -.34, .08, .18, .18, .19, '#9a6438', 'cloth']]));
    const bubbles = R.joint(pot, 0, .8, 0);
    bubbles.glow([[-.2, .02, -.1, .13, .12, .13, white], [.16, .04, .14, .1, .1, .1, hot], [.05, .0, -.24, .08, .08, .08, white]]);
    const pour = R.joint(pot, 0, .77, .68);
    pour.glow([[0, -.06, .05, .22, .13, .17, white], [0, -.24, .12, .17, .28, .13, hot], [0, -.43, .15, .14, .2, .12, white], [0, -.54, .19, .4, .07, .34, hot]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.1, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .6 * a; });
      hips.position.y = .42 + abs(sin(g)) * .06 * a - w * .04;
      pot.rotation.set(swing(m, sin(t * 1.5 + m.id) * .025, -.38, .66), sin(g) * .08 * a, sin(g) * .14 * a + sin(t * 33) * .03 * w);
      arms.forEach((s, k) => { s.rotation.x = -pot.rotation.x * .7 + sin(g + k * PI) * .5 * a; s.rotation.z = (k ? 1 : -1) * (.05 + w * .5); });
      bubbles.scale.set(1 + w * .25, 1 + w * 1.4, 1 + w * .25); bubbles.position.y = .8 + abs(sin(t * (3 + w * 9) + m.id)) * (.05 + w * .1); bubbles.rotation.y = t * (.6 + w * 4);
      pour.visible = m.strike > .12; pour.rotation.x = -pot.rotation.x; pour.scale.set(1 + hit(m) * .4, .5 + hit(m) * .65, 1);
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // bows and pours a river across the floor
      if (!t || dist(m, t) > 6.5 || !due(m, .25, 6)) return;
      const dir = aim(m, t);
      m.face = dir;
      ctx.warn({ x: m.x, z: m.z, dir, len: 6.5, width: 1.5, time: 1.15, color: '#ff6a1f', dmg: 13, knock: 8 });
      ctx.emit(m.x + sin(dir) * .8, m.y + 1, m.z + cos(dir) * .8, ['#ffb02e', '#ffe08a', '#ff5a1f'], { n: 20, speed: 2.5, up: 2 });
      ctx.tone(70, 190, 1, 'sawtooth', .08);
    },
    death(m, ctx) {
      ctx.warn({ x: m.x, z: m.z, r: 2.1, time: 1.25, color: '#ff8a2a', fx: 'boom', dmg: 12, knock: 11 });
      ctx.emit(m.x, m.y + .8, m.z, ['#ffb02e', '#ff5a1f'], { n: 30, speed: 4, up: 5 });
      ctx.tone(1200, 90, 1.2, 'sawtooth', .07);
    }
  });

  critter('anvil', 'nailback', 'Nailback', { hp: 46, speed: 2.4, reach: 1.6, wind: .8, rest: 1.6, dmg: 13, r: .42, xp: 14, spin: true, colors: ['#5a5668', '#7a4a36', '#3c6068'] }, (R, c) => {
    const body = R.joint(R.root, 0, .4, -.04);
    body.add([...lump(0, .06, 0, .68, .5, .7, c, 'metal'), [0, -.16, .02, .52, .14, .56, '#9a7460', 'fur']]);
    const nails = R.joint(body, 0, .08, -.02);
    const at = [[0, 0], ...ring(4, (x, z, a) => [.62, a + .75]), ...[1.0, 2.0, 2.75, -2.75, -2.0, -1.0].map(a => [1.22, a]), ...[1.55, -1.55].map(a => [1.5, a])];
    at.forEach(([tilt, head], k) => {
      const len = .25 + (k % 3) * .05;
      nails.add([spike(tilt, head, .33 + len / 2, .055, len, k % 2 ? IRON : '#b8bcc8'), spike(tilt, head, .34, .11, .05, shade(c, .5))]);
      nails.glow([spike(tilt, head, .33 + len + .03, .045, .08, k % 3 ? '#ff8a2a' : '#ffd84a', 'plain')]);
    });
    const head = R.joint(body, 0, -.04, .37);
    head.add([[0, 0, .03, .36, .28, .22, '#b8906e', 'fur'], [0, -.04, .2, .18, .15, .14, '#d0a884', 'fur'], [0, -.01, .29, .1, .075, .05, DARK], [-.15, .16, -.02, .1, .12, .06, '#8a6450', 'fur', 0, 0, .3], [.15, .16, -.02, .1, .12, .06, '#8a6450', 'fur', 0, 0, -.3]]);
    for (const s of [-1, 1]) { head.glow([[s * .1, .06, .145, .1, .085, .02, '#ffc23a']]); head.add([[s * .09, .055, .16, .035, .055, .012, DARK], [s * .11, .13, .16, .15, .04, .03, shade(c, .6), 'metal', 0, 0, s * .35]]); }
    const feet = [0, 1].map(k => R.joint(R.root, 0, .2, 0).add([[k ? .24 : -.24, -.14, .24, .15, .12, .2, '#8a6450', 'fur'], [k ? -.24 : .24, -.14, -.24, .15, .12, .2, '#8a6450', 'fur']]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 3.4, w = ease(clamp(m.wind)), pop = hit(m);
      feet.forEach((l, k) => { l.position.z = sin(g + k * PI) * .12 * a; l.position.y = .2 + Math.max(0, sin(g + k * PI + 1.57)) * .09 * a; });
      body.position.y = .4 + abs(sin(g)) * .05 * a - w * .1 + pop * .22 + sin(t * 3 + m.id) * .01;
      body.rotation.set(0, sin(t * 55) * .06 * w + (m.strike > 0 ? (1 - m.strike) * TAU * 1.5 : 0), sin(g) * .07 * a);
      nails.scale.setScalar(.96 + sin(t * 3 + m.id) * .02 - w * .22 + pop * .75);
      nails.rotation.y = sin(t * 48) * .05 * w;
      head.position.z = .37 - w * .16 + pop * .06;
      head.rotation.set(sin(t * 7 + m.id) * .06 * (1 - w) + w * .35, sin(t * 1.4 + m.id) * .3 * (1 - a), 0);
    };
  }, {
    every: .25,
    death(m, ctx) {                                 // the nails have to go somewhere
      const n = m.elite ? 11 : 7;
      for (let k = 0; k < n; k++) ctx.bolt(m.x, m.y + .7, m.z, k / n * TAU + m.id, 6, '#ff9a3a', 7, .17);
      ctx.tone(2200, 700, .25, 'square', .06);
    }
  });

  critter('anvil', 'pogo', 'Pogo Hammer', { hp: 40, speed: 2.5, reach: 5, wind: .6, rest: 1.5, dmg: 15, r: .36, xp: 14, leaper: true, colors: ['#646076', '#94603a', '#44708a'] }, (R, c) => {
    const skin = '#eab88c';
    const hop = R.joint(R.root);
    const tool = R.joint(hop, 0, .25, 0);
    tool.add([[0, 0, 0, .7, .42, .44, c, 'metal'], [-.41, 0, 0, .13, .48, .5, shade(c, .7), 'metal'], [.41, 0, 0, .13, .48, .5, shade(c, .7), 'metal'], [0, .24, 0, .26, .08, .26, GOLD, 'metal'],
      [0, .68, 0, .14, .84, .14, WOOD, 'wood'], [0, 1.05, 0, .18, .28, .18, '#c8382a', 'cloth'], [0, 1.22, 0, .22, .08, .22, IRON, 'metal'], [0, -.1, .23, .34, .06, .02, DARK], [-.09, -.075, .24, .06, .06, .02, CREAM, 'bone'], [.09, -.075, .24, .06, .06, .02, CREAM, 'bone']]);
    tool.glow([[0, -.225, 0, .6, .045, .36, '#ff8a2a']]);
    for (const s of [-1, 1]) { eye(tool, s * .17, .05, .225, .16, DARK, WHITE, -s * .08); tool.add([[s * .18, .17, .235, .22, .055, .04, DARK, 'plain', 0, 0, s * .3]]); }
    const arms = [-1, 1].map(s => R.joint(tool, s * .07, .6, 0).add([[s * .13, 0, 0, .24, .065, .065, '#3a2c28', 'cloth'], [s * .29, .01, 0, .13, .13, .13, skin]]));
    const rag = R.joint(tool, 0, 1.28, 0);
    rag.add([[0, .08, 0, .035, .16, .035, IRON, 'metal'], [0, .1, -.12, .03, .13, .22, '#ffd23d', 'cloth'], [0, .08, -.27, .03, .08, .1, '#ff8a2a', 'cloth']]);
    const dust = R.joint(R.root, 0, .07, 0);
    ring(8, (x, z, a) => dust.glow([[x * .5, 0, z * .5, .2, .05, .06, '#ffb02e', 'plain', 0, a]]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), air = m.leap > 0 ? clamp(1 - m.leap / .45) : -1;
      const bounce = m.wind > 0 || m.strike > 0 || air >= 0 ? 0 : abs(sin(t * 4.2 + m.id));
      hop.position.y = bounce * (.14 + a * .26) + (air >= 0 ? sin(air * PI) * 1.1 : 0);
      const squash = (1 - clamp(bounce * 3)) * (bounce ? .12 : 0) + w * .28;
      tool.scale.set(1 + squash * .6, 1 - squash, 1 + squash * .6); tool.position.y = .25 * (1 - squash * .6);
      tool.rotation.set(air >= 0 ? air * TAU : swing(m, a * .18, -.55, .4), sin(t * 1.3 + m.id) * .2 * (1 - a), sin(t * 2.1 + m.id) * .1 * (1 - w) + sin(t * 40) * .05 * w);
      arms.forEach((g, k) => { g.rotation.z = (k ? 1 : -1) * (air >= 0 ? .9 : swing(m, .1 + bounce * .5, 1.15, -.55)); });
      rag.rotation.set(-a * .3, sin(t * 7 + m.id) * .5, 0);
      dust.visible = m.strike > .25 && air < 0; dust.scale.setScalar(.8 + (1 - m.strike) * 1.1);
    };
  });

  /* =====================================================================================================
     22. THE JELLYFISH DEEP: eels that wire themselves together, a touchy puffer, a helmet crab, an ink squid
     ===================================================================================================== */
  critter('jelly', 'eel', 'Volt Eel', { hp: 34, speed: 2.7, reach: 1.5, wind: .55, rest: 1.2, dmg: 9, r: .36, xp: 12, weave: true, colors: ['#2a62a0', '#62389a', '#187868'] }, (R, c) => {
    const pale = tint(c, '#e8fff4', .5), zap = '#fff36b';
    const head = R.joint(R.root, 0, .88, .3);
    head.add([...lump(0, .02, .06, .48, .4, .46, c, 'scale'), [0, .27, -.02, .06, .15, .24, zap, 'cloth', -.3], [-.14, -.12, .3, .04, .09, .04, WHITE, 'bone'], [.14, -.12, .3, .04, .09, .04, WHITE, 'bone']]);
    for (const s of [-1, 1]) { head.glow([[s * .15, .09, .29, .14, .13, .02, zap], [s * .25, -.04, .14, .02, .07, .07, zap]]); head.add([[s * .14, .085, .306, .045, .085, .012, DARK], [s * .27, .02, -.02, .15, .18, .03, pale, 'cloth', 0, s * .6]]); }
    const jaw = R.joint(head, 0, -.12, .02);
    jaw.add([[0, -.05, .16, .37, .11, .38, shade(c, .7), 'scale'], [0, .008, .18, .3, .015, .32, '#9a2448'], [-.12, .045, .33, .04, .08, .04, WHITE, 'bone'], [0, .04, .34, .04, .065, .04, WHITE, 'bone'], [.12, .045, .33, .04, .08, .04, WHITE, 'bone']]);
    const segs = [];
    let parent = R.root;
    [[.78, .16], [-.14, -.23], [-.18, -.23], [-.12, -.24], [-.06, -.23], [0, -.22]].forEach(([y, z], k) => {
      const j = R.joint(parent, 0, y, z), w = .42 - k * .044;
      j.add([[0, 0, -.1, w, w, .3, c, 'scale'], [0, -w * .42, -.1, w * .72, w * .24, .28, pale, 'scale'], [0, w * .62, -.1, .03, .11, .24, pale, 'cloth']]);
      j[k % 2 ? 'add' : 'glow']([[-w / 2 - .008, .02, -.1, .016, .055, .13, zap], [w / 2 + .008, .02, -.1, .016, .055, .13, zap]]);
      segs.push(j); parent = j;
    });
    segs[5].add([[0, .02, -.3, .03, .22, .16, pale, 'cloth', .5], [0, -.04, -.3, .03, .14, .14, c, 'cloth', -.5]]);
    const volts = R.joint(head, 0, 0, .06);
    ring(4, (x, y, a) => volts.glow([[x * .44, y * .4, 0, .055, .24, .03, zap, 'plain', 0, 0, -a + .6], [x * .55 + .03, y * .5, 0, .04, .14, .025, WHITE, 'plain', 0, 0, -a - .7]]), .6);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), beat = t * 4 + m.id + m.gait;
      segs.forEach((j, k) => { j.rotation.y = sin(beat - k * 1.05) * (.34 + a * .2) - (k ? sin(beat - (k - 1) * 1.05) * .18 : 0); j.rotation.x = k === 0 ? swing(m, 0, -.3, .2) : 0; });
      head.position.set(sin(beat + .7) * .07, .88 + sin(t * 2.2 + m.id) * .04 + swing(m, 0, .2, -.16), .3 + swing(m, 0, -.22, .42));
      // the neck follows the head, so a lunge stretches the whole animal
      const rise = head.position.y - .88;
      segs[0].position.set(head.position.x * .5, head.position.y - .1, head.position.z - .14); segs[1].position.y = -.14 - rise * .55; segs[2].position.y = -.18 - rise * .35;
      head.rotation.set(swing(m, sin(t * 1.7 + m.id) * .08, -.35, .25), sin(beat + .7) * .2, 0);
      jaw.rotation.x = swing(m, .18 + sin(t * 3 + m.id) * .08, .85, 0);
      volts.visible = m.wind > .1 || m.strike > .2 || sin(t * 3.1 + m.id * 5) > .93; volts.rotation.z = Math.floor(t * 18) * 1.3; volts.scale.setScalar(.85 + w * .5);
    };
  }, {
    every: .25,
    act(m, ctx) {                                   // two eels make a circuit: get out from between them
      const other = nearest(join('eel', m), m, 8);
      m.data.cd = (m.data.cd ?? 1.5) - .25;
      if (!other || other.m.id < m.id || m.data.cd > 0 || dist(m, other) < 1.5) return;
      m.data.cd = 5; other.m.data.cd = 5;
      ctx.warn({ x: m.x, z: m.z, dir: aim(m, other), len: dist(m, other), width: .9, time: 1.05, color: '#fff36b', dmg: 12, knock: 8 });
      for (const p of [m, other]) ctx.emit(p.x, m.y + .9, p.z, ['#fff36b', WHITE], { n: 16, speed: 3, g: 0, life: .4 });
      ctx.tone(150, 1400, .5, 'sawtooth', .06);
    },
    death(m) { leave('eel', m); }
  });

  critter('jelly', 'puffer', 'Touchy Puffer', { hp: 44, speed: 1.7, reach: 1.4, wind: .8, rest: 1.6, dmg: 10, r: .42, xp: 13, colors: ['#e8b844', '#e0688c', '#58c49c'] }, (R, c) => {
    const pale = '#fff4dc';
    const body = R.joint(R.root, 0, .82, 0);
    body.add([...lump(0, 0, 0, .6, .56, .58, c, 'scale'), [0, -.19, .02, .46, .2, .46, pale, 'scale'], [-.12, .29, -.06, .1, .02, .1, shade(c, .65)], [.14, .28, .06, .08, .02, .08, shade(c, .65)]]);
    const spines = R.joint(body);
    [[0, 0], ...ring(5, (x, z, a) => [.75, a + .63]), ...[1.15, 1.95, 2.75, -2.75, -1.95, -1.15].map(a => [1.5, a]), [2.4, 1.6], [2.4, -1.6], [2.4, 3.14]].forEach(([tilt, head]) => spines.add([spike(tilt, head, .34, .065, .14, shade(c, .75), 'bone'), spike(tilt, head, .45, .03, .11, CREAM, 'bone')]));
    for (const s of [-1, 1]) eye(body, s * .16, .1, .3, .2, DARK, WHITE, -s * .1);
    const brows = R.joint(body, 0, .23, .33);
    brows.add([[-.16, 0, 0, .2, .045, .03, shade(c, .5), 'plain', 0, 0, -.3], [.16, 0, 0, .2, .045, .03, shade(c, .5), 'plain', 0, 0, .3]]);
    const lips = R.joint(body, 0, -.09, .31);
    lips.add([[0, .035, .02, .18, .07, .09, '#e8607a'], [0, -.045, .02, .15, .06, .08, '#c84460'], [0, -.005, .03, .08, .04, .075, DARK]]);
    const fins = [-1, 1].map(s => R.joint(body, s * .31, -.02, -.02).add([[s * .08, 0, -.03, .14, .18, .03, tint(c, '#ff8a5a', .4), 'cloth'], [s * .17, 0, -.05, .06, .12, .025, pale, 'cloth']]));
    const tail = R.joint(body, 0, .02, -.3);
    tail.add([[0, 0, -.06, .14, .14, .14, c, 'scale'], [0, 0, -.19, .035, .3, .16, tint(c, '#ff8a5a', .4), 'cloth']]);
    let seen = null, puffed = -9, fat = 1;
    return (m, t) => {
      if (seen !== null && m.hp < seen) puffed = t + .85;          // any knock puffs it up
      seen = m.hp;
      const w = ease(clamp(m.wind)), touchy = t < puffed || m.strike > .2;
      fat = mix(fat, touchy ? 1.55 : 1 + w * .55, .22);
      body.position.set(0, .82 + sin(t * 2 + m.id) * .08 + (fat - 1) * .22, hit(m) * .25);
      body.scale.setScalar(fat * 1.14);
      body.rotation.set(swing(m, sin(t * 1.4 + m.id) * .06, -.3, .3), sin(t * 1.1 + m.id) * .18, sin(t * 1.9 + m.id) * .08 + sin(t * 45) * .05 * w);
      spines.scale.setScalar(clamp(.8 + (fat - 1) * .9, .8, 1.3));
      brows.position.y = .23 - (fat - 1) * .08; brows.visible = fat > 1.08;
      lips.scale.setScalar(1 + w * .5 + sin(t * 3 + m.id) * .06);
      fins.forEach((f, k) => f.rotation.y = (k ? 1 : -1) * sin(t * (8 + m.moving * 6) + m.id) * .5);
      tail.rotation.y = sin(t * (4 + m.moving * 5) + m.id) * .5;
    };
  }, {
    every: .2,
    act(m, ctx) {                                   // hit it and it bristles: strike, step back, strike
      m.data.rest = (m.data.rest ?? 0) - .2;
      if (!hurtNow(m) || m.data.rest > 0) return;
      m.data.rest = 2.6;
      ctx.warn({ x: m.x, z: m.z, r: 1.8, time: .8, color: '#ffd23d', dmg: 10, knock: 15 });
      ctx.emit(m.x, m.y + .9, m.z, ['#bfefff', WHITE], { n: 16, speed: 3, g: -1, life: .5 });
      ctx.tone(200, 700, .25, 'square', .06);
    }
  });

  critter('jelly', 'hermit', 'Helmet Hermit', { hp: 68, speed: 1.5, reach: 1.6, wind: .7, rest: 1.4, dmg: 13, r: .48, xp: 17, guard: true, colors: ['#cc983a', '#c06c3c', '#62a48e'] }, (R, c) => {
    const flesh = '#ec6440', deep = shade(c, .66);
    const body = R.joint(R.root, 0, .3, 0);
    body.add([[0, -.02, .12, .5, .18, .38, flesh, 'scale'], [0, -.08, .3, .22, .08, .1, '#ffb090']]);
    const helm = R.joint(body, 0, .06, -.06);
    helm.add([...round(.07, .9, .12, deep), [0, .42, 0, .86, .4, .48, c], [0, .42, 0, .48, .4, .82, c], [0, .42, 0, .6, .6, .6, c, 'plain', 0, .785], [0, .42, 0, .58, .74, .58, c], [0, .42, 0, .72, .56, .7, c], [0, .8, 0, .14, .1, .14, GOLD, 'metal'], [0, .87, 0, .26, .05, .06, GOLD, 'metal']]);
    for (const s of [-1, 1]) helm.add([[s * .28, .09, .38, .08, .08, .07, GOLD, 'metal'], [s * .42, .42, 0, .07, .26, .26, GOLD, 'metal'], [s * .456, .42, 0, .012, .15, .15, '#0c2a3c']]);
    helm.add([[0, .4, .4, .5, .5, .08, '#f0c860', 'metal'], [0, .4, .402, .5, .5, .07, '#f0c860', 'metal', 0, 0, .785], [0, .4, .447, .4, .4, .02, '#0b2c40']]);
    helm.add([[.14, .76, -.2, .09, .2, .09, '#3a3440', 'cloth', -.6], [.2, .78, -.37, .09, .09, .2, '#3a3440', 'cloth', .5, .5], [.26, .68, -.46, .09, .16, .09, '#3a3440', 'cloth', .2]]);
    const eyes = R.joint(helm, 0, .4, .465);
    for (const s of [-1, 1]) { eyes.glow([[s * .09, 0, 0, .13, .15, .012, '#8affee']]); eyes.add([[s * .07, -.012, .01, .048, .07, .008, DARK]]); }
    helm.add([[0, .26, .468, .4, .026, .012, GOLD, 'metal']]);
    const claws = [-1, 1].map(s => {
      const big = s > 0 ? 1.35 : .95, arm = R.joint(body, s * .34, .02, .2);
      arm.add([[s * .08, 0, .08, .11, .11, .24, flesh, 'scale', 0, s * .5], [s * .16, .02, .27, .22 * big, .19 * big, .2 * big, flesh, 'scale'], [s * .16, -.05 * big, .27 + .18 * big, .13 * big, .07 * big, .22 * big, '#ffd0b0', 'bone']]);
      const nip = R.joint(arm, s * .16, .07 * big, .27 + .07 * big);
      nip.add([[0, .01, .12 * big, .15 * big, .08 * big, .24 * big, flesh, 'scale'], [0, -.02, .22 * big, .08 * big, .05 * big, .07 * big, CREAM, 'bone']]);
      return { arm, nip };
    });
    const legs = [-1, 1].map(s => R.joint(body, s * .26, -.02, -.02).add([.16, -.04, -.24].flatMap((z, k) => [[s * .14, 0, z, .28, .065, .075, flesh, 'scale', 0, s * (k - 1) * .3, s * .15], [s * .29, -.14, z * 1.25, .065, .28, .065, shade(flesh, .75), 'scale', 0, 0, s * .2]])));
    return (m, t) => {
      const a = m.moving, g = m.gait * 3, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.y = sin(g + k * PI) * .35 * a; l.rotation.z = (k ? 1 : -1) * Math.max(0, cos(g + k * PI)) * .22 * a; });
      body.position.y = .3 + abs(sin(g * 2)) * .025 * a;
      helm.rotation.set(sin(t * 1.3 + m.id) * .05 - w * .22 + hit(m) * .2, sin(t * .7 + m.id) * .22 * (1 - a), sin(g) * .1 * a + sin(t * 1.8 + m.id) * .04);
      eyes.visible = !blinking(m, t); eyes.position.x = sin(t * 1.5 + m.id) * .03;
      claws.forEach((q, k) => {
        const lead = k ? 1 : .55;
        q.arm.rotation.set(swing(m, sin(t * 2 + k * 2 + m.id) * .08, -.95 * lead, .3), swing(m, 0, (k ? 1 : -1) * .35, (k ? -1 : 1) * .45), 0);
        q.arm.position.z = .2 + hit(m) * .22 * lead;
        q.nip.rotation.x = swing(m, -.12 - Math.pow(Math.max(0, sin(t * 2.6 + k * 1.7 + m.id)), 6) * .5, -.85, 0);
      });
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // sighs out a slow ring of big bubbles
      if (!t || dist(m, t) > 7 || !due(m, .25, 7)) return;
      const n = m.elite ? 9 : 6;
      for (let k = 0; k < n; k++) ctx.bolt(m.x, m.y + .9, m.z, k / n * TAU + m.id, 2.4, '#bfefff', 7, .36);
      ctx.tone(300, 900, .5, 'sine', .08);
    }
  });

  critter('jelly', 'squid', 'Ink Squirt', { hp: 30, speed: 2.4, reach: 9, wind: .8, rest: 2, dmg: 10, r: .36, xp: 13, ranged: '#9a46e0', colors: ['#e86488', '#a880f4', '#f4924a'] }, (R, c) => {
    const pale = tint(c, WHITE, .55), deep = shade(c, .68);
    const body = R.joint(R.root, 0, .92, 0);
    body.add([[0, .1, 0, .46, .34, .4, c, 'scale'], [0, .36, -.01, .36, .2, .32, c, 'scale'], [0, .52, -.02, .24, .16, .22, deep, 'scale'], [0, .65, -.02, .11, .12, .11, deep, 'scale'], [0, -.12, 0, .4, .14, .36, deep, 'scale'], [0, -.13, .21, .1, .09, .1, DARK]]);
    body.glow([[-.11, .34, .162, .06, .06, .012, pale], [.08, .42, .162, .04, .04, .012, pale], [.02, .27, .202, .05, .05, .012, pale]]);
    for (const s of [-1, 1]) { eye(body, s * .13, .04, .205, .19, DARK, WHITE, -s * .1); body.add([[s * .14, .16, .22, .23, .065, .04, deep, 'scale', 0, 0, s * .3]]); }
    const fins = [-1, 1].map(s => R.joint(body, s * .15, .48, -.02).add([[s * .1, 0, 0, .2, .22, .035, c, 'cloth', 0, 0, s * -.5], [s * .2, -.03, 0, .09, .12, .03, pale, 'cloth', 0, 0, s * -.5]]));
    const arms = ring(6, (x, z) => {
      const j = R.joint(body, x * .15, -.17, z * .13);
      j.add([[0, -.13, 0, .11, .28, .11, c, 'scale'], [0, -.34, 0, .085, .2, .085, c, 'scale'], [x * .04, -.47, z * .04, .075, .08, .075, pale, 'scale'], [x * .058, -.14, z * .058, .045, .045, .045, pale], [x * .048, -.3, z * .048, .035, .035, .035, pale]]);
      return { j, x, z };
    }, .5);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), pulse = sin(t * 3 + m.id);
      body.position.set(0, .92 + pulse * .09 + w * .12, swing(m, 0, -.3, .25));
      body.scale.set(1 + pulse * .05 + w * .24, 1 - pulse * .06 - w * .06, 1 + pulse * .05 + w * .24);
      body.rotation.set(swing(m, a * .3, .2, -.7), sin(t * .9 + m.id) * .18, sin(t * 1.3 + m.id) * .09);
      fins.forEach((f, k) => f.rotation.y = (k ? 1 : -1) * sin(t * 6 + m.id) * .45);
      arms.forEach((q, k) => {
        const flare = swing(m, .22 + pulse * .14, 1.55, -.05), drift = sin(t * 4 + k * 1.3 + m.id) * .16;
        q.j.rotation.set(-q.z * flare + a * .55 + drift, 0, q.x * flare + drift * .5);
      });
    };
  }, {
    every: .2,
    act(m, ctx, t) {                                // gets crowded: jets off and leaves a blot behind
      if (!t || dist(m, t) > 2.6 || !due(m, .2, 4)) return;
      const back = aim(t, m);
      for (const off of [0, .8, -.8, 1.6, -1.6]) {
        const x = m.x + sin(back + off) * 4, z = m.z + cos(back + off) * 4;
        if (!clearWay(ctx, m, x, z)) continue;
        ctx.warn({ x: m.x, z: m.z, r: 1.5, time: .85, color: '#7a2ac0', fx: 'boom', dmg: 8, knock: 9 });
        ctx.emit(m.x, m.y + .8, m.z, ['#3a1458', '#7a2ac0'], { n: 30, speed: 3 });
        m.x = x; m.z = z;
        ctx.tone(700, 150, .25, 'sine', .08);
        return;
      }
    }
  });

  /* =====================================================================================================
     23. THE CARNIVAL AFTER MIDNIGHT: candy floss, popcorn cart, strength tester, claw machine, the unclaimed prize
     ===================================================================================================== */
  critter('carnival', 'floss', 'Floss Fiend', { hp: 24, speed: 3, reach: 1.4, wind: .45, rest: 1.1, dmg: 8, r: .38, xp: 9, colors: ['#ff7ac0', '#62c0ff', '#c084ff'] }, (R, c) => {
    const pale = tint(c, WHITE, .5), deep = shade(c, .8);
    const hips = R.joint(R.root, 0, .3, 0);
    [[.0, .07], [.09, .13], [.18, .2], [.27, .27]].forEach(([y, w], k) => hips.add([[0, y, 0, w, .095, w, k % 2 ? '#e8384a' : '#fff6e8', 'cloth', 0, k * .2]]));
    const legs = [-1, 1].map(s => R.joint(R.root, s * .07, .3, 0).add([[s * .05, -.13, 0, .045, .28, .045, BONE, 'wood', 0, 0, s * .25], [s * .09, -.275, .05, .12, .055, .18, '#e8384a', 'cloth']]));
    const cloud = R.joint(hips, 0, .62, 0);
    cloud.add([...lump(0, 0, 0, .68, .54, .56, c, 'fur'), ...[[-.33, .08, 0, .26], [.34, .02, -.04, .28], [-.2, .27, -.05, .24], [.19, .26, .04, .22], [-.24, -.2, .02, .22], [.23, -.21, -.02, .2], [0, .08, -.3, .32]].map(([x, y, z, s], k) => [x, y, z, s, s * .9, s, k % 2 ? pale : deep, 'fur', k * .4, k * .9, k * .3])]);
    for (const s of [-1, 1]) { eye(cloud, s * .13, .07, .3, .16, DARK, WHITE, -s * .1); cloud.add([[s * .14, .18, .31, .18, .045, .03, shade(c, .5), 'fur', 0, 0, s * .45]]); }
    const mouth = R.joint(cloud, 0, -.13, .29);
    mouth.add([[0, 0, 0, .34, .13, .03, '#5a1438'], [-.11, .045, .022, .06, .06, .015, WHITE, 'bone'], [.02, .045, .022, .06, .075, .015, WHITE, 'bone'], [.12, .045, .022, .05, .05, .015, WHITE, 'bone'], [-.05, -.045, .022, .055, .055, .015, WHITE, 'bone'], [.08, -.045, .022, .055, .05, .015, WHITE, 'bone']]);
    const curl = R.joint(cloud, 0, .34, 0);
    curl.add([[0, .02, 0, .26, .16, .24, pale, 'fur', 0, .5], [.07, .13, 0, .17, .13, .16, c, 'fur', 0, 1, -.4], [.16, .17, 0, .1, .09, .1, pale, 'fur', 0, .3, -.8]]);
    const threads = R.joint(cloud);
    threads.glow(ring(6, (x, z, a, k) => [x * .5, (k % 3) * .14 - .16, z * .46, .022, .022, .22, pale, 'plain', (k % 3 - 1) * .5, a + 1.57]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), up = abs(sin(g)) * a, boing = sin(t * 3 + m.id);
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .9 * a; l.position.y = .3 + up * .12; });
      hips.position.set(0, .3 + up * .14 - w * .05, 0); hips.rotation.set(swing(m, a * .12, -.25, .3), 0, sin(g) * .12 * a);
      cloud.position.set(sin(t * 1.4 + m.id) * .03 - sin(g) * .05 * a, .62 + up * .06 + boing * .02, swing(m, 0, -.18, .42));
      cloud.scale.set(1 + w * .22 - boing * .03 + up * -.06, 1 + w * .2 + boing * .04 + up * .08, 1 + w * .18);
      cloud.rotation.set(swing(m, 0, -.2, -.22), sin(t * .9 + m.id) * .2 * (1 - a), sin(t * 1.7 + m.id) * .09 + sin(t * 40) * .06 * w);
      mouth.scale.set(1 + hit(m) * .25, swing(m, .7 + boing * .1, 1.9, .4), 1);
      curl.rotation.z = sin(t * 2.2 + m.id) * .25 + sin(g * 2) * .3 * a; curl.rotation.y = t * .5 + w * 12;
      threads.rotation.y = t * (1.2 + w * 10 + m.strike * 8); threads.scale.setScalar(1 + w * .25);
    };
  }, {
    every: .25,
    death(m, ctx) {                                 // tears in two: each half is still hungry
      ctx.emit(m.x, m.y + .9, m.z, ['#ff8ac8', '#ffd0e8', '#8ad0ff'], { n: 34, speed: 3.5, up: 2, g: 1, life: .8 });
      ctx.tone(700, 200, .25, 'sine', .11);
      if (m.kin || m.data.kin) return;
      for (const s of [-1, 1]) if (open(ctx, m.x + s * .8, m.z)) ctx.spawnKin(m, m.x + s * .8, m.z);
    }
  });

  critter('carnival', 'popper', 'Popcorn Cart', { hp: 58, speed: 1.5, reach: 9, wind: 1, rest: 2.6, dmg: 9, r: .5, xp: 16, ranged: '#fff2b0', colors: ['#c4203a', '#2a48a8', '#24865a'] }, (R, c) => {
    const corn = ['#fff6d4', '#ffe58a', '#fffbee'];
    const body = R.joint(R.root, 0, .52, 0);
    body.add([[0, 0, 0, .72, .42, .54, c, 'wood'], [0, .22, 0, .8, .06, .62, GOLD, 'metal'], [0, -.22, 0, .76, .05, .58, GOLD, 'metal'], [0, 0, .275, .5, .3, .02, '#fff0d8', 'cloth']]);
    for (const s of [-1, 1]) {
      eye(body, s * .11, .035, .29, .13, DARK, WHITE, -s * .08); body.add([[s * .12, .13, .31, .17, .04, .02, DARK, 'plain', 0, 0, s * .3], [s * .33, .52, .25, .05, .56, .05, GOLD, 'metal'], [s * .33, .52, -.25, .05, .56, .05, GOLD, 'metal'], [s * .25, -.36, .2, .08, .32, .08, GOLD, 'metal'], [s * .22, .08, -.34, .05, .05, .16, IRON, 'metal']]);
    }
    body.add([[0, -.08, .29, .18, .045, .012, DARK], [0, .08, -.42, .52, .06, .06, WOOD, 'wood'], [0, .3, .262, .64, .025, .012, '#cfeaff'], [-.26, .52, .262, .025, .3, .012, '#cfeaff', 'plain', 0, 0, -.5]]);
    const pile = R.joint(body, 0, .25, 0);
    [[-.2, .06, .12], [.02, .07, .15], [.21, .05, .08], [-.12, .1, -.1], [.14, .09, -.1], [0, .18, .02], [-.17, .18, .04], [.1, .24, -.02]].forEach(([x, y, z], k) => pile.add([[x, y, z, .17, .14, .16, corn[k % 3], 'snow', k * .5, k]]));
    const roof = R.joint(body, 0, .83, 0);
    for (let k = -2; k <= 2; k++) roof.add([[k * .165, 0, 0, .168, .09, .7, k % 2 ? '#fff0d8' : c, 'cloth'], [k * .165, -.075, .345, .13, .07, .03, k % 2 ? '#fff0d8' : c, 'cloth']]);
    roof.add([[0, .09, 0, .56, .1, .46, c, 'cloth'], [0, .18, 0, .26, .09, .24, GOLD, 'metal']]);
    roof.glow([[0, .28, 0, .11, .11, .11, '#ffe58a', 'plain', .785, .785]]);
    const wheels = [-1, 1].map(s => R.joint(body, s * .43, -.22, -.06).add([[0, 0, 0, .08, .42, .42, '#2a2230', 'wood'], [0, 0, 0, .075, .42, .42, '#2a2230', 'wood', .785], [s * .05, 0, 0, .03, .5, .06, GOLD, 'metal'], [s * .07, 0, 0, .05, .13, .13, c, 'metal']]));
    const burst = R.joint(body, 0, .6, 0);
    ring(7, (x, z, a, k) => burst.glow([[x * .52, (k % 3) * .16 - .06, z * .52, .1, .1, .1, corn[k % 3], 'plain', k, k * 2]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 3, w = ease(clamp(m.wind));
      body.position.set(sin(t * 47) * .03 * w, .52 + abs(sin(g)) * .035 * a, swing(m, 0, -.1, .14));
      body.rotation.set(swing(m, sin(g) * .04 * a, -.14, .2), 0, sin(g * .5) * .05 * a + sin(t * 39) * .045 * w);
      wheels.forEach((l, k) => l.rotation.x = m.gait * 3 + (k ? .4 : 0));
      pile.scale.set(1, 1 + abs(sin(t * (w > 0 ? 22 : 2.4) + m.id)) * (.05 + w * .45), 1); pile.rotation.y = w > 0 ? sin(t * 31) * .2 : 0;
      roof.position.y = .83 + w * .12 + hit(m) * .42; roof.rotation.set(-hit(m) * .4, 0, sin(t * 2 + m.id) * .025 + sin(t * 28) * .07 * w);
      burst.visible = m.strike > .1 || m.wind > .65; burst.scale.setScalar(m.strike > 0 ? .7 + (1 - m.strike) * 1.3 : .75); burst.rotation.y = t * 7; burst.position.y = .6 + hit(m) * .25;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // lobs hot kernels that come down one after another
      if (!t || dist(m, t) > 9.5 || !due(m, .25, 5.5)) return;
      const n = m.elite ? 4 : 3;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * TAU, q = k ? 1 + Math.random() * 1.4 : 0;
        ctx.warn({ x: t.x + sin(a) * q, z: t.z + cos(a) * q, r: .95, time: 1 + k * .28, color: '#fff2b0', fx: 'boom', dmg: 7, knock: 7 });
        ctx.tone(500 + k * 160, 1400, .08, 'square', .07, k * .12);
      }
      ctx.emit(m.x, m.y + 1.6, m.z, ['#fff6d4', '#ffe58a'], { n: 22, speed: 3, up: 8, size: .18 });
    }
  });

  critter('carnival', 'striker', 'Try-Your-Strength', { hp: 90, speed: 1.4, reach: 2, wind: 1, rest: 1.8, dmg: 19, r: .5, xp: 20, colors: ['#2a3a8a', '#8a2450', '#1f6a5c'] }, (R, c) => {
    const base = R.joint(R.root, 0, .34, 0);
    base.add([[0, 0, 0, .82, .28, .68, c, 'wood'], [0, .155, 0, .86, .04, .72, GOLD, 'metal'], [.2, .2, .17, .34, .08, .28, '#d83a3a', 'metal'], [0, -.02, .345, .66, .2, .02, '#fff0d8', 'cloth']]);
    for (const s of [-1, 1]) { eye(base, s * .17, .0, .36, .15, DARK, '#ffe86a', -s * .08); base.add([[s * .18, .11, .375, .2, .045, .02, DARK, 'plain', 0, 0, s * .34]]); }
    const feet = [-1, 1].map(s => R.joint(R.root, s * .26, .22, 0).add([[0, -.05, 0, .13, .14, .13, GOLD, 'metal'], [0, -.16, .07, .22, .1, .34, '#3a2430']]));
    const tower = R.joint(base, 0, .16, -.17);
    tower.add([[0, .73, 0, .26, 1.46, .14, '#f4ead4', 'wood'], [-.16, .73, .01, .06, 1.5, .17, c, 'wood'], [.16, .73, .01, .06, 1.5, .17, c, 'wood'], [0, 1.48, 0, .42, .07, .2, GOLD, 'metal']]);
    ['#4ad86a', '#8ad84a', '#d8e04a', '#ffc23a', '#ff8a2a', '#ff4a3a'].forEach((col, k) => tower.glow([[0, .25 + k * .21, .076, .2, .065, .012, col]]));
    const bell = R.joint(tower, 0, 1.6, .02);
    bell.add([...disc(0, -.03, 0, .2, .07, GOLD, 'metal'), ...disc(0, .06, 0, .16, .13, '#f4c848', 'metal'), ...disc(0, .16, 0, .09, .08, '#f4c848', 'metal'), [0, .23, 0, .06, .06, .06, IRON, 'metal']]);
    const flash = R.joint(bell, 0, .06, 0);
    ring(8, (x, y, a) => flash.glow([[x * .42, y * .42, 0, .06, .2, .04, '#fff3a0', 'plain', 0, 0, -a]]));
    const puck = R.joint(tower, 0, .14, .12);
    puck.add([[0, 0, 0, .2, .11, .09, '#d8dce8', 'metal']]); puck.glow([[0, 0, .05, .1, .05, .01, '#ff4a3a']]);
    const arm = R.joint(base, .52, .14, .02);
    arm.add([[-.05, 0, 0, .14, .12, .12, GOLD, 'metal'], [-.02, .32, 0, .09, .62, .09, WOOD, 'wood'], [-.17, .66, 0, .44, .26, .28, '#6a4428', 'wood'], [-.17, .66, 0, .1, .28, .3, '#d83a3a', 'metal']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), s = m.strike;
      feet.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .7 * a; l.position.y = .22 + Math.max(0, cos(g + k * PI)) * .08 * a; });
      base.position.y = .34 + abs(sin(g)) * .04 * a - hit(m) * .05; base.rotation.set(0, sin(t * .7 + m.id) * .08 * (1 - a), sin(g) * .07 * a);
      tower.rotation.set(swing(m, 0, -.2, .12), 0, sin(t * 1.5 + m.id) * .03 + sin(g) * -.06 * a + sin(t * 60) * .035 * s);
      arm.rotation.set(swing(m, -.18 + sin(t * 1.8 + m.id) * .07, -1.55, 1.55), 0, swing(m, -.08, -.3, .05));
      puck.position.y = .14 + (s > 0 ? out(clamp((1 - s) * 2.4 - .2)) * 1.28 * (1 - clamp((1 - s - .72) * 3.6)) : w * .03 + abs(sin(t * 2 + m.id)) * .02);
      const rang = s > 0 && s < .6;
      flash.visible = rang; flash.scale.setScalar(.8 + (.6 - s)); bell.rotation.z = rang ? sin(t * 50) * .3 : sin(t * 1.2 + m.id) * .04;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // RINGS THE BELL: run in past the shock or out of reach of it
      if (!t || dist(m, t) > 5.5 || !due(m, .25, 6.5)) return;
      ctx.warn({ x: m.x, z: m.z, r: 4.6, width: 2.4, time: 1.25, color: '#ffd23d', fx: 'wave', dmg: 14, knock: 14 });
      ctx.emit(m.x, m.y + 2.1, m.z, ['#ffe58a', WHITE], { n: 20, speed: 3, g: 0, life: .6 });
      ctx.tone(150, 1100, 1.1, 'square', .05); ctx.tone(1760, 1740, .5, 'triangle', .09, 1.2);
    }
  });

  critter('carnival', 'claw', 'Claw Machine', { hp: 76, speed: 1.4, reach: 2.2, wind: .9, rest: 1.8, dmg: 14, r: .52, xp: 19, colors: ['#a02a9c', '#1c6cc0', '#c85a1c'] }, (R, c) => {
    const cab = R.joint(R.root, 0, .36, 0);
    cab.add([[0, .1, 0, .82, .34, .66, c, 'metal'], [0, .28, 0, .86, .04, .7, GOLD, 'metal'], [.22, .06, .335, .22, .18, .02, DARK], [-.18, .1, .34, .1, .1, .03, '#ffd23d', 'metal'], [0, .57, -.3, .72, .56, .03, '#243a6a', 'cloth'], [0, .92, 0, .88, .14, .72, c, 'metal']]);
    for (const x of [-.38, .38]) for (const z of [-.3, .3]) cab.add([[x, .57, z, .06, .58, .06, GOLD, 'metal']]);
    cab.glow([[-.26, .62, .335, .02, .34, .008, '#bfe8ff', 'plain', 0, 0, -.4]]);
    const toys = R.joint(cab, 0, .3, 0);
    toys.add([[-.2, .1, .04, .2, .2, .14, '#ff8ab8', 'fur'], [-.2, .27, .06, .17, .15, .13, '#ff8ab8', 'fur'], [-.26, .37, .06, .06, .07, .05, '#ff8ab8', 'fur'], [-.14, .37, .06, .06, .07, .05, '#ff8ab8', 'fur'], [-.23, .28, .132, .03, .035, .008, DARK], [-.17, .28, .132, .03, .035, .008, DARK],
      [.2, .12, .06, .18, .18, .08, '#ffd23d', 'cloth', 0, 0, .1], [.2, .12, .05, .18, .18, .075, '#ffd23d', 'cloth', 0, 0, .89], [.04, .08, -.12, .18, .18, .14, '#5ac8ff', 'fur'], [.0, .23, -.12, .05, .14, .05, '#5ac8ff', 'fur'], [.08, .23, -.12, .05, .14, .05, '#5ac8ff', 'fur']]);
    const sign = R.joint(cab, 0, 1.1, 0);
    sign.add([[0, 0, 0, .64, .22, .4, '#ffd23d', 'metal']]);
    for (const s of [-1, 1]) eye(sign, s * .15, 0, .21, .16, DARK, WHITE, -s * .1);
    const lights = [0, 1].map(k => { const j = R.joint(cab, 0, .92, .375); for (let i = -3; i <= 3; i++) if ((i & 1) === k) j.glow([[i * .125, 0, 0, .065, .065, .03, k ? '#5affd8' : '#ffffff']]); return j; });
    const legs = [-1, 1].map(s => R.joint(R.root, s * .27, .3, 0).add([[0, -.11, 0, .13, .2, .13, GOLD, 'metal'], [0, -.25, .06, .23, .1, .32, shade(c, .55), 'metal']]));
    const boom = R.joint(cab, 0, 1.2, -.16);
    boom.add([[0, .12, 0, .11, .24, .11, IRON, 'metal'], [0, .26, .34, .09, .09, .78, IRON, 'metal'], [0, .26, -.08, .14, .14, .14, GOLD, 'metal']]);
    const hand = R.joint(boom, 0, .26, .72);
    hand.add([[0, -.14, 0, .025, .28, .025, DARK], [0, -.3, 0, .2, .11, .2, '#d8dce8', 'metal']]);
    const prongs = ring(3, (x, z) => { const j = R.joint(hand, x * .09, -.33, z * .09); j.add([[x * .05, -.08, z * .05, .05, .2, .05, '#d8dce8', 'metal', z * -.5, 0, x * .5], [x * .07, -.22, z * .07, .045, .13, .045, '#d8dce8', 'metal', z * .5, 0, x * -.5]]); return { j, x, z }; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .6 * a; l.position.y = .3 + Math.max(0, cos(g + k * PI)) * .07 * a; });
      cab.position.y = .36 + abs(sin(g)) * .04 * a; cab.rotation.set(swing(m, 0, -.1, .12), sin(t * .6 + m.id) * .1 * (1 - a), sin(g) * .08 * a);
      toys.position.y = .3 + abs(sin(g * 2)) * .06 * a + abs(sin(t * 30)) * .04 * w; toys.rotation.z = sin(g) * .08 * a;
      const tick = (t * (w > 0 ? 9 : 2) | 0) % 2; lights[0].visible = !tick; lights[1].visible = !!tick;
      sign.rotation.z = sin(t * 1.6 + m.id) * .05;
      boom.rotation.x = swing(m, sin(t * 1.1 + m.id) * .05, -.6, .95); boom.scale.z = swing(m, 1, .8, 1.45);
      hand.rotation.set(-boom.rotation.x + sin(t * 2.3 + m.id) * .14, 0, sin(t * 1.8 + m.id) * .16); hand.scale.z = 1 / boom.scale.z;
      const gape = swing(m, .25 + sin(t * 2 + m.id) * .15, 1, -.35);
      prongs.forEach(p => p.j.rotation.set(-p.z * gape, 0, p.x * gape));
    };
  }, {
    every: .2,
    act(m, ctx, t) {                                // the claw comes for you three times: keep moving
      if (!t) return;
      const d = m.data;
      if (d.grabs > 0) {
        if ((d.wait -= .2) > 0) return;
        d.grabs--; d.wait = .6;
        ctx.warn({ x: t.x, z: t.z, r: 1.1, time: .85, color: '#ff5ad8', fx: 'boom', dmg: 10, knock: 8 });
        ctx.tone(1100 - d.grabs * 200, 500, .15, 'square', .06);
        return;
      }
      if (dist(m, t) > 8 || !due(m, .2, 7)) return;
      d.grabs = 3; d.wait = .2; ctx.tone(440, 880, .3, 'triangle', .09);
    }
  });

  critter('carnival', 'prize', 'The Unclaimed Prize', { hp: 58, speed: 2.2, reach: 1.6, wind: .7, rest: 1.4, dmg: 13, r: .45, xp: 16, colors: ['#b0784a', '#8a5cb4', '#469c9c'] }, (R, c) => {
    const pale = tint(c, '#fff0d0', .6), deep = shade(c, .65), stitch = '#2a1820';
    const hips = R.joint(R.root, 0, .32, 0);
    const legs = [-1, 1].map(s => R.joint(R.root, s * .2, .33, 0).add([[0, -.14, .02, .24, .3, .26, c, 'fur'], [0, -.25, .1, .25, .14, .28, deep, 'fur'], [0, -.245, .245, .15, .09, .012, pale, 'cloth']]));
    const body = R.joint(hips, 0, .02, 0);
    body.add([...lump(0, .26, 0, .6, .54, .46, c, 'fur'), [0, .22, .235, .34, .34, .02, pale, 'cloth'], [0, .22, .25, .016, .32, .008, stitch], [0, .31, .252, .09, .016, .008, stitch], [0, .21, .252, .09, .016, .008, stitch], [0, .11, .252, .09, .016, .008, stitch],
      [-.25, .36, .17, .13, .11, .09, WHITE, 'snow', .4, .5, .3], [.17, .42, .24, .13, .09, .012, '#f4ecd8', 'cloth', 0, 0, -.3], [.2, .345, .244, .075, .1, .012, '#f4ecd8', 'cloth', 0, 0, .2], [.2, .345, .253, .045, .014, .006, '#e83a3a']]);
    const head = R.joint(body, 0, .52, 0);
    head.add([...lump(0, .23, 0, .6, .48, .46, c, 'fur'), [-.24, .48, -.02, .2, .2, .11, c, 'fur'], [-.24, .48, .042, .1, .1, .012, pale, 'cloth'], [0, .13, .23, .26, .18, .1, pale, 'fur'], [0, .18, .29, .1, .065, .03, stitch]]);
    for (let k = -3; k <= 3; k++) head.add([[k * .034, .085 + (k % 2) * .022, .288, .038, .014, .008, stitch, 'plain', 0, 0, (k % 2 ? 1 : -1) * .7]]);
    // one good button, one empty socket with something in it
    head.add([[-.14, .29, .232, .15, .15, .025, stitch], [-.14, .29, .234, .15, .15, .022, stitch, 'plain', 0, 0, .785], [-.165, .31, .25, .028, .028, .01, pale], [-.115, .27, .25, .028, .028, .01, pale], [.14, .29, .228, .14, .13, .02, '#120810']]);
    head.glow([[.14, .29, .244, .05, .05, .008, '#ff3a4a']]);
    const ear = R.joint(head, .22, .42, -.02);
    ear.add([[.07, .04, 0, .18, .19, .1, c, 'fur', 0, 0, -.3], [.07, .04, .058, .09, .09, .012, pale, 'cloth', 0, 0, -.3], [.0, -.01, .06, .1, .016, .008, stitch, 'plain', 0, 0, .9]]);
    const dangle = R.joint(head, .15, .27, .25);
    dangle.add([[0, -.08, .01, .012, .17, .012, WHITE], [0, -.2, .02, .11, .11, .03, stitch], [0, -.2, .022, .11, .11, .027, stitch, 'plain', 0, 0, .785], [-.018, -.185, .042, .022, .022, .008, pale], [.018, -.215, .042, .022, .022, .008, pale]]);
    const arms = [-1, 1].map(s => R.joint(body, s * .31, .42, 0).add([[s * .09, -.14, .03, .19, .34, .2, c, 'fur', 0, 0, s * .3], [s * .15, -.31, .05, .21, .15, .22, deep, 'fur'], [s * .15, -.31, .165, .12, .09, .012, pale, 'cloth']]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .65 * a; l.position.y = .33 + Math.max(0, cos(g + k * PI)) * .08 * a; });
      hips.position.y = .32 + abs(sin(g)) * .05 * a - w * .03; hips.rotation.z = sin(g) * .17 * a;
      body.position.z = swing(m, 0, -.14, .3);
      body.rotation.set(swing(m, sin(t * 1.3 + m.id) * .03, -.34, .12), sin(g) * .12 * a, 0);
      // the head lolls, and now and then snaps to the side
      const snap = Math.floor(t * .7 + m.id * .37) % 4 === 0 ? .55 : 0;
      head.rotation.set(swing(m, .08 + sin(t * 1.9 + m.id) * .05 + abs(sin(g)) * .1 * a, -.3, -.2), sin(t * .6 + m.id) * .2 * (1 - a) * (1 - w), (snap + sin(g - 1) * .22 * a) * (1 - w) + sin(t * 36) * .05 * w);
      dangle.rotation.set(-head.rotation.x * .8 + sin(t * 3.1 + m.id) * .12 - hit(m) * .7, 0, -head.rotation.z + sin(t * 2.4 + m.id + g) * (.2 + a * .35));
      ear.rotation.z = -.15 + sin(g * 2 - 1) * .25 * a + sin(t * 1.5 + m.id) * .06;
      arms.forEach((l, k) => { const s = k ? 1 : -1; l.rotation.set(sin(g + k * PI) * -.5 * a + swing(m, 0, -.4, -1.6), s * swing(m, 0, .2, -.3), s * (swing(m, -.08, 1.35, -.35) + sin(t * 1.7 + k + m.id) * .07)); });
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // turn your back and it has moved
      if (!t || dist(m, t) < 1.6 || dist(m, t) > 6.5 || !due(m, .25, 5.5)) return;
      const dir = aim(m, t), x = t.x + sin(dir) * 2.2, z = t.z + cos(dir) * 2.2;
      if (!clearWay(ctx, m, x, z)) return;
      ctx.emit(m.x, m.y + .8, m.z, [WHITE, '#c8a8e8'], { n: 14, speed: 1.5, g: 0, life: .6 });
      m.x = x; m.z = z; m.face = aim(m, t);
      ctx.emit(x, m.y + .8, z, [WHITE, '#c8a8e8'], { n: 14, speed: 1.5, g: 0, life: .6 });
      ctx.tone(620, 180, .7, 'triangle', .09);
    }
  });

  /* =====================================================================================================
     24. THE PAPER VALLEY: scissors, an ink brush, a jumping frog, a paper dart
     ===================================================================================================== */
  critter('origami', 'snips', 'Snipper', { hp: 42, speed: 2.7, reach: 1.7, wind: .55, rest: 1.2, dmg: 13, r: .36, xp: 13, colors: ['#e0483c', '#2c74c4', '#8a3ab0'] }, (R, c) => {
    const steel = '#c8d0e0', edge = '#f4f8ff', dk = shade(c, .72);
    const body = R.joint(R.root, 0, .56, 0);
    const blades = [-1, 1].map(s => {
      const j = R.joint(body, 0, 0, s * .045);
      j.add([[0, .24, 0, .21, .44, .05, steel, 'metal'], [-s * .018, .57, 0, .16, .24, .05, steel, 'metal'], [-s * .042, .77, 0, .11, .18, .045, steel, 'metal'], [-s * .062, .91, 0, .055, .12, .04, edge, 'metal'],
        [-s * .105, .36, .028, .03, .66, .012, edge], [0, -.11, 0, .11, .25, .06, steel, 'metal'],
        [s * .02, -.23, 0, .27, .09, .12, c], [s * -.1, -.37, 0, .09, .24, .12, c], [s * .14, -.37, 0, .09, .24, .12, dk], [s * .02, -.51, .02, .27, .09, .16, c]]);
      return j;
    });
    const knob = R.joint(body, 0, 0, .09);
    knob.add([[0, 0, 0, .25, .25, .05, IRON, 'metal'], [0, 0, 0, .25, .25, .045, IRON, 'metal', 0, 0, .785]]);
    eye(knob, 0, 0, .035, .19, '#c8202a');
    const lid = R.joint(knob, 0, .12, .07);
    lid.add([[0, 0, 0, .27, .07, .04, steel, 'metal']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind));
      const snip = Math.pow(Math.max(0, sin(t * 3.4 + m.id)), 14) * (1 - a);
      const spread = swing(m, .44 - snip * .34 + sin(g) * .16 * a, 1.05, .03);
      blades.forEach((b, k) => { const s = k ? 1 : -1; b.rotation.z = s * spread; });
      body.position.set(sin(g) * .06 * a, .56 - (spread - .44) * .1 + abs(sin(g)) * .1 * a, swing(m, 0, -.2, .42));
      body.rotation.set(swing(m, a * .1, -.3, .14), sin(t * 1.2 + m.id) * .2 * (1 - a) + sin(g) * .22 * a, sin(g) * .14 * a + sin(t * 36) * .04 * w);
      knob.rotation.z = sin(t * 1.7 + m.id) * .2;
      lid.position.y = .12 - w * .03 - (blinking(m, t) ? .09 : 0); lid.rotation.z = sin(t * 2.5 + m.id) * .05;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // cuts along the dotted line
      if (!t || dist(m, t) > 5 || !due(m, .25, 4.6)) return;
      const dir = aim(m, t);
      m.face = dir;
      ctx.warn({ x: m.x, z: m.z, dir, len: 5.5, width: .75, time: .85, color: '#dfe8ff', dmg: 12, knock: 7 });
      for (let k = 1; k <= 5; k++) ctx.emit(m.x + sin(dir) * k, m.y + .2, m.z + cos(dir) * k, [DARK, '#ff5a6a'], { n: 2, speed: .2, up: .3, g: 0, life: .85 });
      ctx.tone(2400, 1800, .06, 'square', .08); ctx.tone(2400, 1800, .06, 'square', .08, .16);
    }
  });

  critter('origami', 'brush', 'Ink Brush', { hp: 36, speed: 2.3, reach: 1.6, wind: .7, rest: 1.5, dmg: 11, r: .36, xp: 14, colors: ['#c83c30', '#24805c', '#3c50a8'] }, (R, c) => {
    const ink = '#1e1430', hair = '#e8d8b4';
    const foot = R.joint(R.root);
    [[.04, .08, ink], [.11, .17, ink], [.19, .28, ink], [.28, .34, '#5a4660'], [.37, .3, hair]].forEach(([y, w, col]) => foot.add([[0, y, 0, w, .095, w * .9, col, 'fur']]));
    foot.add([[-.14, .25, .08, .07, .24, .07, ink, 'fur', 0, 0, .28], [.15, .23, -.05, .07, .22, .07, ink, 'fur', 0, 0, -.3]]);
    const stick = R.joint(R.root, 0, .4, 0);
    stick.add([[0, .05, 0, .34, .12, .32, GOLD, 'metal'], [0, .55, 0, .24, .9, .2, c, 'wood'], [0, .16, 0, .26, .04, .22, GOLD, 'metal'], [0, .96, 0, .27, .07, .23, GOLD, 'metal'], [0, 1.04, 0, .16, .1, .14, ink, 'wood']]);
    for (const s of [-1, 1]) { eye(stick, s * .065, .66, .105, .11, DARK, WHITE, -s * .08); stick.add([[s * .08, .76, .11, .15, .04, .025, ink, 'fur', 0, 0, s * .42], [s * .1, .52, .11, .1, .03, .012, ink, 'fur', 0, 0, s * -.5]]); }
    stick.add([[0, .53, .105, .12, .035, .012, ink]]);
    const tassel = R.joint(stick, 0, 1.1, 0);
    tassel.add([[.09, -.03, 0, .2, .025, .025, '#e8403a', 'cloth', 0, 0, -.35], [.2, -.14, 0, .03, .14, .03, '#e8403a', 'cloth'], [.2, -.24, 0, .09, .1, .09, '#ffc82a', 'cloth'], [.2, -.34, 0, .11, .12, .11, '#e8403a', 'fur']]);
    const arms = [-1, 1].map(s => R.joint(stick, s * .12, .36, 0).add([[s * .11, -.03, .02, .22, .09, .1, '#f8f2e2', 'cloth', 0, 0, s * -.25], [s * .25, -.08, .04, .1, .1, .1, ink, 'fur']]));
    const splash = R.joint(R.root, 0, .12, .5);
    splash.add([[0, 0, 0, .5, .1, .16, ink], [-.34, .1, -.1, .13, .13, .13, ink, 'plain', .5, .5], [.36, .14, -.06, .11, .11, .11, ink, 'plain', .7], [.1, .26, .06, .09, .09, .09, ink, 'plain', 0, .7, .6], [-.14, .02, .2, .2, .06, .2, ink, 'plain', 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), hop = abs(sin(g)) * a, land = (1 - clamp(hop * 2.5)) * a;
      const lift = hop * .24 + (w > 0 && !m.strike ? w * .14 : 0);
      foot.position.set(0, lift, swing(m, 0, -.2, .3));
      foot.scale.set(1 + land * .25 + w * .3, 1 - land * .2 + sin(t * 2.2 + m.id) * .02, 1 + land * .25 + w * .2);
      foot.rotation.x = swing(m, hop * .35, .45, -.45);
      stick.position.set(0, .4 + lift - land * .07 - w * .03 - hit(m) * .08, swing(m, 0, -.24, .34));
      stick.rotation.set(swing(m, a * .2 + sin(t * 1.6 + m.id) * .05, -.62, .34), sin(t * .8 + m.id) * .2 * (1 - a) + (m.strike > 0 ? sin(m.strike * PI) * .5 : 0), sin(g) * .14 * a + sin(t * 1.2 + m.id) * .05);
      tassel.rotation.set(-stick.rotation.x * .6 + sin(g * 2 - 1) * .3 * a, sin(t * 1.4 + m.id) * .5, -stick.rotation.z + sin(t * 3 + m.id) * .12);
      arms.forEach((l, k) => { const s = k ? 1 : -1; l.rotation.z = s * (swing(m, -.1 + sin(t * 2 + k * 2 + m.id) * .12, 1.0, -.6) + hop * .4); l.rotation.x = sin(g + k * PI) * .5 * a; });
      splash.visible = m.strike > .1 && m.strike < .8; splash.scale.setScalar(.6 + (1 - m.strike) * .9);
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // paints a circle round you: the middle is the only clean spot
      if (!t || dist(m, t) > 8 || !due(m, .25, 6)) return;
      ctx.warn({ x: t.x, z: t.z, r: 3.2, width: 1.35, time: 1.3, color: '#6a3ab0', fx: 'wave', dmg: 12, knock: 8 });
      ctx.emit(m.x, m.y + .5, m.z, ['#1e1430', '#4a3080'], { n: 18, speed: 3, up: 3 });
      for (let k = 0; k < 8; k++) ctx.emit(t.x + sin(k * PI / 4) * 2.3, m.y + .2, t.z + cos(k * PI / 4) * 2.3, ['#1e1430', '#6a3ab0'], { n: 3, speed: .3, up: .6, g: 0, life: 1.2 });
      ctx.tone(500, 260, .5, 'sine', .09);
    },
    death(m, ctx) { ctx.emit(m.x, m.y + .7, m.z, ['#1e1430', '#4a3080'], { n: 34, speed: 5, up: 4 }); ctx.tone(220, 60, .35, 'sine', .12); }
  });

  critter('origami', 'frog', 'Snapfold Frog', { hp: 22, speed: 2.6, reach: 5, wind: .55, rest: 1.3, dmg: 9, r: .36, xp: 9, leaper: true, weave: true, colors: ['#3cb45a', '#f0ac20', '#e85440'] }, (R, c) => {
    const pale = tint(c, WHITE, .55), dk = shade(c, .72);
    const body = R.joint(R.root, 0, .34, 0);
    body.scale.setScalar(1.22);
    body.add([[0, 0, 0, .38, .16, .38, c, 'cloth', 0, .785], [0, .09, -.05, .3, .12, .42, c, 'cloth', -.22], [0, .17, -.05, .025, .02, .4, pale, 'cloth', -.22], [0, -.08, .03, .28, .08, .34, pale, 'cloth'], [0, .07, -.26, .15, .08, .16, dk, 'cloth', -.3, .785]]);
    const head = R.joint(body, 0, .09, .2);
    head.add([[0, .01, .07, .38, .13, .2, c, 'cloth'], [0, .005, .19, .23, .1, .23, c, 'cloth', 0, .785], [0, -.06, .16, .25, .035, .2, pale, 'cloth'], [0, -.035, .295, .14, .018, .02, DARK]]);
    for (const s of [-1, 1]) { head.add([[s * .14, .12, .06, .15, .13, .15, dk, 'cloth', 0, .785]]); eye(head, s * .14, .14, .175, .14, DARK, WHITE, -s * .06); }
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(body, s * .2, 0, -.14), shin = R.joint(thigh, s * .24, .02, .14);
      thigh.add([[s * .12, .01, .07, .32, .065, .13, pale, 'cloth', 0, s * -.52]]);
      shin.add([[s * .02, -.07, -.13, .1, .05, .34, c, 'cloth', -.42], [s * .05, -.19, -.24, .09, .1, .06, dk, 'cloth'], [s * .08, -.26, -.14, .22, .03, .2, pale, 'cloth', 0, s * .4]]);
      body.add([[s * .17, -.12, .2, .07, .2, .07, dk, 'cloth', -.25, 0, s * -.2], [s * .21, -.245, .27, .17, .03, .13, pale, 'cloth', 0, s * .35]]);
      return { thigh, shin };
    });
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), air = m.leap > 0, hopping = abs(sin(m.gait * 2)) * a;
      body.position.set(0, .34 + hopping * .28 - w * .1, swing(m, 0, -.12, .2));
      body.rotation.set(air ? -.45 : -hopping * .3 + swing(m, -.04, .22, -.25), sin(t * .8 + m.id) * .2 * (1 - a), 0);
      const stretch = air ? 1 : hopping;
      legs.forEach((l, k) => { const s = k ? 1 : -1; l.thigh.rotation.set(stretch * .5 - w * .15, s * stretch * -.55 + s * w * .2, s * -w * .25); l.shin.rotation.x = stretch * 1.05 - w * .35; });
      head.rotation.x = air ? .25 : swing(m, sin(t * 1.6 + m.id) * .06, -.25, .35);
      head.scale.set(1, 1 + Math.pow(Math.max(0, sin(t * 4.5 + m.id)), 6) * .18, 1);
    };
  });

  critter('origami', 'dart', 'Paper Dart', { hp: 14, speed: 3.2, reach: 7, wind: .6, rest: 1.6, dmg: 11, r: .32, xp: 8, charge: true, colors: ['#e85a4a', '#3c86cc', '#e8ac24'] }, (R, c) => {
    const paper = '#f8f2e2';
    const body = R.joint(R.root, 0, .9, 0);
    body.add([[0, -.1, -.02, .045, .2, .66, paper, 'cloth'], [0, -.05, .36, .055, .11, .14, paper, 'cloth'], [0, -.02, .48, .045, .055, .13, c, 'cloth'], [0, .04, .2, .15, .11, .2, paper, 'cloth'], [0, .09, -.34, .03, .18, .15, c, 'cloth', -.5]]);
    for (const s of [-1, 1]) { eye(body, s * .08, .055, .31, .11, DARK, WHITE, -s * .1); body.add([[s * .085, .135, .32, .14, .04, .03, DARK, 'plain', 0, 0, s * .45]]); }
    const wings = [-1, 1].map(s => {
      const j = R.joint(body, 0, 0, 0);
      for (let k = 0; k < 5; k++) { const w = .09 + k * .12; j.add([[s * w / 2, k * .006, .24 - k * .14, w, .028, .15, k % 2 ? c : paper, 'cloth']]); }
      j.add([[s * .57, .07, -.32, .03, .13, .17, c, 'cloth']]);
      return j;
    });
    const lines = R.joint(body, 0, 0, -.45);
    lines.glow([[-.42, .02, -.1, .025, .025, .5, WHITE], [.42, .02, -.16, .025, .025, .6, WHITE], [0, .05, -.3, .025, .025, .42, '#e8f4ff']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), rush = m.charging > 0, bonked = m.stun > .25 && !rush;
      body.position.set(sin(t * 2 + m.id) * .1 * (1 - w), bonked ? .34 : .9 + sin(t * 3 + m.id) * .09 - (rush ? .2 : 0), rush ? .12 : swing(m, 0, -.34, .3));
      body.rotation.set(bonked ? .85 : rush ? .06 : swing(m, a * .18 + sin(t * 2.3 + m.id) * .08, -.16, .12), bonked ? sin(t * 6) * .5 : 0, bonked ? .5 : rush ? sin(t * 30) * .1 : sin(t * 1.7 + m.id) * .3 + sin(t * 44) * .12 * w);
      wings.forEach((j, k) => { const s = k ? 1 : -1; j.rotation.z = s * (bonked ? 1.25 : rush ? -.12 : .2 + sin(t * 9 + m.id) * .1 + w * .35); j.rotation.y = bonked ? s * .5 : 0; });
      lines.visible = rush; lines.scale.z = 1 + sin(t * 40) * .25;
    };
  });

  /* =====================================================================================================
     25. THE GIANT'S KITCHEN: a mousetrap, a toaster, and salt and pepper who must be kept apart
     ===================================================================================================== */
  critter('kitchen', 'trap', 'Snap Trap', { hp: 54, speed: 1.7, reach: 1.5, wind: .6, rest: 1.4, dmg: 18, r: .45, xp: 15, colors: ['#c89054', '#a86438', '#d8ac6c'] }, (R, c) => {
    const deep = shade(c, .55), steel = '#c8ccd8';
    const board = R.joint(R.root, 0, .3, 0);
    board.add([[0, 0, 0, .74, .15, .9, c, 'wood'], [0, -.085, 0, .7, .04, .86, deep, 'wood'], [-.2, .08, -.28, .012, .006, .34, deep], [.22, .08, .18, .012, .006, .3, deep], [0, .12, -.02, .72, .045, .045, IRON, 'metal']]);
    for (const s of [-1, 1]) board.add([[s * .2, .12, -.02, .045, .12, .12, IRON, 'metal'], [s * .25, .12, -.02, .045, .12, .12, IRON, 'metal', .785]]);
    for (const s of [-1, 1]) { eye(board, s * .17, .012, .455, .13, DARK, '#ffe86a', -s * .08); board.add([[s * .18, .1, .47, .18, .04, .03, deep, 'wood', 0, 0, s * .4]]); }
    for (let k = -3; k <= 3; k++) board.add([[k * .095, -.12, .42, .045, .07 + abs(k % 2) * .04, .045, CREAM, 'bone']]);
    const bar = R.joint(board, 0, .13, -.02);
    bar.add([[-.32, .22, 0, .055, .46, .055, steel, 'metal'], [.32, .22, 0, .055, .46, .055, steel, 'metal'], [0, .45, 0, .72, .085, .085, steel, 'metal']]);
    for (let k = -2; k <= 2; k++) bar.add([[k * .125, .45, .09, .05, .05, .13, WHITE, 'bone'], [k * .125, .45, .17, .025, .025, .07, WHITE, 'bone']]);
    const cheese = R.joint(board, 0, .08, .27);
    cheese.add([[0, .08, 0, .28, .15, .22, '#ffc82a'], [-.03, .19, -.04, .2, .08, .13, '#ffd84a'], [-.08, .09, .112, .06, .06, .008, '#c88a10'], [.08, .05, .112, .045, .045, .008, '#c88a10'], [.142, .09, -.02, .008, .065, .065, '#c88a10']]);
    const glint = R.joint(cheese, .1, .2, .1);
    glint.glow([[0, 0, 0, .03, .14, .02, WHITE], [0, 0, 0, .14, .03, .02, WHITE]]);
    const legs = [[-.34, .32], [.34, .32], [-.34, -.32], [.34, -.32]].map(([x, z]) => R.joint(board, x, -.08, z).add([[Math.sign(x) * .06, -.04, 0, .16, .09, .1, deep, 'wood', 0, 0, Math.sign(x) * -.5], [Math.sign(x) * .11, -.14, 0, .08, .16, .08, deep, 'wood'], [Math.sign(x) * .11, -.21, .05, .13, .045, .17, IRON, 'metal']]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 3.4, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { const p = g + [0, PI, PI, 0][k]; l.rotation.x = sin(p) * .55 * a; l.position.y = -.08 + Math.max(0, cos(p)) * .08 * a; });
      board.position.set(sin(t * 50) * .018 * w, .3 + abs(sin(g)) * .03 * a + swing(m, 0, .09, -.02), swing(m, 0, -.14, .26));
      board.rotation.set(swing(m, 0, -.24, .1), sin(t * .9 + m.id) * .12 * (1 - a), sin(g) * .06 * a);
      bar.rotation.x = swing(m, -1.05 + Math.pow(Math.max(0, sin(t * 1.7 + m.id)), 12) * .3, -.1, 1.52);
      cheese.position.y = .08 + sin(t * 2 + m.id) * .012; cheese.rotation.y = sin(t * 1.3 + m.id) * .2; cheese.scale.setScalar(1 + w * .25);
      glint.visible = sin(t * 3 + m.id * 2) > .6; glint.rotation.z = t * 4;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // leaves a baited spring behind that goes off a moment later
      if (!t || dist(m, t) > 6 || !due(m, .25, 5)) return;
      ctx.warn({ x: m.x, z: m.z, r: 1.2, time: 1.8, color: '#ffc82a', fx: 'boom', dmg: 14, knock: 7 });
      ctx.emit(m.x, m.y + .4, m.z, ['#ffc82a', '#ffe58a'], { n: 14, speed: 2, up: 2 });
      ctx.tone(1800, 1800, .04, 'square', .07); ctx.tone(1300, 1300, .04, 'square', .07, .09);
    }
  });

  critter('kitchen', 'toaster', 'Toast Hound', { hp: 46, speed: 2, reach: 9, wind: .9, rest: 2.2, dmg: 11, r: .42, xp: 14, ranged: '#f0a444', colors: ['#c4ccdc', '#d8503c', '#62c4a4'] }, (R, c) => {
    const dk = '#2c2634', bread = '#eaaf5c', crust = '#8a5424';
    const body = R.joint(R.root, 0, .52, 0);
    body.add([[0, 0, 0, .68, .44, .44, c, 'metal'], [0, .245, 0, .58, .06, .38, c, 'metal'], [-.36, -.03, 0, .06, .34, .36, shade(c, .72), 'metal'], [.36, -.03, 0, .06, .34, .36, shade(c, .72), 'metal'], [0, -.25, 0, .72, .08, .49, dk, 'metal'],
      [0, .278, .09, .46, .012, .085, DARK], [0, .278, -.09, .46, .012, .085, DARK], [-.25, .08, .222, .06, .2, .008, WHITE]]);
    for (const s of [-1, 1]) eye(body, s * .13, .05, .226, .15, DARK, WHITE, -s * .1);
    body.add([[0, -.11, .226, .26, .07, .012, dk], [-.07, -.11, .235, .02, .065, .008, c], [0, -.11, .235, .02, .065, .008, c], [.07, -.11, .235, .02, .065, .008, c]]);
    const glow = R.joint(body, 0, .285, 0);
    glow.glow([[0, 0, .09, .46, .016, .09, '#ff7a1f'], [0, 0, -.09, .46, .016, .09, '#ff7a1f']]);
    const toast = R.joint(body, 0, .3, 0);
    for (const s of [-1, 1]) toast.add([[0, .02, s * .09, .34, .28, .06, bread, 'sand'], [0, .19, s * .09, .4, .1, .065, crust, 'sand'], [-.175, .06, s * .09, .03, .18, .068, crust], [.175, .06, s * .09, .03, .18, .068, crust]]);
    toast.add([[-.07, .09, .124, .04, .05, .008, crust], [.07, .09, .124, .04, .05, .008, crust], [0, .02, .124, .1, .025, .008, crust]]);
    const lever = R.joint(body, .41, .1, .02);
    lever.add([[0, 0, 0, .09, .07, .15, dk], [.06, 0, 0, .06, .09, .09, '#e83a3a']]);
    const cord = R.joint(body, 0, -.12, -.24), end = R.joint(cord, 0, 0, -.27);
    cord.add([[0, 0, -.14, .065, .065, .3, dk, 'cloth']]);
    end.add([[0, .03, -.09, .065, .065, .2, dk, 'cloth', .5], [0, .1, -.22, .15, .13, .12, BONE], [-.04, .1, -.31, .025, .03, .08, GOLD, 'metal'], [.04, .1, -.31, .025, .03, .08, GOLD, 'metal']]);
    const legs = [[-.25, .15], [.25, .15], [-.25, -.15], [.25, -.15]].map(([x, z]) => R.joint(body, x, -.28, z).add([[0, -.09, 0, .1, .17, .1, dk, 'metal'], [0, -.2, .035, .15, .06, .18, shade(c, .6), 'metal']]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 3, w = ease(clamp(m.wind)), pop = hit(m);
      legs.forEach((l, k) => { const p = g + [0, PI, PI, 0][k]; l.rotation.x = sin(p) * .7 * a + swing(m, 0, k < 2 ? -.35 : .35, 0); });
      body.position.set(sin(t * 52) * .022 * w, .52 + abs(sin(g)) * .06 * a - w * .06 + pop * .16, swing(m, 0, .06, -.18));
      body.rotation.set(swing(m, sin(g * 2) * .05 * a, .16, -.4), sin(t * .8 + m.id) * .16 * (1 - a), sin(t * 2 + m.id) * .02);
      toast.position.y = .3 + sin(t * 2.4 + m.id) * .015 - w * .15 + (m.strike > 0 ? sin(clamp((1 - m.strike) * 1.1) * PI) * .75 : 0);
      toast.rotation.z = m.strike > 0 ? (1 - m.strike) * TAU : sin(t * 1.9 + m.id) * .05;
      lever.position.y = .1 - w * .2; glow.visible = m.wind > .05 || m.strike > .4;
      cord.rotation.set(.3 + a * .2 + w * .5, sin(t * 4 + m.id + g) * .45, 0); end.rotation.set(.4, sin(t * 4 + m.id - 1) * .6, 0);
    };
  }, {
    every: .25,
    act(m, ctx, t) { note(m, t); },
    death(m, ctx) {                                 // DING: both slices go up, and toast always lands
      const t = foe(m);
      for (const [k, s] of [[0, -1], [1, 1]]) ctx.warn({ x: t.x + s * 1.1, z: t.z + (k - .5) * .8, r: .9, time: 1.15 + k * .3, color: '#f0a444', fx: 'boom', dmg: 8, knock: 7 });
      ctx.emit(m.x, m.y + .9, m.z, ['#eaaf5c', '#8a5424'], { n: 16, speed: 1.5, up: 10 });
      ctx.tone(1568, 1560, .7, 'triangle', .1);
    }
  });

  critter('kitchen', 'salt', 'Salt Shaker', { hp: 40, speed: 2.5, reach: 1.5, wind: .7, rest: 1.5, dmg: 10, r: .34, xp: 12, spin: true, colors: ['#c4ccdc', '#e8b844', '#58bcd0'] }, (R, c) => {
    const glass = '#bfe0f0';
    const body = R.joint(R.root, 0, .52, 0);
    body.scale.setScalar(1.14);
    body.add([...lump(0, .08, 0, .46, .52, .46, glass), ...disc(0, -.11, 0, .25, .2, '#ffffff', 'sand'), ...disc(0, -.21, 0, .2, .07, shade(glass, .8))]);
    body.glow([[-.13, .17, .235, .035, .2, .008, WHITE], [-.13, .03, .235, .035, .035, .008, WHITE]]);
    for (const s of [-1, 1]) eye(body, s * .095, .14, .235, .12, DARK, WHITE, -s * .06);
    body.add([[0, .02, .265, .1, .06, .012, DARK], [-.1, .06, .26, .06, .035, .01, '#ff9ab0'], [.1, .06, .26, .06, .035, .01, '#ff9ab0']]);
    const cap = R.joint(body, 0, .39, 0);
    cap.add([[0, -.05, 0, .42, .035, .42, shade(c, .65), 'metal'], ...disc(0, .03, 0, .2, .13, c, 'metal'), ...disc(0, .12, 0, .15, .07, c, 'metal'), [-.06, .158, .04, .045, .006, .045, DARK], [.06, .158, .04, .045, .006, .045, DARK], [0, .158, -.06, .045, .006, .045, DARK], [0, .158, .09, .04, .006, .04, DARK]]);
    const arms = [-1, 1].map(s => R.joint(body, s * .25, .02, 0).add([[s * .07, -.05, 0, .15, .065, .065, BONE], [s * .16, -.07, 0, .11, .11, .11, WHITE, 'cloth']]));
    const legs = [-1, 1].map(s => R.joint(body, s * .12, -.22, 0).add([[0, -.08, 0, .09, .16, .09, '#3a3444'], [0, -.19, .045, .15, .09, .22, '#3a3444']]));
    const cloud = R.joint(body, 0, .5, 0);
    ring(11, (x, z, a, k) => cloud.glow([[x * (.42 + (k % 3) * .1), (k % 4) * .09 - .14, z * (.42 + (k % 3) * .1), .06, .06, .06, k % 3 ? '#ffffff' : '#dceaff', 'plain', k, k]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.8, w = ease(clamp(m.wind)), s = m.strike;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .8 * a; });
      body.position.set(0, .52 + abs(sin(g)) * .08 * a + w * .2 + sin(t * 2.4 + m.id) * .012, 0);
      body.rotation.set(swing(m, 0, -.3, .5), s > 0 ? (1 - s) * TAU * 2 : sin(t * .9 + m.id) * .2 * (1 - a), sin(g) * .16 * a + sin(t * 42) * .2 * w);
      cap.position.y = .39 + abs(sin(t * 30)) * .04 * w; cap.rotation.y = w * 6;
      arms.forEach((l, k) => { l.rotation.z = (k ? 1 : -1) * (swing(m, -.25 + sin(g + k * PI) * .4 * a, 1.2, .2) + sin(t * 2 + k + m.id) * .06); });
      cloud.visible = s > .05 || m.wind > .6; cloud.scale.setScalar(s > 0 ? .8 + (1 - s) * 1.5 : .65); cloud.rotation.y = t * 9;
    };
  }, {
    every: .25,
    act(m, ctx) {                                   // salt meets pepper: SEASONING. keep them apart (or pop one)
      join('salt', m);
      m.data.cd = (m.data.cd ?? 1.5) - .25;
      const p = nearest(clubs.pepper, m, 5);
      if (!p || m.data.cd > 0) return;
      m.data.cd = 6;
      const x = (m.x + p.x) / 2, z = (m.z + p.z) / 2;
      ctx.warn({ x, z, r: 2.6, time: 1.4, color: '#f4ecd8', fx: 'boom', dmg: 15, knock: 16 });
      for (const q of [m, p]) ctx.emit(q.x, m.y + 1.1, q.z, [WHITE, '#3a2a20'], { n: 18, speed: 2.5, up: 2 });
      ctx.tone(300, 900, .9, 'triangle', .08); ctx.tone(1200, 200, .2, 'sawtooth', .1, 1.4);
    },
    death(m) { leave('salt', m); }
  });

  critter('kitchen', 'pepper', 'Colonel Pepper', { hp: 48, speed: 2, reach: 8, wind: .85, rest: 2.2, dmg: 10, r: .34, xp: 13, ranged: '#6a4a34', colors: ['#8a4a26', '#5c3428', '#a86c34'] }, (R, c) => {
    const dk = shade(c, .66), tache = '#d8d0c4';
    const body = R.joint(R.root, 0, .42, 0);
    body.add([...disc(0, -.06, 0, .23, .24, c, 'wood'), ...disc(0, .12, 0, .16, .14, dk, 'wood'), ...disc(0, .33, 0, .2, .29, c, 'wood'), ...disc(0, .5, 0, .13, .08, GOLD, 'metal'), ...disc(0, .63, 0, .21, .18, dk, 'wood'), ...disc(0, -.19, 0, .25, .04, GOLD, 'metal')]);
    body.add([[0, .34, .22, .3, .3, .06, c, 'wood']]);
    for (const s of [-1, 1]) { eye(body, s * .08, .41, .255, .1); body.add([[s * .09, .5, .27, .15, .045, .03, tache, 'fur', 0, 0, s * .35], [s * .085, .27, .265, .17, .08, .05, tache, 'fur', 0, 0, s * -.25], [s * .18, .25, .25, .08, .05, .04, tache, 'fur', 0, 0, s * .5]]); }
    // a monocle on a chain
    body.add([[.08, .475, .29, .14, .022, .015, GOLD, 'metal'], [.08, .345, .29, .14, .022, .015, GOLD, 'metal'], [.145, .41, .29, .022, .13, .015, GOLD, 'metal'], [.015, .41, .29, .022, .13, .015, GOLD, 'metal'], [.17, .28, .27, .012, .24, .012, GOLD, 'metal', 0, 0, .25]]);
    const crank = R.joint(body, 0, .73, 0);
    crank.add([[0, .045, 0, .065, .09, .065, IRON, 'metal'], [.14, .09, 0, .32, .045, .055, IRON, 'metal'], [.29, .15, 0, .1, .11, .1, '#c8243a'], [0, .1, 0, .1, .05, .1, GOLD, 'metal']]);
    const legs = [-1, 1].map(s => R.joint(body, s * .11, -.2, 0).add([[0, -.09, 0, .09, .17, .09, '#2c2430'], [0, -.19, .05, .15, .09, .23, '#2c2430']]));
    const sneeze = R.joint(body, 0, .3, .4);
    ring(9, (x, y, a, k) => sneeze.glow([[x * (.12 + (k % 3) * .08), y * (.1 + (k % 2) * .08), (k % 4) * .12, .06, .06, .06, k % 2 ? '#6a4a34' : '#b89a78', 'plain', k, k]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .65 * a; });
      body.position.set(0, .42 + abs(sin(g)) * .05 * a + w * .05, swing(m, 0, -.12, .2));
      body.rotation.set(swing(m, sin(t * 1.5 + m.id) * .02, -.36, .16), sin(t * .7 + m.id) * .22 * (1 - a), sin(g) * .09 * a);
      body.scale.set(1 + w * .12, 1 + w * .06, 1 + w * .12);
      crank.rotation.y = t * .7 + m.id + w * w * 20;
      sneeze.visible = m.strike > .1; sneeze.scale.setScalar(.6 + (1 - m.strike) * 1.6); sneeze.position.z = .4 + (1 - m.strike) * .5; sneeze.rotation.z = t * 6;
    };
  }, {
    every: .25,
    act(m) { join('pepper', m); },
    death(m) { leave('pepper', m); }
  });

  /* =====================================================================================================
     26. THE MIRROR LAKE: a looking glass with someone in it, and a swan that is also its own reflection
     ===================================================================================================== */
  critter('mirror', 'glass', 'Looking Glass', { hp: 72, speed: 1.7, reach: 1.7, wind: .8, rest: 1.6, dmg: 14, r: .45, xp: 18, guard: true, colors: ['#e0b04c', '#c4ccdc', '#d88a90'] }, (R, c) => {
    const dk = shade(c, .66);
    const stand = R.joint(R.root);
    stand.add([[-.47, .78, -.04, .09, 1, .09, c, 'metal'], [.47, .78, -.04, .09, 1, .09, c, 'metal'], [0, .32, -.06, 1.02, .08, .1, dk, 'metal'], [-.47, 1.34, -.04, .14, .14, .14, dk, 'metal', 0, .785], [.47, 1.34, -.04, .14, .14, .14, dk, 'metal', 0, .785]]);
    const feet = [-1, 1].map(s => R.joint(R.root, s * .47, .3, -.04).add([[0, -.11, 0, .13, .2, .14, c, 'metal'], [0, -.24, .09, .15, .1, .32, c, 'metal'], [0, -.27, .27, .11, .06, .09, CREAM, 'bone'], [0, -.25, -.12, .11, .08, .16, dk, 'metal']]));
    const pane = R.joint(stand, 0, .98, 0);
    [[-.48, .34], [-.34, .54], [-.18, .66], [0, .7], [.18, .66], [.34, .54], [.48, .34]].forEach(([y, w], k) => pane.glow([[0, y, 0, w, .17, .04, ['#3a4a8a', '#4a5ea4', '#5a74bc', '#6a88d0', '#7c9ce0', '#90b0ec', '#a8c4f8'][k]]]));
    ring(18, (x, y) => pane.add([[x * .4, y * .6, 0, .16, .16, .13, c, 'metal', 0, 0, -Math.atan2(x * .6, y * .4)]]));
    pane.add([[0, .7, 0, .3, .1, .1, dk, 'metal'], [0, .79, 0, .12, .12, .09, c, 'metal', 0, 0, .785], [0, -.69, 0, .24, .1, .1, dk, 'metal']]);
    pane.glow([[0, .7, .06, .09, .09, .03, '#ff5a8a', 'plain', 0, 0, .785]]);
    const who = R.joint(pane, 0, 0, .04);
    for (const s of [-1, 1]) { who.glow([[s * .13, .1, 0, .15, .11, .012, '#f4f8ff']]); who.add([[s * .12, .095, .012, .055, .09, .008, DARK], [s * .15, .2, .012, .2, .035, .008, '#1c2450', 'plain', 0, 0, s * .4]]); }
    who.add([[0, -.17, .005, .24, .11, .012, '#141c44']]);
    who.glow([[-.07, -.13, .016, .05, .045, .006, '#dce6ff'], [.02, -.13, .016, .05, .03, .006, '#dce6ff'], [.08, -.13, .016, .04, .045, .006, '#dce6ff']]);
    const shine = R.joint(pane, 0, 0, .05);
    shine.glow([[-.12, .12, 0, .045, .4, .008, WHITE, 'plain', 0, 0, -.6], [-.02, .02, 0, .02, .2, .008, WHITE, 'plain', 0, 0, -.6]]);
    const flare = R.joint(pane, 0, .06, .1);
    flare.glow([[0, 0, 0, .09, 1.3, .02, WHITE], [0, 0, 0, 1.1, .09, .02, WHITE], [0, 0, .01, .07, .62, .02, '#c8e0ff', 'plain', 0, 0, .785], [0, 0, .01, .07, .62, .02, '#c8e0ff', 'plain', 0, 0, -.785], [0, 0, .02, .24, .24, .02, WHITE, 'plain', 0, 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind));
      feet.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .45 * a; l.position.y = .3 + Math.max(0, cos(g + k * PI)) * .1 * a; });
      stand.position.y = abs(sin(g)) * .05 * a; stand.rotation.set(0, 0, sin(g) * .08 * a);
      pane.rotation.set(swing(m, sin(t * 1.2 + m.id) * .07, -.42, .02), 0, sin(t * 23) * .03 * w);
      who.position.set(sin(t * .7 + m.id) * .05 * (1 - w), sin(t * 1.1 + m.id) * .03, .04 + w * .12 + hit(m) * .2);
      who.scale.setScalar(1 + w * .28 + hit(m) * .2); who.visible = m.wind > 0 || m.strike > 0 || sin(t * .9 + m.id * 1.7) > -.75;
      const sweep = (t * .45 + m.id * .3) % 1;
      shine.position.set(-.1 + sweep * .34, .14 - sweep * .28, .05); shine.visible = sweep < .75 && m.wind <= 0;
      flare.visible = m.strike > .25 || m.wind > .75; flare.scale.setScalar(m.strike > 0 ? m.strike * 1.3 : (m.wind - .75) * 3); flare.rotation.z = t * 3;
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // throws the light back at you in one long glare
      note(m, t);
      if (!t || dist(m, t) > 10 || !due(m, .25, 6)) return;
      const dir = aim(m, t);
      m.face = dir;
      ctx.warn({ x: m.x, z: m.z, dir, len: 11, width: .8, time: 1.15, color: '#e8f4ff', dmg: 14, knock: 8 });
      ctx.emit(m.x + sin(dir) * .4, m.y + 1.1, m.z + cos(dir) * .4, [WHITE, '#c8e0ff'], { n: 16, speed: 2, g: 0, life: .5 });
      ctx.tone(1400, 2600, 1, 'sine', .05);
    },
    death(m, ctx) {                                 // break a mirror: bad luck follows you
      const t = foe(m);
      for (let k = 0; k < 3; k++) ctx.warn({ x: t.x + (Math.random() - .5) * 2.4 * k, z: t.z + (Math.random() - .5) * 2.4 * k, r: 1, time: 1.1 + k * .55, color: '#c8d8ff', fx: 'boom', dmg: 7, knock: 6 });
      ctx.emit(m.x, m.y + 1.1, m.z, [WHITE, '#a8b8f0'], { n: 34, speed: 6, up: 4 });
      ctx.tone(3000, 600, .35, 'square', .07); ctx.tone(2200, 500, .3, 'square', .05, .08);
    }
  });

  critter('mirror', 'swan', 'Both-Ways Swan', { hp: 52, speed: 2.4, reach: 1.7, wind: .65, rest: 1.3, dmg: 13, r: .45, xp: 16, weave: true, colors: ['#f4f6ff', '#d4e4ff', '#ffe4f0'] }, (R, c) => {
    const night = '#2c2650';
    const body = R.joint(R.root, 0, .42, 0);
    const half = (s, col, under) => [[0, 0, s * .18, .5, .3, .36, col, 'fur'], [0, -.02, s * .2, .36, .42, .3, col, 'fur'], [0, -.2, s * .16, .34, .1, .34, under, 'fur']];
    body.add([...half(1, c, shade(c, .86)), ...half(-1, night, '#1c1838'), [0, .17, 0, .4, .07, .07, '#8ab0f8']]);
    const wings = [-1, 1].map(s => R.joint(body, s * .27, .08, 0).add([[s * .04, .04, .15, .09, .25, .3, c, 'fur', -.15], [s * .07, .16, .28, .06, .16, .2, c, 'cloth', -.5], [s * .04, .04, -.15, .09, .25, .3, night, 'fur', .15], [s * .07, .16, -.28, .06, .16, .2, night, 'cloth', .5]]));
    const necks = [[1, c, '#ff9a3a', DARK, '#5ac8ff'], [-1, night, '#b08aff', '#ffffff', '#ff5a8a']].map(([s, col, beak, pupil, gleam]) => {
      const neck = R.joint(body, 0, .12, s * .34);
      neck.add([[0, .14, s * .06, .14, .32, .14, col, 'fur', s * .34], [0, .34, s * .08, .12, .2, .12, col, 'fur', s * -.12]]);
      const head = R.joint(neck, 0, .45, s * .05);
      head.add([[0, .05, s * .05, .21, .19, .25, col, 'fur'], [0, .01, s * .22, .11, .08, .16, beak, 'bone'], [0, -.01, s * .32, .07, .055, .08, beak, 'bone'], [0, .09, s * .18, .215, .08, .03, s > 0 ? night : '#f4f6ff'], [0, .18, s * -.02, .05, .1, .08, gleam, 'cloth', s * -.6]]);
      for (const x of [-1, 1]) { head.glow([[x * .11, .08, s * .1, .012, .09, .09, gleam]]); head.add([[x * .118, .08, s * .11, .008, .05, .045, pupil]]); head.glow([[x * .06, .09, s * .19, .065, .06, .012, gleam]]); head.add([[x * .055, .088, s * .2, .025, .042, .008, pupil]]); }
      return { neck, head, s };
    });
    const ripples = [0, 1].map(() => { const j = R.joint(R.root, 0, .03, 0); ring(6, (x, z, a) => j.glow([[x * .6, 0, z * .7, .38, .015, .035, '#9ac0ff', 'plain', 0, a]])); return j; });
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), sway = sin(t * 1.5 + m.id);
      body.position.set(0, .42 + sin(t * 2 + m.id) * .04, swing(m, 0, -.15, .3));
      body.rotation.set(swing(m, 0, -.12, .16), sin(m.gait * 1.6) * .1 * a, sway * .05);
      necks.forEach(n => {                                             // the two halves move as one and its reflection
        const front = n.s > 0;
        n.neck.rotation.x = n.s * (sway * .1 + a * .18) + (front ? swing(m, 0, -.6, 1.05) : swing(m, 0, .6, -.5));
        n.head.rotation.x = -n.neck.rotation.x * .6 + (front ? swing(m, 0, .2, .1) : swing(m, 0, -.2, 0));
        n.head.rotation.y = n.s * sin(t * .9 + m.id) * .35 * (1 - w); n.neck.rotation.z = sin(t * 1.1 + m.id) * .09;
      });
      wings.forEach((g, k) => { const s = k ? 1 : -1; g.rotation.z = s * -(swing(m, .05 + abs(sin(t * 2 + m.id)) * .1 + a * .2, 1.25, .35)); });
      ripples.forEach((g, k) => { const f = (t * .6 + k * .5 + m.id * .1) % 1; g.scale.set(.6 + f * .8, 1 - f * .6, .6 + f * .8); });
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // strikes where you are, and where your reflection would be
      if (!t || dist(m, t) > 6 || !due(m, .25, 5)) return;
      ctx.warn({ x: t.x, z: t.z, r: 1.3, time: 1.05, color: '#ffffff', fx: 'boom', dmg: 12, knock: 9 });
      ctx.warn({ x: 2 * m.x - t.x, z: 2 * m.z - t.z, r: 1.3, time: 1.05, color: '#7a5ae0', fx: 'boom', dmg: 12, knock: 9 });
      ctx.emit(m.x, m.y + 1.3, m.z, [WHITE, '#7a5ae0'], { n: 18, speed: 3, g: 0, life: .5 });
      ctx.tone(880, 440, .4, 'triangle', .08); ctx.tone(440, 880, .4, 'triangle', .06);
    }
  });

  /* =====================================================================================================
     27. THE HONEY THRONE: a squeeze bottle, a living honey dipper, and the grub who patches them up
     ===================================================================================================== */
  critter('hive', 'bear', 'Squeeze Bear', { hp: 50, speed: 1.8, reach: 9, wind: .9, rest: 2, dmg: 11, r: .42, xp: 15, ranged: '#ffb000', colors: ['#e89a18', '#c87014', '#f4bc34'] }, (R, c) => {
    const pale = tint(c, '#fff4c0', .55), dk = shade(c, .72), cap = '#f4f0e4';
    const hips = R.joint(R.root, 0, .24, 0);
    const legs = [-1, 1].map(s => R.joint(R.root, s * .18, .26, 0).add([[0, -.12, .01, .22, .22, .24, c], [0, -.215, .09, .24, .1, .3, dk]]));
    const body = R.joint(hips, 0, .02, 0);
    body.add([...lump(0, .29, 0, .62, .58, .5, c), [0, .26, .258, .36, .26, .02, '#fff0c8', 'cloth'], [0, .26, .275, .13, .13, .012, '#c87a10', 'plain', 0, 0, .785], [0, .26, .275, .17, .065, .013, '#c87a10'], [0, .57, 0, .34, .06, .3, dk]]);
    body.glow([[-.2, .4, .236, .045, .18, .008, '#ffe9a0'], [-.2, .27, .236, .045, .04, .008, '#ffe9a0']]);
    const head = R.joint(body, 0, .58, 0);
    head.add([...lump(0, .2, 0, .46, .42, .42, c), [-.2, .42, -.02, .15, .15, .1, c], [.2, .42, -.02, .15, .15, .1, c], [-.2, .42, .035, .07, .07, .012, pale], [.2, .42, .035, .07, .07, .012, pale], [0, .12, .22, .22, .15, .09, pale], [0, .16, .275, .09, .06, .03, DARK], [0, .085, .27, .1, .02, .012, DARK]]);
    head.glow([[-.16, .3, .215, .04, .08, .008, '#ffe9a0']]);
    for (const s of [-1, 1]) eye(head, s * .1, .25, .215, .095, DARK, WHITE, 0);
    const nozzle = R.joint(head, 0, .43, .02);
    nozzle.add([[0, .025, 0, .2, .07, .2, cap], [0, .11, 0, .11, .12, .11, '#e8403a'], [0, .2, 0, .065, .07, .065, '#e8403a'], [0, .245, 0, .03, .03, .03, c]]);
    const arms = [-1, 1].map(s => R.joint(body, s * .3, .44, .04).add([[s * .06, -.11, .04, .15, .28, .17, c], [s * .06, -.25, .08, .17, .13, .17, dk]]));
    const squirt = R.joint(body, 0, .96, .38);
    squirt.glow([[0, 0, 0, .13, .12, .16, '#ffb000'], [0, -.03, .2, .1, .09, .2, '#ffc83d'], [0, -.1, .44, .15, .15, .15, '#ffb000'], [.04, -.02, .1, .05, .05, .05, '#ffe58a']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), pinch = w * .32 - hit(m) * .1;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .55 * a; l.position.y = .26 + Math.max(0, cos(g + k * PI)) * .06 * a; });
      hips.position.y = .24 + abs(sin(g)) * .04 * a; hips.rotation.z = sin(g) * .15 * a;
      body.scale.set(1 - pinch, 1 + pinch * .75, 1 - pinch * .5);                   // squeeze...
      body.rotation.set(swing(m, sin(t * 1.6 + m.id) * .025, -.2, .1), sin(t * .8 + m.id) * .12 * (1 - a), sin(t * 45) * .03 * w);
      head.rotation.set(swing(m, sin(t * 1.9 + m.id) * .05, -.25, .22), 0, sin(t * 1.2 + m.id) * .12 * (1 - w) - sin(g) * .1 * a);
      head.scale.setScalar(1 + w * .14 - hit(m) * .08);
      nozzle.scale.y = 1 + w * .6; nozzle.rotation.z = sin(t * 2.2 + m.id) * .05 + sin(t * 38) * .15 * w;
      arms.forEach((l, k) => { const s = k ? 1 : -1; l.rotation.set(sin(g + k * PI) * .5 * a - w * .7 + hit(m) * .3, 0, s * (swing(m, .12, -.5, .55) + sin(t * 2 + m.id + k) * .05)); });
      squirt.visible = m.strike > .15; squirt.scale.set(1, 1, .5 + (1 - m.strike) * 1.8);
    };
  }, {
    every: .25,
    act(m, ctx, t) {                                // hurt it enough and it squeezes itself with both paws
      join('hive', m);
      if (!t || m.hp > m.max * .5 || dist(m, t) > 8 || !due(m, .25, 4)) return;
      const dir = aim(m, t);
      m.face = dir;
      for (let k = -2; k <= 2; k++) ctx.bolt(m.x + sin(dir) * .4, m.y + 1.1, m.z + cos(dir) * .4, dir + k * .3, 5.5, '#ffb000', 7, .24);
      ctx.emit(m.x, m.y + 1.4, m.z, ['#ffb000', '#ffe58a'], { n: 18, speed: 3 });
      ctx.tone(120, 500, .25, 'sawtooth', .09);
    },
    death(m) { leave('hive', m); }
  });

  critter('hive', 'dipper', 'Dipper Dervish', { hp: 44, speed: 2.3, reach: 6, wind: 1, rest: 2.2, dmg: 15, r: .36, xp: 15, burrow: true, colors: ['#d09a4c', '#a86c34', '#e8bc6c'] }, (R, c) => {
    const honey = '#ffb000', dk = shade(c, .7);
    const pool = R.joint(R.root);
    pool.add([...disc(0, .03, 0, .34, .05, '#d88a0c'), ...disc(0, .055, 0, .22, .04, '#f0a818')]);
    pool.glow([[-.28, .09, .16, .09, .06, .09, honey], [.24, .085, -.2, .07, .05, .07, '#ffd04a'], [.3, .08, .18, .05, .05, .05, honey]]);
    const rise = R.joint(R.root);
    rise.add([[0, .42, 0, .15, .66, .15, c, 'wood'], [0, .1, 0, .2, .1, .2, dk, 'wood'], [0, .76, 0, .24, .08, .24, dk, 'wood']]);
    const head = R.joint(rise, 0, .84, 0);
    [[0, .17, c], [.085, .28, c], [.17, .19, dk], [.255, .3, c], [.34, .2, dk], [.425, .28, c], [.51, .18, dk]].forEach(([y, r, col]) => head.add(disc(0, y, 0, r, .09, col, 'wood')));
    head.add(disc(0, .59, 0, .12, .09, honey));
    head.glow([[0, .66, 0, .12, .07, .12, '#ffc83d'], [-.3, .24, 0, .06, .17, .1, honey], [.28, .4, -.06, .06, .14, .09, honey], [0, .08, -.34, .09, .13, .05, '#ffc83d']]);
    const face = R.joint(rise, 0, 1.13, 0);
    face.add([[0, 0, .37, .42, .24, .09, '#f4a814'], [0, -.15, .37, .09, .1, .07, '#f4a814'], [.13, -.14, .36, .07, .07, .06, '#f4a814'], [0, -.055, .424, .19, .06, .01, '#5a2408'], [-.04, -.035, .43, .045, .035, .008, CREAM, 'bone']]);
    for (const s of [-1, 1]) { eye(face, s * .11, .045, .425, .12, DARK, WHITE, -s * .08); face.add([[s * .12, .14, .43, .17, .045, .03, '#7a4410', 'plain', 0, 0, s * .35]]); }
    const arms = [-1, 1].map(s => { const j = R.joint(rise, s * .08, .62, 0); j.add([[s * .18, -.02, 0, .32, .06, .06, dk, 'wood', 0, 0, s * -.1]]); j.glow([[s * .37, -.04, 0, .15, .15, .15, honey], [s * .37, -.15, 0, .06, .09, .06, '#ffc83d']]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = clamp(m.wind), sink = ease(clamp(w * 1.7)), burst = m.strike;
      pool.scale.set(1 + sink * .6 + sin(t * 3 + m.id) * .04, 1, 1 + sink * .6 - sin(t * 3 + m.id) * .04); pool.rotation.y = w * 8;
      rise.position.y = -sink * 1.95 + burst * burst * .5 + abs(sin(g)) * .2 * a;
      rise.rotation.set(a * .14 + sin(t * 1.7 + m.id) * .06 + hit(m) * .2, 0, sin(g) * .12 * a + sin(t * 2.3 + m.id) * .07 * (1 - a));
      head.rotation.y = t * (.8 + a * 6) + w * 14 + burst * 12;
      face.rotation.y = sin(t * .9 + m.id) * .25 * (1 - a); face.position.y = 1.13 + sin(t * 2.6 + m.id) * .02;
      arms.forEach((l, k) => { const s = k ? 1 : -1; l.rotation.z = s * (-.25 + sin(t * 3 + k * 2 + m.id) * .2 + a * .5 + w * 1.3 + burst * .9); l.rotation.y = sin(g + k * PI) * .4 * a; });
    };
  }, {
    every: .25,
    act(m) { join('hive', m); },
    death(m) { leave('hive', m); }
  });

  critter('hive', 'nurse', 'Nurse Grub', { hp: 34, speed: 1.6, reach: 1.3, wind: .7, rest: 1.8, dmg: 6, r: .4, xp: 18, colors: ['#fbeec4', '#f8d8dc', '#def0c0'] }, (R, c) => {
    const fold = shade(c, .84), jelly = '#fff6a0';
    const tail = R.joint(R.root, 0, .18, -.14);
    tail.add([...lump(0, 0, -.04, .54, .34, .56, c, 'cloth'), [0, -.03, -.36, .26, .2, .16, fold, 'cloth'], [-.24, -.14, .06, .1, .08, .12, fold], [.24, -.14, .06, .1, .08, .12, fold]]);
    const belly = R.joint(tail, 0, .2, .08);
    belly.add([...lump(0, 0, 0, .48, .3, .46, c, 'cloth'), [0, -.11, 0, .5, .03, .42, fold]]);
    const chest = R.joint(belly, 0, .23, .04);
    chest.add([...lump(0, 0, 0, .42, .28, .4, c, 'cloth'), [0, -.11, 0, .44, .03, .36, fold]]);
    const head = R.joint(chest, 0, .2, .03);
    head.add([...lump(0, .1, 0, .46, .4, .4, c, 'cloth'), [-.14, .02, .2, .08, .05, .012, '#ff9ab0'], [.14, .02, .2, .08, .05, .012, '#ff9ab0'], [0, .0, .206, .08, .03, .012, '#8a4a30']]);
    for (const s of [-1, 1]) eye(head, s * .09, .12, .2, .11, DARK, WHITE, 0);
    head.add([[0, .33, 0, .36, .1, .27, WHITE, 'cloth'], [0, .4, -.02, .32, .06, .22, WHITE, 'cloth'], [0, .34, .14, .1, .1, .01, '#ffb000', 'plain', 0, 0, .785], [0, .34, .14, .14, .05, .012, '#ffb000']]);
    const spoon = R.joint(chest, .2, 0, .1);
    spoon.add([[.06, -.02, .08, .1, .09, .24, fold, 'cloth'], [.11, .1, .22, .06, .4, .06, WOOD, 'wood'], [.11, .34, .22, .24, .08, .22, '#c89050', 'wood']]);
    spoon.glow([[.11, .41, .22, .17, .09, .16, jelly], [.11, .48, .22, .09, .07, .08, WHITE]]);
    chest.add([[-.23, -.04, .12, .1, .09, .22, fold, 'cloth', .3, -.3]]);
    const motes = R.joint(R.root, 0, .9, 0);
    ring(3, (x, z, a, k) => motes.glow([[x * .5, k * .2 - .2, z * .5, .1, .035, .035, jelly], [x * .5, k * .2 - .2, z * .5, .035, .1, .035, jelly]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), sway = sin(t * 1.8 + m.id);
      tail.position.set(0, .18 + abs(sin(g)) * .05 * a, -.14 + sin(g) * .06 * a); tail.scale.set(1, 1 - sin(g) * .12 * a, 1 + sin(g) * .16 * a);
      belly.rotation.set(sin(g - 1) * .2 * a + swing(m, 0, -.15, .06), 0, sway * .06);
      chest.rotation.set(sin(g - 2) * .2 * a + swing(m, 0, -.2, .08), 0, sin(t * 1.8 + m.id - .8) * .07);
      head.rotation.set(swing(m, sin(t * 2.2 + m.id) * .07, -.25, .02), sin(t * .8 + m.id) * .35 * (1 - a), sin(t * 1.3 + m.id) * .12);
      spoon.rotation.set(swing(m, sway * .1, -1.05, .95), 0, sin(t * 2.4 + m.id) * .06);
      motes.rotation.y = t * 1.8; motes.position.y = .9 + sin(t * 2.5 + m.id) * .1;
    };
  }, {
    every: .25,
    act(m, ctx) {                                   // spoons royal jelly into whoever in the hive needs it most
      const set = join('hive', m);
      if (!due(m, .25, 3.2)) return;
      let worst = null, low = 1;
      for (const [, e] of set) { const f = e.m.hp / e.m.max; if (e.m.hp > 0 && f < low && dist(m, e) < 6.5) { worst = e; low = f; } }
      if (!worst) return;
      ctx.heal(worst.m, Math.round(worst.m.max * .2));
      for (let k = 0; k <= 6; k++) { const q = k / 6; ctx.emit(m.x + (worst.x - m.x) * q, m.y + 1 + sin(q * PI) * .8, m.z + (worst.z - m.z) * q, ['#fff6a0', '#ffc83d'], { n: 2, speed: .3, up: .2, g: 0, life: .5 }); }
      ctx.tone(660, 990, .25, 'sine', .08); ctx.tone(990, 1320, .25, 'sine', .06, .12);
    },
    death(m) { leave('hive', m); }
  });

  return C;
}
