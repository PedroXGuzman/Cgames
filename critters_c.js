// The extra creatures of the first nine places. Each one is a single odd idea that could only live there.
export function createCrittersC(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, sign = Math.sign, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', GOLD = '#e0ac3c', IRON = '#8a8ea0';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // a round slab lying flat (two turned squares)
  const disc = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 1.85, h, r * 1.85, c, kind], [x, y, z, r * 1.82, h * .94, r * 1.82, c, kind, 0, .785]];
  // a big readable eye looking along +z
  const eye = (j, x, y, z, s, look = 0, pupil = DARK, white = WHITE) => {
    j.glow([[x, y, z, s, s, .03, white]]);
    j.add([[x + look * s, y - s * .05, z + .02, s * .5, s * .56, .016, pupil]]);
    j.glow([[x + look * s - s * .1, y + s * .1, z + .034, s * .15, s * .15, .01, WHITE]]);
  };
  // a sleeping eye: a little downward curve
  const shut = (x, y, z, s, c = DARK) => [[x, y - s * .15, z, s * .6, s * .2, .02, c], [x - s * .4, y, z, s * .25, s * .2, .02, c], [x + s * .4, y, z, s * .25, s * .2, .02, c]];
  // evenly spaced points on a circle
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });

  /* ---------- what the host's thinking hooks share ---------- */
  const data = m => (m.data ??= {});
  const aim = (m, p) => Math.atan2(p.x - m.x, p.z - m.z);
  const free = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  const step = (m, n) => { const d = data(m), k = d.k ?? 0; d.k = k + 1; return k % n; };
  const kin = (m, ctx, x, z) => {                 // a small copy that will not copy itself again
    if (!free(ctx, x, z)) { x = m.x; z = m.z; }
    const k = ctx.spawnKin(m, x, z);
    if (k) (k.data ??= {}).kin = true;
  };

  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const C = {};
  const mob = (key, id, name, stats, build, hooks) => { (C[key] ??= []).push({ id, name, stats, rig: make(build), ...(hooks && { hooks }) }); };

  /* =================== the Sleeping Giant: what he dreams about =================== */
  // counts itself: the longer it lives, the more sheep there are
  mob('sleeper', 'sheep', 'Counting Sheep', { hp: 30, speed: 2.4, reach: 5, wind: .55, rest: 1.8, dmg: 9, r: .36, xp: 10, leaper: true, colors: ['#6a78e8', '#e86a9a', '#48b890'] }, (R, c) => {
    const wool = '#f6f2ff', face = '#665078', body = R.joint(R.root, 0, .6, 0);
    body.add([...lump(0, .02, -.06, .8, .66, .88, wool, 'fur')]);
    for (const [x, y, z, s] of [[-.3, .25, .2, .3], [.3, .28, -.06, .32], [-.24, .3, -.34, .28], [.12, .34, .16, .26], [0, .14, -.54, .24], [-.04, .36, -.14, .24]]) body.add([[x, y, z, s, s, s, WHITE, 'fur', .5, .7]]);
    for (const s of [-1, 1]) body.add([[s * .41, 0, -.06, .02, .3, .3, c, 'cloth'], [s * .425, 0, -.06, .012, .2, .055, WHITE], [s * .425, -.09, -.06, .012, .04, .15, WHITE], [s * .425, .07, -.015, .012, .04, .07, WHITE]]);
    const head = R.joint(body, 0, .2, .52);
    head.add([[0, -.02, .08, .38, .38, .28, face, 'fur'], [0, -.13, .24, .28, .17, .09, shade(face, 1.45), 'fur'], [0, -.1, .295, .11, .055, .02, '#ff9ab8'], [-.29, .07, .02, .22, .11, .1, face, 'fur', 0, 0, .4], [.29, .07, .02, .22, .11, .1, face, 'fur', 0, 0, -.4], [0, .23, .02, .38, .15, .3, WHITE, 'fur'], [-.06, .34, .03, .2, .1, .2, WHITE, 'fur'],
      [.21, .32, -.02, .15, .13, .14, c, 'cloth', 0, 0, -.5], [.31, .36, -.02, .11, .1, .1, c, 'cloth', 0, 0, -1.2], [.39, .3, -.02, .1, .1, .1, '#ffe86a', 'fur']]);
    for (const s of [-1, 1]) { head.glow([[s * .1, .04, .226, .15, .12, .012, WHITE]]); head.add([[s * .1, .015, .238, .07, .065, .012, DARK], [s * .1, .095, .24, .17, .055, .025, shade(face, 1.25)]]); }
    const legs = [[-.2, .26], [.2, .26], [-.2, -.34], [.2, -.34]].map(([x, z]) => { const h = R.joint(body, x, -.2, z); h.add([[0, -.17, 0, .1, .3, .1, face, 'fur'], [0, -.36, .02, .14, .09, .16, DARK, 'bone']]); return h; });
    // tally marks over its head
    const marks = [0, 1, 2, 3].map(k => { const j = R.joint(body, -.24 + k * .16, .82, 0); j.glow([[0, 0, 0, .06, .26, .05, '#fff2a0', 'plain', 0, 0, -.12]]); return j; });
    let born = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) born ??= t;
      const a = m.moving, g = m.gait * 2.3, air = m.leap > 0, w = ease(clamp(m.wind)), count = born == null ? 1 : Math.min(4, 1 + Math.floor((t - born) / 6));
      legs.forEach((l, k) => { l.rotation.x = air ? (k < 2 ? -1 : 1) : sin(g + [0, .4, PI, PI + .4][k]) * .7 * a + (k < 2 ? -w * .5 : w * .5); });
      body.position.set(0, .6 + abs(cos(g)) * .09 * a + sin(t * 1.6 + m.id) * .015 - w * .13, swing(m, 0, -.1, .2));
      body.rotation.set(air ? -.3 : swing(m, 0, .12, -.15), 0, sin(g) * .06 * a);
      head.rotation.set(swing(m, sin(t * 1.6 + m.id) * .12, .5, -.35), sin(t * .6 + m.id) * .3 * (1 - a), sin(t * .9 + m.id) * .08);
      marks.forEach((j, k) => { j.visible = k < count; j.position.y = .82 + sin(t * 2.2 - k * .7) * .04; });
    };
  }, {
    every: 6,
    act(m, ctx) {
      const d = data(m);
      if (d.kin || (d.n ?? 0) >= 3) return;
      d.n = (d.n ?? 0) + 1; kin(m, ctx, m.x + sin(d.n * 2.1) * 1.3, m.z + cos(d.n * 2.1) * 1.3);
      ctx.emit(m.x, m.y + 1.4, m.z, ['#fff2a0', '#ffffff'], { n: 8 + d.n * 4, speed: 2.5, up: 2 }); ctx.tone(520, 360, .3, 'triangle', .07);
    }
  });

  // empty pyjamas walking in their sleep: arms out, cannot be hit from the front
  mob('sleeper', 'walker', 'Sleepwalker', { hp: 62, speed: 1.3, reach: 1.7, wind: .8, rest: 1.6, dmg: 12, r: .36, xp: 14, guard: true, colors: ['#5a7ae0', '#d8588a', '#3aa89a'] }, (R, c) => {
    const pale = '#eef0ff', dream = '#c8d4ff', hips = R.joint(R.root, 0, .72, 0);
    hips.add([[0, 0, 0, .42, .2, .26, c, 'cloth'], [0, .09, 0, .44, .05, .28, pale, 'cloth']]);
    const legs = [-1, 1].map(s => {
      const l = R.joint(hips, s * .13, -.04, 0);
      l.add([[0, -.27, 0, .19, .52, .2, c, 'cloth'], [0, -.2, 0, .2, .09, .21, pale, 'cloth'], [0, -.6, .08, .24, .16, .36, '#ffc8d8', 'fur'], [-.06, -.46, .17, .06, .15, .05, '#ffc8d8', 'fur', 0, 0, .2], [.06, -.46, .17, .06, .15, .05, '#ffc8d8', 'fur', 0, 0, -.2], [-.05, -.57, .265, .035, .035, .012, DARK], [.05, -.57, .265, .035, .035, .012, DARK]]);
      return l;
    });
    const chest = R.joint(hips, 0, .1, 0);
    chest.add([[0, .26, 0, .52, .52, .3, c, 'cloth'], [-.15, .26, .156, .08, .52, .012, pale, 'cloth'], [.15, .26, .156, .08, .52, .012, pale, 'cloth'], [0, .53, 0, .4, .06, .26, pale, 'cloth']]);
    for (let k = 0; k < 3; k++) chest.glow([[0, .12 + k * .15, .165, .055, .055, .012, '#ffd23d']]);
    const head = R.joint(chest, 0, .66, .02);
    head.glow([...lump(0, .14, 0, .34, .36, .32, dream), [0, -.02, 0, .12, .1, .12, dream], [0, .04, .17, .09, .08, .02, '#6a5aa0']]);
    head.add([...shut(-.09, .17, .172, .13), ...shut(.09, .17, .172, .13), [0, .33, -.02, .4, .09, .38, pale, 'fur'], [-.03, .43, -.04, .3, .14, .28, c, 'cloth', 0, 0, .2], [-.18, .5, -.06, .22, .13, .2, c, 'cloth', 0, 0, .8], [-.32, .42, -.07, .15, .14, .14, c, 'cloth', 0, 0, 1.4], [-.37, .29, -.07, .13, .13, .13, pale, 'fur']]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .34, .45, 0);
      a.add([[0, -.26, 0, .15, .52, .16, c, 'cloth'], [0, -.3, 0, .16, .09, .17, pale, 'cloth'], [0, -.52, 0, .17, .05, .18, pale, 'cloth']]);
      a.glow([[0, -.62, 0, .14, .15, .1, dream]]);
      return a;
    });
    const bear = R.joint(arms[0], 0, -.66, 0);             // a teddy dragged along by one ear
    bear.add([[0, -.05, 0, .09, .14, .09, '#a8703a', 'fur'], [0, -.2, 0, .24, .2, .18, '#a8703a', 'fur'], [0, -.4, 0, .26, .24, .2, '#a8703a', 'fur'], [-.16, -.4, .02, .09, .18, .1, '#8a582c', 'fur', 0, 0, -.4], [.16, -.4, .02, .09, .18, .1, '#8a582c', 'fur', 0, 0, .4], [-.08, -.55, .04, .1, .12, .14, '#8a582c', 'fur'], [.08, -.55, .04, .1, .12, .14, '#8a582c', 'fur'], [0, -.23, .1, .11, .08, .04, '#e0b878', 'fur'], [-.05, -.16, .095, .03, .03, .012, DARK], [.06, -.15, .095, .04, .012, .012, DARK]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.9, sway = sin(t * 1.1 + m.id);
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .45 * a; });
      hips.position.y = .72 - (1 - abs(cos(g))) * .06 * a; hips.rotation.z = sin(g) * .09 * a + sway * .04;
      chest.rotation.set(swing(m, .05, -.3, .4), 0, -sway * .05);
      arms.forEach((arm, k) => { arm.rotation.set(swing(m, -1.52 + sin(t * 2 + k * 2) * .06, -2.95, -.55), 0, (k ? -1 : 1) * swing(m, .06, -.35, .2)); });
      bear.rotation.set(-arms[0].rotation.x - chest.rotation.x + sin(t * 3) * .1 + a * .3, 0, sin(t * 2.2) * .15);
      head.rotation.set(swing(m, .12 + sin(t * 1.4 + m.id) * .12, -.3, .2), 0, sin(t * .8 + m.id) * .34);
    };
  }, {
    every: .5,
    act(m, ctx) {                                   // half beaten, it wakes up screaming, once
      const d = data(m);
      if (d.woke || m.hp >= m.max * .5) return;
      d.woke = true;
      ctx.warn({ x: m.x, z: m.z, r: 3, time: .9, color: '#c8d4ff', dmg: 12, knock: 15 });
      ctx.emit(m.x, m.y + 2, m.z, ['#ffffff', '#c8d4ff'], { n: 26, speed: 5, up: 2 }); ctx.tone(300, 950, .35, 'square', .09);
    }
  });

  // the giant's snore bubble: it keeps growing, and so does the pop
  mob('sleeper', 'bubble', 'Snore Bubble', { hp: 26, speed: 1.5, reach: 1.4, wind: .9, rest: 1.4, dmg: 7, r: .44, xp: 9, colors: ['#8ad8ff', '#d8a8ff', '#9af0c8'] }, (R, c) => {
    const rim = tint(c, WHITE, .35), skin = R.joint(R.root, 0, 1, 0);
    for (const [y, h, w, k] of [[-.47, .1, .46, .12], [-.36, .14, .74, .2], [-.2, .2, .92, .3], [0, .22, 1, .42], [.2, .2, .92, .56], [.36, .14, .74, .7], [.47, .1, .46, .82]]) {
      const col = tint(c, WHITE, k);                   // slices make it round; unlit, so it stays soap-bright
      skin.glow([[0, y, 0, w, h, w * .66, col], [0, y, 0, w * .66, h * .98, w, col], [0, y, 0, w * .86, h * .99, w * .86, col]]);
    }
    skin.glow([[-.36, .24, .42, .1, .24, .05, WHITE, 'plain', 0, 0, -.55], [-.19, .41, .39, .11, .09, .05, WHITE], [.38, -.22, .39, .07, .13, .04, WHITE, 'plain', 0, 0, -.6], [.29, -.36, .37, .06, .06, .04, WHITE], [0, .56, 0, .2, .09, .2, tint(c, WHITE, .5)], [0, .66, 0, .08, .11, .08, WHITE]]);
    const face = R.joint(skin, 0, -.04, .515);
    face.add([...shut(-.18, .1, 0, .19, '#2a3a7a'), ...shut(.18, .1, 0, .19, '#2a3a7a')]);
    face.glow([[-.3, -.04, 0, .11, .06, .01, '#ff9ac0'], [.3, -.04, 0, .11, .06, .01, '#ff9ac0']]);
    const mouth = R.joint(face, 0, -.11, 0); mouth.add([[0, 0, 0, .15, .17, .02, '#2a3a7a'], [0, -.035, .012, .09, .07, .012, '#e86a9a']]);
    const tail = R.joint(skin, 0, -.6, 0);
    tail.glow([[0, -.05, 0, .16, .13, .16, rim], [0, -.19, .02, .09, .13, .09, c], [0, -.33, .04, .05, .09, .05, rim]]);
    const zed = R.joint(skin, .42, .66, .1);
    zed.glow([[0, .12, 0, .28, .055, .04, WHITE], [0, 0, 0, .055, .3, .04, WHITE, 'plain', 0, 0, -.8], [0, -.12, 0, .28, .055, .04, WHITE]]);
    let born = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) born ??= t;
      const breath = sin(t * 2.1 + m.id), w = clamp(m.wind), grow = born == null ? 1 : 1 + Math.min(.45, (t - born) * .03);
      const shake = sin(t * 46) * .06 * w;
      skin.scale.set(grow * (1 + breath * .08 + w * .2 + shake), grow * (1 - breath * .06 + w * .14 - shake), grow * (1 + breath * .05));
      skin.position.set(0, 1.12 + (grow - 1) * .6 + sin(t * 1.3 + m.id) * .09, swing(m, 0, -.2, .5));
      skin.rotation.set(swing(m, 0, -.25, .35), sin(t * .7 + m.id) * .3, sin(t * 1.7 + m.id) * .08);
      mouth.scale.setScalar(swing(m, .6 + breath * .4, 1.9, .5));
      tail.rotation.set(m.moving * .5, 0, sin(t * 3 + m.id) * .25);
      zed.rotation.z = sin(t * 1.5) * .3; zed.scale.setScalar(.85 + breath * .15); zed.position.y = .66 + sin(t * 1.9 + m.id) * .07;
    };
  }, {
    every: 1,
    act(m) { const d = data(m); d.age = (d.age ?? 0) + 1; },
    death(m, ctx) {
      const r = 1.6 + Math.min(14, data(m).age ?? 0) * .1;
      ctx.warn({ x: m.x, z: m.z, r, time: .8, color: '#bfe8ff', dmg: 8, knock: 13, fx: 'ring' });
      ctx.emit(m.x, m.y + 1, m.z, ['#ffffff', '#8ad8ff'], { n: 30, speed: 6, up: 2 }); ctx.tone(900, 120, .18, 'sine', .14);
    }
  });

  /* =================== the Birthday Siege: the party fights back =================== */
  // a trick candle: blow it out and it lights itself again, smaller and crosser
  mob('birthday', 'candle', 'Trick Candle', { hp: 28, speed: 2.8, reach: 1.4, wind: .55, rest: 1.2, dmg: 10, r: .28, xp: 8, colors: ['#ff4a8a', '#2ab0f0', '#8a5ae0'] }, (R, c) => {
    const wax = '#fffaf0', body = R.joint(R.root, 0, .26, 0);
    body.add([[0, .42, 0, .38, .84, .38, c], [0, .42, 0, .31, .82, .31, c, 'plain', 0, .785], [0, .86, 0, .44, .08, .44, wax], [-.2, .74, .09, .09, .22, .09, wax], [.17, .7, .18, .09, .3, .07, wax], [.21, .78, -.08, .07, .14, .08, wax], [0, .91, 0, .035, .1, .035, DARK]]);
    for (const y of [.14, .32]) body.add([[0, y, 0, .41, .07, .41, wax, 'plain', 0, 0, .2]]);
    eye(body, -.095, .55, .202, .13, .1); eye(body, .095, .55, .202, .13, -.1);
    body.add([[-.1, .645, .215, .14, .035, .02, DARK, 'plain', 0, 0, -.4], [.1, .645, .215, .14, .035, .02, DARK, 'plain', 0, 0, .4], [0, .38, .215, .2, .07, .02, '#6a1a2a'], [0, .405, .228, .14, .025, .012, WHITE]]);
    const flame = R.joint(body, 0, .96, 0);
    flame.glow([[0, .13, 0, .24, .27, .24, '#ff6a1f', 'plain', 0, .785], [0, .11, .03, .16, .2, .22, '#ffb02e'], [0, .09, .06, .08, .13, .2, '#fff2a0'], [0, .32, 0, .12, .17, .12, '#ff8a2a', 'plain', 0, .4], [0, .45, -.02, .06, .11, .06, '#ffd23d']]);
    const arms = [-1, 1].map(s => { const a = R.joint(body, s * .2, .44, 0); a.add([[s * .11, -.06, 0, .22, .09, .09, c, 'plain', 0, 0, s * -.4], [s * .23, -.12, .02, .14, .14, .14, wax]]); return a; });
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .11, .04, 0); l.add([[0, -.12, 0, .13, .2, .13, c], [s * .02, -.25, .06, .2, .08, .28, wax]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = clamp(m.wind);
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .8 * a; });
      body.position.y = .28 + abs(cos(g)) * .09 * a - (1 - abs(cos(g))) * .03 * a;
      body.rotation.set(swing(m, .06 * a, -.55, .8), sin(t * 1.4 + m.id) * .2 * (1 - a), sin(g) * .14 * a + sin(t * 2.4 + m.id) * .04);
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, sin(g + k * PI) * .7 * a, -1, .7), 0, s * (swing(m, .1 + sin(t * 3 + k) * .15, .9, -.1))); });
      const flick = sin(t * 17 + m.id) * .12 + sin(t * 31) * .07;
      flame.scale.set(1 - flick * .6 + w * .7, 1 + flick + w * 1.1 + (m.strike > .4 ? .5 : 0), 1 - flick * .6 + w * .7);
      flame.rotation.set(-body.rotation.x * .5 - a * .5, t * 3, sin(t * 9 + m.id) * .12);
    };
  }, {
    death(m, ctx) {
      ctx.emit(m.x, m.y + 1.4, m.z, ['#8a8a96', '#c8c8d0'], { n: 12, speed: 1, up: 1.6 });
      if (data(m).kin) return;
      kin(m, ctx, m.x, m.z); ctx.emit(m.x, m.y + .9, m.z, ['#ffd23d', '#ff6a1f'], { n: 18, speed: 3, up: 3 }); ctx.tone(220, 880, .45, 'triangle', .08);
    }
  });

  // a party blower on stilts: its tongue unrolls a very long way
  mob('birthday', 'blowout', 'Blowout', { hp: 40, speed: 2.2, reach: 2.6, wind: .8, rest: 1.6, dmg: 11, r: .34, xp: 12, colors: ['#28b8e8', '#8ad83a', '#ff8a2a'] }, (R, c) => {
    const body = R.joint(R.root, 0, .72, 0);
    body.add([...lump(0, 0, -.02, .52, .5, .46, c, 'cloth'), [-.16, .06, .225, .1, .1, .02, '#ffd23d'], [.13, -.1, .225, .12, .12, .02, '#ff5a8a'], [.29, .06, .03, .02, .12, .12, WHITE], [-.29, -.03, -.06, .02, .1, .1, '#ff5a8a'], [-.09, .24, .21, .15, .1, .05, '#e8283a', 'cloth', 0, 0, .35], [.09, .24, .21, .15, .1, .05, '#e8283a', 'cloth', 0, 0, -.35]]);
    const head = R.joint(body, 0, .38, .02);
    head.add([...lump(0, .08, 0, .42, .36, .38, '#ffd8a8'), [-.19, -.01, .13, .1, .09, .08, '#ff7aa0'], [.19, -.01, .13, .1, .09, .08, '#ff7aa0'], [0, -.01, .23, .15, .15, .1, GOLD, 'metal'], [0, .31, -.02, .27, .11, .27, '#8a4ad8', 'cloth'], [0, .41, -.02, .18, .11, .18, '#ffd23d', 'cloth'], [0, .51, -.02, .09, .11, .09, '#8a4ad8', 'cloth']]);
    head.glow([[0, .6, -.02, .08, .08, .08, WHITE, 'plain', .785, .785]]);
    eye(head, -.12, .17, .2, .17, .12); eye(head, .12, .17, .2, .17, -.12);
    const tongue = []; let from = head;
    for (let k = 0; k < 5; k++) {
      const j = R.joint(from, 0, k ? 0 : -.01, k ? .43 : .28), col = k % 2 ? WHITE : '#ff4a8a';
      j.add([[0, 0, .22, .22 - k * .012, .13 - k * .008, .45, col, 'cloth'], [0, 0, .22, .23 - k * .012, .04, .1, k % 2 ? '#3a78e8' : '#ffd23d', 'cloth']]);
      if (k === 4) for (const s of [-1, 0, 1]) j.add([[s * .08, .06, .5, .07, .2, .05, s ? '#ffd23d' : '#5ad8ff', 'fur', .9, 0, s * -.5]]);
      tongue.push(j); from = j;
    }
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .15, -.2, 0); l.add([[0, -.19, 0, .06, .38, .06, '#c8a060', 'wood'], [0, -.12, 0, .075, .09, .075, '#e8283a'], [0, -.44, .07, .2, .15, .34, '#8a4ad8', 'cloth'], [0, -.43, .24, .12, .11, .04, WHITE]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .75 * a; });
      body.position.y = .72 - (1 - abs(cos(g))) * .1 * a + sin(t * 2.6 + m.id) * .02;
      body.rotation.set(swing(m, 0, -.3, .25), 0, sin(g) * .12 * a);
      body.scale.set(1 + w * .3, 1 + w * .22, 1 + w * .25);
      head.rotation.set(swing(m, sin(t * 1.9 + m.id) * .06, -.45, .12), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.3 + m.id) * .1);
      const peep = m.wind > 0 || m.strike > 0 ? 0 : clamp(sin(t * 1.3 + m.id * 2) * 5 - 4);   // a little idle toot
      const long = swing(m, peep * .55, -.08, 1);
      tongue[0].scale.setScalar(mix(.52, 1, clamp(long)));
      tongue.forEach((j, k) => { j.rotation.x = (1 - long) * (k ? 1.32 - w * -.12 : .15) + sin(t * 20 - k) * .03 * long; });
    };
  }, {
    every: 1.2,
    act(m, ctx, p) {                                // now and then an enormous honk
      const d = data(m), k = step(m, 6);
      if (k === 1) { d.a = aim(m, p); ctx.warn({ x: m.x, z: m.z, dir: d.a, len: 5.5, width: 1.3, time: 1.1, color: '#ff9ad0', dmg: 6, knock: 17 }); }
      else if (k === 2 && d.a != null) { for (let u = 1; u < 6; u++) ctx.emit(m.x + sin(d.a) * u, m.y + 1, m.z + cos(d.a) * u, ['#ff4a8a', '#ffd23d', '#5ad8ff', '#8aff8a'], { n: 5, speed: 2.5, up: 1.5 }); ctx.tone(330, 260, .4, 'sawtooth', .09); }
    }
  });

  // a balloon dog: pop it and it whizzes off, deflating, in zigzags
  mob('birthday', 'balloon', 'Balloon Hound', { hp: 22, speed: 3.4, reach: 5, wind: .55, rest: 1.6, dmg: 9, r: .34, xp: 9, leaper: true, colors: ['#ff3a6a', '#3ad0c0', '#ffb02e'] }, (R, c) => {
    const knot = shade(c, .6), shine = tint(c, WHITE, .65);
    // one twisted sausage of balloon, along z
    const tube = (x, y, z, len, fat, rx = 0, rz = 0) => [[x, y, z, fat, fat, len * .8, c, 'plain', rx, 0, rz], [x, y, z, fat * .7, fat * .7, len, c, 'plain', rx, 0, rz]];
    const body = R.joint(R.root, 0, .62, 0);
    body.add([...tube(0, 0, 0, .66, .29), [0, 0, .35, .12, .12, .08, knot], [0, 0, -.35, .12, .12, .08, knot]]).glow([[-.08, .146, .05, .09, .025, .3, shine], [-.147, .08, .12, .025, .07, .16, shine]]);
    const neck = R.joint(body, 0, .06, .36); neck.add([...tube(0, .19, .05, .44, .22, -1.3), [0, .4, .1, .1, .09, .1, knot]]).glow([[-.06, .2, .165, .03, .18, .02, shine]]);
    const head = R.joint(neck, 0, .5, .12);
    head.add([...tube(0, 0, .16, .46, .23), [0, 0, .43, .09, .09, .07, knot]]).glow([[-.06, .12, .2, .05, .015, .18, shine]]);
    for (const s of [-1, 1]) { head.add([...tube(s * .12, .27, -.03, .42, .15, -1.45, s * -.28), [s * .075, .09, -.02, .08, .07, .08, knot]]); eye(head, s * .075, .16, .17, .13, s * -.12); }
    const tail = R.joint(body, 0, .06, -.36); tail.add([...tube(0, .18, -.08, .38, .14, 1.1), [0, .37, -.18, .07, .07, .07, knot]]);
    const legs = [[-.15, .24], [.15, .24], [-.15, -.24], [.15, -.24]].map(([x, z]) => { const l = R.joint(body, x, -.08, z); l.add([...tube(0, -.24, 0, .38, .16, 1.571), [0, -.46, 0, .1, .08, .1, knot], [0, -.05, 0, .1, .07, .1, knot]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, air = m.leap > 0, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = air ? (k < 2 ? -1.1 : 1.1) : sin(g + (k < 2 ? 0 : PI)) * .75 * a; l.rotation.z = (k % 2 ? 1 : -1) * w * .45; });
      body.position.set(0, .62 + abs(sin(g)) * .2 * a + sin(t * 2.8 + m.id) * .025 - w * .12, 0);
      body.rotation.set(air ? -.25 : sin(g) * .14 * a, 0, sin(t * 34) * .05 * w);
      body.scale.set(1 + w * .18, 1 - w * .15 + abs(sin(g)) * .1 * a, 1 + (air ? .3 : -w * .18));
      neck.rotation.x = swing(m, sin(g * 2) * .1, -.55, .7);
      head.rotation.set(-neck.rotation.x * .6, sin(t * 1.2 + m.id) * .35 * (1 - a), sin(t * 2.3 + m.id) * .14);
      tail.rotation.z = sin(t * 13 + m.id) * .5; tail.rotation.x = -a * .3;
    };
  }, {
    death(m, ctx) {
      let x = m.x, z = m.z;
      for (let k = 0; k < 3; k++) {
        const dir = (m.face ?? 0) + PI + (k % 2 ? 1.15 : -1.15) + k * .35;
        ctx.warn({ x, z, dir, len: 3, width: .8, time: .7 + k * .3, color: '#ff5a8a', dmg: 7, knock: 9 });
        if (free(ctx, x + sin(dir) * 3, z + cos(dir) * 3)) { x += sin(dir) * 3; z += cos(dir) * 3; }
        ctx.emit(x, m.y + .7, z, ['#ff5a8a', '#ffffff'], { n: 8, speed: 3 });
      }
      ctx.tone(1300, 180, .8, 'sawtooth', .06);
    }
  });

  /* =================== the Clockwork Heart: loose parts =================== */
  // an escaped cogwheel that cartwheels on its own teeth
  mob('clock', 'cog', 'Runaway Cog', { hp: 46, speed: 2.6, reach: 7, wind: .8, rest: 2, dmg: 14, r: .42, xp: 13, charge: true, colors: ['#d89a3a', '#b86a4a', '#8a9ab8'] }, (R, c) => {
    const deep = shade(c, .62), wheel = R.joint(R.root, 0, .8, 0);
    ring(10, (x, y, a) => wheel.add([[x * .53, y * .53, 0, .34, .15, .24, c, 'metal', 0, 0, -a], [x * .68, y * .68, 0, .19, .17, .2, tint(c, WHITE, .2), 'metal', 0, 0, -a]]));
    for (let k = 0; k < 3; k++) wheel.add([[0, 0, -.04 - k * .002, 1, .1, .1, deep, 'metal', 0, 0, k * 1.047]]);
    const hub = R.joint(R.root, 0, .8, .08);
    hub.add([[0, 0, 0, .37, .37, .1, deep, 'metal'], [0, 0, 0, .36, .36, .094, deep, 'metal', 0, 0, .785]]);
    eye(hub, 0, 0, .09, .29);
    const brow = R.joint(hub, 0, .2, .1); brow.add([[0, 0, 0, .38, .09, .06, DARK, 'metal']]);
    const arms = [-1, 1].map(s => { const a = R.joint(hub, s * .2, -.06, .02); a.add([[s * .18, -.06, .02, .36, .06, .06, IRON, 'metal', 0, 0, s * -.35], [s * .38, -.14, .04, .12, .13, .08, GOLD, 'metal'], [s * .43, -.22, .04, .035, .1, .05, GOLD, 'metal'], [s * .34, -.22, .04, .035, .1, .05, GOLD, 'metal']]); return a; });
    return (m, t) => {
      const a = m.moving, w = clamp(m.wind), run = m.charging > 0;
      wheel.rotation.set(-w * .35 + (run ? .3 : 0), 0, run ? -t * 22 : -m.gait * 1.7 - w * w * 16 - sin(t * 1.2 + m.id) * .12 * (1 - a));
      const hop = abs(sin(m.gait * 5)) * .06 * a;
      wheel.position.set(sin(t * 50) * .02 * w, .8 + hop, -w * .22);
      hub.position.set(wheel.position.x, wheel.position.y, wheel.position.z + .1); hub.rotation.set(wheel.rotation.x, sin(t * .9 + m.id) * .2 * (1 - a) * (1 - w), sin(t * 2 + m.id) * .05);
      brow.rotation.z = sin(t * 3.14 + m.id) * .08; brow.position.y = .2 - (run || w > 0 ? .055 : 0);
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.z = s * (swing(m, sin(t * 4 + k * PI) * .2, 1.1, -.4) + (run ? .7 : 0)); });
    };
  }, {
    death(m, ctx) {                                  // it spits its teeth into the corners
      for (let k = 0; k < 4; k++) ctx.warn({ x: m.x, z: m.z, dir: PI / 4 + k * PI / 2, len: 3.5, width: .7, time: .8, color: '#ffd27a', dmg: 8, knock: 9 });
      ctx.emit(m.x, m.y + .8, m.z, ['#ffd27a', '#c8a060'], { n: 24, speed: 6, up: 3 }); ctx.tone(1500, 300, .3, 'square', .08);
    }
  });

  // a walking metronome: tick on one side, tock on the other
  mob('clock', 'metronome', 'Tick-Tocker', { hp: 56, speed: 1.4, reach: 1.8, wind: .75, rest: 1.4, dmg: 13, r: .4, xp: 14, colors: ['#8a4a28', '#4a3a6a', '#2f6a5a'] }, (R, c) => {
    const body = R.joint(R.root, 0, .2, 0), trim = shade(c, .65);
    body.add([[0, .06, 0, .96, .14, .66, trim, 'wood'], [0, .15, 0, .9, .05, .6, GOLD, 'metal']]);
    for (let k = 0; k < 6; k++) body.add([[0, .28 + k * .22, -.02 * k, .82 - k * .105, .23, .52 - k * .045, c, 'wood']]);
    body.add([[0, 1.6, -.1, .24, .12, .24, GOLD, 'metal'], [0, 1.72, -.1, .1, .14, .1, GOLD, 'metal', 0, .785], [0, 1.02, .16, .17, .92, .06, CREAM]]);
    for (let k = 0; k < 7; k++) body.add([[0, .66 + k * .12, .195, k % 2 ? .07 : .12, .018, .012, DARK]]);
    eye(body, -.2, .5, .272, .17, .12); eye(body, .2, .5, .272, .17, -.12);
    body.add([[-.2, .625, .285, .22, .045, .03, DARK, 'plain', 0, 0, -.22], [.2, .625, .285, .22, .045, .03, DARK, 'plain', 0, 0, .22], [0, .33, .29, .3, .045, .02, DARK]]);
    const arm = R.joint(body, 0, .46, .33);
    arm.add([[0, .72, 0, .055, 1.44, .045, IRON, 'metal'], [0, 1.02, .02, .3, .3, .12, GOLD, 'metal', 0, 0, .785], [0, 1.02, .085, .14, .14, .02, '#f8d878', 'metal', 0, 0, .785], [0, 1.5, 0, .14, .14, .06, '#c8ccd8', 'metal', 0, 0, .785], [0, 0, .02, .13, .13, .1, GOLD, 'metal']]);
    const feet = [-1, 1].map(s => { const f = R.joint(body, s * .3, 0, .08); f.add([[0, -.1, 0, .09, .14, .09, GOLD, 'metal'], [0, -.17, .08, .2, .07, .28, GOLD, 'metal'], [0, -.17, .25, .08, .06, .08, IRON, 'metal']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, s = sin(t * 3.4 + m.id), tick = sign(s) * abs(s) ** .55;
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = clamp(sin(p)) * .14 * a; f.position.z = .08 + cos(p) * .13 * a; });
      arm.rotation.z = swing(m, tick * .5, -1.25, 1.3);
      body.position.y = .2 + abs(cos(g)) * .04 * a;
      body.rotation.set(swing(m, 0, -.16, .28), 0, swing(m, -tick * .05 + sin(g) * .1 * a, .2, -.22));
    };
  }, {
    every: 1.3,
    act(m, ctx) {
      const d = data(m), k = step(m, 3);
      if (k === 0) { d.side = -(d.side ?? 1); ctx.warn({ x: m.x, z: m.z, dir: (m.face ?? 0) + d.side * PI / 2, len: 4.2, width: 3, time: 1.1, color: '#ffd27a', dmg: 11, knock: 11 }); ctx.tone(1400, 1350, .05, 'square', .08); }
      else if (k === 1) ctx.tone(750, 700, .07, 'square', .08);
    }
  });

  /* =================== Belly of the Leviathan: what it swallowed, and what fights germs =================== */
  // the leviathan's own white blood cell thinks goblins are an infection; it splits when popped
  mob('leviathan', 'whitecell', 'Germ Warden', { hp: 60, speed: 1.6, reach: 1.4, wind: .8, rest: 1.4, dmg: 11, r: .48, xp: 14, colors: ['#7a5ae0', '#3a8ae0', '#d848a0'] }, (R, c) => {
    const skin = tint(c, WHITE, .9), dim = tint(c, WHITE, .72), body = R.joint(R.root, 0, .54, 0);
    body.add([...lump(0, 0, -.04, .96, .94, .9, skin), [-.4, -.26, .2, .36, .3, .36, dim], [.42, -.3, -.12, .34, .3, .34, dim], [.12, -.32, -.42, .4, .26, .3, skin], [-.3, .3, -.3, .3, .3, .3, skin]]);
    body.add([...disc(0, -.46, 0, .56, .12, dim), [-.5, .12, .1, .2, .26, .26, skin], [.5, .2, -.14, .2, .24, .24, skin], [-.3, .44, .2, .24, .2, .22, skin], [.32, .42, -.22, .26, .22, .26, skin], [.24, .47, .22, .15, .14, .15, WHITE], [-.46, .06, -.3, .2, .24, .22, dim]]);
    eye(body, -.19, .1, .452, .22, .1); eye(body, .19, .1, .452, .22, -.1);
    body.add([[-.2, .25, .47, .3, .07, .05, shade(c, .55), 'plain', 0, 0, -.35], [.2, .25, .47, .3, .07, .05, shade(c, .55), 'plain', 0, 0, .35]]);
    const jaw = R.joint(body, 0, -.14, .42); jaw.add([[0, 0, .03, .34, .1, .06, '#5a1a4a'], [-.09, .045, .06, .07, .07, .02, WHITE], [.09, .045, .06, .07, .07, .02, WHITE]]);
    const core = R.joint(body, 0, .5, -.06);
    core.add([...lump(0, 0, 0, .38, .26, .38, c, 'scale')]).glow([[0, .14, 0, .12, .04, .12, tint(c, WHITE, .5)], [-.12, .1, .12, .06, .05, .06, WHITE]]);
    core.add([[0, .17, .12, .16, .16, .03, GOLD, 'metal', -.4, 0, .785]]);
    const arms = [-1, 1].map(s => { const a = R.joint(body, s * .44, -.06, .1); a.add([...lump(s * .16, -.02, .06, .34, .26, .28, skin), ...lump(s * .36, -.07, .16, .22, .2, .22, dim), [s * .47, -.09, .24, .11, .11, .11, skin]]); return a; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.8, ooze = sin(g * 1.4) * a, b = sin(t * 2.2 + m.id), w = ease(clamp(m.wind));
      body.scale.set(1 + b * .05 - ooze * .1, 1 - b * .06 + w * .18 + ooze * .08, 1 + swing(m, ooze * .14, -.1, .45) + b * .03);
      body.position.set(0, .54 * body.scale.y, swing(m, ooze * .1, -.18, .32));
      body.rotation.set(swing(m, 0, -.24, .26), sin(t * .8 + m.id) * .16 * (1 - a), sin(t * 1.6 + m.id) * .05);
      jaw.scale.y = swing(m, 1 + b * .2, 3.4, .5);
      core.position.set(sin(t * 1.1 + m.id) * .12, .5 + sin(t * 2.6) * .04, -.06 + cos(t * 1.1) * .08); core.rotation.y = t * .6;
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(0, s * swing(m, sin(g + k * PI) * .5 * a, .9, -1), s * swing(m, sin(t * 2.6 + k * 2) * .18, .7, -.1)); arm.scale.x = 1 + sin(t * 3.1 + k * PI) * .12; });
    };
  }, {
    every: 3,
    act(m, ctx) {
      if (m.hp >= m.max) return;
      ctx.heal(m, Math.max(1, Math.round(m.max * .05))); ctx.emit(m.x, m.y + 1.4, m.z, ['#b8ffb8', '#ffffff'], { n: 6, speed: 1, up: 2 });
    },
    death(m, ctx) {
      if (data(m).kin) return;
      for (const s of [-1, 1]) kin(m, ctx, m.x + s * .9, m.z);
      ctx.emit(m.x, m.y + .6, m.z, ['#ffffff', '#c8a8ff'], { n: 22, speed: 4, up: 2 }); ctx.tone(300, 600, .25, 'sine', .1);
    }
  });

  // a gas bladder: it breathes you in, then burps you out
  mob('leviathan', 'bladder', 'Burp Bladder', { hp: 34, speed: 1.8, reach: 1.5, wind: .8, rest: 2, dmg: 9, r: .44, xp: 13, colors: ['#d8a83a', '#8ab83a', '#e07a5a'] }, (R, c) => {
    const vein = '#7a1c4a', deep = shade(c, .62), body = R.joint(R.root, 0, 1.02, 0);
    body.add([...lump(0, .05, -.06, .9, .86, .86, c, 'scale'), [-.27, .34, .15, .05, .3, .05, vein, 'plain', .5, 0, .7], [.22, .4, .02, .05, .34, .05, vein, 'plain', .3, 0, -.6], [.42, .1, .06, .05, .4, .05, vein, 'plain', 0, 0, .25], [-.44, -.04, 0, .05, .4, .05, vein, 'plain', 0, 0, -.2]]);
    body.glow([[-.3, .24, .34, .14, .14, .06, '#d8ff6a'], [.32, -.22, .32, .1, .1, .06, '#d8ff6a'], [0, .46, -.2, .12, .08, .12, '#d8ff6a']]);
    eye(body, -.2, .2, .4, .17, .16); eye(body, .17, .26, .4, .12, -.2);
    const mouth = R.joint(body, 0, -.1, .36);
    mouth.add([[0, 0, .05, .34, .34, .1, deep, 'scale'], [0, 0, .11, .18, .2, .02, '#3a0a1a']]);
    ring(8, (x, y, a) => mouth.add([[x * .18, y * .18, .1, .15, .1, .12, '#d8586a', 'scale', 0, 0, -a]]));
    const fins = [-1, 1].map(s => { const f = R.joint(body, s * .42, -.02, -.06); f.add([[s * .14, 0, 0, .28, .05, .28, deep, 'scale'], [s * .3, -.01, -.03, .14, .035, .18, '#d8586a', 'cloth']]); return f; });
    const tubes = R.joint(body, 0, -.38, -.04);
    for (let k = -1; k <= 1; k++) tubes.add([[k * .18, -.14, k ? 0 : -.1, .1, .3, .1, deep, 'scale', 0, 0, k * .25], [k * .24, -.36, k ? 0 : -.1, .07, .2, .07, '#d8586a', 'scale', 0, 0, k * -.15]]);
    return (m, t) => {
      const b = sin(t * 2.4 + m.id), w = ease(clamp(m.wind)), squirt = m.strike > 0 ? sin(m.strike * PI) : 0;
      body.scale.set(1 + b * .07 + w * .32 - squirt * .2, 1 - b * .05 + w * .28 - squirt * .14, 1 + b * .06 + w * .1 + squirt * .2);
      body.position.set(sin(t * 40) * .02 * w, 1.02 + sin(t * 1.5 + m.id) * .12, swing(m, 0, -.16, .4));
      body.rotation.set(swing(m, m.moving * .25, -.24, .3), sin(t * .8 + m.id) * .2 * (1 - m.moving), sin(t * 1.2 + m.id) * .08);
      mouth.scale.set(swing(m, 1 - b * .2, .5, 1.6), swing(m, 1 - b * .2, .5, 1.6), 1 + w * .8);
      fins.forEach((f, k) => { const s = k ? 1 : -1; f.rotation.z = s * sin(t * (6 + m.moving * 5) + m.id) * .5; f.rotation.y = s * -w * .6; });
      tubes.rotation.set(-body.rotation.x + m.moving * .45 + sin(t * 2 + m.id) * .15, 0, sin(t * 1.7) * .14);
    };
  }, {
    every: 1.6,
    act(m, ctx) {
      const k = step(m, 4);
      if (k === 0) { ctx.warn({ x: m.x, z: m.z, r: 4.2, time: 1.4, color: '#c8ff7a', dmg: 4, knock: -17 }); ctx.emit(m.x, m.y + 1, m.z, ['#d8ff9a'], { n: 14, speed: 1 }); ctx.tone(110, 340, 1.2, 'sine', .09); }
      else if (k === 1) { ctx.warn({ x: m.x, z: m.z, r: 2.4, time: 1, color: '#ff8a5a', dmg: 12, knock: 18, fx: 'boom' }); ctx.tone(150, 50, .5, 'sawtooth', .13, 1); }
    }
  });

  // a swallowed rowboat that rows itself across the stomach, teeth first
  mob('leviathan', 'dinghy', 'Lost Dinghy', { hp: 72, speed: 1.9, reach: 7, wind: .9, rest: 2.4, dmg: 16, r: .56, xp: 17, charge: true, colors: ['#3a8a9a', '#a84a3a', '#5a7a4a'] }, (R, c) => {
    const wood = '#9a6a3a', deep = '#5a3a22', hull = R.joint(R.root, 0, .56, 0);
    hull.add([[0, -.2, -.12, .66, .14, 1.04, deep, 'wood']]);
    for (const s of [-1, 1]) hull.add([[s * .38, .02, -.16, .1, .38, 1.02, c, 'wood', 0, 0, s * -.2], [s * .43, .22, -.16, .12, .07, 1.06, wood, 'wood'], [s * .24, .02, .5, .1, .38, .5, c, 'wood', 0, s * -.68, 0], [s * .27, .22, .5, .12, .07, .54, wood, 'wood', 0, s * -.68]]);
    hull.add([[0, .02, -.7, .76, .42, .1, c, 'wood'], [0, .08, .72, .11, .56, .12, deep, 'wood'], [0, .14, -.38, .72, .06, .16, wood, 'wood'], [0, -.1, .1, .64, .04, .9, '#4a1030']]);
    for (let k = -2; k <= 2; k++) hull.add([[k * .11, .24, .66 - abs(k) * .13, .065, .14 + (k % 2) * .06, .06, CREAM, 'bone']]);
    for (const [x, y, z] of [[-.46, -.08, -.4], [.45, -.12, .06], [.44, .02, -.52]]) hull.add([[x, y, z, .1, .14, .14, '#c8c0b0', 'stone', .4, .6]]);
    for (const s of [-1, 1]) hull.glow([[s * .35, .07, .42, .05, .19, .19, '#ffe23a', 'plain', 0, s * -.68], [s * .375, .06, .44, .03, .09, .08, DARK, 'plain', 0, s * -.68]]);
    const lid = R.joint(hull, 0, .28, .1);               // the foredeck is its top jaw
    lid.add([[0, .03, .24, .66, .08, .44, wood, 'wood'], [0, .03, .55, .36, .08, .22, wood, 'wood'], [-.2, -.05, .42, .06, .1, .06, CREAM, 'bone'], [.2, -.05, .42, .06, .1, .06, CREAM, 'bone'], [0, -.06, .6, .07, .12, .06, CREAM, 'bone']]);
    const flag = R.joint(hull, 0, .1, -.42);
    flag.add([[0, .52, 0, .07, 1.06, .07, deep, 'wood'], [.22, .86, 0, .38, .26, .03, '#e8e0c8', 'cloth'], [.46, .9, 0, .12, .14, .03, '#e8e0c8', 'cloth'], [.22, .86, .022, .12, .12, .012, DARK]]);
    flag.glow([[0, 1.1, 0, .14, .16, .14, '#ffd27a']]);
    const oars = [[-1, .18], [1, .18], [-1, -.36], [1, -.36]].map(([s, z]) => { const o = R.joint(hull, s * .42, .12, z); o.add([[s * .34, -.15, 0, .72, .06, .07, wood, 'wood', 0, 0, s * -.45], [s * .7, -.34, 0, .3, .08, .2, c, 'wood', 0, 0, s * -.45]]); return o; });
    return (m, t) => {
      const run = m.charging > 0, a = run ? 1 : m.moving, g = run ? t * 15 : m.gait * 2.2, w = ease(clamp(m.wind));
      oars.forEach((o, k) => { const s = k % 2 ? 1 : -1, p = g + (k < 2 ? 0 : .9); o.rotation.set(0, s * (-cos(p) * .6 * a + w * .9), s * (clamp(sin(p)) * .42 * a + w * .55 + sin(t * 1.8 + m.id) * .03)); });
      hull.position.set(sin(t * 47) * .025 * w, .56 + abs(sin(g)) * .09 * a + sin(t * 1.8 + m.id) * .03, swing(m, 0, -.2, .12));
      hull.rotation.set(swing(m, sin(g) * .08 * a, -.28, .14) - (run ? .1 : 0), 0, sin(t * 1.5 + m.id) * .1 + sin(g) * .05 * a);
      lid.rotation.x = run ? -.75 - sin(t * 30) * .2 : swing(m, -abs(sin(t * 1.3 + m.id)) * .1 - .06, -.95, .08);
      flag.rotation.set(-a * .25 - w * .2, sin(t * 5 + m.id) * .18, sin(t * 1.5 + m.id) * -.08);
    };
  });

  /* =================== the Drowned Cathedral: the fittings came alive =================== */
  // a pipe organ on tentacles: it sights a chord, then plays it at you
  mob('cathedral', 'organ', 'Organ Octopus', { hp: 68, speed: 1.2, reach: 1.6, wind: .8, rest: 1.6, dmg: 12, r: .52, xp: 18, colors: ['#c8489a', '#5a7ae0', '#e0703a'] }, (R, c) => {
    const oak = '#5a3a2a', brass = '#e0b848', green = '#5ab89a', body = R.joint(R.root, 0, .62, 0);
    body.add([[0, .05, 0, 1.04, .46, .56, oak, 'wood'], [0, .31, 0, 1.12, .07, .62, brass, 'metal'], [0, -.2, 0, .9, .08, .5, shade(oak, .7), 'wood']]);
    eye(body, -.3, .15, .292, .19, .1); eye(body, .3, .15, .292, .19, -.1);
    const keys = R.joint(body, 0, -.08, .29);
    keys.add([[0, -.03, .07, .86, .09, .16, CREAM, 'bone']]);
    for (let k = -3; k <= 3; k++) if (k) keys.add([[k * .11 - sign(k) * .05, .025, .04, .055, .05, .1, DARK]]);
    const groups = [-1, 0, 1].map(g => {
      const j = R.joint(body, g * .36, .34, -.06);
      for (let k = -1; k <= 1; k += 2) {
        const h = (g ? .7 : 1.12) + (k * g > 0 ? -.18 : .1), x = k * .085;
        j.add([[x, h / 2, 0, .14, h, .14, (k + g) % 2 ? brass : green, 'metal'], [x, h + .03, 0, .18, .07, .18, brass, 'metal'], [x, .22, .075, .09, .05, .012, DARK]]);
        j.glow([[x, h + .07, 0, .09, .02, .09, '#bff2ff']]);
      }
      return j;
    });
    const legs = [[-.44, .18], [.44, .18], [-.34, -.2], [.34, -.2]].map(([x, z]) => {
      const j = R.joint(body, x, -.2, z), s = sign(x), f = sign(z);
      j.add([[s * .12, -.12, f * .08, .22, .22, .22, c, 'scale', 0, 0, s * .5], [s * .27, -.27, f * .17, .17, .17, .17, c, 'scale'], [s * .42, -.34, f * .25, .2, .11, .13, c, 'scale', 0, s * f * -.6], [s * .56, -.32, f * .28, .12, .08, .09, tint(c, WHITE, .3), 'scale', 0, 0, s * .6], [s * .16, -.2, f * .11 + .1, .07, .07, .03, '#ffd8e0']]);
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { const p = g + k * 1.6; l.rotation.set(sin(p) * .4 * a, cos(p) * .25 * a, (k % 2 ? 1 : -1) * (clamp(sin(p)) * .3 * a + sin(t * 1.8 + k * 1.4) * .08 + w * .25)); });
      body.position.y = .62 + abs(sin(g)) * .05 * a + sin(t * 1.4 + m.id) * .02 + swing(m, 0, .14, -.14);
      body.rotation.set(swing(m, 0, -.22, .3), 0, sin(g) * .05 * a);
      groups.forEach((j, k) => { const note = clamp(sin(t * 3.2 - k * 1.5 + m.id)) ** 3; j.scale.y = 1 + note * .09 + w * .2 - (m.strike > .5 ? .25 : 0); j.rotation.z = (1 - k) * (.04 + w * .2); });
      keys.rotation.x = swing(m, clamp(sin(t * 6.4 + m.id)) * .12, -.35, .5); keys.position.z = .29 + swing(m, 0, -.03, .12);
    };
  }, {
    every: 1.2,
    act(m, ctx, p) {
      const d = data(m), k = step(m, 5);
      if (k === 0) {
        d.a = aim(m, p);
        for (const off of [-.45, 0, .45]) ctx.warn({ x: m.x, z: m.z, dir: d.a + off, len: 7, width: .45, time: 1.15, color: '#8affea', dmg: 0 });
        ctx.tone(196, 196, .9, 'triangle', .07); ctx.tone(247, 247, .9, 'triangle', .06); ctx.tone(294, 294, .9, 'triangle', .06);
      } else if (k === 1 && d.a != null) {
        [-.45, 0, .45].forEach((off, n) => ctx.bolt(m.x + sin(d.a + off) * .7, m.y + .9, m.z + cos(d.a + off) * .7, d.a + off, 5.5, ['#8affea', '#ffd23d', '#ff8ae8'][n], 10, .32));
        ctx.tone(392, 392, .3, 'square', .07); ctx.tone(494, 494, .3, 'square', .06, .06);
      }
    }
  });

  // a stained-glass window that learnt to swim; it shatters where it dies
  mob('cathedral', 'ray', 'Stained-Glass Ray', { hp: 30, speed: 3, reach: 1.5, wind: .5, rest: 1.2, dmg: 10, r: .42, xp: 11, weave: true, colors: ['#ff3a6a', '#ffb02e', '#6a5aff'] }, (R, c) => {
    const lead = '#242838', body = R.joint(R.root, 0, 1.05, 0);
    body.add([[0, -.035, 0, .46, .05, .46, lead, 'metal', 0, .785], [0, -.035, -.12, .42, .045, .42, lead, 'metal']]);
    body.glow([[0, 0, .02, .34, .05, .34, c, 'plain', 0, .785], [0, .028, .02, .17, .02, .17, '#ffd23d'], [0, .035, .02, .08, .02, .08, WHITE, 'plain', 0, .785], [0, 0, -.27, .28, .045, .14, '#5ad8ff'], [-.11, .02, .28, .09, .07, .08, '#fff6c8'], [.11, .02, .28, .09, .07, .08, '#fff6c8']]);
    body.add([[-.11, .06, .3, .035, .025, .05, DARK], [.11, .06, .3, .035, .025, .05, DARK], [-.16, .04, .34, .06, .04, .18, lead, 'metal', 0, -.3], [.16, .04, .34, .06, .04, .18, lead, 'metal', 0, .3]]);
    const wings = [-1, 1].map(s => {
      const a = R.joint(body, s * .26, 0, 0), b = R.joint(a, s * .42, 0, -.04);
      a.glow([[s * .1, 0, .14, .19, .04, .24, '#8aff8a'], [s * .31, 0, .1, .2, .04, .2, '#ffd23d'], [s * .1, 0, -.13, .19, .04, .26, '#b88aff'], [s * .31, 0, -.14, .2, .04, .3, c]]);
      a.add([[s * .21, -.01, .0, .03, .06, .52, lead, 'metal'], [s * .21, -.01, -.005, .44, .06, .03, lead, 'metal'], [s * .21, 0, .25, .46, .07, .06, lead, 'metal', 0, s * .2]]);
      b.glow([[s * .09, 0, .0, .17, .035, .26, '#5ad8ff'], [s * .09, 0, -.24, .17, .035, .18, '#ff8a3a'], [s * .27, 0, -.1, .17, .03, .2, '#ff5a8a'], [s * .4, 0, -.17, .1, .03, .12, '#ffd23d']]);
      b.add([[s * .18, -.008, -.13, .36, .05, .025, lead, 'metal'], [s * .19, 0, .09, .44, .06, .055, lead, 'metal', 0, s * .5]]);
      return { a, b, s };
    });
    const tail = R.joint(body, 0, 0, -.38), tip = R.joint(tail, 0, 0, -.32);
    tail.add([[0, 0, -.16, .09, .06, .32, lead, 'metal']]).glow([[0, .03, -.16, .06, .03, .12, '#8aff8a']]);
    tip.add([[0, 0, -.15, .055, .045, .3, lead, 'metal']]).glow([[0, 0, -.34, .17, .04, .17, c, 'plain', 0, .785]]);
    return (m, t) => {
      const f = sin(t * (3.6 + m.moving * 3) + m.id);
      body.position.set(0, 1.05 + sin(t * 1.9 + m.id) * .16 + swing(m, 0, .25, -.45), swing(m, 0, -.3, .55));
      body.rotation.set(swing(m, .42 + m.moving * .1, .15, 1), 0, sin(t * 1.2 + m.id) * .12);
      for (const w of wings) { w.a.rotation.z = w.s * (f * .34 * (1 - clamp(m.wind)) + swing(m, 0, .6, -.45)); w.b.rotation.z = w.s * (sin(t * (3.6 + m.moving * 3) + m.id - 1) * .42 * (1 - clamp(m.wind)) + swing(m, 0, .45, -.3)); }
      tail.rotation.set(sin(t * 2.4 + m.id) * .2, sin(t * 2.1 + m.id) * .35, 0); tip.rotation.set(tail.rotation.x, sin(t * 2.1 + m.id - 1) * .5, 0);
    };
  }, {
    death(m, ctx) {                                  // the panes rain back down
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + m.id, x = m.x + sin(a) * 1.3, z = m.z + cos(a) * 1.3; ctx.warn({ x, z, r: .95, time: .8 + k * .12, color: ['#ff5a8a', '#ffd23d', '#5ad8ff'][k], dmg: 8, knock: 7, fx: 'boom' }); }
      ctx.emit(m.x, m.y + 1.1, m.z, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff8a'], { n: 34, speed: 5, up: 3 }); ctx.tone(2400, 900, .25, 'square', .06);
    }
  });

  /* =================== the Mushroom Rave: the other dancers =================== */
  // a beetle with a sound system on its back: every few bars, the bass drops
  mob('rave', 'bass', 'Boombox Beetle', { hp: 58, speed: 1.5, reach: 1.6, wind: .7, rest: 1.4, dmg: 12, r: .52, xp: 15, colors: ['#8a3ae0', '#d82a8a', '#2a7ad8'] }, (R, c) => {
    const deep = shade(c, .55), box = '#2a2438', body = R.joint(R.root, 0, .44, 0);
    body.add([...lump(0, 0, -.08, .86, .42, .98, c, 'metal'), [0, .2, -.34, .04, .06, .46, deep, 'metal']]);
    body.add([[0, .55, -.1, 1.24, .62, .34, box, 'metal'], [0, .55, .075, 1.3, .68, .02, '#c8ccd8', 'metal'], [0, .55, .085, 1.22, .6, .02, box, 'metal'], [0, .98, -.1, .66, .07, .1, '#c8ccd8', 'metal'], [-.32, .9, -.1, .07, .14, .1, '#c8ccd8', 'metal'], [.32, .9, -.1, .07, .14, .1, '#c8ccd8', 'metal'], [.5, 1.06, -.12, .03, .46, .03, IRON, 'metal', 0, 0, -.45]]);
    body.glow([[0, .76, .1, .24, .08, .012, '#5affea'], [-.07, .46, .1, .07, .12, .012, '#ff5ad8'], [.03, .48, .1, .07, .18, .012, '#ffe86a'], [.6, 1.27, -.12, .09, .09, .09, '#ff5ad8']]);
    const speakers = [-1, 1].map(s => {
      const j = R.joint(body, s * .37, .55, .1);
      j.add([[0, 0, .02, .4, .4, .04, '#14101c'], [0, 0, .022, .39, .39, .038, '#14101c', 'plain', 0, 0, .785]]);
      j.glow([[0, 0, .05, .26, .26, .02, s > 0 ? '#5affea' : '#ff5ad8', 'plain', 0, 0, .785]]);
      j.add([[0, 0, .07, .17, .17, .04, IRON, 'metal', 0, 0, .785], [0, 0, .1, .08, .08, .04, '#c8ccd8', 'metal']]);
      return j;
    });
    const head = R.joint(body, 0, .02, .46);
    head.add([[0, 0, .06, .46, .28, .26, deep, 'metal'], [-.16, -.13, .22, .09, .08, .2, CREAM, 'bone', 0, .4], [.16, -.13, .22, .09, .08, .2, CREAM, 'bone', 0, -.4], [-.28, .12, .1, .05, .05, .24, DARK, 'plain', -.4, -.6], [.28, .12, .1, .05, .05, .24, DARK, 'plain', -.4, .6]]);
    head.add([[0, .09, .2, .5, .11, .02, DARK]]).glow([[-.13, .09, .215, .2, .08, .012, '#ffe86a'], [.13, .09, .215, .2, .08, .012, '#ffe86a']]);
    const legs = [0, 1].map(n => {
      const j = R.joint(body, 0, -.1, 0);
      for (let k = 0; k < 3; k++) { const s = (k + n) % 2 ? 1 : -1, z = .24 - k * .3; j.add([[s * .5, -.02, z, .3, .09, .09, DARK, 'metal', 0, 0, s * -.3], [s * .66, -.18, z, .09, .3, .09, DARK, 'metal', 0, 0, s * .25], [s * .7, -.31, z + .05, .1, .06, .18, c, 'metal']]); }
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), beat = abs(sin(t * 4.2 + m.id)) ** 6;
      legs.forEach((j, n) => { const p = g + n * PI; j.position.y = -.1 + clamp(sin(p)) * .12 * a; j.position.z = cos(p) * .13 * a; });
      body.position.set(sin(t * 44) * .02 * w, .44 + beat * .05 + abs(sin(g)) * .03 * a, swing(m, 0, -.14, .26));
      body.rotation.set(swing(m, -beat * .04, -.3, .26), 0, sin(t * 2.1 + m.id) * .05);
      speakers.forEach(s => { const q = 1 + beat * .22 + w * .35 - (m.strike > .6 ? .3 : 0); s.scale.set(q, q, 1 + beat * 1.4 + w * 2.2); });
      head.rotation.x = beat * .35 + swing(m, 0, -.4, .3); head.rotation.z = sin(t * 2.1 + m.id) * .14;
    };
  }, {
    every: 1.5,
    act(m, ctx) {
      const k = step(m, 4);
      if (k === 0) { ctx.warn({ x: m.x, z: m.z, r: 3.9, width: 1.9, time: 1.25, color: '#5affea', dmg: 10, knock: 15, fx: 'wave' }); for (let n = 0; n < 3; n++) ctx.tone(90, 60, .12, 'square', .1, n * .4); }
      else if (k === 1) { ctx.tone(70, 32, .5, 'sine', .22); ctx.emit(m.x, m.y + 1.3, m.z, ['#5affea', '#ff5ad8', '#ffe86a'], { n: 22, speed: 6, up: 1 }); }
    }
  });

  // a conga line in one body: one, two, three, KICK
  mob('rave', 'conga', 'Conga Grub', { hp: 46, speed: 2.4, reach: 1.3, wind: .5, rest: 1.2, dmg: 9, r: .46, xp: 12, colors: ['#3ae08a', '#ff6a3a', '#ffd23d'] }, (R, c) => {
    const tones = [c, '#ff5ad8', '#5ad8ff', '#b88aff'];
    const parts = tones.map((col, k) => {
      const s = .46 - k * .035, j = R.joint(R.root, 0, .36, .48 - k * .38);
      j.add([...lump(0, 0, 0, s, s, s * .94, col, 'fur')]);
      for (const x of [-1, 1]) j.add([[x * s * .36, -s * .56, .03, .1, .17, .12, shade(col, .55)], [x * s * .42, -s * .7, .08, .13, .08, .18, WHITE]]);
      if (k) j.add([[0, s * .52, 0, .14, .09, .14, tones[(k + 1) % 4], 'cloth'], [0, s * .52 + .09, 0, .07, .1, .07, WHITE, 'cloth']]);
      return j;
    });
    const head = parts[0];
    eye(head, -.11, .07, .23, .17, .1); eye(head, .11, .07, .23, .17, -.1);
    head.add([[0, -.1, .23, .2, .09, .02, '#5a0c24'], [0, -.075, .243, .14, .03, .012, WHITE]]);
    head.add([[0, .3, -.02, .22, .12, .22, '#ffd23d', 'cloth'], [0, .41, -.02, .15, .11, .15, '#3a78e8', 'cloth'], [0, .51, -.02, .08, .1, .08, '#ffd23d', 'cloth']]).glow([[0, .6, -.02, .09, .09, .09, WHITE, 'plain', .785, .785], [-.17, .36, 0, .05, .22, .05, '#5affea', 'plain', 0, 0, .6], [.17, .36, 0, .05, .22, .05, '#ff5ad8', 'plain', 0, 0, -.6]]);
    return (m, t) => {
      const a = m.moving, beat = t * 3.6 + m.id, count = Math.floor(beat / PI) % 4, kick = count === 3 ? abs(sin(beat)) : 0;
      parts.forEach((j, k) => {
        const p = beat - k * .75, lag = k * .38;
        j.position.set(sin(t * 3 - k * 1.1 + m.id) * (.07 + a * .09) * (k ? 1 : .4), .36 + abs(sin(p)) * (.09 + a * .07) + swing(m, 0, k === 0 ? .32 : .12 - k * .04, k === 0 ? -.08 : 0), .48 - lag + swing(m, 0, -.12, .3) * (1 - k * .2));
        j.rotation.set(k === 0 ? swing(m, sin(p) * .12, -.6, .45) : sin(p) * .14, sin(t * 3 - k * 1.1) * .25 * a, sin(p) * .12 + kick * (count === 3 && Math.floor(beat / TAU) % 2 ? .45 : -.45));
      });
    };
  }, {
    every: 1.1,
    act(m, ctx) {
      const d = data(m), k = step(m, 4);
      if (k === 3) {
        d.side = -(d.side ?? 1);
        const x = m.x + cos(m.face ?? 0) * d.side * 1.3, z = m.z - sin(m.face ?? 0) * d.side * 1.3;
        ctx.warn({ x, z, r: 1.3, time: .75, color: '#ff5ad8', dmg: 8, knock: 12, fx: 'ring' }); ctx.tone(660, 880, .12, 'square', .07);
      }
    },
    death(m, ctx) {                                  // the line breaks in two
      if (data(m).kin) return;
      for (const s of [-1, 1]) kin(m, ctx, m.x + s * .9, m.z);
      ctx.emit(m.x, m.y + .5, m.z, ['#ff5ad8', '#5affea', '#ffe86a'], { n: 26, speed: 5, up: 3 }); ctx.tone(600, 300, .25, 'square', .07);
    }
  });

  // a mirrorball that climbed down: its light show spirals outward
  mob('rave', 'mirror', 'Mirrorball Tick', { hp: 36, speed: 2, reach: 1.5, wind: .6, rest: 1.6, dmg: 8, r: .4, xp: 13, colors: ['#c8d0e8', '#e8c8e0', '#c0e8e0'] }, (R, c) => {
    const ball = R.joint(R.root, 0, .94, 0);
    for (const [y, h, w, k] of [[-.32, .14, .46, .5], [-.19, .14, .68, .75], [0, .25, .78, 1], [.19, .14, .68, 1.1], [.32, .14, .46, 1.25]]) ball.add([[0, y, 0, w, h, w * .7, shade(c, k), 'metal'], [0, y, 0, w * .7, h * .98, w, shade(c, k), 'metal']]);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) {      // tiles of coloured light
      const a = k / 7 * TAU + row * .45, y = (row - 1) * .2, r = row === 1 ? .4 : .35;
      ball.glow([[sin(a) * r, y, cos(a) * r, .12, .12, .04, ['#ff5ad8', '#5affea', '#ffe86a', WHITE][(k + row) % 4], 'plain', 0, a]]);
    }
    const face = R.joint(R.root, 0, .94, .4);
    face.add([[0, .06, .02, .56, .06, .04, DARK], [-.15, .01, .035, .22, .15, .04, DARK], [.15, .01, .035, .22, .15, .04, DARK], [0, -.17, .02, .24, .07, .03, '#3a1028']]).glow([[-.2, .045, .062, .07, .03, .01, WHITE], [.1, .045, .062, .07, .03, .01, WHITE], [0, -.152, .04, .18, .025, .01, WHITE]]);
    const loop = R.joint(ball, 0, .42, 0); loop.add([[0, .04, 0, .12, .1, .12, IRON, 'metal'], [0, .15, 0, .04, .14, .04, IRON, 'metal'], [.05, .25, 0, .14, .04, .04, IRON, 'metal', 0, 0, .3]]);
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
      const j = R.joint(R.root, x * .24, .7, z * .2);
      j.add([[x * .18, .08, z * .1, .36, .06, .06, DARK, 'metal', 0, x * z * -.5, x * .4], [x * .38, -.2, z * .22, .06, .66, .06, DARK, 'metal', z * -.1, 0, x * .12], [x * .43, -.57, z * .27, .14, .07, .18, '#ff5ad8', 'cloth'], [x * .43, -.65, z * .27, .16, .08, .2, WHITE]]);
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      legs.forEach((j, k) => { const p = g + [0, PI, PI, 0][k]; j.rotation.set(sin(p) * .4 * a, 0, (k % 2 ? 1 : -1) * (clamp(cos(p)) * .28 * a + w * .3)); });
      const bob = abs(sin(t * 4.2 + m.id)) * .08;
      ball.position.set(sin(t * 46) * .02 * w, .94 + bob - w * .2 + swing(m, 0, 0, .12), swing(m, 0, -.16, .38));
      ball.rotation.y = t * (1.3 + w * 9); ball.scale.setScalar(1 + w * .14);
      face.position.set(ball.position.x, ball.position.y, ball.position.z + .4 * ball.scale.x); face.rotation.z = sin(t * 2.1 + m.id) * .14;
      loop.rotation.z = sin(t * 3 + m.id) * .2;
    };
  }, {
    every: .45,
    act(m, ctx) {
      const d = data(m), k = step(m, 22);
      if (k === 0) { ctx.warn({ x: m.x, z: m.z, r: 1.4, time: .9, color: '#ffffff', dmg: 0 }); ctx.tone(500, 1500, .8, 'sine', .06); d.a = (m.id * 1.7) % TAU; }
      else if (k >= 2 && k <= 9 && d.a != null) {
        d.a += .42;
        for (const off of [0, PI]) ctx.bolt(m.x + sin(d.a + off) * .5, m.y + .9, m.z + cos(d.a + off) * .5, d.a + off, 3.6, ['#ff5ad8', '#5affea', '#ffe86a'][k % 3], 7, .22);
        ctx.tone(1200 + k * 60, 900, .06, 'square', .03);
      }
    }
  });

  /* =================== the Mad King's Board: each moves as it pleases, and he cheats =================== */
  // left alive long enough, a pawn reaches the other side and is crowned
  mob('chess', 'pawn', 'Ambitious Pawn', { hp: 30, speed: 2.2, reach: 1.8, wind: .55, rest: 1.2, dmg: 10, r: .3, xp: 10, colors: ['#ece4d0', '#544a6a', '#c8485a'] }, (R, c) => {
    const dim = shade(c, .72), body = R.joint(R.root, 0, .28, 0);
    body.add([...disc(0, .06, 0, .3, .14, c, 'stone'), ...disc(0, .16, 0, .24, .08, dim, 'stone'), [0, .34, 0, .28, .3, .28, c, 'stone'], [0, .34, 0, .27, .29, .27, c, 'stone', 0, .785], ...disc(0, .52, 0, .22, .08, dim, 'stone')]);
    const head = R.joint(body, 0, .76, 0);
    head.add([...lump(0, 0, 0, .46, .44, .44, c, 'stone')]);
    eye(head, -.1, .02, .222, .13, .12); eye(head, .1, .02, .222, .13, -.12);
    head.add([[-.11, .115, .235, .17, .045, .03, DARK, 'plain', 0, 0, -.35], [.11, .115, .235, .17, .045, .03, DARK, 'plain', 0, 0, .35], [0, -.12, .23, .14, .035, .02, DARK]]);
    const crown = R.joint(head, 0, .25, 0);
    crown.add([[0, 0, 0, .32, .09, .32, GOLD, 'metal']]);
    for (const [x, z] of [[-.13, .13], [.13, .13], [-.13, -.13], [.13, -.13]]) crown.add([[x, .11, z, .07, .16, .07, GOLD, 'metal']]);
    crown.glow([[0, .01, .17, .08, .06, .012, '#ff3a5a'], [0, .14, 0, .1, .14, .1, '#ffe86a', 'plain', 0, .785]]);
    const spear = R.joint(body, .28, .42, .02);
    spear.add([[0, 0, .02, .1, .1, .12, dim, 'stone'], [.02, .18, .06, .05, 1.1, .05, '#8a5a2b', 'wood'], [.02, .79, .06, .13, .13, .05, '#c8ccd8', 'metal', 0, 0, .785], [.02, .9, .06, .06, .1, .04, '#c8ccd8', 'metal'], [.09, .6, .06, .14, .11, .02, '#e8283a', 'cloth']]);
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .14, .02, 0); l.add([[0, -.13, 0, .11, .2, .11, dim, 'stone'], [0, -.24, .06, .16, .09, .26, DARK, 'metal']]); return l; });
    let marched = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) marched ??= t;
      const queen = marched != null && t - marched > 14, a = m.moving, g = m.gait * 2.8;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .9 * a; });
      body.position.y = .28 + abs(cos(g)) * .05 * a - (1 - abs(cos(g))) * .03 * a; body.rotation.set(swing(m, .08 * a, -.24, .35), 0, sin(g) * .1 * a);
      body.scale.setScalar(queen ? 1.3 + sin(t * 3) * .02 : 1);
      spear.rotation.set(swing(m, .12 + sin(g) * .14 * a, -.55, 1.5), 0, swing(m, -.1, .2, 0)); spear.position.z = .02 + swing(m, 0, -.2, .35);
      head.rotation.set(sin(t * 2 + m.id) * .04, sin(t * .8 + m.id) * .2 * (1 - a), 0);
      crown.visible = queen; crown.position.y = .25 + abs(sin(t * 2.4)) * .03;
    };
  }, {
    every: 2,
    act(m, ctx) {
      const d = data(m); d.age = (d.age ?? 0) + 2;
      if (d.age === 14) { ctx.heal(m, m.max); ctx.emit(m.x, m.y + 1.4, m.z, ['#ffd23d', '#ffffff'], { n: 36, speed: 4, up: 4 }); [523, 659, 784].forEach((f, k) => ctx.tone(f, f, .25, 'square', .08, k * .12)); }
      else if (d.age > 14 && d.age % 6 === 0) ctx.warn({ x: m.x, z: m.z, r: 1.5, time: 1.9, color: '#ffd23d', dmg: 0 });
      else if (d.age > 14 && d.age % 6 === 2) { for (let k = 0; k < 8; k++) ctx.bolt(m.x + sin(k * PI / 4) * .5, m.y + .9, m.z + cos(k * PI / 4) * .5, k * PI / 4, 4.2, '#ffd23d', 9, .28); ctx.tone(900, 400, .2, 'triangle', .08); }
    }
  });

  // a walking tower that only ever attacks in straight lines
  mob('chess', 'rook', 'Grumpy Keep', { hp: 92, speed: 1.1, reach: 1.6, wind: .8, rest: 1.6, dmg: 14, r: .54, xp: 18, guard: true, colors: ['#d8ccb4', '#564c6c', '#a84450'] }, (R, c) => {
    const dim = shade(c, .72), body = R.joint(R.root, 0, .28, 0);
    body.add([[0, .08, 0, 1.06, .18, 1.06, dim, 'stone'], [0, .68, 0, .78, 1.04, .78, c, 'brick'], [0, .68, 0, .7, 1.02, .7, c, 'brick', 0, .785], [0, 1.27, 0, 1.04, .16, 1.04, dim, 'stone']]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0]]) body.add([[x * .4, 1.46, z * .4, .22, .24, .22, c, 'brick']]);
    for (const s of [-1, 1]) { body.add([[s * .2, .95, .49, .24, .17, .06, DARK], [s * .2, 1.07, .52, .32, .09, .08, dim, 'stone', 0, 0, s * .34]]); body.glow([[s * .18, .93, .53, .1, .09, .012, '#ffb02e']]); }
    body.add([[0, .46, .49, .5, .46, .05, DARK]]);
    const gate = R.joint(body, 0, .64, .53);
    for (let k = -2; k <= 2; k++) gate.add([[k * .1, -.08, 0, .04, .3, .04, IRON, 'metal'], [k * .1, -.25, 0, .05, .07, .045, '#c8ccd8', 'metal', 0, 0, .785]]);
    gate.add([[0, .0, 0, .52, .06, .05, IRON, 'metal'], [0, -.13, 0, .52, .04, .045, IRON, 'metal']]);
    const flag = R.joint(body, 0, 1.36, -.1); flag.add([[0, .32, 0, .05, .66, .05, '#8a5a2b', 'wood'], [.19, .52, 0, .34, .22, .03, '#e8283a', 'cloth'], [.42, .52, 0, .12, .11, .025, '#e8283a', 'cloth'], [.19, .52, .022, .1, .1, .012, GOLD, 'metal', 0, 0, .785]]);
    const feet = [-1, 1].map(s => { const f = R.joint(body, s * .32, 0, .06); f.add([[0, -.13, 0, .24, .18, .24, dim, 'stone'], [0, -.22, .1, .34, .12, .46, c, 'stone']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind));
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = clamp(sin(p)) * .2 * a; f.position.z = .06 + cos(p) * .16 * a; });
      body.position.y = .28 + abs(cos(g)) * .06 * a + swing(m, 0, .34, -.04); body.rotation.set(swing(m, 0, -.2, .3), sin(t * .6 + m.id) * .08 * (1 - a), sin(g) * .09 * a);
      body.scale.y = swing(m, 1 + sin(t * 1.7 + m.id) * .008, 1.08, .86);
      gate.position.y = .64 + swing(m, clamp(sin(t * .9 + m.id) * 3 - 2) * .08, .26, -.1); flag.rotation.y = sin(t * 4 + m.id) * .2; flag.rotation.z = -w * .15;
    };
  }, {
    every: 1.2,
    act(m, ctx) {
      const k = step(m, 5);
      if (k === 1) {
        for (const [x, z, dir] of [[m.x, m.z - 6, 0], [m.x - 6, m.z, PI / 2]]) ctx.warn({ x, z, dir, len: 12, width: 1.3, time: 1.3, color: '#ffc85a', dmg: 12, knock: 10 });
        ctx.tone(120, 90, .5, 'square', .1);
      }
    }
  });

  // only ever goes diagonally, very fast, looking pleased with itself
  mob('chess', 'bishop', 'Sidelong Bishop', { hp: 40, speed: 1.7, reach: 1.6, wind: .55, rest: 1.4, dmg: 11, r: .34, xp: 14, colors: ['#e4dcc8', '#4c4468', '#9a3a58'] }, (R, c) => {
    const dim = shade(c, .72), body = R.joint(R.root, 0, .14, 0);
    body.add([...disc(0, .08, 0, .34, .14, c, 'stone'), ...disc(0, .2, 0, .27, .1, dim, 'stone')]);
    for (let k = 0; k < 4; k++) body.add([[0, .35 + k * .19, 0, .36 - k * .055, .2, .36 - k * .055, c, 'stone', 0, k * .4]]);
    body.add([...disc(0, 1.08, 0, .26, .09, GOLD, 'metal')]);
    const head = R.joint(body, 0, 1.34, 0);
    head.add([...lump(0, 0, 0, .4, .42, .38, c, 'stone'), [0, .24, 0, .29, .18, .27, c, 'stone'], [0, .38, 0, .18, .14, .17, c, 'stone'], [0, .5, 0, .1, .1, .1, GOLD, 'metal', 0, .785]]);
    head.glow([[.02, .2, .165, .065, .34, .03, '#ffd86a', 'plain', 0, 0, -.6]]);
    for (const s of [-1, 1]) { head.glow([[s * .09, -.02, .195, .11, .08, .012, WHITE]]); head.add([[s * .09 + .025, -.035, .208, .05, .05, .012, DARK], [s * .09, .018, .212, .14, .045, .02, dim]]); }
    head.add([[.02, -.12, .2, .13, .03, .02, DARK, 'plain', 0, 0, .28]]);
    const staff = R.joint(body, .34, .7, .06);
    staff.add([[0, .1, 0, .06, 1.3, .06, GOLD, 'metal'], [-.08, .78, 0, .2, .06, .06, GOLD, 'metal'], [-.17, .69, 0, .06, .18, .06, GOLD, 'metal'], [-.12, .6, 0, .1, .06, .06, GOLD, 'metal'], [0, -.04, .02, .11, .11, .1, dim, 'stone']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind));
      body.position.y = .16 + sin(t * 2 + m.id) * .06; body.rotation.set(swing(m, a * .12, -.2, .35), 0, swing(m, sin(t * 1.3 + m.id) * .06 + a * .18, -.3, .22));
      head.rotation.set(swing(m, -.06, -.3, .25), sin(t * .9 + m.id) * .4 * (1 - w), sin(t * 1.3 + m.id + 1) * .08);
      staff.rotation.set(swing(m, .05, -1.5, 1.45), 0, swing(m, -.12, -.6, .5)); staff.position.y = .7 + sin(t * 2 + m.id + 1) * .04;
    };
  }, {
    every: 1.1,
    act(m, ctx, p) {
      const d = data(m), k = step(m, 5);
      if (k === 0) {
        const dir = Math.round((aim(m, p) - PI / 4) / (PI / 2)) * (PI / 2) + PI / 4;
        let len = 0;
        while (len < 7 && free(ctx, m.x + sin(dir) * (len + .7), m.z + cos(dir) * (len + .7))) len += .7;
        d.to = len > 1.4 ? [m.x + sin(dir) * len, m.z + cos(dir) * len] : null;
        if (d.to) { ctx.warn({ x: m.x, z: m.z, dir, len, width: 1.1, time: 1, color: '#c8a0ff', dmg: 12, knock: 11 }); ctx.tone(300, 700, .6, 'triangle', .07); }
      } else if (k === 1 && d.to) {
        const [x, z] = d.to; d.to = null;
        for (let n = 0; n <= 6; n++) ctx.emit(mix(m.x, x, n / 6), m.y + .8, mix(m.z, z, n / 6), ['#c8a0ff', '#ffffff'], { n: 4, speed: 1 });
        m.x = x; m.z = z; ctx.tone(900, 300, .15, 'square', .08);
      }
    }
  });

  // the king's own die: it rolls, and it comes up six suspiciously often
  mob('chess', 'die', 'Loaded Die', { hp: 46, speed: 2, reach: 1.5, wind: .6, rest: 1.5, dmg: 9, r: .44, xp: 13, colors: ['#f4ecd8', '#e85a5a', '#5a4a8a'] }, (R, c) => {
    const pip = c === '#f4ecd8' ? '#2a2038' : CREAM, cube = R.joint(R.root, 0, .72, 0), s = .41;
    cube.add([[0, 0, 0, .8, .8, .8, c, 'bone']]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) cube.add([[x * .2, s, z * .2, .13, .03, .13, pip]]);
    for (const k of [-1, 0, 1]) cube.add([[-s, k * .2, k * .2, .03, .13, .13, pip]]);
    for (const [y, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cube.add([[s, y * .2, z * .2, .03, .13, .13, pip]]);
    for (const x of [-1, 1]) for (const y of [-1, 0, 1]) cube.add([[x * .2, y * .23, -s, .13, .13, .03, pip]]);
    eye(cube, -.19, .13, s, .22, .14, DARK); eye(cube, .19, .13, s, .22, -.14, DARK);
    cube.add([[-.2, .29, s + .02, .22, .06, .03, DARK, 'plain', 0, 0, .25], [.2, .29, s + .02, .22, .06, .03, DARK, 'plain', 0, 0, -.25], [0, -.19, s, .44, .14, .03, '#5a0c24'], [-.19, -.11, s, .09, .06, .03, '#5a0c24'], [.19, -.11, s, .09, .06, .03, '#5a0c24'], [-.09, -.145, s + .022, .09, .065, .012, WHITE], [.09, -.145, s + .022, .09, .065, .012, WHITE]]);
    const legs = [-1, 1].map(x => { const l = R.joint(R.root, x * .2, .36, 0); l.add([[0, -.13, 0, .08, .24, .08, DARK], [0, -.3, .06, .2, .11, .3, '#c8485a', 'cloth'], [0, -.32, .2, .08, .06, .08, GOLD, 'metal']]); return l; });
    const arms = [-1, 1].map(x => { const a = R.joint(cube, x * .42, -.04, .06); a.add([[x * .12, -.06, 0, .24, .06, .06, DARK, 'plain', 0, 0, x * -.5], [x * .25, -.14, 0, .16, .16, .14, WHITE, 'cloth'], [x * .27, -.04, .02, .06, .08, .06, WHITE, 'cloth']]); return a; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .8 * a; l.scale.y = 1 + w * 1.1; l.position.y = .36 * l.scale.y; });   // it stretches up to roll
      cube.position.set(0, .76 + abs(sin(g)) * .09 * a + w * .42, swing(m, 0, -.1, .3));
      cube.rotation.set(m.wind > 0 ? w * TAU * 2 : swing(m, 0, 0, .5), m.wind > 0 ? w * TAU : sin(t * .8 + m.id) * .2 * (1 - a), sin(g) * .13 * a + sin(t * 1.9 + m.id) * .04);
      arms.forEach((arm, k) => { const x = k ? 1 : -1; arm.rotation.z = x * (swing(m, sin(t * 3 + k * PI) * .25, 1.2, -.6)); arm.rotation.x = sin(g + k * PI) * .6 * a; });
    };
  }, {
    every: 1.2,
    act(m, ctx, p) {
      const d = data(m), k = step(m, 5);
      if (k === 0) { ctx.warn({ x: m.x, z: m.z, r: 1.3, time: 1.2, color: '#ffffff', dmg: 0 }); for (let n = 0; n < 5; n++) ctx.tone(500 + n * 90, 450, .05, 'square', .05, n * .12); }
      else if (k === 1) {
        d.roll = (d.roll ?? m.id) + 1;
        const n = [6, 2, 6, 3, 5, 1, 6, 4][d.roll % 8], a = aim(m, p);
        for (let i = 0; i < n; i++) { const dir = a + i * TAU / n; ctx.bolt(m.x + sin(dir) * .6, m.y + .9, m.z + cos(dir) * .6, dir, 4.4, '#fff6dc', 8, .28); }
        ctx.emit(m.x, m.y + 1.7, m.z, ['#ffd23d'], { n: n * 4, speed: 2, up: 2 }); ctx.tone(200 + n * 80, 200 + n * 80, .18, 'square', .09);
      }
    }
  });

  /* =================== the Toybox: things nobody put away =================== */
  // three alphabet blocks in a wobbly stack; it attacks by falling on you
  mob('toybox', 'blocks', 'Blockhead', { hp: 48, speed: 1.7, reach: 2.2, wind: .85, rest: 1.7, dmg: 14, r: .4, xp: 13, colors: ['#e8403a', '#3a78d8', '#3aa85a'] }, (R, c) => {
    const tones = [c === '#3a78d8' ? '#e8b82a' : '#3a78d8', c === '#3aa85a' ? '#e8403a' : '#e8b82a', c];
    const cube = (j, s, col) => { j.add([[0, s / 2, 0, s, s, s, col, 'wood'], [0, s / 2, s / 2, s * .74, s * .74, .02, CREAM, 'wood'], [s / 2, s / 2, 0, .02, s * .74, s * .74, CREAM, 'wood'], [-s / 2, s / 2, 0, .02, s * .74, s * .74, CREAM, 'wood']]); };
    const low = R.joint(R.root, 0, .16, 0), mid = R.joint(low, 0, .66, 0), top = R.joint(mid, 0, .58, 0);
    cube(low, .66, tones[0]); cube(mid, .58, tones[1]); cube(top, .54, tones[2]);
    low.add([[0, .33, .35, .1, .36, .012, tones[0]], [-.1, .2, .35, .2, .08, .012, tones[0]], [.1, .46, .35, .2, .08, .012, tones[0]]]);          // a letter
    mid.add([[-.11, .28, .31, .08, .32, .012, tones[1], 'plain', 0, 0, -.35], [.11, .28, .31, .08, .32, .012, tones[1], 'plain', 0, 0, .35], [0, .24, .31, .16, .07, .012, tones[1]]]);
    eye(top, -.11, .33, .285, .18, .1); eye(top, .11, .33, .285, .18, -.1);
    top.add([[0, .14, .29, .24, .07, .02, DARK], [.05, .1, .295, .1, .06, .012, '#ff6a8a'], [0, .58, 0, .2, .08, .2, '#e8b82a', 'wood'], [0, .66, 0, .05, .1, .05, IRON, 'metal']]);
    const spin = R.joint(top, 0, .74, 0); spin.add([[0, 0, 0, .46, .035, .1, '#e8403a', 'wood'], [0, 0, 0, .1, .034, .46, '#3a78d8', 'wood']]);
    const feet = [-1, 1].map(s => { const f = R.joint(R.root, s * .2, .12, .05); f.add([[0, -.04, .05, .24, .16, .36, '#6a4428', 'wood'], [0, -.04, .24, .2, .12, .04, '#e8b82a', 'wood']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, wob = sin(t * 2.4 + m.id);
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = .12 + clamp(sin(p)) * .16 * a; f.position.z = .05 + cos(p) * .17 * a; });
      low.position.y = .16 + abs(sin(g)) * .06 * a;
      low.rotation.set(swing(m, 0, -.2, .45), 0, sin(g) * .08 * a);
      mid.rotation.set(swing(m, 0, -.28, .65), swing(m, wob * .14, .4, 0), swing(m, sin(g - 1) * .14 * a + wob * .05, .08 * sin(t * 30), 0));
      top.rotation.set(swing(m, sin(g * 2) * .06 * a, -.3, .5), swing(m, sin(t * 1.3 + m.id) * .35, -.6, 0), swing(m, sin(g - 2) * .2 * a - wob * .09, -.1 * sin(t * 30), 0));
      spin.rotation.y = t * (3 + a * 6 + m.wind * 20);
    };
  }, {
    death(m, ctx) {                                  // the blocks land where they like
      for (let k = 0; k < 3; k++) { const a = (m.face ?? 0) + (k - 1) * 2.1; ctx.warn({ x: m.x + sin(a) * 1.7, z: m.z + cos(a) * 1.7, r: .95, time: .7 + k * .14, color: ['#3a78d8', '#e8b82a', '#e8403a'][k], dmg: 8, knock: 9, fx: 'boom' }); }
      ctx.tone(300, 90, .35, 'square', .09);
    }
  });

  // a coil spring walking end over end, with one eye at each end
  mob('toybox', 'spring', 'Stair Spring', { hp: 32, speed: 2.6, reach: 5, wind: .6, rest: 1.4, dmg: 10, r: .44, xp: 11, leaper: true, colors: ['#ff5a8a', '#4ab8ff', '#8ad83a'] }, (R, c) => {
    const n = 9, coils = Array.from({ length: n }, (_, k) => {
      const j = R.joint(R.root), col = tint(c, ['#ffe23a', '#ffffff', '#8a5aff'][k % 3], k % 3 === 1 ? .3 : .45), r = .22;
      j.add([[0, 0, r, r * 2 + .12, .13, .12, col, 'metal'], [0, 0, -r, r * 2 + .12, .13, .12, col, 'metal'], [r, 0, 0, .12, .13, r * 2 - .12, col, 'metal'], [-r, 0, 0, .12, .13, r * 2 - .12, col, 'metal']]);
      return j;
    });
    for (const [j, s] of [[coils[0], 1], [coils[n - 1], -1]]) {       // the far end is upside down, so its eye is mirrored
      eye(j, 0, s * .06, .31, .25, s * .1);
      j.add([[0, s * .21, .33, .3, .06, .04, DARK, 'plain', 0, 0, .2]]);
    }
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), air = m.leap > 0, k0 = m.strike > 0 ? sin(m.strike * PI) : 0;
      const lift0 = clamp(sin(g)) * a * .55, lift1 = clamp(-sin(g)) * a * .55, lean = sin(t * 2.3 + m.id);
      const half = .38 + lean * .03 + (air ? .12 : 0) - w * .1, high = .56 + lean * .06 + a * .08 + (air ? .5 : 0) + k0 * .4;
      coils.forEach((j, k) => {
        const s = k / (n - 1), a1 = s * PI;
        // an arch from one end to the other, which winds down into a tight stack before it springs
        const ax = -cos(a1) * half, ay = .14 + mix(lift0, lift1, s) + sin(a1) * high, turn = Math.atan2(-sin(a1) * half, cos(a1) * high);
        j.position.set(mix(ax, sin(t * 40 + k) * .012, w), mix(ay, .14 + s * .9, w), sin(t * 4 + k * .8) * .03 * (1 - w));
        j.rotation.set(0, 0, mix(turn, k === n - 1 ? -PI : 0, w));
      });
    };
  });

  // a wind-up chimp: its cymbals leave its hands and come back
  mob('toybox', 'chimp', 'Cymbal Chimp', { hp: 44, speed: 2.2, reach: 1.6, wind: .7, rest: 1.4, dmg: 13, r: .36, xp: 13, colors: ['#e8403a', '#3a78d8', '#3aa85a'] }, (R, c) => {
    const fur = '#8a5228', tan = '#e8c090', body = R.joint(R.root, 0, .56, 0);
    body.add([...lump(0, 0, 0, .46, .5, .36, fur, 'fur'), [-.15, .02, .165, .18, .42, .05, c, 'cloth'], [.15, .02, .165, .18, .42, .05, c, 'cloth'], [0, .02, .18, .1, .3, .02, tan, 'fur'], [-.07, .1, .2, .045, .045, .02, GOLD, 'metal'], [-.07, -.04, .2, .045, .045, .02, GOLD, 'metal']]);
    const key = R.joint(body, 0, .02, -.2);
    key.add([[0, 0, -.08, .07, .07, .16, GOLD, 'metal'], [-.13, 0, -.17, .17, .2, .05, GOLD, 'metal'], [.13, 0, -.17, .17, .2, .05, GOLD, 'metal']]);
    const head = R.joint(body, 0, .42, .03);
    head.add([...lump(0, .04, 0, .46, .4, .38, fur, 'fur'), [0, .0, .175, .38, .3, .05, tan], [0, -.08, .23, .3, .18, .08, tan], [-.27, .06, 0, .1, .18, .1, tan], [.27, .06, 0, .1, .18, .1, tan], [0, -.09, .275, .22, .08, .012, '#5a0c24'], [-.05, -.065, .285, .08, .035, .01, WHITE], [.05, -.065, .285, .08, .035, .01, WHITE], [0, .3, 0, .22, .16, .22, c, 'cloth'], [.13, .3, .1, .03, .17, .03, GOLD, 'metal', 0, 0, .3]]);
    eye(head, -.095, .075, .21, .15, .14, DARK, '#fff6c8'); eye(head, .095, .075, .21, .15, -.14, DARK, '#fff6c8');
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .26, .18, 0);
      a.add([[s * .04, -.03, .14, .12, .12, .32, fur, 'fur'], [s * .04, -.03, .34, .13, .13, .12, tan]]);
      a.add([[-s * .02, 0, .38, .04, .46, .46, GOLD, 'metal'], [-s * .02, 0, .38, .036, .45, .45, GOLD, 'metal', .785], [-s * .055, 0, .38, .03, .18, .18, '#ffe08a', 'metal', .785], [s * .015, 0, .38, .05, .08, .08, c, 'cloth']]);
      return a;
    });
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .13, -.2, 0); l.add([[0, -.13, 0, .13, .22, .13, fur, 'fur'], [0, -.29, .07, .19, .11, .3, tan]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.8, jerk = Math.floor(t * 7 + m.id) / 7;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .65 * a; });
      body.position.set(0, .56 + abs(cos(g)) * .05 * a - (1 - abs(cos(g))) * .03 * a, 0); body.rotation.set(swing(m, 0, -.22, .28), 0, sin(g) * .14 * a);
      const clap = clamp(sin(t * 5 + m.id));
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, -.1, -.5, 0), s * swing(m, .12 + clap * .35, 1.5, -.3), 0); });
      key.rotation.z = jerk * 5 + ease(clamp(m.wind)) * 14;
      head.rotation.set(swing(m, sin(jerk * 9) * .08, -.35, .3), sin(jerk * 2.1) * .3 * (1 - a), sin(jerk * 3.3) * .12);
    };
  }, {
    every: 1.2,
    act(m, ctx, p) {
      const d = data(m), k = step(m, 5);
      if (k === 0) { d.a = aim(m, p); ctx.warn({ x: m.x, z: m.z, dir: d.a, len: 6, width: .8, time: 1.15, color: '#ffd23d', dmg: 0 }); ctx.tone(700, 1100, .4, 'triangle', .06); }
      else if (k === 1 && d.a != null) { d.from = [m.x, m.z]; ctx.bolt(m.x + sin(d.a) * .5, m.y + .7, m.z + cos(d.a) * .5, d.a, 5.5, '#ffd23d', 9, .42); ctx.tone(1800, 900, .25, 'square', .07); }
      else if (k === 2 && d.from) {                  // and here it comes again
        const x = d.from[0] + sin(d.a) * 6.6, z = d.from[1] + cos(d.a) * 6.6;
        d.from = null;
        if (free(ctx, x, z)) { ctx.bolt(x, m.y + .7, z, d.a + PI, 5.5, '#ffd23d', 9, .42); ctx.tone(900, 1800, .25, 'square', .07); }
      }
    }
  });

  // a humming top that will not stop, and leans about on its point
  mob('toybox', 'top', 'Humming Top', { hp: 26, speed: 3.2, reach: 1.7, wind: .7, rest: 1.5, dmg: 10, r: .36, xp: 10, spin: true, weave: true, colors: ['#d848c0', '#ff7a2a', '#2ab8a8'] }, (R, c) => {
    const lean = R.joint(R.root), spin = R.joint(lean, 0, .06, 0);
    spin.add([[0, .06, 0, .09, .16, .09, IRON, 'metal'], [0, .2, 0, .24, .14, .24, c, 'wood'], [0, .34, 0, .48, .14, .48, '#ffd23d', 'wood'], ...disc(0, .52, 0, .42, .2, c, 'wood'), ...disc(0, .68, 0, .43, .12, WHITE, 'wood'), ...disc(0, .8, 0, .34, .12, '#3a78d8', 'wood'), [0, .92, 0, .2, .14, .2, c, 'wood'], [0, 1.08, 0, .08, .24, .08, '#c8a060', 'wood'], [0, 1.22, 0, .18, .12, .18, '#e8403a', 'wood']]);
    const face = R.joint(lean, 0, .62, .46);
    face.add([[0, -.02, -.04, .52, .3, .06, CREAM, 'wood'], [0, -.1, .0, .2, .05, .02, DARK]]);
    eye(face, -.12, .04, .0, .15, .1); eye(face, .12, .04, .0, .15, -.1);
    return (m, t) => {
      const w = clamp(m.wind), a = m.moving, speed = t * 9 + ease(w) * 30 + (m.strike > 0 ? (1 - m.strike) * 26 : 0);
      const wob = .1 + (1 - a) * .08 + w * .16;
      lean.rotation.set(cos(t * 3.1 + m.id) * wob + a * .2, 0, sin(t * 3.1 + m.id) * wob);
      spin.rotation.y = speed; spin.position.y = .06 + swing(m, 0, .16, 0);
      const flare = 1 + (m.strike > 0 ? sin(m.strike * PI) * .5 : 0);
      spin.scale.set(flare, 1 - (flare - 1) * .5, flare);
      face.position.set(sin(t * 3.1 + m.id + 1) * .03, .62 + swing(m, 0, .16, 0), .46 * flare); face.rotation.z = sin(t * 6 + m.id) * .12 + sin(t * 40) * .15 * w;
    };
  });

  /* =================== the Library That Bites: stationery with grudges =================== */
  // spilled ink: every place it rests becomes a blot that bursts later
  mob('library', 'ink', 'Spilled Ink', { hp: 30, speed: 2.8, reach: 1.3, wind: .45, rest: 1.2, dmg: 8, r: .36, xp: 10, weave: true, colors: ['#4a3ac8', '#2a7ab8', '#8a2ab0'] }, (R, c) => {
    const ink = shade(c, .5), mid = shade(c, .75), pool = R.joint(R.root);
    pool.add([...disc(0, .025, 0, .4, .04, ink), [.34, .02, .24, .26, .035, .2, ink, 'plain', 0, .6], [-.38, .02, -.16, .22, .035, .24, ink, 'plain', 0, .4], [-.3, .02, .34, .13, .03, .13, ink, 'plain', 0, .2]]);
    const body = R.joint(R.root, 0, .34, 0);
    body.add([...lump(0, .02, 0, .54, .54, .5, ink), ...lump(.03, .34, -.02, .32, .3, .3, mid)]).glow([[-.17, .25, .2, .07, .15, .03, tint(c, WHITE, .45), 'plain', 0, 0, -.55], [-.08, .46, .13, .05, .05, .03, WHITE]]);
    eye(body, -.11, .12, .26, .18, .08, ink); eye(body, .13, .15, .26, .14, -.12, ink);
    body.glow([[0, -.08, .262, .22, .05, .012, WHITE], [-.12, -.05, .262, .05, .05, .012, WHITE], [.12, -.05, .262, .05, .05, .012, WHITE]]);
    const quill = R.joint(body, .05, .46, -.06);
    quill.add([[0, .2, 0, .035, .46, .035, CREAM, 'bone'], [.06, .36, 0, .1, .34, .025, '#f4ecd8', 'fur', 0, 0, -.15], [-.05, .4, 0, .08, .26, .025, c, 'fur', 0, 0, .15], [.05, .56, 0, .07, .14, .02, c, 'fur', 0, 0, -.2], [0, -.02, 0, .08, .08, .08, GOLD, 'metal']]);
    const drops = R.joint(R.root, 0, .5, 0); drops.add([[.5, .1, 0, .1, .13, .1, mid], [-.44, -.12, .2, .08, .1, .08, ink], [-.1, .22, -.52, .09, .11, .09, mid]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, hop = abs(sin(g)) * a, w = ease(clamp(m.wind)), k = m.strike > 0 ? sin(m.strike * PI) : 0, b = sin(t * 3 + m.id);
      body.position.set(0, .34 + hop * .24 - w * .14 + k * .3, swing(m, 0, -.14, .46));
      body.scale.set(1 + b * .06 + w * .32 - hop * .1 - k * .1, 1 - b * .08 - w * .34 + hop * .16 + k * .24, 1 + b * .05 + w * .2);
      body.rotation.set(swing(m, a * .2, -.2, .5), sin(t * .9 + m.id) * .3 * (1 - a), sin(t * 1.7 + m.id) * .07);
      pool.scale.set(1 + w * .5 - hop * .3, 1, 1 + w * .5 - hop * .3); pool.rotation.y = sin(t * .6 + m.id) * .4;
      quill.rotation.set(-a * .4 + swing(m, 0, -.7, .9), 0, sin(t * 2.2 + m.id) * .2 - .15);
      drops.rotation.y = t * (1.6 + w * 7); drops.position.y = .5 + sin(t * 2.7) * .08; drops.scale.setScalar(1 + w * .25 + k * .6);
    };
  }, {
    every: 1.6,
    act(m, ctx) {
      const d = data(m);
      if (d.at && Math.hypot(m.x - d.at[0], m.z - d.at[1]) < 1.2) return;
      d.at = [m.x, m.z];
      ctx.warn({ x: m.x, z: m.z, r: 1.05, time: 1.9, color: '#7a5ae8', dmg: 7, knock: 6 });
      ctx.emit(m.x, m.y + .2, m.z, ['#4a3ac8', '#2a1a6a'], { n: 5, speed: 1.5, up: 1.5 });
    },
    death(m, ctx) {
      ctx.warn({ x: m.x, z: m.z, r: 2.3, time: .9, color: '#7a5ae8', dmg: 9, knock: 10, fx: 'ring' });
      ctx.emit(m.x, m.y + .5, m.z, ['#4a3ac8', '#2a1a6a', '#8a7aff'], { n: 30, speed: 6, up: 4 }); ctx.tone(180, 70, .4, 'sine', .12);
    }
  });

  // the librarian's rubber stamp: OVERDUE, OVERDUE, OVERDUE
  mob('library', 'stamp', 'Overdue Stamp', { hp: 52, speed: 1.8, reach: 5, wind: .7, rest: 2, dmg: 13, r: .44, xp: 14, leaper: true, colors: ['#8a4a24', '#6a2a3a', '#2f4a6a'] }, (R, c) => {
    const brass = '#e0b848', red = '#e8283a', body = R.joint(R.root, 0, .22, 0);
    body.add([[0, 0, 0, .9, .09, .64, red, 'cloth'], [0, .09, 0, .96, .1, .7, '#3a2a2a', 'cloth'], [0, .3, 0, .92, .34, .66, c, 'wood'], [0, .5, 0, .8, .08, .56, shade(c, 1.25), 'wood']]);
    for (let k = 0; k < 6; k++) body.add([[-.3 + k * .12, .2, .336, .08, .09, .02, red]]);
    eye(body, -.19, .36, .335, .2, .12, DARK, '#fff6c8'); eye(body, .19, .36, .335, .2, -.12, DARK, '#fff6c8');
    body.add([[-.2, .49, .355, .27, .065, .05, DARK, 'plain', 0, 0, -.32], [.2, .49, .355, .27, .065, .05, DARK, 'plain', 0, 0, .32]]);
    const handle = R.joint(body, 0, .54, 0);
    handle.add([...disc(0, .04, 0, .2, .1, brass, 'metal'), [0, .24, 0, .17, .34, .17, brass, 'metal'], [0, .24, 0, .16, .33, .16, brass, 'metal', 0, .785], ...disc(0, .44, 0, .17, .07, brass, 'metal'), ...lump(0, .7, 0, .48, .46, .48, c, 'wood'), [0, .94, 0, .16, .06, .16, brass, 'metal']]);
    const feet = [-1, 1].map(s => { const f = R.joint(R.root, s * .33, .2, 0); f.add([[0, 0, 0, .11, .28, .11, brass, 'metal'], [0, -.16, .08, .2, .09, .3, DARK, 'metal']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), air = m.leap > 0, slam = m.strike > .55 ? (m.strike - .55) / .45 : 0;
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = .2 + clamp(sin(p)) * .2 * a + w * .3; f.position.z = cos(p) * .16 * a; f.visible = !air; });
      body.position.set(0, .22 + abs(sin(g)) * .07 * a + w * .42 + (air ? .9 : 0), 0);
      body.rotation.set(air ? -.45 : -w * .35, 0, sin(g) * .14 * a + sin(t * 1.5 + m.id) * .03 + sin(t * 36) * .05 * w);
      body.scale.set(1 + slam * .28, 1 - slam * .34 + sin(t * 2.1 + m.id) * .012, 1 + slam * .28);
      handle.rotation.set(swing(m, sin(g * 2) * .09 * a, -.4, .2), sin(t * .8 + m.id) * .4, swing(m, sin(t * 1.9 + m.id) * .06, 0, 0));
      handle.scale.y = 1 - slam * .3 + w * .12;
    };
  }, {
    every: 1.2,
    act(m, ctx, p) {
      const k = step(m, 6);
      if (k !== 3) return;
      const a = aim(m, p);
      for (let n = 1; n <= 3; n++) {
        const x = m.x + sin(a) * n * 1.7, z = m.z + cos(a) * n * 1.7;
        if (!free(ctx, x, z)) break;
        ctx.warn({ x, z, r: .9, time: .6 + n * .3, color: '#e8283a', dmg: 9, knock: 8, fx: 'ring' }); ctx.tone(160, 60, .14, 'square', .11, .6 + n * .3);
      }
    }
  });

  // a card catalogue on claws, flinging index cards out of its drawers
  mob('library', 'catalogue', 'Card Catalogue', { hp: 68, speed: 1.3, reach: 9, wind: 1, rest: 2.2, dmg: 10, r: .5, xp: 16, ranged: '#fff2c8', colors: ['#9a6a38', '#7a3a34', '#4a6448'] }, (R, c) => {
    const trim = shade(c, .62), brass = '#e0b848', body = R.joint(R.root, 0, .46, 0);
    body.add([[0, .57, -.04, .98, 1.14, .56, c, 'wood'], [0, -.02, -.04, 1.06, .1, .66, trim, 'wood'], [0, 1.18, -.04, 1.1, .09, .68, trim, 'wood']]);
    for (const [x, y] of [[0, .52], [.3, .52], [-.3, .22]]) body.add([[x, y, .25, .26, .24, .03, trim, 'wood'], [x, y, .27, .09, .045, .02, brass, 'metal']]);
    // the two top corner drawers are its eyes, behind little reading glasses
    for (const s of [-1, 1]) { body.glow([[s * .3, .86, .27, .2, .15, .012, '#fff6c8'], [s * .3 - s * .02, .85, .283, .08, .1, .012, DARK]]); body.add([[s * .3, .96, .3, .32, .05, .04, brass, 'metal'], [s * .3, .76, .3, .32, .05, .04, brass, 'metal'], [s * .445, .86, .3, .05, .2, .04, brass, 'metal'], [s * .155, .86, .3, .05, .2, .04, brass, 'metal']]); }
    const drawers = [[0, .82], [-.3, .52], [.3, .22], [0, .22]].map(([x, y]) => {
      const d = R.joint(body, x, y, .27);
      d.add([[0, 0, .02, .26, .24, .05, shade(c, 1.28), 'wood'], [0, -.04, .055, .09, .045, .03, brass, 'metal'], [0, .055, .05, .13, .07, .012, CREAM], [0, -.03, -.12, .22, .17, .25, trim, 'wood'], [-.03, .12, -.1, .18, .1, .02, WHITE]]);
      return d;
    });
    const lamp = R.joint(body, .24, 1.22, -.04);
    lamp.add([[0, .03, 0, .2, .05, .16, brass, 'metal'], [0, .15, -.02, .04, .22, .04, brass, 'metal']]).glow([[0, .28, .03, .36, .12, .18, '#5ae08a'], [0, .215, .05, .28, .025, .12, '#fff2b0']]);
    const cards = R.joint(body, -.2, 1.34, 0);
    cards.add([[0, 0, 0, .24, .02, .17, WHITE, 'cloth', 0, .3], [.04, .03, .01, .24, .02, .17, '#f4ecd8', 'cloth', 0, -.2], [-.03, .06, 0, .24, .02, .17, '#fff2c8', 'cloth', 0, .1]]);
    const legs = [[-.42, .18], [.42, .18], [-.42, -.24], [.42, -.24]].map(([x, z]) => { const l = R.joint(body, x, -.06, z), s = sign(x); l.add([[s * .05, -.13, 0, .13, .22, .13, trim, 'wood', 0, 0, s * .35], [s * .09, -.3, .02, .09, .2, .09, brass, 'metal'], [s * .09, -.38, .07, .18, .07, .2, brass, 'metal']]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { const p = g + [0, PI, PI, 0][k]; l.position.y = -.06 + clamp(sin(p)) * .14 * a; l.rotation.x = cos(p) * .35 * a; });
      body.position.y = .46 + abs(sin(g)) * .04 * a - w * .08; body.rotation.set(swing(m, 0, -.16, .2), sin(t * .7 + m.id) * .12 * (1 - a), sin(g) * .06 * a + sin(t * 34) * .025 * w);
      drawers.forEach((d, k) => { const peek = clamp(sin(t * 1.7 + k * 2.3 + m.id) * 3 - 2); d.position.z = .27 + swing(m, peek * .16, .24 + sin(t * 30 + k * 2) * .02, k ? .06 : .46); });
      lamp.rotation.z = sin(t * 2.2 + m.id) * .07 - a * sin(g) * .2;
      cards.position.y = 1.34 + abs(sin(t * 3 + m.id)) * .03 + w * .34 + (m.strike > 0 ? (1 - m.strike) * .5 : 0); cards.rotation.y = w * 8 + sin(t * .8) * .3;
    };
  });

  return C;
}
