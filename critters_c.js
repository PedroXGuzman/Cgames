// The extra creatures of the first nine places. Each one is a single odd idea that could only live there.
export function createCrittersC(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, sign = Math.sign, max = Math.max, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  // the wobble that rings out after a blow lands: follow-through for anything loose or soft
  const jig = m => m.strike > 0 && m.strike < .75 ? sin((.75 - m.strike) * 19) * m.strike : 0;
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
  // a round plate standing up, facing +z
  const face = (x, y, z, r, d, c, kind = 'plain') => [[x, y, z, r * 2, r * 1.15, d, c, kind], [x, y, z, r * 1.15, r * 2, d * .97, c, kind], [x, y, z, r * 1.65, r * 1.65, d * .94, c, kind]];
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
    const wool = '#fbf8ff', under = '#b4a8d8', face = '#46305c', horn = '#ffbe3a', body = R.joint(R.root, 0, .66, 0);
    body.glow([[0, .08, -.08, .96, .46, .68, '#e6def8', 'fur'], [0, .06, -.08, .7, .72, .66, '#f4f0ff', 'fur'], [0, .03, -.08, .68, .48, .94, '#d8ceee', 'fur'], [0, .2, -.08, .78, .42, .8, '#fcfaff', 'fur']]);
    body.add([[0, -.27, -.08, .72, .16, .72, under], [0, .43, -.12, .46, .06, .48, c, 'cloth'], [-.485, .2, -.12, .06, .34, .44, c, 'cloth'], [.485, .2, -.12, .06, .34, .44, c, 'cloth']]);
    // curls that catch the moonlight, so it reads as a little cloud
    body.glow([...[[-.3, .33, .2, .24], [.3, .36, .1, .26], [-.32, .34, -.4, .25], [.28, .32, -.44, .23], [0, .4, .24, .2], [-.46, -.02, .22, .17], [.46, -.04, -.4, .17], [.02, .2, -.57, .22]].map(([x, y, z, s], k) => [x, y, z, s, s * .8, s, k % 2 ? '#e8e0fa' : '#fdfaff', 'fur', .4, .7 + k]),
      [-.52, .2, -.12, .012, .2, .07, WHITE], [.52, .2, -.12, .012, .2, .07, WHITE]]);
    const head = R.joint(body, 0, .2, .5);
    head.add([[0, -.02, .1, .42, .42, .32, face, 'fur'], [0, -.16, .28, .3, .18, .12, '#e8b0c8'], [0, -.12, .345, .12, .055, .02, '#c8386a'], [-.06, -.2, .345, .03, .05, .014, face], [.06, -.2, .345, .03, .05, .014, face]]);
    for (const s of [-1, 1]) head.add([[s * .25, .2, .05, .18, .14, .16, horn, 'bone'], [s * .37, .09, .03, .14, .2, .16, horn, 'bone'], [s * .36, -.08, .09, .13, .14, .17, shade(horn, .8), 'bone'], [s * .28, -.08, .19, .11, .11, .12, horn, 'bone']]);
    head.glow([[0, .25, .08, .3, .16, .26, WHITE, 'fur'], [-.05, .37, .05, .17, .12, .17, '#ece6fc', 'fur', 0, .6]]);
    for (const s of [-1, 1]) { head.glow([[s * .1, .02, .266, .16, .15, .012, WHITE], [s * .115, .045, .28, .03, .03, .008, WHITE]]); head.add([[s * .095, -.005, .274, .08, .085, .012, DARK], [s * .1, .085, .28, .18, .055, .026, '#8a6aa8']]); }
    const ears = R.joint(head, 0, .06, -.02);
    for (const s of [-1, 1]) ears.add([[s * .36, -.02, 0, .3, .1, .14, face, 'fur', 0, 0, s * -.35], [s * .38, -.01, .06, .19, .055, .02, '#ff9ab8', 'plain', 0, 0, s * -.35]]);
    const tail = R.joint(body, 0, .12, -.6); tail.glow([[0, 0, -.06, .24, .22, .2, WHITE, 'fur', .5, .7]]);
    const legs = [[-.24, .26], [.24, .26], [-.24, -.34], [.24, -.34]].map(([x, z]) => { const h = R.joint(body, x, -.24, z); h.add([[0, -.15, 0, .13, .28, .13, face, 'fur'], [0, -.34, .03, .18, .12, .2, DARK, 'bone'], [0, -.02, 0, .2, .1, .2, wool]]); return h; });
    // tally marks over its head
    const marks = [0, 1, 2, 3].map(k => { const j = R.joint(body, -.27 + k * .18, .98, .1); j.glow([[0, 0, 0, .085, .32, .07, '#fff070', 'plain', 0, 0, -.14]]); return j; });
    let born = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) born ??= t;
      const a = m.moving, g = m.gait * 2.3, air = m.leap > 0, w = ease(clamp(m.wind)), count = born == null ? 1 : Math.min(4, 1 + Math.floor((t - born) / 6));
      const hop = abs(cos(g)) * a, land = (1 - abs(cos(g))) ** 3 * a, boing = jig(m), paw = w * max(0, sin(t * 19));
      legs.forEach((l, k) => { l.rotation.x = air ? (k < 2 ? -1.25 : 1.15) : sin(g + [0, .35, PI, PI + .35][k]) * .75 * a + (k < 2 ? -w * .35 - (k ? paw * .9 : 0) : w * .55); });
      body.position.set(0, .66 + hop * .2 + sin(t * 1.6 + m.id) * .015 - w * .14 + (air ? .1 : 0), swing(m, 0, -.16, .24));
      body.rotation.set(air ? -.34 : swing(m, sin(g * 2) * .08 * a, .2, -.12), 0, sin(g) * .07 * a + sin(t * 30) * .03 * w);
      body.scale.set(1 + land * .13 + boing * .1, 1 - land * .15 - boing * .12 + sin(t * 1.6 + m.id) * .02, 1 + (air ? .14 : land * .08));
      head.position.y = .2 - w * .1;
      head.rotation.set(swing(m, sin(t * 1.6 + m.id) * .1 + sin(g - .8) * .14 * a, .55, -.3), sin(t * .6 + m.id) * .34 * (1 - a) * (1 - w), sin(t * .9 + m.id) * .09 * (1 - w));
      ears.rotation.set(air ? -.7 : -w * .4, 0, sin(g * 2 - 1.4) * .22 * a + sin(t * 2.3 + m.id) * .07 + boing * .4);
      tail.rotation.set(0, sin(t * (7 + w * 14) + m.id) * .5, 0); tail.position.y = .12 + sin(g * 2 - 2) * .05 * a;
      marks.forEach((j, k) => { j.visible = k < count; j.position.y = .98 + sin(t * 2.2 - k * .7) * .05 + (air ? .2 : 0); });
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
    const pale = '#ffffff', dream = '#d8e4ff', cloth = tint(c, WHITE, .2), hips = R.joint(R.root, 0, .72, 0);
    c = cloth;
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
    head.add([...shut(-.09, .17, .172, .13), ...shut(.09, .17, .172, .13), [0, .33, -.02, .4, .09, .38, pale, 'fur'], [-.03, .43, -.04, .3, .14, .28, c, 'cloth', 0, 0, .2]]);
    const cap = R.joint(head, -.06, .46, -.05);
    cap.add([[-.12, .04, -.01, .24, .14, .2, c, 'cloth', 0, 0, .7], [-.27, -.03, -.02, .18, .15, .15, c, 'cloth', 0, 0, 1.3], [-.33, -.17, -.02, .11, .17, .11, pale, 'cloth'], [-.34, -.31, -.02, .11, .17, .11, c, 'cloth']]).glow([[-.35, -.45, -.02, .17, .17, .17, '#fff6a8', 'fur', .6, .7]]);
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
      head.rotation.set(swing(m, .12 + sin(t * 1.4 + m.id) * .12, -.3, .2), 0, sin(t * .8 + m.id) * .34 + jig(m) * .4);
      cap.rotation.set(-a * .3 + swing(m, 0, .5, -.7), 0, -head.rotation.z * .7 + sin(t * 2.3 + m.id - 1) * .16 + sin(g * 2 - 1.2) * .24 * a - jig(m));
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
    const rim = tint(c, WHITE, .4), deep = shade(c, .82), ink = '#2a3a7a', skin = R.joint(R.root, 0, 1.1, 0);
    // soap-bright slices, banded like a real bubble, unlit so it never dulls
    for (const [y, h, w, col] of [[-.49, .09, .44, deep], [-.39, .13, .72, c], [-.24, .18, .92, tint(c, '#ff9ae0', .45)], [-.04, .23, 1.02, rim], [.17, .2, .94, tint(c, '#a0ffd8', .5)], [.33, .14, .76, tint(c, WHITE, .66)], [.45, .11, .5, tint(c, WHITE, .86)]])
      skin.glow([[0, y, 0, w, h, w * .66, col], [0, y, 0, w * .66, h * .98, w, col], [0, y, 0, w * .86, h * .99, w * .86, col]]);
    skin.glow([[-.3, .26, .43, .1, .2, .05, WHITE, 'plain', 0, 0, -.55], [-.14, .42, .37, .12, .08, .05, WHITE], [.2, .53, -.06, .2, .02, .12, WHITE], [.38, -.2, .4, .07, .13, .04, WHITE, 'plain', 0, 0, -.6]]);
    const face = R.joint(skin, 0, .02, .52); face.rotation.x = -.22;
    face.add([...shut(-.21, .13, .01, .23, ink), ...shut(.21, .13, .01, .23, ink), [-.22, .25, .01, .16, .035, .02, ink, 'plain', 0, 0, .2], [.22, .25, .01, .16, .035, .02, ink, 'plain', 0, 0, -.2]]);
    face.glow([[-.34, -.02, 0, .13, .07, .01, '#ff5aa0'], [.34, -.02, 0, .13, .07, .01, '#ff5aa0']]);
    const mouth = R.joint(face, 0, -.14, .02); mouth.add([[0, 0, 0, .19, .2, .02, ink], [0, -.045, .012, .11, .09, .012, '#ff5a90'], [0, .075, .014, .1, .035, .012, WHITE]]);
    const nose = R.joint(face, .06, .01, .05);                  // the sleeper's nose bubble
    nose.glow([[.07, -.02, .05, .13, .13, .13, '#f4fcff', 'plain', .6, .7], [.07, -.02, .05, .16, .09, .09, '#dff4ff'], [.04, .02, .13, .035, .04, .02, WHITE]]);
    const tail = R.joint(skin, 0, -.56, 0);
    tail.glow([[0, -.05, 0, .18, .12, .18, rim], [0, -.18, .02, .11, .14, .11, c], [0, -.32, .04, .06, .1, .06, rim]]);
    const zeds = R.joint(skin, .46, .62, 0);
    for (const [x, y, s] of [[0, 0, 1], [.2, .34, .68]]) zeds.glow([[x, y + .14 * s, 0, .3 * s, .07 * s, .05, '#fff6a8'], [x, y, 0, .07 * s, .36 * s, .05, '#fff6a8', 'plain', 0, 0, -.8], [x, y - .14 * s, 0, .3 * s, .07 * s, .05, '#fff6a8']]);
    const dreams = R.joint(skin, 0, -.05, 0);                    // little dream stars circling it
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3, x = sin(a) * .72, z = cos(a) * .72, col = ['#fff070', '#ff8ad0', '#8affd8'][k]; dreams.glow([[x, k * .1 - .1, z, .16, .05, .05, col, 'plain', 0, a], [x, k * .1 - .1, z, .05, .16, .05, col]]); }
    let born = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) born ??= t;
      const breath = sin(t * 2.1 + m.id), w = clamp(m.wind), grow = born == null ? 1 : 1 + Math.min(.45, (t - born) * .03);
      const shake = sin(t * 46) * .06 * w, boing = jig(m), hop = sin(m.gait * 2) * m.moving;
      skin.scale.set(grow * (1 + breath * .06 + w * .22 + shake + boing * .22 - hop * .07), grow * (1 - breath * .05 + w * .12 - shake - boing * .24 + hop * .1), grow * (1 + breath * .04 + w * .1));
      skin.position.set(sin(t * 1.1 + m.id) * .05, 1.12 + (grow - 1) * .6 + sin(t * 1.3 + m.id) * .09 + hop * .1 + swing(m, 0, .2, -.2), swing(m, 0, -.22, .44));
      skin.rotation.set(swing(m, m.moving * .12, -.34, .08), sin(t * .7 + m.id) * .22 * (1 - w), sin(t * 1.7 + m.id) * .09);
      mouth.scale.setScalar(swing(m, .55 + breath * .35, 1.8, .7));
      nose.visible = w < .15 && m.strike <= 0; nose.scale.setScalar(.4 + (breath + 1) * .34);
      tail.rotation.set(m.moving * .5 + swing(m, 0, -.4, .9), 0, sin(t * 3 + m.id) * .3);
      zeds.position.y = .62 + ((t * .45 + m.id) % 1) * .2; zeds.rotation.z = sin(t * 1.5) * .25; zeds.scale.setScalar(.8 + ((t * .45 + m.id) % 1) * .35);
      dreams.rotation.y = t * (1.1 + w * 8); dreams.scale.setScalar((1 + w * .3 + (m.strike > 0 ? m.strike * .5 : 0)) / Math.sqrt(grow));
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
    body.add([...disc(0, .05, 0, .34, .09, '#8a5a14', 'metal')]).glow([...disc(0, .11, 0, .33, .035, '#ffd23d', 'metal'), [-.4, .16, 0, .14, .05, .08, '#ffd23d', 'metal'], [-.45, .27, 0, .05, .2, .08, '#ffd23d', 'metal'], [-.39, .36, 0, .13, .05, .08, '#ffd23d', 'metal']]);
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
      body.rotation.set(swing(m, .06 * a, -.45, .42), sin(t * 1.4 + m.id) * .2 * (1 - a), sin(g) * .14 * a + sin(t * 2.4 + m.id) * .04 + jig(m) * .35);
      body.scale.set(1 + jig(m) * .14 + w * .1, 1 - jig(m) * .18 - w * .14 + (m.strike > .5 ? .14 : 0), 1 + jig(m) * .14 + w * .1);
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
    const head = R.joint(body, 0, .38, .02); head.scale.setScalar(1.22);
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
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .15, -.2, 0); l.add([[0, -.19, 0, .085, .38, .085, '#ffe0a0', 'wood'], [0, -.12, 0, .075, .09, .075, '#e8283a'], [0, -.44, .07, .2, .15, .34, '#8a4ad8', 'cloth'], [0, -.43, .24, .12, .11, .04, WHITE]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .75 * a; });
      body.position.y = .72 - (1 - abs(cos(g))) * .1 * a + sin(t * 2.6 + m.id) * .02;
      body.rotation.set(swing(m, 0, -.3, .25), 0, sin(g) * .12 * a);
      body.scale.set(1 + w * .3, 1 + w * .22, 1 + w * .25);
      head.rotation.set(swing(m, sin(t * 1.9 + m.id) * .06, -.45, .12), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.3 + m.id) * .1);
      const peep = m.wind > 0 || m.strike > 0 ? 0 : clamp(sin(t * 1.3 + m.id * 2) * 5 - 4);   // a little idle toot
      const long = swing(m, peep * .55, -.08, 1);
      tongue[0].scale.setScalar(mix(.4, 1, clamp(long)));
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
    neck.glow([[0, .08, .02, .3, .08, .3, '#ffe23a', 'plain', .27], [0, .03, .19, .11, .13, .05, '#ffffff', 'plain', 0, 0, .785]]);
    const head = R.joint(neck, 0, .5, .12);
    head.add([...tube(0, 0, .16, .46, .23), [0, 0, .43, .09, .09, .07, knot]]).glow([[-.06, .12, .2, .05, .015, .18, shine]]);
    for (const s of [-1, 1]) { head.add([...tube(s * .12, .27, -.03, .42, .15, -1.45, s * -.28), [s * .075, .09, -.02, .08, .07, .08, knot]]).glow([[s * .15, .35, .05, .03, .2, .02, shine, 'plain', 0, 0, s * -.28]]); eye(head, s * .08, .165, .17, .15, s * -.12); }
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
      tail.rotation.z = sin(t * 13 + m.id) * .5; tail.rotation.x = -a * .3 + jig(m);
      body.position.y += jig(m) * .16; head.rotation.z += jig(m) * .7;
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
    const rim = tint(c, '#fff0a0', .34), tip = tint(c, WHITE, .62), deep = shade(c, .42), wheel = R.joint(R.root, 0, .84, 0);
    ring(10, (x, y, a) => { wheel.add([[x * .53, y * .53, 0, .34, .15, .26, rim, 'metal', 0, 0, -a], [x * .44, y * .44, 0, .29, .06, .28, deep, 'metal', 0, 0, -a]]); wheel.glow([[x * .69, y * .69, 0, .19, .19, .22, rim, 'metal', 0, 0, -a], [x * .8, y * .8, 0, .17, .06, .23, tip, 'metal', 0, 0, -a]]); });
    for (let k = 0; k < 3; k++) wheel.add([[0, 0, -.04 - k * .002, .92, .09, .09, c, 'metal', 0, 0, k * 1.047]]);
    const hub = R.joint(R.root, 0, .84, .08);
    hub.add(face(0, 0, 0, .29, .1, deep, 'metal'));
    hub.glow(face(0, 0, .055, .235, .02, '#fff6c8'));
    const pupil = R.joint(hub, 0, -.01, .085); pupil.add([[0, 0, 0, .2, .23, .02, '#c8281e'], [0, 0, .012, .1, .12, .012, DARK]]); pupil.glow([[-.06, .06, .022, .055, .055, .008, WHITE]]);
    const brow = R.joint(hub, 0, .2, .11); brow.add([[-.11, 0, 0, .25, .1, .07, deep, 'metal', 0, 0, -.34], [.11, 0, 0, .25, .1, .07, deep, 'metal', 0, 0, .34]]);
    const arms = [-1, 1].map(s => { const a = R.joint(hub, s * .22, -.08, .04); a.add([[s * .2, -.06, .02, .42, .085, .085, '#b8c0d8', 'metal', 0, 0, s * -.35], [s * .43, -.15, .04, .15, .16, .1, tip, 'metal'], [s * .5, -.26, .04, .045, .13, .06, tip, 'metal', 0, 0, s * .3], [s * .38, -.26, .04, .045, .13, .06, tip, 'metal', 0, 0, s * -.3]]); return a; });
    const sparks = R.joint(R.root, 0, .08, -.2);
    for (let k = 0; k < 8; k++) sparks.glow([[(k - 3.5) * .09, .04 + (k % 3) * .14, -.1 - (k % 4) * .16, .05, .05, .18 + (k % 2) * .1, k % 2 ? '#ffd23d' : '#fff8d0', 'plain', .4 + (k % 3) * .3, (k - 3.5) * .16]]);
    return (m, t) => {
      const a = m.moving, w = clamp(m.wind), run = m.charging > 0, boing = jig(m), idle = (1 - a) * (1 - w) * (run || m.strike > 0 ? 0 : 1);
      const rock = sin(t * 2.2 + m.id) * idle, hop = abs(sin(m.gait * 5)) * .07 * a;
      wheel.rotation.set(-w * .42 + (run ? .34 : 0) + boing * .3, rock * .16 + boing * .2, run ? -t * 22 : -m.gait * 1.7 - w * w * 18 - rock * .3);
      wheel.position.set(sin(t * 50) * .03 * w + rock * .06, .84 + hop, swing(m, 0, -.26, .2));
      hub.position.set(wheel.position.x, wheel.position.y, wheel.position.z + .1); hub.rotation.set(wheel.rotation.x, sin(t * .9 + m.id) * .25 * idle, sin(t * 2 + m.id) * .05 - rock * .08);
      pupil.position.x = idle * clamp(sin(t * .8 + m.id) * 3, -1, 1) * .06; pupil.scale.setScalar(1 - w * .42 + (m.strike > 0 ? m.strike * .3 : 0));
      brow.position.y = .2 - (run || w > 0 ? .07 : 0); brow.rotation.z = sin(t * 3.14 + m.id) * .06;
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.z = s * (swing(m, sin(t * 4 + k * PI) * .24, 1.25, -.5) + (run ? .8 : 0)); });
      sparks.visible = run || w > .3; sparks.scale.setScalar(run ? 1.4 + sin(t * 41) * .3 : .3 + w * .8 + sin(t * 37) * .15); sparks.rotation.z = sin(t * 23) * .3;
    };
  }, {
    death(m, ctx) {                                  // it spits its teeth into the corners
      for (let k = 0; k < 4; k++) ctx.warn({ x: m.x, z: m.z, dir: PI / 4 + k * PI / 2, len: 3.5, width: .7, time: .8, color: '#ffd27a', dmg: 8, knock: 9 });
      ctx.emit(m.x, m.y + .8, m.z, ['#ffd27a', '#c8a060'], { n: 24, speed: 6, up: 3 }); ctx.tone(1500, 300, .3, 'square', .08);
    }
  });

  // a walking metronome: tick on one side, tock on the other
  mob('clock', 'metronome', 'Tick-Tocker', { hp: 56, speed: 1.4, reach: 1.8, wind: .75, rest: 1.4, dmg: 13, r: .4, xp: 14, colors: ['#8a4a28', '#4a3a6a', '#2f6a5a'] }, (R, c) => {
    const body = R.joint(R.root, 0, .2, 0), trim = shade(c, .55), lacquer = tint(c, '#ff9a5a', .32), brass = '#ffcf4a';
    body.add([[0, .06, 0, .98, .14, .68, trim, 'wood'], [0, .15, 0, .9, .05, .6, brass, 'metal']]);
    for (let k = 0; k < 6; k++) body.add([[0, .28 + k * .22, -.02 * k, .84 - k * .11, .215, .52 - k * .045, k % 2 ? lacquer : tint(c, '#ff9a5a', .18), 'wood']]);
    for (let k = 0; k < 6; k++) body.glow([[-(.42 - k * .055), .28 + k * .22, .265 - k * .042, .035, .23, .03, brass], [.42 - k * .055, .28 + k * .22, .265 - k * .042, .035, .23, .03, brass]]);
    body.add([[0, 1.6, -.1, .28, .13, .28, brass, 'metal'], [0, 1.73, -.1, .12, .16, .12, brass, 'metal', 0, .785]]);
    body.glow([[0, 1.04, .175, .2, .96, .03, '#fff2d0']]);
    for (let k = 0; k < 7; k++) body.add([[0, .68 + k * .12, .2, k % 2 ? .09 : .16, .028, .012, DARK]]);
    eye(body, -.2, .46, .275, .2, .12); eye(body, .2, .46, .275, .2, -.12);
    body.add([[-.21, .6, .29, .26, .06, .03, DARK, 'plain', 0, 0, -.26], [.21, .6, .29, .26, .06, .03, DARK, 'plain', 0, 0, .26], [0, .28, .29, .34, .07, .02, DARK], [-.08, .3, .305, .08, .045, .012, CREAM, 'bone'], [.08, .3, .305, .08, .045, .012, CREAM, 'bone']]);
    const arm = R.joint(body, 0, .46, .34);
    arm.add([[0, .76, 0, .075, 1.5, .05, '#d8dce8', 'metal'], [0, 0, .02, .16, .16, .1, brass, 'metal']]);
    const bob = R.joint(arm, 0, 1.1, .03);
    bob.glow([[0, 0, .02, .34, .34, .13, brass, 'metal', 0, 0, .785], [0, 0, .095, .17, .17, .02, '#fff4b0', 'metal', 0, 0, .785]]);
    bob.add([[0, 0, -.02, .42, .42, .06, trim, 'metal', 0, 0, .785]]);
    const feet = [-1, 1].map(s => { const f = R.joint(body, s * .3, 0, .08); f.add([[0, -.1, 0, .1, .14, .1, brass, 'metal'], [0, -.17, .08, .22, .08, .3, brass, 'metal'], [0, -.17, .26, .09, .07, .09, '#d8dce8', 'metal']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, s = sin(t * 3.4 + m.id), tick = sign(s) * abs(s) ** .55, boing = jig(m);
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = clamp(sin(p)) * .16 * a; f.position.z = .08 + cos(p) * .15 * a; });
      arm.rotation.z = swing(m, tick * .55, -1.35, 1.35) + boing * .35;
      bob.rotation.z = -arm.rotation.z * .5 + sin(t * 7) * .12; bob.scale.setScalar(1 + clamp(m.wind) * .35 + (m.strike > .5 ? .3 : 0)); bob.position.y = 1.1 - clamp(m.wind) * .25 + (m.strike > 0 ? m.strike * .3 : 0);
      body.position.y = .2 + abs(cos(g)) * .06 * a + swing(m, 0, .08, -.04);
      body.scale.set(1 - boing * .08, 1 + boing * .12 + swing(m, 0, .08, -.1), 1 - boing * .08);
      body.rotation.set(swing(m, 0, -.18, .14), 0, swing(m, -tick * .07 + sin(g) * .12 * a, .24, -.26));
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
    const skin = '#fdf6ff', dim = tint(c, WHITE, .62), body = R.joint(R.root, 0, .62, 0);
    body.add([...lump(0, 0, -.04, .9, .9, .84, skin), ...disc(0, -.36, 0, .47, .14, dim), [-.42, .14, .1, .18, .26, .28, skin], [.42, .2, -.14, .18, .24, .26, skin], [0, -.02, -.46, .4, .34, .16, dim]]);
    body.glow([[0, .39, -.06, .6, .13, .5, '#f4ecff'], [0, .39, -.06, .46, .14, .62, '#f4ecff'], [-.3, .34, .3, .14, .12, .14, WHITE], [.36, -.14, .34, .1, .1, .1, WHITE]]);
    eye(body, -.2, .1, .43, .25, .1); eye(body, .2, .1, .43, .25, -.1);
    body.add([[-.2, .28, .46, .34, .085, .06, shade(c, .5), 'plain', 0, 0, -.38], [.2, .28, .46, .34, .085, .06, shade(c, .5), 'plain', 0, 0, .38]]);
    const jaw = R.joint(body, 0, -.14, .42); jaw.add([[0, 0, .03, .38, .11, .06, '#4a0e42'], [-.11, .045, .06, .08, .08, .02, WHITE], [0, .05, .06, .07, .06, .02, WHITE], [.11, .045, .06, .08, .08, .02, WHITE]]);
    const spikes = R.joint(body, 0, .34, -.06), hot = tint(c, WHITE, .12);      // a bristle of Y-shaped antibodies
    for (const [x, z, rz, rx, h] of [[-.3, .08, .6, 0, .3], [.3, .08, -.6, 0, .3], [-.18, -.3, .35, -.6, .32], [.18, -.3, -.35, -.6, .32], [0, .02, 0, -.15, .42]]) {
      const tx = x - sin(rz) * h, ty = .1 + cos(rz) * h, tz = z + sin(rx) * h * .7;
      spikes.add([[(x + tx) / 2, (.1 + ty) / 2, (z + tz) / 2, .075, h, .075, c, 'scale', rx, 0, rz]]);
      spikes.glow([[tx - .07, ty + .05, tz, .06, .17, .06, hot, 'plain', rx, 0, .65], [tx + .07, ty + .05, tz, .06, .17, .06, hot, 'plain', rx, 0, -.65]]);
    }
    const core = R.joint(body, 0, .47, .24);                    // the warden's badge
    core.add([[0, 0, 0, .24, .2, .06, c, 'metal', -.55]]).glow([[0, .025, .035, .1, .1, .02, '#ffd23d', 'metal', -.55, 0, .785]]);
    const arms = [-1, 1].map(s => { const a = R.joint(body, s * .42, -.02, .08); a.add([...lump(s * .16, -.02, .08, .24, .2, .2, dim), ...lump(s * .34, -.04, .22, .38, .34, .36, skin), [s * .34, .05, .42, .26, .07, .04, c, 'scale']]); return a; });
    const feet = [-1, 1].map(s => { const f = R.joint(R.root, s * .3, .13, .08); f.add([...lump(0, 0, .02, .42, .26, .5, dim), [0, -.07, .22, .3, .1, .16, skin]]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, b = sin(t * 2.2 + m.id), w = ease(clamp(m.wind)), boing = jig(m), tread = abs(cos(g)) * a;
      feet.forEach((f, k) => { const p = g + k * PI, up = clamp(sin(p)); f.position.set((k ? .3 : -.3) * (1 + w * .25), .13 + up * .22 * a, .08 + cos(p) * .28 * a); f.scale.set(1 + w * .15, 1 - (1 - up) * .2 * a, 1 + (1 - up) * .18 * a); });
      body.scale.set(1 + b * .04 - tread * .08 + boing * .14 + w * .08, 1 - b * .045 + tread * .1 - boing * .16 + w * .14, 1 + b * .03 + swing(m, 0, -.08, .2));
      body.position.set(0, .62 + tread * .14 + w * .08, swing(m, 0, -.22, .36));
      body.rotation.set(swing(m, a * .1, -.26, .16), sin(t * .8 + m.id) * .16 * (1 - a) * (1 - w), sin(g) * .12 * a + sin(t * 1.6 + m.id) * .04);
      jaw.scale.y = swing(m, 1 + b * .2, 3.4, .6);
      spikes.rotation.set(sin(g * 2 - 1) * .14 * a + sin(t * 1.7) * .05 - boing * .3, 0, sin(t * 2.3 + m.id) * .07 - sin(g - 1) * .12 * a); spikes.scale.setScalar(1 + w * .35 + b * .03);
      core.scale.setScalar(1 + w * .3);
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, sin(g + k * PI) * .55 * a, -.5, .1), s * swing(m, sin(g + k * PI) * .2 * a, .95, -.95), s * swing(m, sin(t * 2.6 + k * 2) * .14, .55, -.1)); arm.scale.setScalar(swing(m, 1 + sin(t * 3.1 + k * PI) * .05, 1.2, 1.32)); });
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
    const skin = tint(c, '#fff0b0', .42), vein = '#8a1c58', deep = shade(c, .62), lip = '#ff5a78', body = R.joint(R.root, 0, 1.0, 0);
    for (const [y, h, w, k] of [[-.4, .12, .5, shade(c, .8)], [-.27, .18, .8, c], [-.06, .26, .96, skin], [.19, .24, .86, skin], [.36, .14, .62, tint(c, WHITE, .5)]]) body.add([[0, y, -.04, w, h, w * .68, k, 'plain'], [0, y, -.04, w * .68, h * .98, w, k, 'plain']]);
    body.add([[-.485, -.02, -.04, .03, .34, .06, vein, 'plain', .4], [.485, .02, -.1, .03, .36, .06, vein, 'plain', -.5], [-.28, .17, .435, .045, .28, .03, vein, 'plain', 0, 0, .55], [.3, .2, .41, .045, .26, .03, vein, 'plain', 0, 0, -.5]]);
    const gas = R.joint(body, 0, 0, -.04);                      // glowing wind inside it
    gas.glow([[-.22, .36, .33, .2, .1, .03, '#fffbe0', 'plain', -.3], [.14, .465, -.2, .26, .02, .14, '#fffbe0'], [-.36, -.14, .36, .16, .16, .05, '#e8ff6a', 'plain', 0, -.6], [.37, -.1, .35, .12, .12, .05, '#e8ff6a', 'plain', 0, .6], [-.16, .44, -.14, .18, .04, .18, '#f0ff8a'], [.2, .44, .06, .11, .04, .11, '#f0ff8a'], [.02, .1, -.53, .2, .2, .04, '#e8ff6a']]);
    const eyes = R.joint(body, 0, .38, .14);
    for (const [s, size] of [[-1, .27], [1, .2]]) { const x = s * .22, y = .2 + (s < 0 ? .05 : 0); eyes.add([[x, y / 2 - .04, -.02, .1, y + .06, .1, skin, 'scale'], [x, y, 0, size + .04, size + .04, .16, skin, 'scale']]); eye(eyes, x, y, .095, size, s * -.12); eyes.add([[x, y + size * .52, .09, size * .9, .055, .1, deep, 'scale', 0, 0, s * -.28]]); }
    const mouth = R.joint(body, 0, -.1, .46);
    mouth.add([[0, 0, .05, .34, .34, .1, deep, 'scale'], [0, 0, .11, .2, .22, .02, '#3a0620']]);
    ring(8, (x, y, a) => mouth.add([[x * .2, y * .2, .11, .17, .12, .15, lip, 'plain', 0, 0, -a]]));
    const puff = R.joint(body, 0, -.1, .66);                    // the burp itself
    for (const [x, y, z, s] of [[0, 0, .1, .15], [-.22, .1, .3, .11], [.2, -.06, .36, .13], [.04, .18, .5, .09], [-.1, -.14, .56, .08], [.26, .2, .66, .06]]) puff.glow([[x, y, z, s, s, s, '#d8ff7a', 'plain', z * 3, z * 5]]);
    const fins = [-1, 1].map(s => { const f = R.joint(body, s * .45, .02, -.08); f.add([[s * .15, 0, 0, .3, .05, .32, deep, 'scale'], [s * .34, -.01, -.03, .18, .035, .24, lip, 'cloth'], [s * .48, -.01, -.08, .12, .03, .1, lip, 'cloth']]); return f; });
    const tubes = R.joint(body, 0, -.42, -.04);
    for (let k = -1; k <= 1; k++) tubes.add([[k * .18, -.13, k ? 0 : -.12, .11, .28, .11, deep, 'scale', 0, 0, k * .28], [k * .25, -.34, k ? .02 : -.12, .08, .2, .08, lip, 'scale', 0, 0, k * -.15], [k * .24, -.46, k ? .02 : -.12, .13, .08, .13, '#e8ff6a', 'scale']]);
    return (m, t) => {
      const b = sin(t * 2.4 + m.id), w = ease(clamp(m.wind)), squirt = m.strike > 0 ? sin(m.strike * PI) : 0, boing = jig(m), swim = sin(m.gait * 2.4) * m.moving;
      body.scale.set(1 + b * .06 + w * .34 - squirt * .24 + boing * .12 - swim * .05, 1 - b * .045 + w * .24 - squirt * .1 - boing * .12 + swim * .09, 1 + b * .05 + w * .14 + squirt * .14);
      body.position.set(sin(t * 40) * .025 * w, 1.0 + sin(t * 1.5 + m.id) * .12 + swim * .08, swing(m, 0, -.18, .26));
      body.rotation.set(swing(m, m.moving * .22, -.26, .12), sin(t * .8 + m.id) * .2 * (1 - m.moving) * (1 - w), sin(t * 1.2 + m.id) * .08 + sin(m.gait * 1.2) * .1 * m.moving);
      gas.scale.setScalar(1 + abs(sin(t * (3 + w * 10))) * .06 + w * .05);
      eyes.rotation.set(sin(t * 2.4 + m.id - 1) * .08 - w * .26 + boing * .5, 0, sin(t * 1.9 + m.id) * .09 - swim * .1); eyes.scale.setScalar(1 + w * .14);
      mouth.scale.set(swing(m, 1 - b * .18, .55, 1.7), swing(m, 1 - b * .18, .55, 1.7), swing(m, 1, 1.9, 1.3));
      puff.visible = m.strike > .3; puff.scale.setScalar(.6 + (1 - m.strike) * 1.6); puff.position.z = .66 + (1 - m.strike) * .7;
      fins.forEach((f, k) => { const s = k ? 1 : -1; f.rotation.z = s * sin(t * (6 + m.moving * 5 + w * 12) + m.id) * .55; f.rotation.y = s * -w * .6; });
      tubes.rotation.set(-body.rotation.x + m.moving * .45 + sin(t * 2 + m.id) * .16 - boing * .6, 0, sin(t * 1.7) * .16);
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
    const wood = '#e0a860', deep = '#7a4a28', hull = R.joint(R.root, 0, .56, 0);
    c = tint(c, '#ffffff', .2);
    hull.add([[0, -.2, -.12, .66, .14, 1.04, deep, 'wood']]);
    for (const s of [-1, 1]) hull.add([[s * .38, .02, -.16, .1, .38, 1.02, c, 'wood', 0, 0, s * -.2], [s * .43, .22, -.16, .12, .07, 1.06, wood, 'wood'], [s * .24, .02, .5, .1, .38, .5, c, 'wood', 0, s * -.68, 0], [s * .27, .22, .5, .12, .07, .54, wood, 'wood', 0, s * -.68]]);
    for (const s of [-1, 1]) hull.glow([[s * .455, .12, -.18, .02, .07, .98, '#fff6dc', 'wood', 0, 0, s * -.2]]);
    hull.add([[0, .02, -.7, .76, .42, .1, c, 'wood'], [0, .08, .72, .11, .56, .12, deep, 'wood'], [0, .14, -.38, .72, .06, .16, wood, 'wood'], [0, -.1, .1, .64, .04, .9, '#4a1030']]);
    for (let k = -2; k <= 2; k++) hull.add([[k * .11, .24, .66 - abs(k) * .13, .065, .14 + (k % 2) * .06, .06, CREAM, 'bone']]);
    for (const [x, y, z] of [[-.46, -.08, -.4], [.45, -.12, .06], [.44, .02, -.52]]) hull.add([[x, y, z, .1, .14, .14, '#c8c0b0', 'stone', .4, .6]]);
    for (const s of [-1, 1]) hull.glow([[s * .355, .08, .42, .05, .27, .27, '#ffe23a', 'plain', 0, s * -.68], [s * .385, .07, .445, .03, .13, .11, DARK, 'plain', 0, s * -.68]]);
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
    const flesh = tint(c, '#ffd0f0', .46);
    const legs = [[-.44, .18], [.44, .18], [-.34, -.2], [.34, -.2]].map(([x, z]) => {
      const j = R.joint(body, x, -.2, z), s = sign(x), f = sign(z), c = flesh;
      j.add([[s * .12, -.12, f * .08, .22, .22, .22, c, 'scale', 0, 0, s * .5], [s * .27, -.27, f * .17, .17, .17, .17, c, 'scale'], [s * .42, -.34, f * .25, .2, .11, .13, c, 'scale', 0, s * f * -.6], [s * .56, -.32, f * .28, .12, .08, .09, tint(c, WHITE, .3), 'scale', 0, 0, s * .6], [s * .16, -.2, f * .11 + .1, .07, .07, .03, '#ffd8e0']]);
      return j;
    });
    const notes = R.joint(body, 0, 1.15, .1);
    for (const [x, y, col] of [[-.55, 0, '#8affea'], [.02, .28, '#ffd23d'], [.56, .06, '#ff8ae8']]) notes.glow([[x, y, 0, .14, .11, .05, col, 'plain', 0, 0, .4], [x + .06, y + .16, 0, .035, .3, .035, col], [x + .12, y + .29, 0, .13, .06, .035, col, 'plain', 0, 0, -.45]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), boing = jig(m);
      notes.visible = m.strike > .08; notes.position.y = 1.15 + (1 - m.strike) * .75; notes.scale.setScalar(.7 + (1 - m.strike) * .6); notes.rotation.y = (1 - m.strike) * .8;
      legs.forEach((l, k) => { const p = g + k * 1.6; l.rotation.set(sin(p) * .4 * a, cos(p) * .25 * a, (k % 2 ? 1 : -1) * (clamp(sin(p)) * .3 * a + sin(t * 1.8 + k * 1.4) * .08 + w * .25)); });
      body.position.y = .62 + abs(sin(g)) * .05 * a + sin(t * 1.4 + m.id) * .02 + swing(m, 0, .14, -.14);
      body.rotation.set(swing(m, 0, -.22, .3), 0, sin(g) * .05 * a);
      groups.forEach((j, k) => { const note = clamp(sin(t * 3.2 - k * 1.5 + m.id)) ** 3; j.scale.y = 1 + note * .09 + w * .2 - (m.strike > .5 ? .25 : 0); j.rotation.z = (1 - k) * (.04 + w * .2) + boing * (k % 2 ? .3 : -.3); });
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
      body.rotation.z += jig(m) * .7; body.scale.set(1 + jig(m) * .2, 1, 1 - jig(m) * .14);
      tail.rotation.set(sin(t * 2.4 + m.id) * .2 + jig(m), sin(t * 2.1 + m.id) * .35, 0); tip.rotation.set(tail.rotation.x, sin(t * 2.1 + m.id - 1) * .5, 0);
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
    const shell = tint(c, WHITE, .12), deep = shade(c, .7), box = '#1a1430', chrome = '#e8ecfa', body = R.joint(R.root, 0, .46, 0);
    body.add([...lump(0, 0, -.08, .88, .44, 1.0, shell, 'metal'), [0, .2, -.34, .05, .07, .46, box, 'metal']]);
    body.add([[0, .57, -.1, 1.24, .62, .34, box, 'metal'], [0, .99, -.1, .68, .08, .1, chrome, 'metal'], [-.33, .91, -.1, .08, .14, .1, chrome, 'metal'], [.33, .91, -.1, .08, .14, .1, chrome, 'metal'], [.5, 1.08, -.12, .035, .5, .035, chrome, 'metal', 0, 0, -.45]]);
    // neon edging so the cabinet reads against the dark dance floor, front and back
    for (const z of [.085, -.28]) body.glow([[0, .89, z, 1.28, .05, .03, '#5affea'], [0, .25, z, 1.28, .05, .03, '#ff5ad8'], [-.62, .57, z, .05, .62, .03, '#ffe86a'], [.62, .57, z, .05, .62, .03, '#ffe86a']]);
    body.glow([[.62, 1.3, -.12, .12, .12, .12, '#ff5ad8'], [-.38, .2, -.46, .14, .06, .12, '#5affea'], [.38, .2, -.46, .14, .06, .12, '#5affea']]);
    const eq = R.joint(body, 0, .36, .1);
    ['#ff5ad8', '#ffe86a', '#5affea'].forEach((col, k) => eq.glow([[(k - 1) * .08, .1 + (k === 1 ? .06 : 0), 0, .055, .2 + (k === 1 ? .12 : 0), .012, col]]));
    const speakers = [-1, 1].map(s => {
      const j = R.joint(body, s * .36, .57, .1);
      j.add([[0, 0, .02, .4, .4, .04, '#08060e'], [0, 0, .022, .39, .39, .038, '#08060e', 'plain', 0, 0, .785]]);
      j.glow([[0, 0, .05, .29, .29, .02, s > 0 ? '#5affea' : '#ff5ad8', 'plain', 0, 0, .785]]);
      j.add([[0, 0, .07, .18, .18, .04, chrome, 'metal', 0, 0, .785], [0, 0, .1, .09, .09, .04, box, 'metal']]);
      return j;
    });
    const head = R.joint(body, 0, .02, .46);
    head.add([[0, 0, .06, .5, .3, .28, deep, 'metal'], [-.18, -.14, .23, .1, .09, .22, CREAM, 'bone', 0, .4], [.18, -.14, .23, .1, .09, .22, CREAM, 'bone', 0, -.4], [-.28, .2, .14, .05, .05, .3, chrome, 'plain', -.7, -.5], [.28, .2, .14, .05, .05, .3, chrome, 'plain', -.7, .5]]);
    head.glow([[-.13, .08, .21, .21, .12, .012, '#ffe86a'], [.13, .08, .21, .21, .12, .012, '#ffe86a'], [-.37, .31, .25, .09, .09, .09, '#5affea'], [.37, .31, .25, .09, .09, .09, '#ff5ad8']]);
    head.add([[-.12, .07, .222, .07, .08, .01, DARK], [.12, .07, .222, .07, .08, .01, DARK]]);
    const legs = [0, 1].map(n => {
      const j = R.joint(body, 0, -.1, 0);
      for (let k = 0; k < 3; k++) { const s = (k + n) % 2 ? 1 : -1, z = .26 - k * .32; j.add([[s * .52, -.02, z, .32, .1, .1, chrome, 'metal', 0, 0, s * -.3], [s * .68, -.18, z, .1, .32, .1, chrome, 'metal', 0, 0, s * .25], [s * .73, -.33, z + .05, .14, .08, .22, tint(c, WHITE, .4), 'metal']]); }
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), beat = abs(sin(t * 4.2 + m.id)) ** 6, boing = jig(m);
      legs.forEach((j, n) => { const p = g + n * PI; j.position.y = -.1 + clamp(sin(p)) * .15 * a; j.position.z = cos(p) * .16 * a; });
      body.position.set(sin(t * 44) * .025 * w, .46 + beat * .06 + abs(sin(g)) * .04 * a - w * .1 + swing(m, 0, 0, .1), swing(m, 0, -.18, .28));
      body.rotation.set(swing(m, -beat * .05, -.32, .16) + boing * .14, 0, sin(t * 2.1 + m.id) * .06 + sin(g) * .06 * a);
      body.scale.set(1 + boing * .08, 1 - boing * .1, 1);
      speakers.forEach(s => { const q = 1 + beat * .24 + w * .4 - (m.strike > .6 ? .3 : 0); s.scale.set(q, q, 1 + beat * 1.4 + w * 2.4 + (m.strike > .5 ? 1.5 : 0)); });
      eq.scale.y = .5 + abs(sin(t * 13 + m.id)) * .5 + beat * .7 + w * .8;
      head.rotation.x = beat * .35 + swing(m, 0, -.45, .34); head.rotation.z = sin(t * 2.1 + m.id) * .16;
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
    const tones = [c, '#ff5ad8', '#5ad8ff', '#b88aff'], size = 1.22;
    const parts = tones.map((col, k) => {
      const s = (.47 - k * .038) * size, j = R.joint(R.root, 0, .44, .58 - k * .47);
      j.add([...lump(0, 0, 0, s, s, s * .94, col, 'fur')]);
      for (const x of [-1, 1]) j.add([[x * s * .36, -s * .56, .03, .12, .19, .14, shade(col, .55)], [x * s * .42, -s * .7, .09, .16, .1, .22, WHITE]]);
      if (k) j.glow([[0, s * .52, 0, .17, .1, .17, tones[(k + 1) % 4], 'cloth'], [0, s * .52 + .11, 0, .09, .12, .09, WHITE, 'cloth']]);
      return j;
    });
    const head = parts[0];
    eye(head, -.14, .09, .28, .22, .1); eye(head, .14, .09, .28, .22, -.1);
    head.add([[0, -.13, .28, .26, .12, .02, '#5a0c24'], [0, -.095, .293, .18, .04, .012, WHITE]]);
    head.add([[0, .37, -.02, .26, .13, .26, '#ffd23d', 'cloth'], [0, .49, -.02, .18, .13, .18, '#3a78e8', 'cloth'], [0, .61, -.02, .1, .12, .1, '#ffd23d', 'cloth']]).glow([[0, .72, -.02, .11, .11, .11, WHITE, 'plain', .785, .785]]);
    const maracas = [-1, 1].map(s => { const j = R.joint(head, s * .3, -.04, .08); j.add([[s * .08, -.03, 0, .18, .07, .07, shade(c, .55), 'fur', 0, 0, s * .25], [s * .19, .08, 0, .045, .2, .045, '#c8a060', 'wood']]); j.glow([[s * .19, .25, 0, .18, .2, .18, s > 0 ? '#ffd23d' : '#ff6a3a', 'plain', 0, .785], [s * .19, .25, 0, .2, .06, .2, WHITE, 'plain', 0, .785]]); return j; });
    return (m, t) => {
      const a = m.moving, beat = t * 3.6 + m.id + m.gait * 1.2, count = Math.floor(beat / PI) % 4, kick = count === 3 ? abs(sin(beat)) : 0, boing = jig(m);
      parts.forEach((j, k) => {
        const p = beat - k * .75, lag = k * .47, lift = abs(sin(p));
        j.position.set(sin(t * 3 - k * 1.1 + m.id) * (.08 + a * .1) * (k ? 1 : .4), .44 + lift * (.1 + a * .11) + swing(m, 0, k === 0 ? .42 : .2 - k * .06, k === 0 ? -.08 : 0), .58 - lag + swing(m, 0, -.16 * (1 - k * .2), .4 * (1 - k * .24)));
        j.rotation.set(k === 0 ? swing(m, sin(p) * .12, -.6, .3) : sin(p) * .14 + swing(m, 0, -.2, .1), sin(t * 3 - k * 1.1) * .25 * a, sin(p) * .14 + kick * (count === 3 && Math.floor(beat / TAU) % 2 ? .5 : -.5) + boing * (k % 2 ? .3 : -.3));
        j.scale.set(1 + (1 - lift) * .07, 1 - (1 - lift) * .09, 1);
      });
      maracas.forEach((j, k) => { const s = k ? 1 : -1; j.rotation.set(swing(m, sin(beat * 2 + k * PI) * .4, -1.4, .9), 0, s * swing(m, sin(beat * 2 + k) * .25, .5, -.5)); });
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
    const ball = R.joint(R.root, 0, .96, 0), silver = tint(c, '#7a86c8', .28);
    for (const [y, h, w, k] of [[-.34, .14, .5, .66], [-.2, .15, .74, .84], [0, .27, .84, 1], [.2, .15, .74, 1.16], [.34, .14, .5, 1.3]]) ball.glow([[0, y, 0, w, h, w * .7, shade(silver, k), 'metal'], [0, y, 0, w * .7, h * .98, w, shade(silver, k * .86), 'metal']]);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) {      // tiles of coloured light
      const a = k / 7 * TAU + row * .45, y = (row - 1) * .21, r = row === 1 ? .43 : .38;
      ball.glow([[sin(a) * r, y, cos(a) * r, .15, .15, .03, [WHITE, '#ff5ad8', '#dfe8ff', '#5affea', '#ffffff', '#ffe86a', '#c0ccf0'][(k + row * 2) % 7], 'plain', 0, a]]);
    }
    const face = R.joint(R.root, 0, .96, .44);
    face.add([[0, .09, .02, .62, .07, .04, DARK], [-.16, .01, .035, .25, .18, .04, DARK], [.16, .01, .035, .25, .18, .04, DARK], [0, -.2, .02, .28, .08, .03, '#3a1028']]).glow([[-.21, .05, .062, .09, .04, .01, WHITE], [.11, .05, .062, .09, .04, .01, WHITE], [0, -.18, .04, .22, .03, .01, WHITE]]);
    const loop = R.joint(ball, 0, .44, 0); loop.add([[0, .04, 0, .13, .1, .13, '#c8ccd8', 'metal'], [0, .15, 0, .045, .16, .045, '#c8ccd8', 'metal'], [.06, .26, 0, .16, .045, .045, '#c8ccd8', 'metal', 0, 0, .3]]);
    const beams = R.joint(R.root, 0, .96, 0);                   // its own light show
    ring(5, (x, z, a, k) => beams.glow([[x * .86, (k % 3 - 1) * .1, z * .86, .06, .05, .46, ['#ff5ad8', '#5affea', '#ffe86a'][k % 3], 'plain', (k % 3 - 1) * -.12, a], [x * 1.2, (k % 3 - 1) * .14, z * 1.2, .11, .11, .11, WHITE, 'plain', .785, a]]));
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
      const j = R.joint(R.root, x * .26, .72, z * .22);
      j.glow([[x * .19, .09, z * .1, .38, .08, .08, '#b8c0e8', 'metal', 0, x * z * -.5, x * .4], [x * .4, .17, z * .21, .13, .13, .13, '#5affea'], [x * .42, -.2, z * .24, .075, .7, .075, '#9aa0d0', 'metal', z * -.1, 0, x * .1], [x * .46, -.59, z * .29, .17, .09, .22, '#ff5ad8', 'cloth'], [x * .46, -.68, z * .29, .2, .09, .26, WHITE]]);
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), boing = jig(m);
      legs.forEach((j, k) => { const p = g + [0, PI, PI, 0][k]; j.rotation.set(sin(p) * .44 * a + (k < 2 ? swing(m, 0, -.5, .25) : 0), 0, (k % 2 ? 1 : -1) * (clamp(cos(p)) * .3 * a + w * .28 - boing * .2)); });
      const bob = abs(sin(t * 4.2 + m.id)) * .09;
      ball.position.set(sin(t * 46) * .025 * w, .96 + bob - w * .22 + swing(m, 0, 0, .2) + boing * .12, swing(m, 0, -.18, .34));
      ball.rotation.y = t * (1.3 + w * 9); ball.scale.set(1 + w * .14 + boing * .08, 1 + w * .06 - boing * .1, 1 + w * .14 + boing * .08);
      face.position.set(ball.position.x, ball.position.y, ball.position.z + .44 * ball.scale.x); face.rotation.z = sin(t * 2.1 + m.id) * .14;
      loop.rotation.z = sin(t * 3 + m.id) * .2 - boing;
      beams.position.copy(ball.position); beams.rotation.y = -t * (.9 + w * 10);
      beams.scale.setScalar(w > 0 || m.strike > 0 ? 1 + w * .25 + (m.strike > 0 ? (1 - m.strike) * .9 : 0) : .72 + bob * 1.4);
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
    const dim = shade(c, .72), ink = '#2a2036', plume = c === '#c8485a' ? '#ffd23d' : '#f0303c', iron = '#b8bcd8', body = R.joint(R.root, 0, .28, 0);
    body.add([...disc(0, .05, 0, .34, .12, ink, 'stone'), ...disc(0, .15, 0, .28, .1, c, 'stone'), [0, .36, 0, .3, .34, .3, c, 'stone'], [0, .36, 0, .29, .33, .29, c, 'stone', 0, .785], ...disc(0, .56, 0, .25, .09, ink, 'stone'), [0, .36, .155, .14, .34, .02, plume, 'cloth']]);
    const head = R.joint(body, 0, .82, 0);
    head.add([...lump(0, 0, 0, .5, .48, .46, c, 'stone')]);
    eye(head, -.11, .02, .238, .16, .12); eye(head, .11, .02, .238, .16, -.12);
    head.add([[-.12, .13, .25, .2, .055, .03, DARK, 'plain', 0, 0, -.35], [.12, .13, .25, .2, .055, .03, DARK, 'plain', 0, 0, .35], [0, -.14, .242, .17, .045, .02, DARK]]);
    const helm = R.joint(head, 0, .22, 0);
    helm.add([...disc(0, -.01, 0, .31, .06, iron, 'metal'), [0, .07, -.01, .36, .12, .34, iron, 'metal'], [0, .15, -.02, .22, .08, .2, iron, 'metal']]);
    helm.glow([[0, .27, -.04, .09, .18, .12, plume, 'fur'], [0, .37, -.14, .1, .13, .2, plume, 'fur', -.5], [0, .34, -.29, .08, .1, .14, plume, 'fur', -1]]);
    const crown = R.joint(head, 0, .27, 0);
    crown.add([[0, 0, 0, .38, .1, .38, GOLD, 'metal']]);
    for (const [x, z] of [[-.16, .16], [.16, .16], [-.16, -.16], [.16, -.16]]) crown.glow([[x, .14, z, .085, .2, .085, '#ffd23d', 'metal']]);
    crown.glow([[0, .01, .2, .1, .07, .012, '#ff3a5a'], [0, .18, 0, .13, .2, .13, '#fff070', 'plain', 0, .785]]);
    const spear = R.joint(body, .32, .44, .04);
    spear.add([[0, 0, .02, .12, .12, .14, ink, 'stone'], [.02, .2, .06, .065, 1.2, .065, '#8a5a2b', 'wood'], [.11, .66, .06, .18, .14, .025, plume, 'cloth'], [.22, .64, .06, .08, .09, .022, plume, 'cloth']]);
    spear.glow([[.02, .9, .06, .17, .17, .05, '#eef4ff', 'metal', 0, 0, .785], [.02, 1.04, .06, .075, .13, .04, '#eef4ff', 'metal']]);
    const shield = R.joint(body, -.3, .42, .12);
    shield.add([...face(0, 0, 0, .23, .08, ink, 'wood'), ...face(0, 0, .035, .18, .03, plume, 'wood')]).glow([[0, 0, .065, .09, .09, .012, '#ffe86a', 'metal', 0, 0, .785]]);
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .14, .02, 0); l.add([[0, -.13, 0, .12, .2, .12, dim, 'stone'], [0, -.24, .07, .18, .1, .3, ink, 'metal']]); return l; });
    let marched = null;
    return (m, t) => {
      if (m.moving > .2 || m.wind > 0) marched ??= t;
      const queen = marched != null && t - marched > 14, a = m.moving, g = m.gait * 2.8, w = ease(clamp(m.wind)), boing = jig(m), step = abs(cos(g));
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * 1.0 * a + (k ? 0 : swing(m, 0, .5, -.6)); });
      body.position.set(0, .28 + step * .09 * a - (1 - step) * .03 * a - w * .08, swing(m, 0, -.18, .28));
      body.rotation.set(swing(m, .1 * a, -.14, .26), swing(m, 0, -.35, .25), sin(g) * .13 * a);
      body.scale.setScalar(queen ? 1.3 + sin(t * 3) * .02 : 1);
      spear.rotation.set(swing(m, .1 + sin(g) * .18 * a, 1.35, 1.6), 0, swing(m, -.12 - clamp(sin(t * 1.4 + m.id) * 5 - 4) * .2, .1, 0));
      spear.position.set(.32, .44 + max(0, sin(t * 6)) * clamp(sin(t * .8 + m.id) * 4 - 3) * .1 * (1 - a), .04 + swing(m, 0, -.5, .55));
      shield.position.set(swing(m, -.3, -.14, -.34), .42 + sin(g - 1) * .04 * a, swing(m, .12, .32, .06)); shield.rotation.set(sin(g * 2 - 1) * .08 * a, swing(m, -.3, .1, -.6), boing * .4);
      head.position.y = .82 - w * .09 + boing * .06;
      head.rotation.set(sin(t * 2 + m.id) * .04 + swing(m, 0, .2, -.12), sin(t * .8 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.3 + m.id) * .05);
      helm.visible = !queen; helm.rotation.set(sin(g * 2 - 1.3) * .14 * a - swing(m, 0, -.15, .35) + boing * .4, 0, sin(g - 1) * .08 * a);
      crown.visible = queen; crown.position.y = .27 + abs(sin(t * 2.4)) * .03;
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
    const paint = c === '#a84450' ? '#ffd23d' : '#e02c48';
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0]]) body.add([[x * .4, 1.46, z * .4, .22, .24, .22, c, 'brick']]).glow([[x * .4, 1.6, z * .4, .24, .06, .24, paint, 'roof']]);
    body.glow([[0, 1.27, 0, 1.06, .07, 1.06, paint], [0, .2, 0, 1.08, .05, 1.08, paint], [.4, .7, 0, .02, .5, .3, paint, 'cloth'], [-.4, .7, 0, .02, .5, .3, paint, 'cloth'], [0, .7, -.4, .3, .5, .02, paint, 'cloth']]);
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
    const ivory = c === '#e4dcc8', acc = ivory ? '#8a34d8' : '#ffd23d', ink = '#241c34', dim = shade(c, .72), body = R.joint(R.root, 0, .14, 0);
    body.add([...disc(0, .07, 0, .42, .13, ink, 'stone'), ...disc(0, .2, 0, .34, .14, c, 'stone')]);
    for (let k = 0; k < 4; k++) body.add([[0, .36 + k * .19, 0, .46 - k * .07, .2, .46 - k * .07, c, 'stone', 0, k * .4]]);
    body.add([...disc(0, 1.1, 0, .32, .09, ink, 'stone'), ...disc(0, 1.17, 0, .27, .05, GOLD, 'metal')]);
    const stole = R.joint(body, 0, 1.08, .16);                  // the bright stole down its front
    for (const s of [-1, 1]) stole.glow([[s * .12, -.27, .08, .13, .56, .03, acc, 'cloth', -.14, 0, s * .1], [s * .17, -.57, .13, .16, .08, .035, '#ffffff', 'cloth', -.14, 0, s * .1]]);
    stole.glow([[0, -.2, .105, .1, .03, .02, '#fff6c8'], [0, -.2, .105, .03, .1, .02, '#fff6c8']]);
    const head = R.joint(body, 0, 1.38, 0);
    head.add([...lump(0, 0, 0, .46, .46, .42, c, 'stone'), [0, .26, 0, .44, .12, .34, acc, 'cloth']]);
    // a tall split hat
    head.add([[0, .42, .06, .36, .24, .1, c, 'cloth'], [0, .58, .06, .24, .14, .09, c, 'cloth'], [0, .69, .06, .1, .1, .08, c, 'cloth'], [0, .42, -.11, .36, .22, .1, dim, 'cloth'], [0, .57, -.11, .2, .12, .09, dim, 'cloth']]);
    head.glow([[0, .46, .118, .07, .3, .014, acc], [0, .46, .12, .2, .06, .014, acc], [0, .76, .06, .09, .09, .09, '#fff070', 'plain', .785, .785]]);
    for (const s of [-1, 1]) { head.glow([[s * .1, -.02, .215, .14, .11, .012, WHITE]]); head.add([[s * .1 + .03, -.035, .228, .065, .065, .012, DARK], [s * .1, s > 0 ? .085 : .055, .232, .17, .05, .02, ink, 'plain', 0, 0, s * -.2]]); }
    head.add([[.03, -.14, .216, .16, .035, .02, DARK, 'plain', 0, 0, .3]]);
    const staff = R.joint(body, .42, .74, .08);
    staff.add([[0, .1, 0, .07, 1.36, .07, GOLD, 'metal'], [0, -.04, .02, .13, .13, .12, c, 'stone']]);
    staff.glow([[-.09, .82, 0, .24, .075, .075, '#ffd23d', 'metal'], [-.2, .72, 0, .075, .2, .075, '#ffd23d', 'metal'], [-.14, .61, 0, .12, .075, .075, '#ffd23d', 'metal'], [-.06, .7, 0, .1, .1, .1, ivory ? '#d85aff' : '#5affea', 'plain', .785, .785]]);
    const hand = R.joint(body, -.34, .74, .1);
    hand.add([[0, 0, 0, .14, .14, .14, c, 'stone'], [.08, .05, -.02, .14, .08, .1, acc, 'cloth', 0, 0, -.4]]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), boing = jig(m), glide = sin(t * 2 + m.id);
      body.position.set(0, .16 + glide * .06 + swing(m, 0, -.06, .06), swing(m, 0, -.2, .3));
      body.rotation.set(swing(m, a * .16, -.22, .26), swing(m, a * .5, -.7, .5), swing(m, sin(t * 1.3 + m.id) * .06 + a * .2, -.32, .2) + boing * .2);
      body.scale.set(1 - boing * .06, 1 + boing * .09 - w * .06, 1 - boing * .06);
      stole.rotation.x = -a * .55 - swing(m, 0, .2, -.5) + sin(t * 7 + m.id) * .07 * (.4 + a) - boing * .5;
      head.rotation.set(swing(m, -.06, -.34, .24), sin(t * .9 + m.id) * .42 * (1 - w) * (1 - a), sin(t * 1.3 + m.id + 1) * .08 - body.rotation.z * .5);
      head.position.y = 1.38 + sin(t * 2 + m.id - .9) * .025;
      staff.rotation.set(swing(m, .05 - a * .25, -1.5, 1.4), 0, swing(m, -.12, -.6, .45) + boing * .3); staff.position.y = .74 + sin(t * 2 + m.id + 1) * .05 + w * .2;
      hand.position.set(-.34, .74 + sin(t * 2 + m.id + 2) * .07 + w * .28, .1 + swing(m, 0, -.1, .3)); hand.rotation.z = swing(m, sin(t * 3) * .1, -.9, .5);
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
      cube.scale.set(1 + jig(m) * .22, 1 - jig(m) * .28, 1 + jig(m) * .22); cube.position.y += abs(jig(m)) * .2;
      arms.forEach((arm, k) => { const x = k ? 1 : -1; arm.rotation.z = x * (swing(m, sin(t * 3 + k * PI) * .25, 1.2, -.6) + jig(m)); arm.rotation.x = sin(g + k * PI) * .6 * a; });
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
      mid.rotation.z += jig(m) * .4; top.rotation.z -= jig(m) * .7; low.scale.set(1 + jig(m) * .1, 1 - jig(m) * .16, 1 + jig(m) * .1);
    };
  }, {
    death(m, ctx) {                                  // the blocks land where they like
      for (let k = 0; k < 3; k++) { const a = (m.face ?? 0) + (k - 1) * 2.1; ctx.warn({ x: m.x + sin(a) * 1.7, z: m.z + cos(a) * 1.7, r: .95, time: .7 + k * .14, color: ['#3a78d8', '#e8b82a', '#e8403a'][k], dmg: 8, knock: 9, fx: 'boom' }); }
      ctx.tone(300, 90, .35, 'square', .09);
    }
  });

  // a coil spring walking end over end, with one eye at each end
  mob('toybox', 'spring', 'Stair Spring', { hp: 32, speed: 2.6, reach: 5, wind: .6, rest: 1.4, dmg: 10, r: .44, xp: 11, leaper: true, colors: ['#ff5a8a', '#4ab8ff', '#8ad83a'] }, (R, c) => {
    const n = 7, hues = [0, 1, 2, 3, 4, 5, 6].map(k => '#' + new THREE.Color(c).offsetHSL(k * .11, .1, k % 2 ? .08 : 0).getHexString());
    const coils = hues.map((col, k) => {
      const j = R.joint(R.root), r = .27;
      // an open ring of eight bars, shaded by hand so it stays candy bright
      ring(6, (x, z, a) => j.glow([[x * r, 0, z * r, r * 1.18, .13, .11, shade(col, .7 + .3 * max(0, cos(a - .5))), 'metal', 0, a]]));
      return j;
    });
    for (const [j, s, col] of [[coils[0], -1, hues[0]], [coils[n - 1], 1, hues[n - 1]]]) {     // a round face on each end
      j.add([[0, s * .1, 0, .5, .12, .42, col, 'metal'], [0, s * .1, 0, .42, .115, .5, col, 'metal'], [0, s * .05, .26, .5, .34, .06, tint(col, WHITE, .2), 'metal']]);
      eye(j, -.12, s * .09, .3, .21, s * .08); eye(j, .12, s * .09, .3, .21, s * -.08);
      j.add([[-.13, s * .23, .325, .2, .05, .03, DARK, 'plain', 0, 0, .25], [.13, s * .23, .325, .2, .05, .03, DARK, 'plain', 0, 0, -.25], [0, s * -.07, .3, .2, .06, .02, '#5a0c24']]);
    }
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), air = m.leap > 0, k0 = m.strike > 0 ? sin(m.strike * PI) : 0, boing = jig(m);
      const lift0 = clamp(sin(g)) * a * .72, lift1 = clamp(-sin(g)) * a * .72, lean = sin(t * 2.3 + m.id);
      const half = .34 + lean * .03 + (air ? .12 : 0) - w * .08 + boing * .06, high = .46 + lean * .06 + a * .1 + (air ? .3 : 0) - boing * .16;
      coils.forEach((j, k) => {
        const s = k / (n - 1), a1 = s * PI;
        // an arch from one end to the other; wound it stacks into a tight tower, then the front end is flung out
        const ax = -cos(a1) * half, ay = .17 + mix(lift0, lift1, s) + sin(a1) * high, turn = Math.atan2(-sin(a1) * half, cos(a1) * high);
        j.position.set(mix(ax, sin(t * 40 + k) * .02, w) * (1 - k0 * .8), mix(ay, .17 + s * .84, w) * (1 - k0 * .45) + k0 * .25, mix(sin(t * 4 + k * .8) * .035, -.1 * s, w) + k0 * (.9 - s) * 1.25);
        j.rotation.set(k0 * 1.2, 0, mix(turn, k === n - 1 ? -PI : 0, max(w, k0 * .85)));
      });
    };
  });

  // a wind-up chimp: its cymbals leave its hands and come back
  mob('toybox', 'chimp', 'Cymbal Chimp', { hp: 44, speed: 2.2, reach: 1.6, wind: .7, rest: 1.4, dmg: 13, r: .36, xp: 13, colors: ['#e8403a', '#3a78d8', '#3aa85a'] }, (R, c) => {
    const fur = '#b4662c', tan = '#ffd8a0', gold = '#ffd23d', body = R.joint(R.root, 0, .64, 0);
    body.add([...lump(0, 0, 0, .48, .52, .38, fur, 'fur'), [0, .02, .19, .12, .34, .02, tan, 'fur']]);
    body.glow([[-.16, .02, .175, .19, .44, .05, c, 'cloth'], [.16, .02, .175, .19, .44, .05, c, 'cloth'], [0, .02, -.2, .5, .44, .02, c, 'cloth'], [-.07, .1, .21, .055, .055, .02, gold, 'metal'], [-.07, -.05, .21, .055, .055, .02, gold, 'metal']]);
    const key = R.joint(body, 0, .02, -.22);
    key.glow([[0, 0, -.1, .085, .085, .2, '#e8ecfa', 'metal'], [-.17, 0, -.22, .22, .27, .06, '#e8ecfa', 'metal'], [.17, 0, -.22, .22, .27, .06, '#e8ecfa', 'metal']]);
    const head = R.joint(body, 0, .46, .03);
    head.add([...lump(0, .04, 0, .5, .44, .4, fur, 'fur'), [0, 0, .185, .42, .33, .05, tan], [0, -.1, .245, .33, .2, .09, tan], [-.31, .06, 0, .14, .24, .11, tan], [.31, .06, 0, .14, .24, .11, tan], [-.32, .06, .058, .07, .12, .01, '#c8586a'], [.32, .06, .058, .07, .12, .01, '#c8586a']]);
    eye(head, -.11, .09, .222, .18, .12, DARK, '#fffbe0'); eye(head, .11, .09, .222, .18, -.12, DARK, '#fffbe0');
    head.glow([[0, .33, 0, .26, .19, .26, c, 'cloth'], [0, .25, 0, .29, .05, .29, gold, 'metal'], [.15, .34, .11, .035, .2, .035, gold, 'metal', 0, 0, .3], [.19, .23, .13, .08, .08, .08, gold]]);
    const jaw = R.joint(head, 0, -.12, .29);
    jaw.add([[0, 0, 0, .24, .09, .02, '#5a0c24'], [-.055, .025, .012, .09, .04, .012, WHITE], [.055, .025, .012, .09, .04, .012, WHITE]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .28, .18, 0);
      a.add([[s * .05, -.02, .15, .14, .14, .34, fur, 'fur'], [s * .05, -.02, .37, .15, .15, .13, tan]]);
      a.glow([[-s * .03, 0, .44, .045, .56, .56, gold, 'metal'], [-s * .03, 0, .44, .04, .55, .55, gold, 'metal', .785], [-s * .07, 0, .44, .03, .22, .22, '#fff4b0', 'metal', .785], [s * .02, 0, .44, .06, .1, .1, c, 'cloth']]);
      return a;
    });
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .14, -.22, 0); l.add([[0, -.15, 0, .15, .26, .15, fur, 'fur'], [0, -.34, .08, .22, .13, .34, tan]]); return l; });
    const clang = R.joint(body, 0, .2, .55);
    ring(6, (x, y, a) => clang.glow([[x * .46, y * .46, .04, .07, .28, .04, '#fff8c0', 'plain', 0, 0, -a]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.8, jerk = Math.floor(t * 7 + m.id) / 7, w = ease(clamp(m.wind)), boing = jig(m), waddle = sin(g);
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .75 * a; l.rotation.z = (k ? 1 : -1) * w * .25; });
      body.position.set(0, .64 + abs(cos(g)) * .07 * a - (1 - abs(cos(g))) * .03 * a - w * .08, swing(m, 0, -.14, .2)); body.rotation.set(swing(m, 0, -.26, .18), 0, waddle * .17 * a + sin(t * 40) * .02 * w);
      body.scale.set(1 + boing * .08, 1 - boing * .1, 1 + boing * .08);
      const clap = clamp(sin(t * 5 + m.id));
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, -.1 + waddle * s * .18 * a, -.55, 0) , s * (swing(m, .14 + clap * .34, 1.7, -.36) + boing * .5), 0); });
      key.rotation.z = jerk * 5 + w * 16;
      head.rotation.set(swing(m, sin(jerk * 9) * .08, -.42, .26), sin(jerk * 2.1) * .34 * (1 - a) * (1 - w), sin(jerk * 3.3) * .14 + waddle * -.1 * a);
      jaw.scale.y = swing(m, 1 + (1 - clap) * .4, 2.4, .5);
      clang.visible = m.strike > .12; clang.scale.setScalar(.45 + (1 - m.strike) * 1.3); clang.rotation.z = (1 - m.strike) * 1.4;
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
    const lean = R.joint(R.root), spin = R.joint(lean, 0, .05, 0), pale = '#fff6dc', blue = '#2a7af0';
    spin.add([[0, .07, 0, .1, .16, .1, '#c8ccd8', 'metal'], [0, .2, 0, .28, .14, .28, c, 'wood'], ...disc(0, .34, 0, .3, .15, pale, 'wood'), ...disc(0, .5, 0, .4, .2, c, 'wood'), ...disc(0, .71, 0, .47, .22, c, 'wood'), ...disc(0, .9, 0, .36, .17, blue, 'wood'), ...disc(0, 1.02, 0, .22, .09, pale, 'wood'), [0, 1.16, 0, .09, .22, .09, '#c8a060', 'wood']]);
    spin.glow([[0, 1.32, 0, .2, .14, .2, '#ff3a4a', 'plain', 0, .785]]);
    // stripes round the belly, so the spin can be seen
    ring(6, (x, z, a, k) => spin.glow([[x * .475, .71, z * .475, .2, .23, .04, k % 2 ? '#ffe23a' : WHITE, 'wood', 0, a], [x * .365, .915, z * .365, .11, .1, .04, k % 2 ? WHITE : '#ffe23a', 'wood', 0, a + .5]]));
    const face = R.joint(lean, 0, .68, .53);
    face.add([[0, -.02, -.035, .6, .36, .05, pale, 'wood'], [0, -.13, -.004, .24, .06, .02, DARK], [-.15, .17, .01, .2, .045, .02, DARK, 'plain', 0, 0, -.2], [.15, .17, .01, .2, .045, .02, DARK, 'plain', 0, 0, .2]]);
    eye(face, -.14, .045, .0, .19, .1); eye(face, .14, .045, .0, .19, -.1);
    const whirl = R.joint(lean, 0, .62, 0);
    for (let k = 0; k < 3; k++) { for (let n = 0; n < 4; n++) { const a = k * TAU / 3 + n * .3; whirl.glow([[sin(a) * .76, (k - 1) * .24, cos(a) * .76, .26, .06 - n * .011, .045, n ? '#d8f0ff' : WHITE, 'plain', 0, a]]); } }
    return (m, t) => {
      const w = clamp(m.wind), a = m.moving, speed = t * 9 + ease(w) * 30 + (m.strike > 0 ? (1 - m.strike) * 26 : 0), boing = jig(m);
      const wob = .11 + (1 - a) * .08 + w * .18 + abs(boing) * .25;
      lean.rotation.set(cos(t * 3.1 + m.id) * wob + a * .24, 0, sin(t * 3.1 + m.id) * wob);
      lean.position.y = w * .06 + swing(m, 0, .12, .04);
      spin.rotation.y = speed; spin.position.y = .05 + abs(sin(t * 6 + m.id)) * .03 * a;
      const flare = 1 + (m.strike > 0 ? sin(m.strike * PI) * .5 : 0);
      spin.scale.set(flare, 1 - (flare - 1) * .5, flare);
      face.position.set(sin(t * 3.1 + m.id + 1) * .035, .68 + swing(m, 0, .08, -.04), .53 * flare); face.rotation.z = sin(t * 6 + m.id) * .12 + sin(t * 40) * .16 * w;
      whirl.visible = w > .1 || m.strike > 0 || a > .5; whirl.rotation.y = speed * 1.3; whirl.scale.setScalar(.85 + w * .25 + (m.strike > 0 ? sin(m.strike * PI) * .65 : 0));
    };
  });

  /* =================== the Library That Bites: stationery with grudges =================== */
  // spilled ink: every place it rests becomes a blot that bursts later
  mob('library', 'ink', 'Spilled Ink', { hp: 30, speed: 2.8, reach: 1.3, wind: .45, rest: 1.2, dmg: 8, r: .36, xp: 10, weave: true, colors: ['#4a3ac8', '#2a7ab8', '#8a2ab0'] }, (R, c) => {
    const lite = tint(c, '#c0d8ff', .42), mid = tint(c, '#8a9aff', .14), dark = shade(c, .66), pool = R.joint(R.root);
    pool.glow([...disc(0, .025, 0, .44, .045, dark), [.4, .02, .26, .28, .035, .2, dark, 'plain', 0, .6], [-.44, .02, -.18, .24, .035, .26, dark, 'plain', 0, .4], [-.34, .02, .38, .14, .03, .14, dark, 'plain', 0, .2], [.3, .02, -.4, .16, .03, .16, c, 'plain', 0, .9]]);
    const body = R.joint(R.root, 0, .36, 0);
    // glossy unlit ink: bright crown, deep foot, so it never sinks into the floorboards
    body.glow([[0, -.18, 0, .64, .2, .48, dark], [0, -.18, 0, .48, .19, .62, dark], [0, .02, 0, .58, .24, .46, c], [0, .02, 0, .46, .23, .56, c], [0, .22, 0, .44, .2, .42, mid], [.03, .39, -.02, .32, .18, .3, mid], [.07, .52, -.04, .18, .13, .17, lite], [.13, .62, -.05, .09, .12, .09, lite]]);
    body.glow([[-.2, .2, .245, .08, .17, .03, lite, 'plain', 0, 0, -.55], [-.1, .44, .14, .07, .07, .03, WHITE], [.3, -.02, -.2, .02, .12, .1, lite]]);
    eye(body, -.14, .1, .295, .24, .08, c); eye(body, .15, .14, .295, .19, -.12, c);
    body.glow([[0, -.13, .318, .28, .08, .012, WHITE], [-.15, -.09, .318, .06, .06, .012, WHITE], [.15, -.09, .318, .06, .06, .012, WHITE]]);
    body.add([[0, -.15, .327, .2, .035, .006, '#12082a']]);
    const arms = [-1, 1].map(s => { const j = R.joint(body, s * .28, -.02, .02); j.glow([[s * .12, -.04, .02, .26, .13, .14, c], [s * .29, -.07, .05, .17, .17, .17, mid], [s * .33, -.19, .07, .07, .12, .07, c], [s * .29, .02, .12, .05, .05, .04, WHITE]]); return j; });
    const quill = R.joint(body, .05, .5, -.14);
    quill.glow([[0, .24, 0, .045, .58, .045, '#fff4d8', 'bone'], [.085, .44, 0, .15, .42, .03, '#ffffff', 'fur', 0, 0, -.16], [-.07, .5, 0, .12, .32, .03, '#ffd8a0', 'fur', 0, 0, .18], [.05, .69, 0, .1, .17, .025, '#ff6a8a', 'fur', 0, 0, -.2], [0, -.02, 0, .11, .11, .11, '#ffd23d', 'metal']]);
    const drops = R.joint(R.root, 0, .52, 0); drops.glow([[.56, .1, 0, .12, .16, .12, mid], [-.5, -.12, .22, .1, .12, .1, c], [-.12, .24, -.58, .11, .13, .11, lite]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, hop = abs(sin(g)) * a, w = ease(clamp(m.wind)), k = m.strike > 0 ? sin(m.strike * PI) : 0, b = sin(t * 3 + m.id), boing = jig(m), land = (1 - abs(sin(g))) ** 3 * a;
      body.position.set(0, .36 + hop * .34 - w * .15 + k * .32, swing(m, 0, -.16, .46));
      body.scale.set(1 + b * .05 + w * .34 - hop * .14 + land * .2 - k * .12 + boing * .2, 1 - b * .07 - w * .34 + hop * .22 - land * .2 + k * .26 - boing * .22, 1 + b * .04 + w * .22 - hop * .1 + land * .16);
      body.rotation.set(swing(m, a * .2, -.22, .3), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.7 + m.id) * .08);
      pool.scale.set(1 + w * .55 - hop * .3 + land * .2, 1, 1 + w * .55 - hop * .3 + a * .3); pool.position.z = -a * .1; pool.rotation.y = sin(t * .6 + m.id) * .4 * (1 - a);
      arms.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.set(0, s * swing(m, sin(g + i * PI) * .5 * a, .5, -1.25), s * swing(m, sin(t * 2.6 + i * 2) * .22 + hop * .7, .95, .1)); j.scale.setScalar(swing(m, 1, 1.15, 1.5)); });
      quill.rotation.set(-a * .4 + swing(m, -.1, -.7, .8) + sin(g * 2 - 1.5) * .2 * a, 0, sin(t * 2.2 + m.id) * .2 - .18 + boing * .5);
      drops.rotation.y = t * (1.6 + w * 7); drops.position.y = .52 + sin(t * 2.7) * .09 + hop * .15; drops.scale.setScalar(1 + w * .25 + k * .6);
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
    const brass = '#ffd04a', red = '#ff2c48', body = R.joint(R.root, 0, .22, 0);
    c = tint(c, '#ffb060', .42);
    body.add([[0, 0, 0, .9, .09, .64, red, 'cloth'], [0, .09, 0, .96, .1, .7, '#3a2a2a', 'cloth'], [0, .3, 0, .92, .34, .66, c, 'wood'], [0, .5, 0, .8, .08, .56, shade(c, 1.25), 'wood']]);
    for (let k = 0; k < 6; k++) body.add([[-.3 + k * .12, .2, .336, .08, .09, .02, red]]);
    body.glow([[0, 0, 0, .94, .065, .68, red], ...[-1, 1].flatMap(x => [-1, 1].map(z => [x * .46, .3, z * .33, .07, .34, .07, brass, 'metal']))]);
    eye(body, -.19, .36, .335, .2, .12, DARK, '#fff6c8'); eye(body, .19, .36, .335, .2, -.12, DARK, '#fff6c8');
    body.add([[-.2, .49, .355, .27, .065, .05, DARK, 'plain', 0, 0, -.32], [.2, .49, .355, .27, .065, .05, DARK, 'plain', 0, 0, .32]]);
    const handle = R.joint(body, 0, .54, 0);
    handle.glow([...disc(0, .12, 0, .19, .04, brass, 'metal'), ...disc(0, .47, 0, .175, .04, brass, 'metal'), [0, .96, 0, .18, .06, .18, brass, 'metal']]);
    handle.add([...disc(0, .04, 0, .2, .1, brass, 'metal'), [0, .24, 0, .17, .34, .17, brass, 'metal'], [0, .24, 0, .16, .33, .16, brass, 'metal', 0, .785], ...disc(0, .44, 0, .17, .07, brass, 'metal'), ...lump(0, .7, 0, .48, .46, .48, '#f0485a', 'wood'), [0, .94, 0, .16, .06, .16, brass, 'metal']]);
    const feet = [-1, 1].map(s => { const f = R.joint(R.root, s * .33, .2, 0); f.add([[0, 0, 0, .11, .28, .11, brass, 'metal'], [0, -.16, .08, .2, .09, .3, DARK, 'metal']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), air = m.leap > 0, slam = m.strike > .55 ? (m.strike - .55) / .45 : 0;
      feet.forEach((f, k) => { const p = g + k * PI; f.position.y = .2 + clamp(sin(p)) * .2 * a + w * .3; f.position.z = cos(p) * .16 * a; f.visible = !air; });
      body.position.set(0, .22 + abs(sin(g)) * .07 * a + w * .42 + (air ? .9 : 0), 0);
      body.rotation.set(air ? -.45 : -w * .35, 0, sin(g) * .14 * a + sin(t * 1.5 + m.id) * .03 + sin(t * 36) * .05 * w);
      body.scale.set(1 + slam * .28, 1 - slam * .34 + sin(t * 2.1 + m.id) * .012, 1 + slam * .28);
      handle.rotation.set(swing(m, sin(g * 2) * .09 * a, -.4, .2), sin(t * .8 + m.id) * .4, swing(m, sin(t * 1.9 + m.id) * .06, 0, 0));
      handle.scale.y = 1 - slam * .3 + w * .12;
      handle.rotation.x += jig(m) * .7;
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
    const oak = tint(c, '#fff0c8', .66), trim = shade(c, .7), brass = '#ffd04a', body = R.joint(R.root, 0, .46, 0);
    body.add([[0, .57, -.04, .98, 1.14, .56, oak, 'wood'], [0, -.02, -.04, 1.08, .11, .68, trim, 'wood'], [0, 1.18, -.04, 1.12, .1, .7, trim, 'wood'], [-.49, .57, .235, .06, 1.14, .04, trim, 'wood'], [.49, .57, .235, .06, 1.14, .04, trim, 'wood'], [0, .68, .245, .94, .045, .02, trim, 'wood'], [0, .36, .245, .94, .045, .02, trim, 'wood']]);
    for (const [x, y] of [[0, .52], [.3, .52]]) body.add([[x, y, .25, .26, .24, .03, tint(c, '#ffd090', .34), 'wood'], [x, y + .04, .272, .14, .07, .012, CREAM], [x, y - .06, .272, .09, .04, .02, brass, 'metal']]);
    // the two top corner drawers are its eyes, behind little reading glasses
    for (const s of [-1, 1]) { body.glow([[s * .26, .89, .27, .24, .2, .012, '#fffbe0'], [s * .26 - s * .03, .88, .283, .1, .13, .012, DARK], [s * .26 - s * .06, .93, .292, .035, .035, .008, WHITE], [s * .26, 1.02, .31, .38, .05, .04, brass, 'metal'], [s * .26, .76, .31, .38, .05, .04, brass, 'metal'], [s * .43, .89, .31, .05, .28, .04, brass, 'metal'], [s * .09, .89, .31, .05, .28, .04, brass, 'metal']]); body.add([[s * .26, 1.07, .3, .34, .06, .05, trim, 'wood', 0, 0, s * .26]]); }
    body.glow([[0, .89, .31, .13, .035, .035, brass, 'metal'], ...[-1, 1].flatMap(s => [[s * .5, 1.18, .29, .16, .11, .05, brass, 'metal'], [s * .505, .57, .24, .03, 1.14, .05, brass, 'metal']])]);
    for (const s of [-1, 1]) body.glow([[s * .494, .62, -.04, .012, .42, .3, CREAM], [s * .5, .62, -.04, .012, .06, .14, brass, 'metal']]);
    const jaw = R.joint(body, 0, .2, .27);                        // the long bottom drawer is its mouth
    jaw.add([[0, -.04, .02, .72, .2, .07, tint(c, '#ffd090', .34), 'wood'], [0, -.08, .07, .2, .05, .04, brass, 'metal'], [0, -.06, -.12, .66, .1, .26, trim, 'wood'], [0, .055, -.02, .58, .04, .12, '#c8285a', 'cloth']]);
    for (let k = -3; k <= 3; k += 2) jaw.add([[k * .095, .08, .035, .08, .12, .035, WHITE, 'bone']]);
    for (const k of [-2, 0, 2]) body.add([[k * .095, .31, .3, .07, .09, .035, WHITE, 'bone']]);
    const tongue = [-1, 1].map(s => { const d = R.joint(body, s * .52, .52, 0); d.add([[s * .06, 0, 0, .12, .26, .3, trim, 'wood'], [s * .13, -.04, 0, .03, .05, .1, brass, 'metal'], [s * .05, .15, 0, .09, .07, .26, WHITE]]); return d; });
    const lamp = R.joint(body, .24, 1.23, -.04);
    lamp.add([[0, .03, 0, .22, .06, .18, brass, 'metal'], [0, .16, -.02, .05, .24, .05, brass, 'metal']]).glow([[0, .3, .04, .42, .15, .22, '#4aff8a'], [0, .215, .07, .32, .03, .13, '#fff8c0']]);
    const cards = R.joint(body, -.16, 1.25, .02);                // index cards that leap up, then fly at you
    for (let k = 0; k < 4; k++) cards.glow([[(k % 3 - 1) * .14, k * .075, (k % 2) * .08, .24, .014, .16, ['#ffffff', '#fff2a8', '#ffc8d8'][k % 3], 'plain', sin(k * 2.1) * .5, k * 1.3, cos(k * 1.7) * .5]]);
    const legs = [[-.42, .18], [.42, .18], [-.42, -.24], [.42, -.24]].map(([x, z]) => { const l = R.joint(body, x, -.06, z), s = sign(x); l.add([[s * .05, -.13, 0, .15, .22, .15, trim, 'wood', 0, 0, s * .35], [s * .1, -.3, .02, .1, .2, .1, brass, 'metal'], [s * .1, -.38, .08, .2, .08, .24, brass, 'metal']]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), boing = jig(m), k = m.strike, chomp = clamp(sin(t * 1.3 + m.id) * 4 - 3) * abs(sin(t * 9));
      legs.forEach((l, i) => { const p = g + [0, PI, PI, 0][i]; l.position.y = -.06 + clamp(sin(p)) * .16 * a; l.rotation.x = cos(p) * .42 * a; });
      body.position.set(0, .46 + abs(sin(g)) * .06 * a - w * .1, swing(m, 0, -.14, .2));
      body.rotation.set(swing(m, 0, -.2, .2), sin(t * .7 + m.id) * .12 * (1 - a) * (1 - w), sin(g) * .09 * a + sin(t * 34) * .03 * w);
      body.scale.set(1 + boing * .07, 1 - boing * .1, 1 + boing * .07);
      jaw.position.z = .27 + swing(m, chomp * .14, .24, .38); jaw.position.y = .2 - swing(m, chomp * .05, .08, .02); jaw.rotation.x = swing(m, chomp * .1, .25, -.2);
      tongue.forEach((d, i) => { const s = i ? 1 : -1; d.position.x = s * (.52 + swing(m, clamp(sin(t * 1.7 + i * 2.3 + m.id) * 3 - 2) * .14, .2 + sin(t * 30 + i * 2) * .02, .05)); });
      lamp.rotation.z = sin(t * 2.2 + m.id) * .07 - a * sin(g) * .22 + boing * .5; lamp.rotation.x = swing(m, 0, -.3, .5);
      cards.position.set(-.16, 1.25 + abs(sin(t * 3 + m.id)) * .04 + w * .34 - (k > 0 ? (1 - k) * .55 : 0), .02 + (k > 0 ? .3 + (1 - k) * 1.3 : 0));
      cards.rotation.set(k > 0 ? (1 - k) * 3 : 0, w * 9 + sin(t * .8) * .3, 0); cards.scale.setScalar(1 + w * .25 + (k > 0 ? (1 - k) * .6 : 0));
    };
  });

  return C;
}
