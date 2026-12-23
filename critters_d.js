// The rest of the cast for places 10 to 18. Each creature is built around one idea that belongs to its floor.
export function createCrittersD(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const health = m => m.max ? clamp(m.hp / m.max) : 1;
  // the wobble that rings out after a blow lands: follow-through for anything loose or soft
  const jig = m => m.strike > 0 && m.strike < .75 ? sin((.75 - m.strike) * 19) * m.strike : 0;
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', IRON = '#6a6e82', GOLD = '#e0ac3c', BRASS = '#e8b848';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // a round slab lying flat, and one standing up facing +z
  const disc = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 2, h, r * 1.1, c, kind], [x, y, z, r * 1.1, h * .97, r * 2, c, kind], [x, y, z, r * 1.65, h * .94, r * 1.65, c, kind]];
  const face = (x, y, z, r, d, c, kind = 'plain') => [[x, y, z, r * 2, r * 1.1, d, c, kind], [x, y, z, r * 1.1, r * 2, d * .97, c, kind], [x, y, z, r * 1.65, r * 1.65, d * .94, c, kind]];
  // a big readable eye looking along +z
  const eye = (j, x, y, z, s, pupil = DARK, white = WHITE, look = 0) => {
    j.glow([[x, y, z, s, s, .03, white], [x - s * .14 + look * s, y + s * .14, z + .032, s * .17, s * .17, .012, WHITE]]);
    j.add([[x + look * s, y - s * .04, z + .018, s * .52, s * .58, .016, pupil]]);
  };
  // evenly spaced points on a circle
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });
  // a hollow square standing up (shock rings from a horn)
  const hoop = (z, r, t, c) => [[0, r, z, r * 2, t, t, c], [0, -r, z, r * 2, t, t, c], [r, 0, z, t, r * 2, t, c], [-r, 0, z, t, r * 2, t, c]];

  /* ---------- what they do beyond walking and hitting (host only) ---------- */
  const data = m => m.data ?? (m.data = {});
  const far = (m, t) => Math.hypot(t.x - m.x, t.z - m.z);
  const aim = (m, t) => Math.atan2(t.x - m.x, t.z - m.z);
  const free = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  const size = m => m.scale ?? (m.elite ? 1.45 : 1);
  // run `fn(seconds left)` once, the moment the creature's own wind-up begins, so floor markers match the pose
  const onWind = (total, fn) => (m, ctx, t) => {
    const d = data(m), on = m.wind > 0;
    if (on && !d.winding && t) fn(m, ctx, t, max(.6, total * (1 - min(m.wind, 1))));
    d.winding = on;
  };
  // markers that only show where the blow lands (the blow itself does the hurting)
  const showLane = (total, reach, width, color) => ({ every: .1, act: onWind(total, (m, ctx, t, time) => ctx.warn({ x: m.x, z: m.z, dir: m.face, len: reach * size(m) + .1, width: width * size(m), time, color, dmg: 0, knock: 0 })) });
  const showRing = (total, reach, color) => ({ every: .1, act: onWind(total, (m, ctx, t, time) => ctx.warn({ x: m.x, z: m.z, r: reach * size(m) + .1, time, color, dmg: 0, knock: 0 })) });
  // things that fly off and land: every spot is marked before it hurts
  const scatter = (m, ctx, n, radius, color, dmg, time = 1, r = .75) => {
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + m.id, x = m.x + sin(a) * radius, z = m.z + cos(a) * radius;
      if (!free(ctx, x, z)) continue;
      ctx.warn({ x, z, r, time: time + (k % 3) * .12, color, dmg, knock: 6 });
      ctx.emit(x, (m.y ?? 0) + 1.6, z, [color, WHITE], { n: 5, speed: 1.5, up: 1, g: 6, life: time });
    }
  };

  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const C = {};
  const critter = (key, id, name, stats, build, hooks) => { (C[key] ?? (C[key] = [])).push({ id, name, stats, rig: make(build), ...(hooks ? { hooks } : {}) }); };

  /* =============== 10. the Last Lighthouse =============== */

  // a gull that swallowed the foghorn: it swells, throws its head back and HONKS a cone of sound
  critter('lighthouse', 'gull', 'Foghorn Gull', { hp: 46, speed: 2.2, reach: 3.4, wind: .9, rest: 2, dmg: 9, r: .42, xp: 14, colors: ['#8a9ab8', '#5a7ac8', '#a8786a'] }, (R, c) => {
    const down = '#ffffff', dark = '#3a3e52', foot = '#ffb02a', brass = '#ffd058';
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .18, .44, 0); j.add([[0, -.2, 0, .08, .4, .08, foot], [0, -.41, .09, .26, .05, .3, foot, 'scale']]); return j; });
    const body = R.joint(R.root, 0, .66, 0);
    body.add([...lump(0, 0, -.05, .7, .56, .8, down, 'fur'), [0, -.1, .2, .54, .34, .34, CREAM, 'fur'], [0, .08, -.5, .34, .1, .3, c, 'fur', .4], [0, .15, -.68, .46, .06, .2, dark, 'fur', .5]]);
    const wings = [-1, 1].map(s => { const j = R.joint(body, s * .35, .14, -.02); j.add([[s * .05, -.12, -.08, .11, .34, .6, c, 'fur', .18], [s * .06, -.22, -.42, .06, .18, .34, dark, 'fur', .32]]); return j; });
    const head = R.joint(body, 0, .22, .22);
    head.add([[0, .12, .05, .3, .32, .28, down, 'fur'], ...lump(0, .36, .1, .46, .4, .42, down, 'fur'),
      [0, .575, .08, .4, .045, .4, c, 'cloth'], [0, .63, .08, .38, .09, .38, WHITE, 'cloth'], [0, .71, .08, .24, .08, .24, WHITE, 'cloth']]);
    head.glow([[0, .575, .08, .42, .03, .42, c, 'cloth'], [0, .72, .08, .25, .04, .25, WHITE, 'cloth']]);
    for (const s of [-1, 1]) { eye(head, s * .13, .42, .315, .14); head.add([[s * .14, .5, .325, .15, .04, .03, dark, 'fur', 0, 0, s * .4]]); }
    const horn = R.joint(head, 0, .28, .3);
    horn.add([[0, 0, .08, .18, .16, .18, brass, 'metal'], [0, 0, .23, .24, .22, .16, brass, 'metal'], [0, -.1, .1, .07, .06, .3, shade(brass, .7), 'metal']]);
    const bell = R.joint(horn, 0, 0, .36);
    bell.add([[0, 0, 0, .34, .32, .1, brass, 'metal'], [0, 0, .09, .5, .46, .08, shade(brass, 1.12), 'metal'], [0, 0, .132, .36, .33, .012, '#3a1c08']]);
    const sound = R.joint(horn, 0, 0, .6); sound.glow([...hoop(0, .26, .045, '#fff2a8'), ...hoop(.3, .42, .04, '#ffd86a')]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .75 * a);
      body.position.y = .66 + abs(sin(g)) * .07 * a + sin(t * 2 + m.id) * .012 + w * .06;
      body.rotation.set(swing(m, 0, -.2, .18), 0, sin(g) * .18 * a);
      body.scale.set(1 + w * .2 + sin(t * 34) * .03 * w, 1 + w * .18, 1 + w * .1);
      const peck = w || k ? 0 : clamp(sin(t * .9 + m.id) * 5 - 4) * (1 - a);
      head.rotation.set(swing(m, sin(t * 1.7 + m.id) * .06 + peck * .55 + sin(g * 2) * .12 * a, -.75, .16), sin(t * .7 + m.id) * .35 * (1 - a) * (1 - w) * (k > 0 ? 0 : 1), 0);
      head.position.z = .22 + swing(m, 0, -.1, .14);
      wings.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.z = s * (w * 1.2 + abs(sin(g)) * .25 * a + clamp(sin(t * .8 + m.id) * 6 - 5) * .7 * abs(sin(t * 13)) + swing(m, .04, 0, .5)); });
      const blow = k > 0 ? sin(k * PI) : 0;
      bell.scale.set(swing(m, 1, .82, 1) + blow * .5, swing(m, 1, .82, 1) + blow * .5, 1);
      sound.visible = k > .08; sound.position.z = .6 + (1 - k) * 1.5; sound.scale.setScalar(.7 + (1 - k) * 1.9);
    };
  }, showLane(.9, 3.4, 2.4, '#ffe08a'));

  // a ship in a bottle that wants out: it rows itself about on oars and surges cork first
  critter('lighthouse', 'bottle', 'Bottled Frigate', { hp: 52, speed: 2, reach: 7, wind: .9, rest: 2.4, dmg: 14, r: .48, xp: 15, charge: true, colors: ['#3aa878', '#4a84d8', '#c88a3a'] }, (R, c) => {
    const rim = tint(c, WHITE, .72), wood = '#b87838', sailc = '#fffaf0';
    c = tint(c, '#ffffff', .16);
    const hull = R.joint(R.root, 0, .5, 0);
    hull.add([[0, -.22, 0, .6, .08, 1.12, shade(c, .7), 'metal'], [-.34, -.07, 0, .08, .28, 1.12, c, 'metal'], [.34, -.07, 0, .08, .28, 1.12, c, 'metal'], ...face(0, .08, -.6, .4, .1, c, 'metal'),
      ...face(0, .02, .6, .3, .12, c, 'metal'), [0, .02, .82, .25, .25, .36, c, 'metal'], [0, .02, 1.01, .34, .34, .07, rim, 'metal'], [0, .02, 1.11, .22, .22, .15, '#c89a60', 'wood'],
      [0, -.14, 0, .58, .09, 1.04, '#2a7ab8', 'cloth']]);
    // only the edges of the glass upper half, so the little ship inside stays in view
    for (const z of [-.3, .3]) hull.glow([[-.36, .18, z, .028, .24, .028, rim], [-.28, .39, z, .028, .24, .028, rim, 'plain', 0, 0, -.72], [0, .47, z, .42, .028, .028, rim], [.28, .39, z, .028, .24, .028, rim, 'plain', 0, 0, .72], [.36, .18, z, .028, .24, .028, rim]]);
    hull.glow([[-.2, .475, 0, .03, .03, 1.16, rim], [.2, .475, 0, .03, .03, 1.16, rim], [-.365, .2, .02, .012, .06, .46, WHITE], [-.14, -.085, .34, .24, .02, .1, '#e8ffff'], [.16, -.085, -.28, .18, .02, .08, '#e8ffff']]);
    for (const s of [-1, 1]) { eye(hull, s * .16, .11, .675, .16); hull.add([[s * .17, .225, .695, .2, .05, .04, DARK, 'plain', 0, 0, s * .45]]); }
    const ship = R.joint(hull, 0, -.04, -.06);
    ship.add([[0, 0, 0, .28, .15, .6, wood, 'wood'], [0, .03, .34, .16, .1, .14, wood, 'wood'], [0, .11, -.2, .26, .1, .2, shade(wood, 1.25), 'wood'], [0, .42, .04, .035, .7, .035, '#4a2a14', 'wood'], [0, .78, .13, .016, .1, .2, '#e8383a', 'cloth']]);
    const sail = R.joint(ship, 0, .42, .08);
    sail.glow([[0, -.03, 0, .5, .27, .03, sailc, 'cloth'], [0, .21, -.005, .36, .17, .025, sailc, 'cloth'], [0, -.03, .02, .46, .05, .012, '#d8383a', 'cloth']]);
    const oars = [[-1, .26], [1, .26], [-1, -.3], [1, -.3]].map(([s, z]) => {
      const j = R.joint(hull, s * .37, -.1, z); j.add([[s * .2, -.11, 0, .46, .06, .06, '#d8aa68', 'wood', 0, 0, s * -.55], [s * .42, -.3, 0, .07, .22, .15, '#d8aa68', 'wood', 0, 0, s * .2]]); return { j, s, z };
    });
    return (m, t) => {
      const rush = m.charging > 0, a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind));
      hull.position.y = .5 + abs(sin(g)) * .07 * a + sin(t * 1.5 + m.id) * .02 + (rush ? abs(sin(t * 16)) * .14 : 0);
      hull.rotation.set(-w * .38 + (rush ? .12 + sin(t * 16) * .1 : 0), rush ? 0 : sin(g) * .1 * a, sin(t * 1.3 + m.id) * .05 + jig(m) * .4);
      ship.position.y = -.04 + sin(t * 2.3 + m.id) * .025; ship.rotation.set(sin(t * 1.9 + m.id) * .12 - w * .1, 0, sin(t * 2.6 + m.id) * .12 + sin(t * 27) * .22 * w);
      sail.rotation.y = sin(t * 2 + m.id) * .2; sail.scale.z = 1 + w * 2; sail.scale.x = 1 + w * .12;
      oars.forEach(o => {
        const p = g + (o.z > 0 ? 0 : .6);
        o.j.rotation.set(0, o.s * (rush ? 1.1 : -cos(p) * .6 * a + swing(m, 0, -.7, .9)), o.s * (rush ? .5 : max(0, sin(p)) * .4 * a + w * .35));
      });
    };
  }, {
    death(m, ctx) { ctx.warn({ x: m.x, z: m.z, r: 1.7, time: .8, color: '#bfffe8', dmg: 10, knock: 8 }); ctx.emit(m.x, m.y + .6, m.z, ['#bfffe8', '#3aa878', WHITE], { n: 34, speed: 6, up: 4, g: 12 }); ctx.tone(1400, 300, .3, 'square', .08); }
  });

  // a roly-poly harbour buoy that cannot be knocked over, whirling its anchor around itself
  critter('lighthouse', 'buoy', 'Anchor Brawler', { hp: 72, speed: 1.7, reach: 1.9, wind: .8, rest: 1.8, dmg: 15, r: .48, xp: 17, spin: true, colors: ['#e0383a', '#e8a020', '#2a9a6a'] }, (R, c) => {
    const white = '#f4f0e4', dark = '#2a2e3c';
    const spin = R.joint(R.root), tip = R.joint(spin, 0, .42, 0);
    tip.add([...disc(0, -.32, 0, .32, .14, dark, 'metal'), ...disc(0, -.15, 0, .5, .22, c, 'metal'), ...disc(0, .05, 0, .44, .2, white, 'metal'), ...disc(0, .26, 0, .36, .24, c, 'metal'), ...disc(0, .48, 0, .27, .22, white, 'metal'), [0, .63, 0, .52, .08, .52, dark, 'metal']]);
    for (const [x, z] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) tip.add([[x, .87, z, .055, .44, .055, dark, 'metal']]);
    tip.add([[0, 1.12, 0, .5, .1, .5, c, 'metal']]).glow([[0, 1.26, 0, .16, .17, .16, '#fff2a8', 'plain', 0, .785]]);
    for (const s of [-1, 1]) { eye(tip, s * .15, .27, .345, .15); tip.add([[s * .16, .39, .36, .2, .055, .04, DARK, 'plain', 0, 0, s * .42]]); }
    tip.add([[0, .05, .425, .42, .09, .025, DARK], [-.1, .075, .44, .07, .05, .012, CREAM, 'bone'], [.08, .075, .44, .07, .05, .012, CREAM, 'bone'], [-.36, -.18, .28, .12, .1, .1, '#d8d0b8', 'stone'], [.4, -.06, -.2, .1, .1, .1, '#d8d0b8', 'stone']]);
    const bell = R.joint(tip, 0, 1.06, 0); bell.add([[0, -.11, 0, .18, .15, .18, BRASS, 'metal'], [0, -.21, 0, .27, .07, .27, BRASS, 'metal'], [0, -.28, 0, .07, .09, .07, dark, 'metal']]);
    const chain = R.joint(tip, .34, .28, 0);
    for (let k = 0; k < 4; k++) chain.add([[.1 + k * .14, 0, 0, .15, k % 2 ? .05 : .1, k % 2 ? .1 : .05, IRON, 'metal']]);
    const anchor = R.joint(chain, .68, 0, 0);
    anchor.add([[0, -.12, 0, .1, .42, .1, IRON, 'metal'], [0, .03, 0, .34, .08, .08, IRON, 'metal'], [0, .13, 0, .14, .12, .06, IRON, 'metal'],
      [-.14, -.3, 0, .24, .1, .1, IRON, 'metal', 0, 0, -.6], [.14, -.3, 0, .24, .1, .1, IRON, 'metal', 0, 0, .6], [-.26, -.21, 0, .13, .13, .09, '#a8aec0', 'metal', 0, 0, .785], [.26, -.21, 0, .13, .13, .09, '#a8aec0', 'metal', 0, 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike;
      tip.rotation.set(sin(g * 2) * .14 * a + sin(t * 1.4 + m.id) * .07, 0, sin(g) * .34 * a + sin(t * 1.9 + m.id) * .09 + swing(m, 0, -.3, .12));
      tip.position.y = .42 + abs(cos(g)) * .06 * a;
      spin.rotation.y = k > 0 ? out(1 - k) * TAU * 2 : -w * 1.3;
      chain.rotation.set(0, k > 0 ? 0 : -w * .5, swing(m, -.42 + sin(t * 2.1 + m.id) * .1, .55, .05));
      chain.scale.x = k > 0 ? 1 + sin(k * PI) * .7 : 1;
      anchor.rotation.z = -chain.rotation.z * (k > 0 ? 0 : .9);
      tip.rotation.z += jig(m) * .55; tip.scale.set(1 + jig(m) * .1, 1 - jig(m) * .14, 1 + jig(m) * .1);
      bell.rotation.z = -tip.rotation.z * 1.8 + sin(t * 14) * .5 * w; bell.rotation.x = -tip.rotation.x * 1.5;
    };
  }, showRing(.8, 1.9, '#ffb06a'));

  /* =============== 11. the Quiet Moon =============== */

  // a goldfish who walks on the moon in a suit much too big for it, in long slow bounds
  critter('moon', 'astrofish', 'Fishbowl Walker', { hp: 50, speed: 1.8, reach: 5, wind: 1, rest: 1.8, dmg: 13, r: .42, xp: 15, leaper: true, colors: ['#e4e6f4', '#ff8a3a', '#5aa0f0'] }, (R, c) => {
    const trim = '#4a5468', glass = '#bfe8ff', fishc = '#ff9a2a';
    const hips = R.joint(R.root, 0, .7, 0);
    hips.add([...lump(0, .14, 0, .54, .5, .4, c, 'cloth'), [0, .16, .215, .26, .19, .04, trim, 'metal'], [0, .18, -.29, .42, .46, .2, '#a8aec4', 'metal'], [0, -.1, 0, .52, .09, .42, trim, 'metal']]);
    hips.glow([[-.06, .2, .24, .05, .05, .012, '#ff5a5a'], [.02, .2, .24, .05, .05, .012, '#5aff8a'], [.02, .12, .24, .13, .03, .012, '#ffe86a']]);
    const bowl = R.joint(hips, 0, .46, 0);
    bowl.add([[0, 0, 0, .58, .08, .54, '#c8ccd8', 'metal'], [0, .3, -.25, .54, .52, .05, '#3a6a9a'], [0, .07, 0, .5, .07, .46, '#2a9ad8'], [0, .7, -.12, .035, .22, .035, trim, 'metal']]);
    bowl.glow([[-.27, .31, .23, .035, .54, .035, glass], [.27, .31, .23, .035, .54, .035, glass], [-.27, .58, -.01, .035, .035, .5, glass], [.27, .58, -.01, .035, .035, .5, glass], [0, .58, .23, .56, .035, .035, glass],
      [-.2, .46, .25, .045, .14, .012, WHITE], [-.14, .38, .25, .035, .045, .012, WHITE], [0, .83, -.12, .1, .1, .1, '#ff5a8a']]);
    const fish = R.joint(bowl, 0, .3, 0), tail = R.joint(fish, 0, 0, -.14);
    fish.add([[0, 0, 0, .22, .22, .28, fishc, 'scale'], [0, -.01, .03, .28, .14, .2, fishc, 'scale'], [0, -.08, 0, .17, .08, .2, '#ffe0a0', 'scale'], [0, .15, -.02, .03, .1, .14, '#ffc04a', 'cloth', -.3], [0, -.06, .145, .1, .04, .012, '#8a2a1a']]);
    eye(fish, -.082, .04, .145, .11); eye(fish, .082, .04, .145, .11);
    tail.add([[0, .055, -.07, .03, .11, .14, '#ffc04a', 'cloth', .6], [0, -.055, -.07, .03, .11, .14, '#ffc04a', 'cloth', -.6]]);
    const arms = [-1, 1].map(s => { const j = R.joint(hips, s * .32, .28, 0); j.add([[s * .08, -.15, 0, .15, .32, .16, c, 'cloth', 0, 0, s * .34], [s * .15, -.34, 0, .17, .15, .18, trim, 'cloth']]); return j; });
    const legs = [-1, 1].map(s => { const j = R.joint(hips, s * .16, -.14, 0); j.add([[0, -.18, 0, .19, .3, .21, c, 'cloth'], [0, -.37, 0, .2, .1, .22, trim, 'cloth'], [0, -.48, .06, .24, .14, .34, '#2e3648', 'metal']]); return j; });
    const tether = R.joint(hips, 0, .06, -.4);
    for (let k = 0; k < 4; k++) tether.add([[(k % 2 ? .06 : -.02) * k, .02 + k * .09, -.08 - k * .12, .06, .06, .16, '#ffd23d', 'cloth', .6 - k * .1]]);
    return (m, t) => {
      const a = m.moving, air = m.leap > 0, w = ease(clamp(m.wind)), hop = abs(sin(m.gait * 1.15));
      hips.position.y = .7 + hop * .55 * a + sin(t * 1.2 + m.id) * .03 * (1 - w) - w * .14 + (air ? sin(clamp(1 - m.leap / .45) * PI) * .9 : 0);
      hips.rotation.set(air ? .45 : hop * .14 * a + swing(m, 0, .2, -.15), sin(t * .6 + m.id) * .14 * (1 - a), sin(m.gait * 1.15) * .08 * a);
      legs.forEach((l, i) => l.rotation.set(air ? -.9 + i * .4 : swing(m, hop * a * (i ? -.8 : .8), -.7, .4), 0, (i ? 1 : -1) * (w * .3 + .04)));
      arms.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.set(air ? -2.4 : swing(m, sin(t * 1.4 + i * 2 + m.id) * .2 - hop * .5 * a, .9, -1.8), 0, s * (.14 + hop * .5 * a + sin(t * 1.1 + i + m.id) * .08)); });
      const p = t * (1.7 + w * 9) + m.id;
      fish.position.set(sin(p) * .09, .3 + sin(p * 1.7) * .04, cos(p) * .04); fish.rotation.y = w > 0 ? cos(p) * .5 : cos(p) * .9; fish.scale.setScalar(1 + w * .35);
      tail.rotation.y = sin(t * (9 + w * 16)) * .7; bowl.rotation.z = -sin(m.gait * 1.15) * .1 * a; tether.rotation.set(sin(t * 1.3 + m.id) * .2 + hop * a * .5 + jig(m), sin(t * .9) * .25, 0);
      bowl.rotation.z += jig(m) * .4; bowl.position.y = .46 + abs(jig(m)) * .12; hips.scale.set(1 + jig(m) * .12, 1 - jig(m) * .18, 1 + jig(m) * .12);
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + 1.4, m.z, ['#5ad8ff', '#bfe8ff', WHITE], { n: 36, speed: 4, up: 4, g: 5, life: 1.2 }); ctx.emit(m.x, m.y + 1.4, m.z, '#ff9a2a', { n: 1, speed: .5, up: 6, g: 9, life: 1.2, size: .35 }); ctx.tone(900, 200, .25, 'sine', .1); }
  });

  // a crater with an appetite: it sinks into the dust and comes up around your ankles
  critter('moon', 'gulper', 'Crater Gulper', { hp: 60, speed: 1.9, reach: 6, wind: 1.1, rest: 2.4, dmg: 16, r: .62, xp: 18, burrow: true, colors: ['#a4a2b8', '#b8a488', '#8a90c0'] }, (R, c) => {
    const hi = tint(c, '#fff0d8', .5), lo = shade(c, .78), gum = '#ff4a80';
    c = tint(c, '#d8c0ff', .28);
    const sink = R.joint(R.root);
    sink.add([...disc(0, .05, 0, .58, .08, '#1a1024'), [-.86, .06, .3, .16, .12, .16, lo, 'stone', 0, .5], [.82, .05, -.42, .12, .1, .12, c, 'stone', 0, .9]]);
    const front = R.joint(sink, 0, .14, 0), back = R.joint(sink, 0, .14, 0);
    const mound = R.joint(R.root);                                   // stays on the surface while it tunnels
    ring(9, (x, z, a, k) => mound.glow([[x * (.5 + (k % 3) * .09), .04 + (k % 2) * .04, z * (.5 + (k % 3) * .09), .17, .11 + (k % 2) * .08, .17, k % 2 ? '#c4bcd8' : '#8a82a0', 'stone', 0, a + k]]));
    ring(12, (x, z, a, k) => {
      const j = z > 0 ? front : back, tall = .24 + (k % 3) * .08, big = .34 + (k % 2) * .07;
      j.add([[x * .66, tall / 2 - .12, z * .66, big, tall, .32, [c, hi, lo][k % 3], 'stone', 0, a], [x * .56, tall - .07, z * .56, .085, .2 + (k % 2) * .07, .085, CREAM, 'bone', z * -.3, 0, x * .3]]);
    }, .26);
    const stalks = [-1, 1].map(s => {
      const j = R.joint(sink, s * .52, .26, -.44);
      j.add([[0, .14, 0, .1, .34, .1, gum, 'scale', 0, 0, s * -.18], ...lump(s * .04, .38, 0, .28, .27, .26, '#f4f0ff')]); eye(j, s * .04, .38, .14, .18, DARK, '#d8ff7a'); return j;
    });
    const throat = R.joint(sink, 0, -.7, 0);
    throat.add([...disc(0, .3, 0, .4, .6, '#7a1c3c', 'scale'), ...disc(0, .62, 0, .42, .09, gum, 'scale'), [0, .68, 0, .4, .03, .4, '#2a0614']]);
    ring(6, (x, z) => throat.add([[x * .34, .74, z * .34, .08, .18, .08, CREAM, 'bone']]));
    const tongue = R.joint(sink, 0, .14, .05); tongue.add([[0, 0, .24, .22, .07, .44, '#ff6a94', 'scale'], [0, 0, .5, .17, .06, .12, '#ff86a8']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), k = m.strike, s = 1 - k;
      const erupt = k > 0 ? sin(clamp(s * 1.15) * PI) : 0, gape = k > 0 ? sin(clamp(s * 1.5) * PI) : 0;
      sink.position.y = -w * 1.15 + erupt * .55; sink.rotation.y = w * 3;
      const chew = (1 - a) * clamp(sin(t * 1.3 + m.id) * 3 - 2) * abs(sin(t * 11)) * .2;
      front.rotation.x = -gape * 1.05 - chew - abs(sin(g)) * .18 * a; front.position.y = .14 + abs(sin(g)) * .09 * a + erupt * .3;
      back.rotation.x = gape * .95 + chew + abs(cos(g)) * .18 * a; back.position.y = .14 + abs(cos(g)) * .09 * a + erupt * .3;
      throat.position.y = -.7 + erupt * .95; throat.scale.set(1 + gape * .1, 1, 1 + gape * .1);
      stalks.forEach((j, i) => { const s2 = i ? 1 : -1; j.rotation.set(sin(t * 1.7 + i * 2.3 + m.id) * .2 - w * .4, 0, s2 * (sin(t * 2.2 + i + m.id) * .14 - gape * .4)); j.scale.y = 1 - w * .5 + erupt * .25; });
      tongue.rotation.set(-gape * .9 + sin(t * 2.4 + m.id) * .08, sin(t * 1.6 + m.id) * .5 * (1 - w), 0); tongue.visible = w < .6;
      mound.visible = w > .15 && k <= 0; mound.rotation.y = w * 9; mound.scale.set(1 + sin(t * 23) * .06 * w, .5 + w + abs(sin(t * 17)) * .5, 1 + sin(t * 23) * .06 * w);
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .4, m.z, ['#a4a2b8', '#c8c6d8', '#c8406a'], { n: 40, speed: 5, up: 4, g: 4, life: 1.4 }); ctx.tone(160, 40, .5, 'sawtooth', .12); }
  });

  // the moon really is cheese, and somebody lives in this piece
  critter('moon', 'cheese', 'Moon Cheese', { hp: 38, speed: 2.2, reach: 1.4, wind: .6, rest: 1.3, dmg: 9, r: .42, xp: 10, colors: ['#ffd23d', '#b8e06a', '#e8e8c0'] }, (R, c) => {
    const rind = shade(c, .72), hole = shade(c, .55), mouse = '#e0d8f4';
    const body = R.joint(R.root, 0, .24, 0);
    for (let k = 0; k < 5; k++) body.add([[0, .22, -.34 + k * .19, .92 - k * .18, .46 - k * .006, .19, c, 'sand']]);
    body.add([[0, .22, -.47, .96, .5, .07, rind, 'crack']]);
    for (const s of [-1, 1]) body.add([[s * .285, .22, .03, .06, .455, .87, c, 'sand', 0, s * -.443]]);      // smooth cut sides
    for (const [x, y, z, s] of [[.492, .28, -.34, .14], [.402, .14, -.15, .1], [.312, .32, .04, .09], [-.492, .16, -.34, .11], [-.402, .3, -.15, .14], [-.222, .18, .23, .08]]) { const turn = x > 0 ? -.443 : .443; body.add([[x, y, z, .014, s, s, hole, 'plain', 0, turn], [x, y, z, .018, s * 1.3, s * .5, hole, 'plain', 0, turn]]); }
    body.add([[.18, .455, -.28, .13, .012, .13, hole], [-.22, .455, -.36, .09, .012, .09, hole], [0, .455, -.12, .3, .016, .3, hole]]);
    const rat = R.joint(body, 0, .46, -.12); rat.scale.setScalar(1.3);
    rat.add([[0, .1, 0, .26, .22, .24, mouse, 'fur'], [0, .07, .15, .14, .11, .11, mouse, 'fur'], [0, .09, .215, .055, .055, .035, '#ff7a9a'],
      [-.16, .26, -.02, .16, .16, .04, mouse, 'fur'], [.16, .26, -.02, .16, .16, .04, mouse, 'fur'], [-.16, .26, .004, .09, .09, .014, '#ff9ab0'], [.16, .26, .004, .09, .09, .014, '#ff9ab0'],
      [-.14, .06, .16, .14, .012, .012, WHITE, 'plain', 0, 0, .2], [.14, .06, .16, .14, .012, .012, WHITE, 'plain', 0, 0, -.2], [0, .02, .2, .05, .05, .012, WHITE]]);
    eye(rat, -.065, .15, .125, .085); eye(rat, .065, .15, .125, .085);
    const flag = R.joint(rat, .17, .06, -.04); flag.add([[0, .2, 0, .022, .42, .022, IRON, 'metal'], [.09, .36, 0, .17, .11, .014, '#e8383a', 'cloth']]);
    const legs = [-1, 1].map(s => { const j = R.joint(body, s * .24, .02, -.2); j.add([[0, -.1, 0, .09, .18, .09, rind], [0, -.21, .06, .15, .08, .22, rind]]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .8 * a);
      body.position.set(0, .24 + abs(sin(g)) * .09 * a + swing(m, 0, .1, -.02), swing(m, 0, -.14, .34));
      body.rotation.set(swing(m, 0, -.28, .12), 0, sin(g) * .14 * a + sin(t * 1.5 + m.id) * .025);
      body.scale.set(1 + jig(m) * .14, 1 - jig(m) * .2, 1 + jig(m) * .14);
      const hide = w || k ? 0 : clamp(sin(t * .8 + m.id * 2) * 4 - 3);
      rat.position.y = .46 - hide * .2 + w * .03 + sin(t * 3 + m.id) * .012; rat.scale.y = 1.3 * (1 - hide * .35); rat.rotation.x = swing(m, 0, -.3, .5);
      rat.rotation.y = sin(t * 1.4 + m.id) * .6 * (1 - hide) * (1 - a); flag.rotation.z = sin(t * 3.4 + m.id) * .3 + sin(g) * .3 * a - w * .7;
    };
  }, {
    death(m, ctx) {
      ctx.emit(m.x, m.y + .5, m.z, ['#ffd23d', '#fff0a0'], { n: 26, speed: 4, up: 3, g: 6 });
      if (data(m).kin) return;
      for (const s of [-1, 1]) { const x = m.x + s * .9, z = m.z; if (!free(ctx, x, z)) continue; const o = ctx.spawnKin(m, x, z); if (o) data(o).kin = 1; }
    }
  });

  /* =============== 12. Graveyard of Giant Blades =============== */

  // a sharpening imp who log-rolls on a giant's whetstone, throwing sparks
  critter('blades', 'grinder', 'Whetstone Imp', { hp: 70, speed: 2.1, reach: 7, wind: .9, rest: 2.3, dmg: 18, r: .52, xp: 19, charge: true, colors: ['#e05a2a', '#c8305a', '#3a8ac8'] }, (R, c) => {
    const rock = '#c0b4d0', scar = '#554a62', skin = '#a8e070', leather = '#7a4a28';
    const wheel = R.joint(R.root, 0, .62, 0);
    for (let k = 0; k < 4; k++) wheel.add([[0, 0, 0, .36 - k * .004, 1.2, .5, rock, 'stone', k * PI / 4]]);
    for (const s of [-1, 1]) {
      wheel.add([[s * .186, .34, .02, .014, .1, .34, scar, 'crack'], [s * .186, -.2, .28, .014, .3, .09, scar, 'crack'], [s * .186, -.26, -.24, .014, .1, .2, scar, 'crack'], [s * .22, 0, 0, .1, .26, .26, IRON, 'metal'], [s * .36, 0, 0, .2, .09, .09, '#8a5a30', 'wood']]);
      wheel.glow([[s * .19, .06, -.38, .012, .1, .1, '#8ac8ff', 'plain', .785]]);
      for (let k = 0; k < 4; k++) wheel.glow([[s * .187, sin(k * PI / 2 + .4) * .5, cos(k * PI / 2 + .4) * .5, .012, .07, .2, '#f0e8ff', 'stone', -k * PI / 2 - .4]]);
    }
    const imp = R.joint(R.root, 0, 1.4, 0);
    imp.add([[0, .2, 0, .26, .28, .22, skin], [0, .17, .115, .24, .3, .03, leather, 'cloth'], [0, .48, .02, .34, .28, .28, skin], [0, .66, 0, .36, .1, .32, c, 'cloth'], [0, .74, -.06, .2, .09, .2, c, 'cloth'],
      [-.24, .54, 0, .18, .08, .05, skin, 'plain', 0, 0, -.4], [.24, .54, 0, .18, .08, .05, skin, 'plain', 0, 0, .4], [0, .38, .165, .18, .05, .012, DARK], [-.05, .395, .175, .045, .045, .012, CREAM, 'bone'],
      [-.085, .5, .165, .135, .12, .035, BRASS, 'metal'], [.085, .5, .165, .135, .12, .035, BRASS, 'metal']]);
    imp.glow([[-.085, .5, .19, .08, .07, .012, '#ffe08a'], [.085, .5, .19, .08, .07, .012, '#ffe08a']]);
    const arms = [-1, 1].map(s => { const j = R.joint(imp, s * .14, .3, 0); j.add([[s * .14, 0, 0, .28, .08, .08, skin], [s * .3, 0, 0, .11, .11, .11, leather, 'cloth']]); if (s > 0) j.add([[.31, .14, 0, .05, .3, .05, '#8a5a30', 'wood'], [.31, .32, 0, .2, .13, .13, IRON, 'metal']]); return j; });
    const legs = [-1, 1].map(s => { const j = R.joint(imp, s * .09, .08, 0); j.add([[0, -.1, 0, .09, .2, .09, skin], [0, -.21, .05, .12, .08, .18, leather, 'cloth']]); return j; });
    const sparks = R.joint(R.root, 0, .1, -.56);
    for (let k = 0; k < 7; k++) sparks.glow([[(k - 3) * .08, .06 + (k % 3) * .11, -.06 - (k % 4) * .12, .045, .045, .16 + (k % 2) * .08, k % 2 ? '#ffd23d' : '#fff6c8', 'plain', .5 + (k % 3) * .2, (k - 3) * .14]]);
    return (m, t) => {
      const rush = m.charging > 0, a = m.moving, w = ease(clamp(m.wind)), run = rush ? 1 : a;
      wheel.rotation.x = m.gait * 1.1 + (rush ? t * 16 : 0) - w * w * 9;
      const p = t * (rush ? 24 : 11 + w * 16), idle = sin(t * 1.6 + m.id);
      imp.position.set(idle * .04 * (1 - run), 1.38 + abs(sin(p)) * .06 * max(run, w), rush ? -.08 : 0);
      imp.rotation.set(rush ? .45 : -w * .4 + run * .12, sin(t * .8 + m.id) * .4 * (1 - run) * (1 - w), idle * .1 * (1 - run));
      legs.forEach((l, i) => l.rotation.x = sin(p + i * PI) * .9 * max(run, w * .8));
      arms.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.set(0, rush ? s * .6 : 0, s * (sin(t * (4 + run * 8) + i * 2 + m.id) * .45 * (.3 + run) + (i ? swing(m, .1, 1.3, -.4) : w * .7))); });
      sparks.visible = rush || w > .35; sparks.scale.setScalar(rush ? 1.3 + sin(t * 40) * .25 : .4 + w * .6 + sin(t * 37) * .1); sparks.rotation.z = sin(t * 23) * .25;
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .7, m.z, ['#948aa0', '#ffd23d', '#fff6c8'], { n: 36, speed: 6, up: 4, g: 12 }); ctx.tone(1800, 500, .3, 'sawtooth', .08); }
  });

  // a broken halberd pogoing on its point, and a very good lightning rod
  critter('blades', 'pike', 'Storm Pike', { hp: 45, speed: 3, reach: 5, wind: .7, rest: 1.7, dmg: 14, r: .34, xp: 16, leaper: true, colors: ['#c8283a', '#5a3ac8', '#2a8a9a'] }, (R, c) => {
    const steel = '#dce2ff', edge = '#ffffff', wood = '#b88450', zap = '#8ac8ff';
    const hop = R.joint(R.root);
    hop.add([[0, .07, 0, .06, .14, .06, edge, 'metal'], [0, .2, 0, .12, .14, .12, steel, 'metal'], [0, .29, 0, .24, .06, .24, IRON, 'metal']]);
    const spring = R.joint(hop, 0, .32, 0);
    for (let k = 0; k < 5; k++) spring.add([[0, k * .07, 0, k % 2 ? .26 : .2, .035, k % 2 ? .2 : .26, IRON, 'metal', 0, k * .5, k % 2 ? .12 : -.12]]);
    const pole = R.joint(hop, 0, .66, 0);
    pole.add([[0, 0, 0, .56, .08, .12, wood, 'wood'], [-.3, 0, 0, .09, .13, .15, IRON, 'metal'], [.3, 0, 0, .09, .13, .15, IRON, 'metal'], [0, .5, 0, .11, .98, .11, wood, 'wood'], [0, .3, 0, .14, .09, .14, IRON, 'metal'], [0, .92, 0, .16, .1, .16, GOLD, 'metal']]);
    const head = R.joint(pole, 0, 1.06, 0); head.scale.setScalar(1.22);
    head.add([[0, 0, 0, .15, .28, .15, GOLD, 'metal'], [0, .0, .2, .09, .4, .28, steel, 'metal'], [0, .0, .36, .06, .56, .08, edge, 'metal'], [0, .21, .29, .065, .14, .14, steel, 'metal', .6], [0, -.21, .29, .065, .14, .14, steel, 'metal', -.6],
      [0, .04, -.2, .07, .12, .26, steel, 'metal'], [0, -.03, -.34, .06, .16, .08, steel, 'metal'], [0, .34, 0, .09, .4, .09, steel, 'metal'], [0, .58, 0, .045, .14, .045, edge, 'metal']]);
    for (const s of [-1, 1]) { head.glow([[s * .052, .02, .18, .012, .15, .18, zap], [s * .068, .02, .22, .006, .05, .05, WHITE]]); head.add([[s * .062, .01, .2, .008, .11, .05, DARK], [s * .06, .12, .18, .02, .05, .22, DARK, 'plain', -.25]]); }
    const cloth = R.joint(pole, 0, .86, -.06), rag = R.joint(cloth, 0, -.04, -.28);
    cloth.glow([[0, -.17, -.17, .035, .44, .34, c, 'cloth'], [0, -.17, -.17, .042, .1, .1, '#ffe86a', 'metal', .785]]); rag.glow([[0, -.13, -.09, .03, .3, .2, shade(c, .7), 'cloth'], [0, -.31, -.14, .028, .1, .07, shade(c, .7), 'cloth'], [0, .02, -.22, .028, .07, .09, c, 'cloth']]);
    const arcs = R.joint(head, 0, .6, 0);
    for (const [x, y, rz] of [[.08, .06, -.8], [.17, .02, .7], [.26, .09, -.5], [-.09, .08, .9], [-.18, .03, -.6], [-.25, .1, .8], [.02, .14, .3]]) arcs.glow([[x, y, 0, .035, .15, .035, x > 0 ? zap : '#eef8ff', 'plain', 0, 0, rz]]);
    return (m, t) => {
      const a = m.moving, air = m.leap > 0, w = ease(clamp(m.wind)), c1 = abs(sin(m.gait * 1.5)), h = c1 * .5 * a + abs(sin(t * 3 + m.id)) * .07 * (1 - a) * (1 - w);
      hop.position.y = air ? sin(clamp(1 - m.leap / .45) * PI) * .8 : h;
      hop.rotation.set(air ? 1.05 : a * .16 + swing(m, 0, -.3, .55), 0, sin(t * 1.9 + m.id) * .09 * (1 - a));
      const squash = air ? -.2 : clamp(1 - h * 7) * .3 * max(a, .3) + w * .55;
      spring.scale.y = 1 - squash; pole.position.y = .66 - squash * .32;
      head.rotation.y = sin(t * .9 + m.id) * .8 * (1 - a) * (1 - w) * (m.strike > 0 ? 0 : 1);
      cloth.rotation.set(a * .5 + sin(t * 3.6 + m.id) * .15 + (air ? 1 : 0), sin(t * 2.2 + m.id) * .3, 0); rag.rotation.x = sin(t * 4.6 + m.id - 1) * .4 + a * .4;
      arcs.visible = w > 0 || sin(t * 9 + m.id * 5) * sin(t * 23) > .15; arcs.rotation.y = Math.floor(t * 14) * 1.9; arcs.scale.setScalar(1 + w * .9);
    };
  }, {
    every: 5.5,
    act(m, ctx, t) {
      if (!t || far(m, t) > 8) return;
      ctx.warn({ x: m.x, z: m.z, r: 1.8, time: 1.2, color: '#8ac8ff', fx: 'boom', dmg: 13, knock: 10 });
      ctx.emit(m.x, m.y + 2.4, m.z, ['#8ac8ff', WHITE], { n: 14, speed: 2, up: 3, g: -2 }); ctx.tone(200, 1600, .5, 'sawtooth', .06);
    }
  });

  /* =============== 13. the Walking Mountain =============== */

  // a climbers' cairn that shuffles about and falls on people, then stacks itself again
  critter('titanwalk', 'cairn', 'Toppling Cairn', { hp: 90, speed: 1.5, reach: 2.2, wind: 1.1, rest: 2, dmg: 20, r: .5, xp: 20, colors: ['#9a9488', '#a88a78', '#7a8a9c'] }, (R, c) => {
    // every stone its own colour and lighter than the meadow, with a dark seam between them
    const warm = tint(c, '#ffe8c0', .45), cool = tint(c, '#b8d0ff', .42), pale = tint(c, WHITE, .5);
    const tones = [cool, warm, pale, cool, warm], seam = shade(c, .34), moss = '#a8e83a', rune = '#4affd8';
    const spec = [[.94, .36, .78], [.76, .31, .68], [.66, .31, .58], [.52, .27, .5], [.66, .5, .56]];
    let floor = 0;
    const stones = spec.map(([w, h, d], k) => {
      const y = floor + h / 2; floor += h - .012;
      const j = R.joint(R.root, 0, y, 0);
      j.add([[0, .02, 0, w, h * .82, d * .84, tones[k], 'stone'], [0, .02, 0, w * .82, h * .9, d, tones[k], 'stone', 0, k % 2 ? .16 : -.16], [0, -h * .46, 0, w * .72, h * .12, d * .72, seam, 'stone'], [(k % 2 ? -1 : 1) * w * .3, h * .46, d * .06, w * .36, .07, d * .56, moss, 'leaf', 0, k]]);
      return { j, y };
    });
    const top = stones[4].j;
    for (const s of [-1, 1]) { top.add([[s * .15, .03, .275, .23, .2, .03, seam, 'stone'], [s * .17, .165, .3, .28, .09, .11, seam, 'stone', 0, 0, s * .3]]); top.glow([[s * .15, .02, .296, .16, .13, .014, '#ffd83a'], [s * .14, .01, .308, .06, .09, .01, '#8a2a08'], [s * .18, .055, .312, .035, .035, .008, WHITE]]); }
    top.add([[0, -.14, .29, .36, .09, .02, DARK], [-.1, -.115, .305, .07, .06, .014, CREAM, 'bone'], [.09, -.16, .305, .07, .06, .014, CREAM, 'bone'], [0, .3, -.04, .04, .22, .04, '#6a4828', 'bark']]);
    top.glow([[-.08, .29, -.04, .24, .1, .2, moss, 'leaf'], [.05, .43, -.04, .14, .09, .12, '#ff6a9a', 'leaf'], [.05, .48, -.04, .06, .05, .06, '#ffe23a'], [.2, .31, .08, .12, .11, .11, '#5ac8ff', 'fur'], [.2, .41, .11, .09, .09, .09, '#5ac8ff', 'fur'], [.2, .4, .18, .04, .035, .06, '#ffb02e']]);
    for (const [k, list] of [[1, [[0, .02, .345, .06, .2, .01], [.07, .07, .345, .1, .045, .01], [-.07, -.04, .345, .1, .045, .01]]], [3, [[-.08, 0, .256, .045, .14, .01], [.02, .045, .256, .16, .04, .01], [.08, -.02, .256, .045, .1, .01]]]]) stones[k].j.glow(list.map(b => [...b, rune]));
    const flags = R.joint(top, -.32, .18, -.06);
    ['#ff3a3a', '#ffe23a', '#3a9aff', '#ffffff'].forEach((col, k) => flags.glow([[-.1 - k * .15, -.04 - k * .06, 0, .16, .014, .014, '#5a4a3a', 'cloth', 0, 0, .4], [-.1 - k * .15, -.13 - k * .06, 0, .12, .15, .014, col, 'cloth']]));
    const fists = [-1, 1].map(s => { const j = R.joint(R.root, s * .66, .82, .08); j.add([...lump(0, 0, 0, .34, .3, .32, s > 0 ? warm : cool, 'stone'), [0, -.02, .17, .22, .09, .04, seam, 'stone'], [s * -.06, .15, 0, .18, .05, .2, moss, 'leaf']]); return { j, s }; });
    const feet = [-1, 1].map(s => { const j = R.joint(R.root, s * .42, .09, .22); j.add([[0, 0, 0, .3, .18, .38, shade(c, .72), 'stone'], [0, -.02, .21, .22, .11, .08, warm, 'stone']]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, k = m.strike, lean = swing(m, 0, -.34, 1.5), boing = jig(m), w = clamp(m.wind);
      stones.forEach((s, i) => {
        const bend = lean * (.72 + i * .085), shuffle = sin(g - i * .8) * .1 * a, sway = sin(t * 1.5 + i * 1.3 + m.id) * .024 * (1 - a), hop = max(0, sin((t * 1.1 + m.id) % TAU * 3 - i * .9)) ** 6 * (sin(t * .55 + m.id) > .7 ? .07 : 0);
        s.j.position.set(shuffle + sway * i * .7 + (w > .4 ? sin(t * 40 + i * 2) * .03 * w : 0), max(.17, s.y * cos(bend)) + abs(sin(g - i * .5)) * .06 * a * (k > 0 ? 0 : 1) + hop + abs(boing) * i * .09, s.y * sin(bend));
        s.j.rotation.set(bend, sin(t * .8 + i * 2 + m.id) * .12 * (1 - abs(lean)) + sin(g - i) * .18 * a + boing * (i % 2 ? .5 : -.5), shuffle * -.9);
      });
      fists.forEach((f, i) => {
        const swingArm = sin(g + i * PI) * a, up = clamp(w);
        f.j.position.set(f.s * (.66 + up * .12 - (k > 0 ? sin(clamp((1 - k) * 2) * PI) * .3 : 0)), swing(m, .82 + sin(t * 2 + i * 2.4 + m.id) * .08, 1.5, .18), swing(m, .08 + swingArm * .26, -.2, .95));
        f.j.rotation.set(sin(t * 1.4 + i) * .2 + swing(m, swingArm * .5, -.9, .6), f.s * t * .3, f.s * up * .5);
      });
      feet.forEach((f, i) => { const p = g + i * PI; f.position.set((i ? 1 : -1) * .42, .09 + max(0, sin(p)) * .18 * a, .22 + cos(p) * .22 * a); });
      flags.rotation.set(sin(t * 3 + m.id) * .2, sin(t * 2.2 + m.id) * .35, sin(t * 4.3) * .14 - abs(lean) * .5 + boing);
    };
  }, showLane(1.1, 2.2, 1.5, '#c8b08a'));

  // a long-legged bird that brings its own rocks
  critter('titanwalk', 'stork', 'Boulder Stork', { hp: 40, speed: 2.6, reach: 9, wind: 1, rest: 2.4, dmg: 10, r: .38, xp: 15, ranged: '#8a8478', colors: ['#3a5ac8', '#c8383a', '#2a2e42'] }, (R, c) => {
    const down = '#f4f2ea', shin = '#ff7a4a', bill = '#ffab2a', dark = '#2a2a38';
    const body = R.joint(R.root, 0, 1.3, 0);
    body.add([...lump(0, 0, -.02, .46, .4, .62, down, 'fur'), [0, .03, -.38, .28, .12, .26, dark, 'fur', .35], [0, -.06, -.5, .2, .08, .2, c, 'fur', .6]]);
    const wings = [-1, 1].map(s => { const j = R.joint(body, s * .24, .1, .02); j.add([[s * .03, -.08, -.1, .08, .24, .48, c, 'fur', .14], [s * .04, -.13, -.38, .05, .13, .26, dark, 'fur', .3]]); return j; });
    const neck = R.joint(body, 0, .08, .24), neck2 = R.joint(neck, 0, .36, .12), head = R.joint(neck2, 0, .3, -.02);
    neck.add([[0, .18, .06, .14, .42, .14, down, 'fur', .32]]); neck2.add([[0, .15, -.01, .12, .34, .12, down, 'fur', -.08]]);
    head.add([[0, .05, .02, .26, .23, .26, down, 'fur'], [0, .2, -.07, .07, .1, .24, c, 'fur', -.35], [0, .02, .32, .11, .08, .4, bill], [0, 0, .55, .075, .055, .1, bill], [0, -.085, .26, .09, .05, .3, shade(bill, .8), 'plain', .18]]);
    for (const s of [-1, 1]) { eye(head, s * .08, .09, .152, .09); head.add([[s * .085, .16, .16, .11, .035, .02, DARK, 'plain', 0, 0, s * .45]]); }
    const rock = R.joint(head, 0, -.22, .46);
    rock.add([...lump(0, 0, 0, .38, .34, .34, '#8a8478', 'stone'), [-.04, .15, -.02, .2, .06, .2, '#6aa84a', 'leaf'], [.14, -.05, .1, .13, .13, .13, '#a49c90', 'crack', .4, .6]]);
    const legs = [-1, 1].map(s => {
      const hip = R.joint(body, s * .14, -.14, -.02), knee = R.joint(hip, 0, -.52, -.1);
      hip.add([[0, -.26, -.05, .07, .54, .07, shin, 'scale', .19]]);
      knee.add([[0, 0, 0, .11, .11, .11, shin], [0, -.29, .05, .055, .6, .055, shin, 'scale', -.17], [0, -.61, .16, .09, .05, .3, shin], [-.07, -.61, .14, .06, .045, .24, shin, 'plain', 0, -.5], [.07, -.61, .14, .06, .045, .24, shin, 'plain', 0, .5]]);
      return { hip, knee, s };
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.9, w = ease(clamp(m.wind)), k = m.strike;
      const rest = (1 - a) * (1 - w) * (k > 0 ? 0 : 1) * ease(clamp(sin(t * .5 + m.id) * 3));
      legs.forEach((l, i) => {
        const p = g + i * PI, lift = i ? rest : 0;
        l.hip.rotation.x = -sin(p) * .55 * a - lift * .65;
        l.knee.rotation.x = max(0, cos(p)) * 1.1 * a + lift * 1.75;
      });
      body.position.y = 1.3 + abs(sin(g)) * .07 * a + sin(t * 2 + m.id) * .012 - w * .08;
      body.rotation.set(swing(m, 0, -.28, .1), 0, sin(g) * .07 * a - rest * .06);
      neck.rotation.x = swing(m, sin(t * 1.4 + m.id) * .1 + sin(g * 2) * .14 * a, -.95, .35);
      neck2.rotation.x = swing(m, sin(t * 1.4 + m.id - .9) * .1, -.55, .2);
      head.rotation.set(swing(m, 0, .9, -.35), sin(t * .8 + m.id) * .45 * (1 - a) * (1 - w) * (k > 0 ? 0 : 1), 0);
      neck.rotation.x += jig(m) * .5; neck2.rotation.x -= jig(m) * .8; body.position.y += abs(jig(m)) * .08;
      rock.visible = !(k > 0 && k < .93); rock.rotation.z = sin(t * 2.6 + m.id) * .12;
      wings.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.z = s * (w * 1.3 + (k > 0 ? sin(k * PI) * 1.6 : 0) + abs(sin(g)) * .15 * a); });
    };
  }, {
    every: .1,
    act: onWind(1, (m, ctx, t, time) => {
      const d = data(m); d.throws = (d.throws ?? 0) + 1;
      if (d.throws % 2) return;
      ctx.warn({ x: t.x, z: t.z, r: 1.5, time: time + .45, color: '#c8b08a', fx: 'boom', dmg: 15, knock: 10 });
      ctx.tone(700, 120, time + .45, 'triangle', .06);
    })
  });

  // a tortoise that carries a nest: hurt it and the chicks take it personally
  critter('titanwalk', 'nester', 'Nest Tortoise', { hp: 110, speed: 1.3, reach: 1.5, wind: .8, rest: 1.8, dmg: 13, r: .6, xp: 22, guard: true, colors: ['#6a9a48', '#8a7a58', '#4a8a7a'] }, (R, c) => {
    const rim = '#c8b8a0', skin = '#f0d890', chick = '#ffe23d', twig = '#8a5a30', gold = '#ffd860', moss = c;
    c = tint(c, '#ff9a30', .55);
    const body = R.joint(R.root, 0, .4, 0);
    body.glow([[0, .135, -.06, .94, .035, .9, gold], [0, .315, -.07, .72, .035, .72, gold], [0, .49, -.3, .26, .04, .24, moss, 'leaf']]);
    body.add([[0, .04, -.04, 1.04, .18, 1.08, rim, 'stone'], [0, .04, -.04, .9, .17, 1.2, rim, 'stone'], [0, .22, -.06, .88, .22, .88, c, 'scale'], [0, .39, -.08, .66, .18, .66, shade(c, 1.15), 'scale'], [0, -.09, 0, .72, .1, .84, '#e0d0a0'],
      [-.45, .2, .12, .08, .2, .28, rim, 'stone'], [.45, .2, -.2, .08, .2, .3, rim, 'stone'], [.3, .36, .26, .22, .1, .2, rim, 'stone', 0, .6], [-.32, .34, -.34, .2, .12, .22, rim, 'stone', 0, .4], [.36, .44, -.3, .06, .16, .06, '#8ac858', 'leaf']]);
    const nest = R.joint(body, 0, .52, -.1);
    ring(8, (x, z, a, k) => nest.add([[x * .29, .03 + (k % 2) * .04, z * .29, .28, .08, .08, k % 2 ? twig : '#b88a50', 'bark', 0, a]]));
    nest.add([...disc(0, -.01, 0, .26, .05, '#6a4420', 'bark'), [.12, .06, -.14, .11, .14, .11, '#dff4ff']]);
    const chicks = [[-.1, -.04], [.13, .07]].map(([x, z]) => { const j = R.joint(nest, x, .06, z); j.add([[0, .08, 0, .17, .16, .15, chick, 'fur'], [0, .2, .02, .14, .12, .13, chick, 'fur'], [0, .2, .11, .07, .05, .06, '#ff8a1f']]); eye(j, -.042, .23, .088, .045); eye(j, .042, .23, .088, .045); return j; });
    const head = R.joint(body, 0, .04, .54);
    head.add([[0, -.01, -.14, .22, .18, .6, skin, 'scale'], [0, .05, .25, .34, .27, .3, skin, 'scale'], [0, -.02, .42, .2, .1, .07, shade(skin, .7)], [0, .2, .24, .24, .07, .2, c, 'leaf']]);
    for (const s of [-1, 1]) { eye(head, s * .09, .09, .405, .085); head.add([[s * .095, .16, .41, .12, .04, .03, shade(skin, .55), 'scale', 0, 0, s * -.22]]); }
    const legs = [[-.44, .36], [.44, .36], [-.44, -.42], [.44, -.42]].map(([x, z]) => { const j = R.joint(body, x, -.04, z); j.add([[0, -.17, 0, .24, .36, .26, skin, 'scale'], [0, -.33, .14, .2, .06, .06, CREAM, 'bone']]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), angry = health(m) < 1 ? 1 : 0;
      legs.forEach((l, i) => { l.rotation.x = sin(g + [0, PI, PI, 0][i]) * .55 * a + (i < 2 ? swing(m, 0, -.35, .2) : 0); });
      body.position.y = .4 + abs(sin(g)) * .05 * a + sin(t * 1.4 + m.id) * .012;
      body.rotation.set(swing(m, 0, -.18, .1), 0, sin(g) * .08 * a);
      head.position.z = .54 + swing(m, sin(t * 1.1 + m.id) * .04, -.3, .34);
      body.scale.set(1 + jig(m) * .08, 1 - jig(m) * .14, 1 + jig(m) * .08);
      head.rotation.set(swing(m, sin(t * 1.7 + m.id) * .1, -.1, .15), sin(t * .7 + m.id) * .35 * (1 - a) * (1 - w), 0);
      chicks.forEach((j, i) => {
        const p = t * (angry ? 11 : 5) + i * 2.4 + m.id;
        j.position.y = .06 + max(0, sin(p)) * (angry ? .17 : .05) + w * .08; j.rotation.y = sin(t * 1.3 + i * 3 + m.id) * .8; j.scale.y = 1 + max(0, -sin(p)) * .15;
      });
    };
  }, {
    every: 4,
    act(m, ctx, t) {
      if (!t || m.hp >= m.max || far(m, t) > 9) return;
      ctx.warn({ x: t.x, z: t.z, r: .85, time: 1, color: '#ffe23d', dmg: 7, knock: 5 });
      ctx.emit(m.x, m.y + 1.4, m.z, ['#ffe23d', WHITE], { n: 10, speed: 2, up: 4, g: 4 }); ctx.emit(t.x, 2.4, t.z, '#ffe23d', { n: 6, speed: .6, up: -1.5, g: 3, life: 1, size: .22 }); ctx.tone(2200, 1500, .25, 'square', .05);
    },
    death(m, ctx) { scatter(m, ctx, 3, 2, '#ffe23d', 7, 1.1); ctx.tone(2400, 900, .5, 'square', .06); }
  });

  /* =============== 14. the Chocolate Works =============== */

  // a gumball machine gone military: every shot and every dent empties the globe
  critter('choco', 'gumball', 'Gumball Gunner', { hp: 48, speed: 1.8, reach: 9, wind: .8, rest: 1.9, dmg: 10, r: .42, xp: 15, ranged: '#ff5a8a', colors: ['#e0342e', '#3478e0', '#2aa860'] }, (R, c) => {
    const glass = '#dff6ff', balls = ['#ff5a8a', '#5ad8ff', '#ffd23d', '#6ae04a', '#b06aff', '#ff8a2a', WHITE];
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .24, .3, 0); j.add([[0, -.1, 0, .11, .18, .11, IRON, 'metal'], [0, -.22, .05, .2, .14, .3, DARK, 'metal']]); return j; });
    const body = R.joint(R.root, 0, .52, 0);
    body.add([[0, 0, 0, .6, .34, .56, c, 'metal'], [0, -.2, 0, .72, .1, .68, c, 'metal'], [0, .22, 0, .68, .1, .64, BRASS, 'metal'], [0, -.06, .285, .3, .07, .012, DARK], [0, -.17, .36, .2, .12, .16, '#c8ccd8', 'metal'], [.36, 0, 0, .12, .07, .07, BRASS, 'metal'], [.43, 0, 0, .06, .18, .1, BRASS, 'metal']]);
    for (const s of [-1, 1]) { eye(body, s * .15, .09, .29, .13); body.add([[s * .155, .185, .31, .17, .045, .03, DARK, 'plain', 0, 0, s * .4]]); }
    const globe = R.joint(body, 0, .6, 0);
    for (const x of [-.34, .34]) for (const z of [-.31, .31]) globe.glow([[x, 0, z, .035, .66, .035, glass]]);
    globe.glow([[0, .33, .31, .71, .035, .035, glass], [0, .33, -.31, .71, .035, .035, glass], [-.34, .33, 0, .035, .035, .65, glass], [.34, .33, 0, .035, .035, .65, glass], [-.25, .17, .33, .05, .2, .01, WHITE], [-.17, .05, .33, .035, .05, .01, WHITE]]);
    globe.add([[0, .4, 0, .46, .11, .42, c, 'metal'], [0, .5, 0, .14, .11, .14, BRASS, 'metal']]);
    const layers = [0, 1, 2].map(k => {
      const j = R.joint(globe, 0, -.19 + k * .19, 0);
      [[-.2, .13], [0, .17], [.2, .11], [-.11, -.11], [.13, -.13]].slice(0, k === 2 ? 4 : 5).forEach(([x, z], i) => j.glow([[x * (1 - k * .06), (i % 2) * .03, z, .18, .18, .18, balls[(i * 3 + k * 2) % 7], 'plain', 0, i + k]]));
      return j;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), k = m.strike, r = health(m);
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .6 * a);
      body.position.set(sin(t * 49) * .03 * w, .52 + abs(sin(g)) * .06 * a, swing(m, 0, .04, -.2));
      body.rotation.set(swing(m, 0, .22, -.25), sin(t * .8 + m.id) * .15 * (1 - a) * (1 - w), sin(g) * .12 * a);
      globe.rotation.z = -sin(g) * .06 * a + sin(t * 33) * .05 * w + jig(m) * .3; globe.position.y = .6 + abs(jig(m)) * .14;
      layers.forEach((j, i) => { j.visible = i === 0 || r > i / 3; j.position.x = sin(t * (w ? 27 : 2.2) + i * 2 + m.id) * (.012 + w * .045); j.position.y = -.19 + i * .19 + abs(sin(t * 19 + i * 2)) * .08 * w + abs(sin(g * 2 + i)) * .02 * a; });
    };
  }, {
    death(m, ctx) { scatter(m, ctx, 5, 2.1, '#ff5a8a', 8, 1, .7); ctx.emit(m.x, m.y + 1.1, m.z, ['#ff5a8a', '#5ad8ff', '#ffd23d', '#6ae04a'], { n: 45, speed: 7, up: 5, g: 14 }); ctx.tone(600, 1500, .35, 'square', .07); }
  });

  // a marshmallow that escaped the fire on its own skewer, and toasts as you hurt it
  critter('choco', 'mallow', 'Runaway Mallow', { hp: 44, speed: 2.7, reach: 1.4, wind: .55, rest: 1.2, dmg: 9, r: .42, xp: 12, colors: ['#fff6ee', '#ffc8dc', '#d4ffe4'] }, (R, c) => {
    const soft = '#fffaf6', side = '#ece0ee', under = '#cdbad8', gold = '#f0a020', burnt = '#4a2814', cocoa = '#5a2c14';
    const body = R.joint(R.root, 0, .52, 0);
    // a plump round marshmallow, unlit so it stays snowy, shaded face by face
    body.glow([[0, .18, 0, .7, .72, .56, soft], [0, .18, 0, .56, .715, .7, side], [0, .18, 0, .56, .71, .56, soft, 'plain', 0, .785], [0, .57, 0, .52, .1, .52, soft, 'plain', 0, .785], [0, -.21, 0, .54, .09, .54, under, 'plain', 0, .785]]);
    body.glow([[-.23, .14, .356, .14, .08, .012, '#ff7aa0'], [.23, .14, .356, .14, .08, .012, '#ff7aa0']]);
    body.add([[0, .09, .358, .2, .16, .014, '#4a0c20'], [0, .05, .368, .13, .06, .012, '#ff5a70'], [0, .155, .368, .12, .03, .012, WHITE], [-.16, .43, .36, .17, .045, .02, DARK, 'plain', 0, 0, .3], [.16, .43, .36, .17, .045, .02, DARK, 'plain', 0, 0, -.3],
      // a cap of melted chocolate, running down
      [0, .63, 0, .42, .06, .42, cocoa], [0, .625, 0, .42, .055, .42, cocoa, 'plain', 0, .785], [-.2, .52, .28, .1, .2, .08, cocoa], [.14, .57, .33, .09, .11, .05, cocoa], [.33, .47, .1, .06, .28, .1, cocoa], [-.3, .53, -.14, .08, .16, .1, cocoa]]);
    body.glow([[-.13, .665, .1, .05, .02, .14, '#ff5a8a', 'plain', 0, .5], [.12, .665, -.06, .05, .02, .14, '#5ad8ff', 'plain', 0, -.6], [.02, .665, .14, .05, .02, .12, '#ffe23a', 'plain', 0, 1.3]]);
    eye(body, -.155, .3, .36, .18); eye(body, .155, .3, .36, .18);
    const golden = R.joint(body);
    golden.add([[0, .686, 0, .36, .02, .36, gold, 'sand'], [-.355, .24, 0, .012, .4, .4, gold, 'sand'], [.355, .2, .03, .012, .36, .34, gold, 'sand'], [0, .2, -.356, .42, .42, .014, gold, 'sand'], [.12, -.06, .356, .28, .12, .012, gold, 'sand']]);
    const black = R.joint(body);
    black.add([[.02, .7, -.02, .28, .025, .26, burnt, 'crack'], [-.364, .38, -.05, .016, .22, .26, burnt, 'crack'], [.364, .34, .02, .016, .18, .2, burnt, 'crack'], [.24, .5, .36, .18, .14, .014, burnt, 'crack'], [-.08, .26, -.366, .28, .24, .016, burnt, 'crack'], [-.25, -.02, .358, .13, .14, .014, burnt, 'crack']]);
    const stick = R.joint(body, 0, .28, -.26);                      // still on its toasting stick
    stick.add([[0, .26, -.24, .075, .075, .82, '#c88a48', 'wood', .82], [0, -.1, .16, .06, .06, .26, '#c88a48', 'wood', .82], [0, .55, -.55, .12, .12, .1, burnt, 'crack', .82]]);
    stick.glow([[0, .61, -.61, .1, .1, .1, '#ff7a1f', 'plain', .6, .7], [0, .68, -.63, .06, .1, .06, '#ffd23d', 'plain', 0, .785]]);
    const flames = R.joint(body, 0, .66, -.04);
    flames.glow([[-.18, .1, 0, .15, .26, .15, '#ff6a1f', 'plain', 0, .785], [.18, .08, -.06, .13, .22, .13, '#ff6a1f', 'plain', 0, .785], [0, .19, -.02, .17, .38, .17, '#ffb02e', 'plain', 0, .785], [0, .15, .07, .09, .2, .09, '#fff2a8']]);
    const arms = [-1, 1].map(s => { const j = R.joint(body, s * .37, .1, .02); j.glow([[s * .1, -.05, 0, .22, .17, .17, side], [s * .22, -.07, 0, .1, .2, .19, soft]]); return j; });
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .18, .32, 0); j.glow([[0, -.12, 0, .2, .2, .2, under], [0, -.26, .06, .24, .11, .32, side]]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.5, w = ease(clamp(m.wind)), r = health(m), fire = r < .42 ? 1 : 0, boing = jig(m);
      golden.visible = r < .75; black.visible = r < .55; flames.visible = !!fire;
      const squish = sin(g * 2) * .14 * a + sin(t * 2.4 + m.id) * .028 - boing * .28;
      body.position.y = .52 + abs(sin(g)) * .18 * a + swing(m, 0, -.11, .14);
      body.scale.set(1 - squish * .7 + swing(m, 0, .2, -.13), 1 + squish + swing(m, 0, -.22, .24), 1 - squish * .7 + swing(m, 0, .2, -.13));
      body.rotation.set(swing(m, 0, -.3, .1), fire * sin(t * 13) * .15 + sin(t * .9 + m.id) * .16 * (1 - a) * (1 - w), sin(g) * .16 * a);
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .9 * a);
      arms.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.set(swing(m, 0, .7, -1.5), 0, s * (fire ? 1.3 + sin(t * 19 + i * 2) * .5 : swing(m, sin(t * 2 + i + m.id) * .18 + abs(sin(g)) * .45 * a, 1.2, -.2) - boing)); });
      stick.rotation.set(sin(g * 2 - 1.2) * .2 * a + sin(t * 2.1 + m.id) * .05 + boing * .8, 0, sin(g - 1) * .18 * a + sin(t * 31) * .05 * w);
      flames.scale.set(1 + sin(t * 17 + m.id) * .12, 1 + sin(t * 23 + m.id) * .3, 1); flames.rotation.y = t * 3;
    };
  }, {
    every: 1.2,
    act(m, ctx) { if (m.hp < m.max * .42) { ctx.warn({ x: m.x, z: m.z, r: .85, time: 1, color: '#ff8a1f', dmg: 7, knock: 5 }); ctx.emit(m.x, m.y + .2, m.z, ['#ff6a1f', '#ffb02e'], { n: 6, speed: 1, up: 2, g: -2 }); } },
    death(m, ctx) { ctx.warn({ x: m.x, z: m.z, r: 1.8, time: 1, color: '#e8a840', dmg: 10, knock: 7 }); ctx.emit(m.x, m.y + .7, m.z, ['#fff6ee', '#e8a840', '#8a4a26'], { n: 30, speed: 4, up: 3, g: 8 }); ctx.tone(300, 80, .3, 'sine', .12); }
  });

  // two peppermints joined by a rope of taffy: they walk by swinging round each other, then whirl
  critter('choco', 'taffy', 'Taffy Twins', { hp: 65, speed: 2.1, reach: 2.2, wind: .9, rest: 1.8, dmg: 14, r: .7, xp: 18, spin: true, colors: ['#e8283a', '#20a870', '#8a48d8'] }, (R, c) => {
    const white = '#fff8f0', taffy = tint(c, WHITE, .5);
    const spin = R.joint(R.root);
    const twins = [-1, 1].map(s => {
      const j = R.joint(spin, s * .76, .62, 0); j.scale.setScalar(1.16);
      j.add([...face(0, 0, 0, .29, .26, white), [0, 0, .136, .1, .5, .012, c], [0, 0, .139, .5, .1, .012, c], [0, 0, -.136, .1, .5, .012, c], [0, 0, -.139, .5, .1, .012, c],
        [s * .34, 0, 0, .12, .26, .09, c, 'cloth'], [s * .44, 0, 0, .1, .38, .06, taffy, 'cloth'], [0, -.12, .15, .2, s > 0 ? .11 : .05, .014, DARK]]);
      eye(j, -.1, .08, .15, .14, DARK, WHITE, s * -.14); eye(j, .1, .08, .15, .14, DARK, WHITE, s * -.14);
      j.add([[-.1, -.37, 0, .07, .2, .07, DARK], [.1, -.37, 0, .07, .2, .07, DARK], [-.1, -.56, .05, .13, .1, .2, c], [.1, -.56, .05, .13, .1, .2, c]]);
      return { j, s };
    });
    const strand = [-1, 0, 1].map(k => { const j = R.joint(spin, k * .34, .62, 0); j.glow([[0, 0, 0, .34, .19, .16, tint(c, WHITE, .72), 'cloth'], [-.07, 0, 0, .08, .2, .17, c, 'cloth'], [.09, 0, 0, .06, .195, .165, c, 'cloth']]); return { j, k }; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.6, w = ease(clamp(m.wind)), k = m.strike;
      const apart = swing(m, .76 + sin(t * 1.8 + m.id) * .09 * (1 - a), 1.28, .9) + (k > 0 ? sin(k * PI) * .5 : 0);
      spin.rotation.y = k > 0 ? out(1 - k) * TAU * 2 : sin(g) * .75 * a - w * 1.2;
      twins.forEach((q, i) => {
        const lift = max(0, sin(g * 2 + i * PI)) * a;
        q.j.position.set(q.s * apart, .68 + lift * .2 + abs(sin(t * 3 + i * 2)) * .03, 0);
        q.j.rotation.set(0, q.s * (.22 * (1 - a) * (1 - w) * clamp(sin(t * .7 + m.id) * 3)) * -2.4, q.s * (-w * .35 + lift * .2) + (k > 0 ? q.s * .4 * sin(k * PI) : 0));
      });
      const len = max(.3, (apart * 2 - .46) / 3), thin = clamp(1.2 - (apart - .5), .45, 1.3);
      strand.forEach(q => {
        q.j.position.set(q.k * len, .62 - (q.k ? .05 : .13) * thin * (1 - w) + sin(t * 4 + q.k * 2 + m.id) * .025, 0);
        q.j.scale.set(len / .32, thin, thin); q.j.rotation.z = q.k * .18 * thin * (1 - w);
      });
    };
  }, showRing(.9, 2.2, '#ff8ab0'));

  // a copper cocoa kettle on the boil: it rears back and pours a scalding river out in front
  critter('choco', 'kettle', 'Boiling Kettle', { hp: 58, speed: 1.9, reach: 2.8, wind: .9, rest: 2.1, dmg: 13, r: .5, xp: 16, colors: ['#f0925a', '#c8ccd8', '#f0c040'] }, (R, c) => {
    const cocoa = '#5a2a12', milk = '#e8a870', grip = '#3a2418';
    c = tint(c, '#ffe8c0', .55);
    const deep = shade(c, .65);
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .24, .26, 0); j.add([[0, -.1, 0, .11, .17, .11, deep, 'metal'], [0, -.21, .06, .2, .1, .3, grip]]); return j; });
    const body = R.joint(R.root, 0, .6, 0);
    body.add([...lump(0, 0, 0, .82, .68, .76, c, 'plain'), [0, -.35, 0, .62, .08, .58, deep, 'metal'],
      [0, .42, -.36, .11, .3, .09, grip, 'wood'], [0, .6, -.16, .11, .09, .48, grip, 'wood'], [0, .5, .07, .11, .22, .09, grip, 'wood']]);
    body.glow([...[-1, 1].flatMap(s => [[s * .415, .1, .1, .015, .13, .13, '#fff8ec'], [s * .415, -.13, -.14, .015, .11, .11, '#fff8ec'], [s * .415, .06, -.22, .015, .08, .08, '#fff8ec']]), [0, -.27, 0, .84, .06, .5, '#ffd860', 'metal'], [0, -.27, 0, .5, .058, .78, '#ffd860', 'metal'], [-.24, .346, .1, .14, .015, .14, '#fff8ec'], [.2, .346, -.14, .12, .015, .12, '#fff8ec']]);
    for (const s of [-1, 1]) { eye(body, s * .2, .13, .385, .16); body.add([[s * .21, .245, .4, .21, .055, .04, DARK, 'plain', 0, 0, s * .38]]); }
    const lid = R.joint(body, 0, .34, 0);
    lid.add([[0, .03, .06, .48, .08, .4, deep, 'metal'], [0, .11, .06, .15, .11, .15, grip, 'wood'], [0, -.01, .06, .4, .03, .34, cocoa]]);
    const spout = R.joint(body, 0, -.04, .38);
    spout.add([[0, .02, .12, .22, .2, .28, tint(c, '#ffd070', .22), 'metal', -.45], [0, .15, .3, .17, .16, .24, tint(c, '#ffd070', .22), 'metal', -.7], [0, .27, .42, .24, .09, .14, BRASS, 'metal']]);
    const pour = R.joint(spout, 0, .27, .48);
    pour.add([[0, -.02, .1, .18, .16, .24, cocoa, 'cloth', .3], [0, -.2, .3, .2, .34, .2, milk, 'cloth', -.5], [0, -.48, .5, .24, .38, .22, cocoa, 'cloth', -.28], [0, -.72, .68, .72, .08, .62, cocoa, 'cloth'], [0, -.68, .84, .44, .1, .34, milk, 'cloth']]);
    pour.glow([[-.24, -.63, .6, .1, .07, .1, '#ffc890'], [.26, -.64, .84, .08, .06, .08, '#ffc890']]);
    const steam = R.joint(body, 0, .56, .24);
    for (let k = 0; k < 3; k++) steam.glow([[(k - 1) * .1, k * .17, (k % 2) * .06, .1 + k * .045, .1 + k * .035, .1 + k * .045, '#fff0e8', 'plain', 0, k * .7]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .65 * a);
      body.position.set(0, .6 + abs(sin(g)) * .07 * a + sin(t * 31) * .012 * w, swing(m, 0, -.12, .16));
      body.rotation.set(swing(m, 0, -.5, .08), 0, sin(g) * .13 * a + jig(m) * .3);
      body.scale.set(1 + jig(m) * .1, 1 - jig(m) * .14, 1 + jig(m) * .1);
      const boil = abs(sin(t * (w ? 29 : 13) + m.id));
      lid.position.y = .34 + boil * (.025 + w * .16); lid.rotation.z = sin(t * 17 + m.id) * (.05 + w * .25); lid.rotation.x = k > 0 ? sin(k * PI) * .5 : 0;
      pour.visible = k > .12; pour.scale.z = .5 + clamp((1 - k) * 3) * .8; pour.rotation.x = -body.rotation.x - (k > 0 ? sin(k * PI) * .42 : 0);
      steam.position.y = .56 + (t * .6 + m.id) % .3 + w * .2; steam.scale.setScalar(.7 + w * .8 + sin(t * 5 + m.id) * .12); steam.visible = k <= 0;
    };
  }, showLane(.9, 2.8, 1.6, '#c87a40'));

  /* =============== 15. the Frozen Charge =============== */

  // a war drum still beating the advance: each great blow sends a shock ring over the snow
  critter('charge', 'drum', 'Lost War Drum', { hp: 75, speed: 1.6, reach: 3, wind: 1.2, rest: 2.6, dmg: 12, r: .55, xp: 18, spin: true, colors: ['#c8283a', '#2a54c8'] }, (R, c) => {
    const skin = '#f0e2c0', wood = '#8a5a34', ice = '#c8f0ff';
    const drum = R.joint(R.root, 0, .9, 0);
    drum.add([...face(0, 0, 0, .55, .62, c, 'wood'), ...face(0, 0, .33, .57, .08, GOLD, 'metal'), ...face(0, 0, -.33, .57, .08, GOLD, 'metal'), ...face(0, 0, .37, .46, .03, skin, 'cloth'),
      [0, .56, 0, .56, .09, .5, '#f4faff', 'snow']]);
    for (const [x, h] of [[-.34, .2], [-.12, .13], [.16, .24], [.36, .11]]) drum.add([[x, -.54 - h / 2 + .06, .26, .065, h, .065, ice, 'snow']]);
    for (const s of [-1, 1]) { eye(drum, s * .17, .09, .39, .15); drum.add([[s * .18, .22, .405, .22, .06, .03, DARK, 'plain', 0, 0, s * .45], [s * .12, -.2, .395, .2, .055, .02, DARK, 'plain', 0, 0, s * -.3]]); }
    const arms = [-1, 1].map(s => {
      const j = R.joint(drum, s * .52, .02, .06);
      j.add([[s * .16, 0, 0, .3, .1, .1, '#5a4a6a', 'cloth'], [s * .34, 0, 0, .14, .14, .14, '#e8b090'], [s * .34, .2, 0, .06, .4, .06, wood, 'wood'], [s * .34, .43, 0, .2, .2, .2, skin, 'cloth'], [s * .34, .43, 0, .22, .06, .22, c, 'cloth']]);
      return { j, s };
    });
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .25, .38, 0); j.add([[0, -.13, 0, .17, .24, .17, '#3a3a52', 'cloth'], [0, -.3, .07, .26, .14, .38, '#4a3428', 'fur']]); return j; });
    const wave = R.joint(R.root, 0, .14, 0);
    ring(12, (x, z, a) => wave.glow([[x * .7, 0, z * .7, .3, .09, .07, ice, 'plain', 0, a]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .7 * a);
      drum.position.y = .9 + abs(sin(g)) * .08 * a + w * .14 - (k > 0 ? sin(clamp((1 - k) * 2) * PI) * .16 : 0);
      drum.rotation.set(swing(m, 0, -.22, .12), 0, sin(g) * .1 * a);
      const thud = k > 0 ? sin(clamp((1 - k) * 2.2) * PI) : 0;
      drum.scale.set(1 + thud * .2 + w * .06, 1 - thud * .14 + w * .06, 1 + thud * .1);
      arms.forEach((q, i) => {
        const beat = (1 - w) * (k > 0 ? 0 : 1) * max(0, sin(t * (4 + a * 4) + i * PI + m.id));
        q.j.rotation.set(0, -q.s * swing(m, .25 + beat * 1.1, -.25, 1.75), q.s * swing(m, -.35 + beat * .25, .75 + sin(t * 30 + i) * .1, -.75));
      });
      drum.rotation.z += jig(m) * .3; drum.position.y += abs(jig(m)) * .12;
      wave.visible = k > .04; wave.scale.setScalar(.6 + out(1 - k) * 3.6); wave.position.y = .14 + k * .1;
    };
  }, showRing(1.2, 3, '#bfe8ff'));

  // one red soldier, one blue, one snowball, and neither will admit whose fault it is
  critter('charge', 'quarrel', 'Snowball Quarrel', { hp: 35, speed: 2.8, reach: 1.9, wind: 1.1, rest: 1, dmg: 18, r: .6, xp: 14, bomb: true, colors: ['#d8283a', '#2a54c8'] }, (R, c) => {
    const other = c === '#d8283a' ? '#2a54c8' : '#d8283a', ice = '#8ab4f0', snow = '#c4dcff', skin = '#ffc8a0', boot = '#2a2430';
    const ball = R.joint(R.root, 0, .66, 0);
    // a round ball of packed snow, blue in its shadows so it shows on the white field
    ball.glow([[0, 0, 0, 1.16, .7, .7, snow, 'snow'], [0, 0, 0, .7, 1.14, .7, '#eef6ff', 'snow'], [0, 0, 0, .7, .7, 1.14, snow, 'snow'], [0, 0, 0, .98, .98, .66, ice, 'snow'], [0, 0, 0, .66, .98, .98, '#a8c8fa', 'snow'], [0, 0, 0, .98, .66, .98, ice, 'snow'], [0, 0, 0, .86, .86, .86, '#dceaff', 'snow']]);
    ball.glow([[.3, .34, .34, .24, .2, .2, WHITE, 'snow', .5, .5], [-.34, -.28, .36, .22, .2, .2, '#eef6ff', 'snow', .3, .8], [-.2, .42, -.34, .22, .2, .2, WHITE, 'snow', .2, .4], [.4, -.24, -.3, .2, .2, .2, '#eef6ff', 'snow', .4]]);
    ball.add([[.16, -.14, .6, .4, .07, .05, '#8a5a34', 'wood', 0, 0, .7], [-.6, .12, .16, .1, .22, .3, boot, 'cloth', .6], [.6, -.2, -.12, .09, .28, .28, '#8a8ea8', 'metal', .9], [-.1, -.55, -.24, .3, .08, .08, boot, 'wood', 0, .5]]);
    const rider = R.joint(R.root, 0, .66, 0);
    const soldiers = [[-1, c, .22], [1, other, .04]].map(([s, coat, z]) => {
      const head = R.joint(rider, s * .36, .56, z), trim = s < 0 ? '#ffd23d' : '#ffffff';
      head.glow([[0, -.07, 0, .34, .17, .29, coat, 'cloth'], [0, .34, .0, .36, .13, .33, DARK, 'cloth'], [0, .45, -.01, .3, .14, .28, coat, 'cloth'], [0, .4, .15, .12, .1, .03, '#ffd23d', 'metal'], [s * .06, .6, -.02, .1, .2, .1, trim, 'fur', 0, 0, s * -.25]]);
      head.add([[0, .15, .02, .33, .28, .28, skin], [0, .1, .19, .11, .1, .09, '#ff6a60'], [0, .03, .175, .27, .075, .045, s < 0 ? '#8a4a1a' : '#ffffff', 'fur'], [0, -.035, .165, .13, .06, .012, DARK]]);
      eye(head, -.08, .2, .175, .1, DARK, WHITE, s * -.1); eye(head, .08, .2, .175, .1, DARK, WHITE, s * -.1);
      head.add([[-.085, .275, .19, .12, .035, .02, DARK, 'plain', 0, 0, -.4], [.085, .275, .19, .12, .035, .02, DARK, 'plain', 0, 0, .4]]);
      const arm = R.joint(rider, s * .56, .18, z);
      arm.add([[s * .14, 0, 0, .3, .13, .14, coat, 'cloth'], [s * .3, 0, 0, .14, .14, .14, skin], [s * .3, .3, 0, .075, .52, .035, '#ffffff', 'metal'], [s * .3, .07, 0, .2, .06, .08, '#ffc020', 'metal']]);
      const leg = R.joint(rider, s * .44, -.26, z - .04);
      leg.add([[s * .14, -.04, .1, .32, .15, .16, coat, 'cloth', 0, -s * .5, -s * .25], [s * .3, -.1, .2, .17, .17, .28, boot, 'cloth', 0, s * .3]]);
      return { head, arm, leg, s };
    });
    const fuse = R.joint(rider, 0, .5, -.12);                        // somebody lit a fuse in the middle of it all
    fuse.glow([[0, .1, 0, .06, .24, .06, '#4a3020', 'bark', 0, 0, .15], [-.04, .28, 0, .06, .15, .06, '#4a3020', 'bark', 0, 0, .55]]);
    const spark = R.joint(fuse, -.09, .37, 0);
    spark.glow([[0, 0, 0, .17, .17, .17, '#ff7a1a', 'plain', .6, .7], [0, 0, 0, .24, .07, .07, '#ffd23d', 'plain', 0, 0, .785], [0, 0, 0, .07, .24, .07, '#ffd23d', 'plain', 0, 0, .785], [0, 0, 0, .09, .09, .09, '#fff8d0']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), shake = w * w;
      ball.rotation.x = m.gait * 1.5; ball.scale.setScalar(1 + w * .3 + sin(t * 33) * .06 * shake);
      ball.position.set(sin(t * 52) * .08 * shake, .66 + abs(sin(m.gait * 1.5)) * .1 * a + w * .14 + sin(t * 2.2 + m.id) * .015, 0);
      rider.position.copy(ball.position); rider.position.y += w * .12; rider.rotation.set(a * .22, sin(m.gait * .9) * .35 * a, sin(m.gait * 1.5) * .18 * a + sin(t * 1.7 + m.id) * .05);
      const row = (1 - w) * (1 - a) * clamp(sin(t * 1.1 + m.id) * 3 + .8);
      soldiers.forEach((q, i) => {
        const shout = sin(t * 9 + i * PI + m.id), clash = max(0, shout) * row;
        q.head.position.x = q.s * (.36 - clash * .08); q.head.rotation.set(shout * .16 * row - w * .35, -q.s * 1.15 * row + sin(t * 40 + i) * .35 * shake, q.s * (shake * .4 + clash * .2) + sin(m.gait * 3 - 1 + i) * .2 * a);
        q.arm.rotation.set(swing(m, -a * .5, -.9, .6), 0, q.s * (row * (.3 - max(0, shout) * 1.15) + w * .95 + sin(t * 5 + i * 3) * .2 * a));
        q.leg.rotation.set(sin(t * (6 + a * 8 + w * 20) + i * 2) * (.3 + a * .5 + w * .6), 0, 0);
      });
      spark.scale.setScalar(.8 + sin(t * 27) * .2 + w * 1.5); spark.rotation.z = t * 9; fuse.scale.y = 1 - w * .5;
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .7, m.z, ['#ffffff', '#c8e4ff'], { n: 44, speed: 7, up: 4, g: 9 }); scatter(m, ctx, 2, 2.2, '#d8f0ff', 9, 1, .7); ctx.tone(400, 100, .3, 'sawtooth', .1); }
  });

  // a soldier still in his block of ice, hopping, until you chip him out and he sneezes
  critter('charge', 'icecube', 'Frozen Private', { hp: 60, speed: 2.4, reach: 1.5, wind: .6, rest: 1.3, dmg: 12, r: .46, xp: 15, weave: true, colors: ['#d8283a', '#2a54c8', '#2a8a5a'] }, (R, c) => {
    const skin = '#b8d4ee', ice = '#c8f0ff', black = '#22263a';
    const hop = R.joint(R.root), body = R.joint(hop, 0, .52, 0);
    body.add([[0, .14, 0, .44, .44, .3, c, 'cloth'], [0, -.04, 0, .46, .08, .32, WHITE, 'cloth'], [0, .2, .16, .06, .06, .012, GOLD, 'metal'], [0, .08, .16, .06, .06, .012, GOLD, 'metal'], [-.25, .34, 0, .16, .07, .24, GOLD, 'metal'], [.25, .34, 0, .16, .07, .24, GOLD, 'metal']]);
    const head = R.joint(body, 0, .38, 0);
    head.add([[0, .14, 0, .34, .3, .3, skin], [0, .42, -.01, .34, .28, .32, black, 'fur'], [0, .59, -.01, .28, .1, .26, black, 'fur'], [0, .34, .16, .1, .1, .02, GOLD, 'metal'], [0, .1, .18, .09, .09, .09, '#ff6a7a'], [0, .025, .156, .16, .045, .012, '#5a6a9a'],
      [-.09, -.02, .15, .05, .1, .05, ice, 'snow'], [.02, -.05, .15, .055, .16, .05, ice, 'snow'], [.11, -.01, .15, .045, .08, .05, ice, 'snow']]);
    eye(head, -.08, .18, .155, .09); eye(head, .08, .18, .155, .09);
    const arms = [-1, 1].map(s => { const j = R.joint(body, s * .27, .3, 0); j.add([[s * .05, -.16, 0, .13, .36, .15, c, 'cloth', 0, 0, s * .16], [s * .09, -.38, 0, .15, .13, .16, black, 'cloth']]); if (s > 0) j.add([[.09, -.39, .3, .075, .075, .5, ice, 'snow'], [.09, -.39, .6, .045, .045, .14, WHITE, 'snow'], [.09, -.39, .08, .2, .06, .06, GOLD, 'metal']]); return j; });
    const legs = [-1, 1].map(s => { const j = R.joint(body, s * .12, -.08, 0); j.add([[0, -.18, 0, .16, .32, .18, black, 'cloth'], [0, -.39, .04, .19, .11, .26, black, 'metal']]); return j; });
    const block = R.joint(hop, 0, .84, 0);
    block.add([[0, 0, -.33, .9, 1.56, .05, '#9ac8e8', 'snow'], [0, .82, 0, .96, .12, .76, '#f4faff', 'snow'], [0, -.76, 0, .94, .12, .72, ice, 'snow'], [-.4, .9, .24, .2, .12, .2, '#f4faff', 'snow', .3, .5], [.4, -.66, .3, .2, .24, .2, ice, 'snow', .4, .7]]);
    block.glow([[-.45, 0, .34, .06, 1.54, .06, ice], [.45, 0, .34, .06, 1.54, .06, ice], [-.45, 0, -.32, .06, 1.54, .06, ice], [.45, 0, -.32, .06, 1.54, .06, ice], [0, .75, .34, .94, .05, .05, ice], [-.45, .75, 0, .05, .05, .7, ice], [.45, .75, 0, .05, .05, .7, ice],
      [-.31, .5, .37, .06, .3, .012, WHITE], [-.22, .34, .37, .045, .09, .012, WHITE], [.3, -.4, .37, .04, .2, .012, WHITE]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.5, w = ease(clamp(m.wind)), iced = health(m) > .5, bounce = abs(sin(g));
      block.visible = iced;
      hop.position.y = iced ? bounce * .42 * a + swing(m, 0, .06, 0) : abs(sin(g * 2)) * .07 * a;
      hop.rotation.set(iced ? swing(m, 0, -.12, -.12) : 0, 0, iced ? sin(g) * .16 * a + sin(t * 1.2 + m.id) * .025 : 0);
      const shiver = iced ? 0 : sin(t * 37 + m.id) * .035 * (1 - w);
      hop.rotation.z += jig(m) * .45; hop.scale.set(1 + jig(m) * .1, 1 - jig(m) * .14, 1 + jig(m) * .1);
      body.position.set(shiver, .52, 0); body.rotation.set(iced ? 0 : swing(m, a * .2, -.25, .35), 0, 0);
      head.rotation.set(iced ? 0 : sin(t * 2 + m.id) * .06 + clamp(sin(t * .8 + m.id) * 5 - 4) * -.45, iced ? 0 : sin(t * 1.1 + m.id) * .3 * (1 - a), shiver * 2);
      arms.forEach((j, i) => j.rotation.set(iced ? (i ? -.4 : .1) : i ? swing(m, -.35 + sin(g * 2) * .4 * a, -2.7, -.1) : -.9 - sin(g * 2) * .3, 0, iced ? (i ? .12 : -.12) : (i ? 0 : .5 + shiver * 3)));
      legs.forEach((l, i) => l.rotation.x = iced ? 0 : sin(g * 2 + i * PI) * .85 * a);
    };
  }, {
    every: .2,
    act(m, ctx, t) {
      const d = data(m); if (d.thawed || m.hp > m.max * .5) return;
      d.thawed = true;
      ctx.emit(m.x, m.y + 1, m.z, ['#c8f0ff', '#ffffff'], { n: 40, speed: 6, up: 3, g: 10 }); ctx.tone(2000, 400, .25, 'square', .08);
      if (t) ctx.warn({ x: m.x, z: m.z, dir: aim(m, t), len: 4.5, width: 1.4, time: .9, color: '#bfe8ff', dmg: 10, knock: 10 });
    }
  });

  /* =============== 16. the Dragon's Hoard =============== */

  // a cobra made of stacked gold coins: it strikes from far off, and every blow spills some of its neck
  critter('hoard', 'cobra', 'Coin Cobra', { hp: 50, speed: 2.3, reach: 2.6, wind: .7, rest: 1.5, dmg: 15, r: .45, xp: 16, weave: true, colors: ['#ff3a5a', '#2ad8a0', '#4a9aff'] }, (R, c) => {
    const gold = '#ffc62e', bronze = '#5a2406', pale = '#fff2a0', jewel = tint(c, WHITE, .12), inner = shade(c, .72);
    const coin = (x, y, z, r, h, col) => [[x, y, z, r * 1.82, h, r * 1.82, col, 'metal'], [x, y, z, r * 1.8, h * .94, r * 1.8, col, 'metal', 0, .785]];
    const base = R.joint(R.root);
    base.add([...coin(0, .05, -.12, .52, .09, bronze), ...coin(0, .15, -.12, .44, .11, gold), ...coin(.06, .26, -.16, .36, .1, c), ...coin(-.04, .36, -.1, .28, .09, gold)]);
    base.glow([...[[.54, .2], [-.5, .3]].map(([x, z], k) => [x, .03, z, .14, .045, .14, k % 2 ? pale : gold, 'metal', 0, k]), [0, .14, .34, .12, .1, .05, jewel, 'metal', 0, 0, .785]]);
    const neck = [0, 1, 2, 3, 4].map(k => { const j = R.joint(R.root, 0, .46 + k * .17, 0), r = .2 - k * .011; j.add([...coin(0, .01, 0, r, .11, k % 2 ? gold : '#ffa818'), [0, -.075, 0, r * 1.6, .06, r * 1.6, bronze, 'metal'], [0, 0, r - .01, r * 1.15, .14, .05, jewel, 'scale'], [0, -.07, r - .015, r * 1.1, .025, .055, pale, 'metal']]); return j; });
    const head = R.joint(R.root, 0, 1.4, .08);
    head.add([[0, -.01, .1, .36, .2, .38, gold, 'metal'], [0, -.04, .34, .25, .13, .16, gold, 'metal'], [0, -.14, .2, .28, .07, .3, bronze, 'metal'], [-.11, .15, .24, .17, .06, .09, bronze, 'metal', 0, 0, .38], [.11, .15, .24, .17, .06, .09, bronze, 'metal', 0, 0, -.38],
      [-.09, -.16, .37, .045, .14, .045, WHITE, 'bone'], [.09, -.16, .37, .045, .14, .045, WHITE, 'bone']]);
    head.glow([[0, .097, .08, .34, .02, .34, gold, 'metal'], [0, .03, .42, .22, .02, .03, pale, 'metal'], [-.11, .06, .295, .12, .09, .012, WHITE], [.11, .06, .295, .12, .09, .012, WHITE], [-.11, .06, .305, .03, .085, .008, DARK], [.11, .06, .305, .03, .085, .008, DARK], [0, .13, .12, .13, .09, .13, jewel, 'metal', 0, .785], [0, .185, .12, .06, .05, .06, WHITE, 'plain', 0, .785]]);
    const hood = R.joint(head, 0, -.08, -.08);                     // flares wide as it winds up
    for (const s of [-1, 1]) {
      hood.glow([[s * .24, -.04, 0, .24, .5, .05, jewel, 'scale', 0, s * -.22, s * .12], [s * .4, -.06, -.04, .14, .34, .045, inner, 'scale', 0, s * -.32, s * .14], [s * .29, .02, .04, .1, .12, .02, pale, 'metal', 0, s * -.22, .785], [s * .29, .02, .055, .045, .055, .012, DARK, 'plain', 0, s * -.22, .785]]);
      hood.add([[s * .26, .23, 0, .26, .07, .09, gold, 'metal', 0, s * -.22, s * -.25], [s * .47, -.06, -.06, .07, .36, .08, gold, 'metal', 0, s * -.32, s * .14], [s * .26, -.32, 0, .24, .07, .09, gold, 'metal', 0, s * -.22, s * .5]]);
    }
    const tongue = R.joint(head, 0, -.07, .43); tongue.glow([[0, 0, .1, .05, .025, .2, '#ff2a6a'], [-.042, 0, .24, .035, .022, .11, '#ff2a6a', 'plain', 0, -.45], [.042, 0, .24, .035, .022, .11, '#ff2a6a', 'plain', 0, .45]]);
    const rattle = R.joint(base, .36, .14, -.44);
    for (let k = 0; k < 3; k++) rattle.glow(coin(k * .07, .1 + k * .11, -k * .05, .11 - k * .025, .065, k % 2 ? jewel : pale));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike, n = Math.round(clamp(health(m) * 3, 0, 3)) + 2, boing = jig(m);
      const lunge = swing(m, 0, -.42, 1.45), sway = sin(t * 2.1 + m.id) * .14 * (1 - w) * (k > 0 ? 0 : 1);
      const place = (j, i, f) => j.position.set(sway * f + sin(g - i * .9) * .16 * a * (1 - f * .5) + boing * sin(i * 1.7) * .14, .46 + i * .17 + w * .1 * f - max(0, lunge) * .3 * f * (n / 5), sin(i * .75) * .12 - .06 + lunge * f * (n / 5));
      neck.forEach((j, i) => { j.visible = i < n; place(j, i, (i + 1) / n); j.rotation.set(max(0, lunge) * .85, sway * .8, -sway * .6); j.scale.y = 1 + max(0, lunge) * 1.15; });
      place(head, n + .3, 1); head.position.z += .08 + max(0, lunge) * .1; head.position.y += .06;
      head.rotation.set(swing(m, sin(t * 1.4 + m.id) * .08, -.36, .22), sin(t * 1.1 + m.id) * .24 * (1 - w), -sway * .9); head.scale.setScalar(1 + w * .14);
      hood.scale.set(swing(m, .82 + sin(t * 2.4 + m.id) * .05, 1.4, 1.05) + abs(boing) * .2, swing(m, 1, 1.12, 1), 1);
      tongue.visible = w > 0 || k > 0 || sin(t * 3 + m.id) > .6; tongue.scale.z = .8 + abs(sin(t * 17)) * .4;
      rattle.rotation.z = sin(t * (8 + w * 40) + m.id) * (.14 + w * .22); base.rotation.y = sin(g) * .2 * a;
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .9, m.z, ['#f0b830', '#ffe890', WHITE], { n: 46, speed: 6, up: 6, g: 16, life: 1.2 }); ctx.tone(1600, 2400, .25, 'square', .07); }
  });

  // a piggy bank that hoovers up the hoard: leave it alone and it gets well again
  critter('hoard', 'piggy', 'Greedy Piggy Bank', { hp: 56, speed: 2.4, reach: 1.5, wind: .65, rest: 1.4, dmg: 11, r: .48, xp: 16, colors: ['#ff8ab4', '#6ab8f0', '#8ad88a'] }, (R, c) => {
    c = tint(c, '#ffffff', .14);
    const nose = tint(c, '#ff5a7a', .35), deep = shade(c, .72);
    const body = R.joint(R.root, 0, .56, 0);
    body.add([...lump(0, 0, -.06, .8, .7, .94, c), [0, .355, -.1, .09, .012, .36, DARK], [0, .41, -.1, .05, .18, .27, '#f0b830', 'metal'], [0, .52, -.1, .052, .07, .17, '#f0b830', 'metal'],
      [-.405, .04, -.06, .012, .2, .2, WHITE, 'plain', .785], [.405, .04, -.06, .012, .2, .2, WHITE, 'plain', .785], [-.41, .04, -.06, .014, .09, .09, '#ffd23d'], [.41, .04, -.06, .014, .09, .09, '#ffd23d'],
      [0, .08, -.55, .07, .07, .12, deep], [.05, .13, -.6, .07, .12, .06, deep], [-.01, .19, -.6, .1, .06, .06, deep]]);
    body.glow([[-.409, -.14, -.06, .012, .08, .66, '#ffd860', 'metal'], [.409, -.14, -.06, .012, .08, .66, '#ffd860', 'metal'], [-.2, .357, .14, .12, .012, .22, tint(c, WHITE, .6)], [-.22, .357, -.04, .08, .012, .08, tint(c, WHITE, .6)], [0, .362, -.1, .15, .012, .44, '#ffd860', 'metal'], [0, .369, -.1, .06, .012, .34, DARK]]);
    const head = R.joint(body, 0, .04, .4);
    head.add([[0, 0, .06, .5, .44, .24, c], [0, -.08, .23, .29, .2, .13, nose], [-.065, -.08, .3, .055, .09, .012, DARK], [.065, -.08, .3, .055, .09, .012, DARK],
      [-.2, .27, .04, .16, .17, .07, c, 'plain', 0, 0, .4], [.2, .27, .04, .16, .17, .07, c, 'plain', 0, 0, -.4], [-.19, .25, .08, .08, .09, .012, nose, 'plain', 0, 0, .4], [.19, .25, .08, .08, .09, .012, nose, 'plain', 0, 0, -.4]]);
    eye(head, -.14, .08, .185, .13); eye(head, .14, .08, .185, .13);
    const legs = [[-.25, .24], [.25, .24], [-.25, -.34], [.25, -.34]].map(([x, z]) => { const j = R.joint(body, x, -.28, z); j.add([[0, -.1, 0, .19, .22, .21, c], [0, -.23, .01, .2, .08, .22, deep]]); return j; });
    const coins = R.joint(R.root, 0, .1, .86);
    for (let k = 0; k < 5; k++) coins.add([[(k - 2) * .13, (k % 3) * .12, (k % 2) * .1, .11, .11, .035, k % 2 ? '#f0b830' : '#ffe890', 'metal', k * .5, k, .5]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), gob = (w || m.strike > 0 ? 0 : 1) * (1 - a) * clamp(sin(t * .9 + m.id) * 4 - 1.5);
      legs.forEach((l, i) => l.rotation.x = sin(g + [0, PI, PI, 0][i]) * .75 * a + (i < 2 ? swing(m, 0, -1.1, .4) : 0));
      body.position.set(0, .56 + abs(sin(g)) * .09 * a + swing(m, 0, .14, -.02), swing(m, 0, -.18, .3));
      body.rotation.set(swing(m, gob * .2, -.45, -.04), 0, sin(g) * .08 * a);
      body.scale.set(1 + abs(sin(t * 12)) * .05 * gob + jig(m) * .14, 1 + abs(sin(t * 12)) * .05 * gob - jig(m) * .2, 1 + abs(sin(t * 12)) * .05 * gob + jig(m) * .1);
      head.rotation.set(swing(m, gob * (.55 + abs(sin(t * 12)) * .2) + sin(t * 1.8 + m.id) * .05, -.2, .05), sin(t * .9 + m.id) * .25 * (1 - a) * (1 - gob) * (1 - w), 0);
      coins.visible = gob > .4; coins.position.y = .1 + abs(sin(t * 9)) * .12; coins.position.z = .86 - (t * 1.6 % 1) * .28; coins.rotation.z = sin(t * 7) * .3;
    };
  }, {
    every: 2.5,
    act(m, ctx, t) {
      if (m.hp >= m.max || (t && far(m, t) < 3.2)) return;
      ctx.heal(m, Math.ceil(m.max * .09));
      ctx.emit(m.x, m.y + .5, m.z, ['#ffe890', '#f0b830'], { n: 14, speed: 1.5, up: 3, g: 4 }); ctx.emit(m.x, m.y + 1.5, m.z, '#7aff9a', { n: 6, speed: .5, up: 2, g: -1 }); ctx.tone(1200, 1900, .2, 'square', .05);
    },
    death(m, ctx) { scatter(m, ctx, 4, 2, '#ffd84a', 7, 1, .7); ctx.emit(m.x, m.y + .7, m.z, ['#f0b830', '#ffe890', '#ff8ab4'], { n: 45, speed: 7, up: 6, g: 15, life: 1.2 }); ctx.tone(1900, 300, .35, 'square', .09); }
  });

  // the golden hand of somebody who touched too much: it scuttles on its fingers and slaps
  critter('hoard', 'mitt', 'Midas Mitt', { hp: 55, speed: 2.7, reach: 5, wind: .7, rest: 1.7, dmg: 16, r: .48, xp: 17, leaper: true, colors: ['#8a2a4a', '#2a4a9a', '#2a7a5a'] }, (R, c) => {
    const gold = '#ffd03a', warm = '#e8920c', bronze = '#6a3204', pale = '#fff6b8', ermine = '#ffffff';
    const hand = R.joint(R.root, 0, .6, 0);
    // bright on top, dark underneath: gold that still reads on a floor of gold
    hand.glow([[0, .1, -.04, .72, .07, .56, gold, 'metal'], [0, 0, -.04, .76, .15, .52, warm, 'metal'], [0, .15, .16, .7, .07, .14, pale, 'metal'], [0, .2, -.14, .36, .14, .26, gold, 'metal'], [0, .29, -.14, .26, .06, .18, pale, 'metal']]);
    hand.add([[0, -.12, -.02, .64, .11, .5, bronze, 'metal'],
      [0, .02, -.43, .7, .42, .26, c, 'cloth'], [0, .02, -.6, .84, .52, .1, ermine, 'fur'], [0, .02, -.29, .76, .46, .05, pale, 'metal']]);
    for (const [x, y] of [[-.28, .2], [.1, .27], [.33, .06], [-.36, -.08], [.24, -.16], [-.06, .24]]) hand.add([[x, y, -.66, .06, .1, .012, DARK]]);
    for (const x of [-.2, .06, .3]) hand.add([[x, .29, -.6, .06, .012, .06, DARK]]);
    const look = R.joint(hand, 0, .34, .05);                       // one great eye on the back of the hand
    look.add(face(0, 0, -.025, .2, .06, bronze, 'metal')); look.glow(face(0, 0, .012, .15, .025, '#fffbe0'));
    look.add([[0, -.01, .032, .14, .17, .016, c], [0, -.01, .045, .06, .13, .01, DARK], [0, .17, .03, .36, .07, .07, warm, 'metal']]); look.glow([[-.045, .045, .055, .045, .045, .008, WHITE]]);
    const gems = ['#ff2a5a', '#3affa0', '#3ab8ff', '#e05aff'];
    const fingers = [-.3, -.1, .1, .3].map((x, k) => {
      const len = [0, .05, .03, -.03][k], j = R.joint(hand, x, .03, .23), tip = R.joint(j, 0, .06, .31 + len);
      j.add([[0, .04, .15 + len / 2, .135, .15, .34 + len, warm, 'metal'], [0, .1, .15 + len / 2, .12, .06, .3 + len, gold, 'metal'], [0, .05, .31 + len, .17, .19, .08, bronze, 'metal']]);
      tip.glow([[0, -.22, .03, .12, .44, .13, k % 2 ? gold : '#ffc020', 'metal', -.08], [0, -.1, .045, .16, .06, .17, pale, 'metal'], [0, -.1, .14, .075, .075, .03, gems[k], 'plain', 0, 0, .785], [0, -.5, .07, .13, .15, .16, pale, 'metal'], [0, -.54, .16, .09, .09, .04, '#ffffff', 'metal']]);
      return { j, tip, x, k };
    });
    const thumb = R.joint(hand, -.36, -.03, -.06);
    thumb.add([[-.13, .02, .04, .3, .17, .18, gold, 'metal', 0, -.2], [-.27, -.04, .09, .17, .19, .19, bronze, 'metal'], [-.29, -.27, .12, .15, .38, .15, warm, 'metal'], [-.3, -.5, .15, .17, .13, .2, pale, 'metal']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), air = m.leap > 0, k = m.strike, boing = jig(m), drum = (1 - a) * (1 - w) * (k > 0 || air ? 0 : 1) * (sin(t * .8 + m.id) > .2 ? 1 : 0);
      const slap = k > 0 && !air ? out(clamp((1 - k) * 3.4)) * (1 - ease(clamp((1 - k - .6) / .4))) : 0;
      hand.position.set(0, .6 + abs(sin(g)) * .09 * a + (air ? sin(clamp(1 - m.leap / .45) * PI) * .95 : swing(m, 0, .42, -.34)) + abs(boing) * .12, swing(m, 0, -.16, .3));
      hand.rotation.set(air ? -.75 : swing(m, a * .1, -1.05, .16), sin(g * .5) * .18 * a, sin(g) * .08 * a);
      hand.scale.set(1 + slap * .16, 1 - slap * .2, 1 + slap * .1);
      fingers.forEach(f => {
        const s = sin(g + f.k * 1.7), tap = max(0, sin(t * 9 - f.k * .9)) * drum;
        f.j.rotation.set(-max(0, s) * .62 * a - tap * .55 + (air ? -.55 : swing(m, 0, -.6, .12)) - boing * .5, f.x * (.4 + (w + max(0, k)) * 1.5), 0);
        f.tip.rotation.x = max(0, s) * .8 * a - max(0, -s) * .25 * a + tap * .7 + (air ? .8 : swing(m, 0, .75, -1.25)) + boing * .9;
      });
      thumb.rotation.set(sin(g + 3) * .45 * a, -(w * .75) - slap * .5, air ? -.6 : swing(m, 0, -.5, .24));
      look.position.y = .34 + sin(t * 2.2 + m.id) * .012; look.rotation.set(-w * .2 + slap * .3, sin(t * .9 + m.id) * .45 * (1 - w) * (1 - a), 0);
      look.scale.set(1 + w * .25, sin(t * 1.3 + m.id) > .97 ? .15 : 1 + w * .25, 1);
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .6, m.z, ['#f4bc34', '#ffe890'], { n: 34, speed: 5, up: 5, g: 14 }); ctx.tone(900, 120, .35, 'square', .08); }
  });

  /* =============== 17. the Hourglass Desert =============== */

  // a shark that swims the dunes: only its fin shows until the sand opens under you
  critter('hourglass', 'shark', 'Dune Shark', { hp: 52, speed: 3.2, reach: 7, wind: .9, rest: 2, dmg: 17, r: .5, xp: 18, burrow: true, colors: ['#8a6a9a', '#4a8aa8', '#c87a48'] }, (R, c) => {
    const pale = tint(c, '#fff0d0', .7), deep = shade(c, .68), gum = '#8a1e34', grit = '#e8c488';
    const sink = R.joint(R.root), body = R.joint(sink, 0, .14, 0);
    body.add([[0, -.04, -.06, .62, .4, 1.0, c, 'scale'], [0, .18, -.14, .44, .12, .7, deep, 'scale'], [0, -.22, 0, .5, .1, .9, pale, 'scale'], [0, .46, -.12, .1, .52, .36, c, 'scale', -.42], [0, .74, -.29, .08, .24, .18, deep, 'scale', -.7], [0, .06, .52, .58, .26, .34, c, 'scale'], [0, .08, .8, .42, .18, .26, c, 'scale', .12], [0, .07, .96, .24, .12, .1, deep, 'scale', .2],
      [-.42, -.08, .14, .3, .07, .3, deep, 'scale', 0, .4, .35], [.42, -.08, .14, .3, .07, .3, deep, 'scale', 0, -.4, -.35], [0, -.075, .66, .42, .03, .42, gum]]);
    for (const s of [-1, 1]) {
      eye(body, s * .2, .13, .694, .15, DARK, '#ffe86a'); body.add([[s * .2, .215, .7, .17, .05, .05, deep, 'scale', 0, 0, s * .45]]);
      for (let k = 0; k < 3; k++) body.add([[s * .316, -.02, .28 - k * .09, .012, .2, .03, DARK]]);
      for (let k = 0; k < 3; k++) body.add([[s * (.21 - k * .012), -.11, .56 + k * .13, .055, .11, .065, WHITE, 'bone']]);
    }
    for (const x of [-.11, 0, .11]) body.add([[x, -.1, .9, .06, .1, .06, WHITE, 'bone']]);
    const jaw = R.joint(body, 0, -.14, .42);
    jaw.add([[0, -.07, .2, .46, .11, .46, pale, 'scale'], [0, -.008, .2, .38, .025, .4, gum]]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) jaw.add([[s * (.18 - k * .012), .045, .13 + k * .12, .05, .1, .055, WHITE, 'bone']]);
    const tail = R.joint(body, 0, 0, -.56);
    tail.add([[0, 0, -.16, .28, .22, .36, c, 'scale'], [0, .02, -.4, .14, .14, .22, c, 'scale'], [0, .27, -.56, .07, .54, .2, deep, 'scale', -.55], [0, -.1, -.5, .06, .24, .16, deep, 'scale', .6]]);
    const wake = R.joint(R.root);
    for (const [x, z, s] of [[-.44, .3, .2], [.46, .12, .17], [-.5, -.26, .15], [.48, -.42, .22], [-.34, -.72, .18], [.28, -.86, .14]]) wake.add([[x, s * .25, z, s, s * .7, s, grit, 'sand', 0, x * 3]]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), k = m.strike, s = 1 - k, leap = k > 0 ? sin(clamp(s * 1.1) * PI) : 0;
      sink.position.y = -w * 1.25 + leap * 1.15;
      body.position.y = -.07 + leap * .2 + sin(t * 2.4 + m.id) * .035 + sin(m.gait * 2) * .05 * a;
      body.rotation.set(k > 0 ? -1.15 * cos(clamp(s * 1.1) * PI * .9) * clamp(k * 3) : w * .5, sin(m.gait * 2) * .2 * a, sin(t * 1.6 + m.id) * .06);
      jaw.rotation.x = k > 0 ? .95 * clamp(1 - (s - .45) * 4) : .1 + clamp(sin(t * 1.1 + m.id) * 5 - 4) * .5;
      tail.rotation.y = sin(t * (5 + a * 6) + m.id) * .5;
      wake.visible = w < .9 || k > 0; wake.scale.set(1 + leap * .8 + sin(t * 9) * .04, 1 + leap * .7 + abs(sin(t * 8)) * .4 * a, 1 + leap * .6); wake.rotation.y = w * 7;
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .5, m.z, ['#e8c488', '#fff0d0', '#8a6a9a'], { n: 40, speed: 5, up: 5, g: 12 }); ctx.tone(220, 60, .45, 'sawtooth', .11); }
  });

  // a mummified jackal that will not accept what just happened: every few seconds it rewinds
  critter('hourglass', 'rewinder', 'Yesterday Jackal', { hp: 58, speed: 3, reach: 1.6, wind: .55, rest: 1.2, dmg: 13, r: .42, xp: 18, colors: ['#2ac8e8', '#ff5a8a', '#8aff6a'] }, (R, c) => {
    const wrap = '#fff6dc', old = '#b89868', black = '#2a2236', ghost = '#8ae8ff';
    const body = R.joint(R.root, 0, .76, 0);
    body.glow([[0, .164, -.1, .1, .016, .56, tint(c, WHITE, .2)], [-.182, .02, -.08, .012, .08, .6, c], [.182, .02, -.08, .012, .08, .6, c]]);
    body.add([[0, 0, -.08, .36, .32, .66, wrap, 'cloth'], [0, .03, .24, .44, .42, .28, wrap, 'cloth'], [0, .02, .04, .39, .35, .07, old, 'cloth', 0, 0, .12], [0, 0, -.22, .38, .345, .08, black, 'cloth', .3], [0, .04, .2, .455, .43, .06, old, 'cloth', -.25], [.2, -.2, -.14, .06, .2, .04, wrap, 'cloth', 0, 0, .3]]);
    const key = R.joint(body, 0, .2, -.14);
    key.add([[0, .14, 0, .07, .26, .07, BRASS, 'metal'], [-.15, .34, 0, .2, .2, .07, BRASS, 'metal'], [.15, .34, 0, .2, .2, .07, BRASS, 'metal'], [0, .3, 0, .14, .09, .08, BRASS, 'metal']]).glow([[-.15, .34, 0, .08, .08, .08, c], [.15, .34, 0, .08, .08, .08, c]]);
    const head = R.joint(body, 0, .14, .34);
    head.add([[0, .14, .05, .18, .34, .2, black, 'fur', .35], [0, .36, .14, .3, .26, .3, black, 'fur'], [0, .31, .39, .16, .13, .24, black, 'fur'], [0, .34, .52, .09, .07, .04, DARK], [-.11, .62, .06, .09, .32, .07, black, 'fur', 0, 0, .14], [.11, .62, .06, .09, .32, .07, black, 'fur', 0, 0, -.14],
      [0, .13, .09, .3, .1, .3, GOLD, 'metal', .35], [0, .44, .15, .32, .07, .32, GOLD, 'metal'], [-.06, .24, .45, .035, .08, .035, CREAM, 'bone'], [.06, .24, .45, .035, .08, .035, CREAM, 'bone']]);
    head.glow([[-.09, .39, .295, .09, .055, .012, c, 'plain', 0, 0, .3], [.09, .39, .295, .09, .055, .012, c, 'plain', 0, 0, -.3], [0, .12, .26, .09, .11, .03, c, 'plain', 0, 0, .785], [-.11, .62, .1, .035, .2, .012, '#ffb0c0', 'plain', 0, 0, .14], [.11, .62, .1, .035, .2, .012, '#ffb0c0', 'plain', 0, 0, -.14]]);
    const legs = [[-.17, .26], [.17, .26], [-.17, -.32], [.17, -.32]].map(([x, z]) => { const j = R.joint(body, x, -.1, z); j.add([[0, -.14, 0, .12, .32, .15, wrap, 'cloth'], [0, -.43, .02, .09, .32, .09, old, 'cloth'], [0, -.62, .06, .13, .08, .18, black, 'fur']]); return j; });
    const tail = R.joint(body, 0, .08, -.42); tail.add([[0, .04, -.14, .09, .09, .32, black, 'fur', .45], [0, .15, -.3, .13, .13, .18, black, 'fur', .7]]);
    // where it was a moment ago, still hanging in the air
    const echo = R.joint(R.root, 0, 0, -.5);
    echo.glow([[0, .76, -.1, .03, .03, .6, ghost], [0, .96, .3, .03, .34, .03, ghost, 'plain', .35], [0, 1.2, .42, .24, .03, .03, ghost], [-.1, 1.36, .34, .03, .24, .03, ghost], [.1, 1.36, .34, .03, .24, .03, ghost], [-.17, .34, .2, .03, .6, .03, ghost], [.17, .34, -.3, .03, .6, .03, ghost], [0, .9, -.52, .03, .03, .34, ghost, 'plain', .5]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => { l.rotation.x = sin(g + (i < 2 ? 0 : 2.2) + (i % 2) * .7) * .75 * a + (i < 2 ? swing(m, 0, .3, -1) : swing(m, 0, -.3, .5)); });
      body.position.set(0, .76 + abs(sin(g)) * .09 * a + swing(m, 0, -.2, .12), swing(m, 0, -.2, .38));
      body.rotation.set(swing(m, sin(g) * .08 * a, .1, -.18), 0, 0);
      key.rotation.y = -t * 5 - w * w * 14;
      const look = (1 - a) * (1 - w) * (k > 0 ? 0 : 1) * ease(clamp(sin(t * .9 + m.id) * 3));
      head.rotation.set(swing(m, sin(t * 1.7 + m.id) * .05, .25, -.1), look * 2.3, look * .3);
      head.position.z = .34 + swing(m, 0, -.06, .16);
      tail.rotation.set(a * .2 + w * .7, sin(t * 3 + m.id) * .3, 0);
      echo.visible = a > .3 || sin(t * 2.2 + m.id) > .55; echo.position.set(sin(t * 7 + m.id) * .06, sin(t * 11) * .02, -.34 - a * .4 - ((t * 1.3 + m.id) % 1) * .3);
    };
  }, {
    every: .5,
    act(m, ctx) {
      const d = data(m), past = d.past ?? (d.past = []);
      past.push({ x: m.x, z: m.z, hp: m.hp }); d.n = (d.n ?? 0) + 1;
      if (past.length > 7) past.shift();
      ctx.emit(past[0].x, (m.y ?? 0) + .7, past[0].z, '#8ae8ff', { n: 3, speed: .25, up: .5, g: 0, life: .6 });
      if (d.n < 12) return;
      const then = past[0]; d.n = 0;
      if (!free(ctx, then.x, then.z)) return;
      ctx.emit(m.x, m.y + .9, m.z, ['#8ae8ff', WHITE], { n: 18, speed: 2, up: 1, g: 0 });
      if (then.hp > m.hp) ctx.heal(m, Math.ceil((then.hp - m.hp) * .5));
      m.x = then.x; m.z = then.z; past.length = 0;
      ctx.emit(m.x, m.y + .9, m.z, ['#8ae8ff', WHITE], { n: 18, speed: 2, up: 1, g: 0 }); ctx.tone(1500, 200, .4, 'sine', .08);
    }
  });

  /* =============== 18. the Forest of Watching Eyes =============== */

  // an owl that walks at you with its head on backwards, then spins it all the way round
  critter('eyes', 'owl', 'Swivel Owl', { hp: 42, speed: 2.1, reach: 5, wind: .9, rest: 1.8, dmg: 13, r: .42, xp: 15, leaper: true, colors: ['#7a5a94', '#3a8a70', '#a8603c'] }, (R, c) => {
    const claw = '#ffc040';
    c = tint(c, '#f0e0ff', .46);
    const pale = tint(c, '#fff4d8', .8), deep = shade(c, .66);
    const legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .17, .28, 0); j.add([[0, -.1, 0, .13, .2, .13, pale, 'fur'], [-.07, -.24, .09, .055, .07, .22, claw], [.07, -.24, .09, .055, .07, .22, claw]]); return j; });
    const body = R.joint(R.root, 0, .56, 0);
    body.add([...lump(0, 0, -.02, .58, .66, .5, c, 'fur'), [0, -.04, .23, .36, .42, .05, pale, 'fur'], [0, -.24, -.3, .3, .24, .12, deep, 'fur', .5]]);
    for (const [x, y] of [[-.1, .08], [.09, .02], [-.04, -.1], [.12, -.16], [-.13, -.19]]) body.add([[x, y, .262, .07, .035, .012, deep]]);
    const wings = [-1, 1].map(s => { const j = R.joint(body, s * .3, .2, -.02); j.add([[s * .05, -.22, -.02, .11, .48, .34, deep, 'fur', .12, 0, s * .06], [s * .06, -.5, -.08, .07, .14, .22, c, 'fur', .3]]); return j; });
    const head = R.joint(body, 0, .34, 0);
    head.add([...lump(0, .22, 0, .76, .52, .52, c, 'fur'), [-.29, .52, -.02, .12, .2, .1, deep, 'fur', 0, 0, .55], [.29, .52, -.02, .12, .2, .1, deep, 'fur', 0, 0, -.55],
      [-.17, .23, .262, .33, .35, .03, pale, 'fur'], [.17, .23, .262, .33, .35, .03, pale, 'fur'], [0, .11, .31, .09, .14, .09, claw, 'plain', -.3], [0, .41, .28, .05, .1, .04, deep, 'fur'], [0, .24, -.265, .42, .06, .012, deep, 'fur'], [0, .13, -.265, .3, .05, .012, deep, 'fur']]);
    head.glow([[-.17, .42, .268, .35, .05, .02, '#fff0c8'], [.17, .42, .268, .35, .05, .02, '#fff0c8'], [-.355, .23, .268, .045, .33, .02, '#fff0c8'], [.355, .23, .268, .045, .33, .02, '#fff0c8'], [-.33, .62, -.02, .07, .09, .07, '#d8c8ff', 'fur', 0, 0, .55], [.33, .62, -.02, .07, .09, .07, '#d8c8ff', 'fur', 0, 0, -.55]]);
    eye(head, -.17, .25, .29, .23, DARK, '#ffe86a'); eye(head, .17, .25, .29, .23, DARK, '#ffe86a');
    head.glow([...[-1, 1].flatMap(s => [[s * .17, .24, -.274, .2, .045, .012, '#fff0c8'], [s * .27, .28, -.274, .05, .08, .012, '#fff0c8'], [s * .07, .28, -.274, .05, .08, .012, '#fff0c8']]), [0, .14, -.274, .08, .08, .012, '#ffc040', 'plain', 0, 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.8, w = clamp(m.wind), k = m.strike, air = m.leap > 0;
      legs.forEach((l, i) => l.rotation.x = air ? -1.2 : sin(g + i * PI) * .7 * a);
      body.position.y = .56 + abs(sin(g)) * .1 * a + (air ? sin(clamp(1 - m.leap / .45) * PI) * .8 : -ease(w) * .1);
      body.rotation.set(air ? .5 : swing(m, 0, .12, .3), 0, sin(g) * .14 * a);
      const look = sin(t * .7 + m.id), idle = look > .5 ? 2.2 : look < -.6 ? -2.2 : 0;
      head.rotation.y = w > 0 ? mix(PI, -TAU * 2, ease(w)) : k > 0 || air ? 0 : mix(idle * ease(clamp(abs(look) * 3 - 1.3)), PI, clamp(a * 1.3));
      head.rotation.z = sin(t * 1.6 + m.id) * .12 * (1 - w) * (1 - a) + jig(m) * .5; body.scale.set(1 + jig(m) * .14, 1 - jig(m) * .2, 1 + jig(m) * .14); head.position.y = .34 + w * .16 + abs(sin(g)) * .03 * a;
      wings.forEach((j, i) => { const s = i ? 1 : -1; j.rotation.z = s * (air || k > 0 ? 1.8 + sin(t * 18) * .4 : ease(w) * 2.1 + abs(sin(g)) * .12 * a); });
    };
  }, {
    death(m, ctx) { ctx.emit(m.x, m.y + .9, m.z, ['#7a5a94', '#fff0d8', '#ffe86a'], { n: 34, speed: 3, up: 3, g: 3, life: 1.6 }); ctx.tone(520, 360, .5, 'sine', .1); }
  });

  // a fat caterpillar whose eyes open one by one; where it stares, the ground bites in a line
  critter('eyes', 'winkworm', 'Winkworm', { hp: 55, speed: 1.7, reach: 1.5, wind: .9, rest: 1.6, dmg: 11, r: .55, xp: 16, colors: ['#8a3a9a', '#2a7a9a', '#a83a5a'] }, (R, c) => {
    const belly = tint(c, '#ffe8c8', .66), iris = '#ff3a5a';
    c = tint(c, '#d8a8ff', .36);
    const alt = shade(c, .76), lidc = shade(c, .6), stripe = tint(c, '#ffffff', .45);
    const segs = [0, 1, 2, 3, 4, 5].map(k => {
      const s = 1 - k * .085, z = .72 - k * .3, j = R.joint(R.root, 0, .32 * s + .06, z);
      j.add([[0, 0, 0, .48 * s, .4 * s, .32, k % 2 ? alt : c, 'fur'], [0, -.04, 0, .38 * s, .48 * s, .27, k % 2 ? alt : c, 'fur'],
        [-.2 * s, -.26 * s, 0, .1, .14, .12, belly], [.2 * s, -.26 * s, 0, .1, .14, .12, belly], [0, .235 * s, .03, .23 * s, .05, .19, lidc, 'fur', .25]]);
      j.add([[-.245 * s, .02, 0, .012, .09 * s, .2, stripe], [.245 * s, .02, 0, .012, .09 * s, .2, stripe]]);
      j.scale.setScalar(1.18);
      const open = R.joint(j, 0, .27 * s, .03);
      open.glow([[0, 0, .02, .26 * s, .21 * s, .14, '#fff0c8', 'plain', -.8], [0, .056 * s + .002, .072 + .006, .15 * s, .15 * s, .02, iris, 'plain', -.8], [0, .056 * s + .012, .072 + .016, .045, .13 * s, .012, DARK, 'plain', -.8]]);
      return { j, open, s, z, k };
    });
    const head = segs[0].j;
    for (const s of [-1, 1]) { head.add([[s * .14, .3, .08, .035, .28, .035, lidc, 'fur', .4, 0, s * -.5]]).glow([[s * .22, .42, .15, .08, .08, .08, '#ffe86a', 'plain', .785, .785]]); eye(head, s * .11, .03, .165, .12); }
    head.add([[0, -.11, .165, .2, .07, .02, DARK], [.06, -.09, .178, .045, .05, .012, CREAM, 'bone']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), k = m.strike;
      segs.forEach(q => {
        const hump = abs(sin(g * .6 - q.k * .65)), lift = q.k < 3 ? (3 - q.k) / 3 : 0;
        q.j.position.set(sin(t * 1.7 - q.k * .9 + m.id) * .07 * (1 - w) + sin(g - q.k) * .08 * a,
          .38 * q.s + .07 + hump * .2 * a + sin(t * 2.2 - q.k * .8) * .015 + swing(m, 0, .55, -.02) * lift * lift,
          q.z * 1.14 + swing(m, 0, -.16, .34) * lift);
        q.j.rotation.set(-swing(m, 0, .7, -.3) * lift, sin(g - q.k) * .2 * a, 0);
        q.open.visible = k > 0 ? true : m.wind > 0 ? 5 - q.k < m.wind * 6.5 : Math.sin(t * 1.4 + q.k * 2.3 + m.id) > .25;
        q.open.scale.setScalar(1 + (m.wind > 0 || k > 0 ? .35 : 0));
      });
    };
  }, {
    every: 4.5,
    act(m, ctx, t) {
      if (!t) return;
      const d = far(m, t); if (d < 2 || d > 9) return;
      const a = aim(m, t);
      for (let k = 1; k <= 4; k++) {
        const x = m.x + sin(a) * k * 1.6, z = m.z + cos(a) * k * 1.6;
        if (!free(ctx, x, z)) break;
        ctx.warn({ x, z, r: .8, time: .7 + k * .22, color: '#ff3a5a', dmg: 9, knock: 7 });
      }
      ctx.emit(m.x, m.y + .9, m.z, ['#ff3a5a', '#ffe86a'], { n: 12, speed: 2, up: 1.5 }); ctx.tone(300, 900, .5, 'sine', .07);
    }
  });

  // very tall, very thin, no face at all until it is standing next to you
  critter('eyes', 'nobody', 'The Long Nobody', { hp: 65, speed: 1.9, reach: 1.9, wind: .85, rest: 1.6, dmg: 17, r: .36, xp: 20, colors: ['#3a3252', '#22424a', '#4a2a42'] }, (R, c) => {
    // a walking dead tree of a thing: moonlit along one edge, with a lone firefly caught in its ribs
    const bark = tint(c, '#a8b4f0', .56), limb = shade(bark, .82), rim = '#8affd0', glint = tint(c, '#9affd8', .55), antler = '#c8d8d0';
    const body = R.joint(R.root, 0, 1.08, 0);
    body.add([[-.1, .28, 0, .07, .66, .17, bark, 'bark'], [.1, .28, 0, .07, .66, .17, bark, 'bark'], [0, .28, -.07, .2, .66, .04, shade(c, .5), 'bark'], [0, .58, 0, .54, .11, .2, bark, 'bark'], [0, -.07, 0, .28, .15, .19, limb, 'bark'],
      [0, .42, .06, .2, .045, .05, bark, 'bark', 0, 0, .25], [0, .14, .06, .2, .045, .05, bark, 'bark', 0, 0, -.2], [-.07, -.22, -.02, .09, .24, .08, bark, 'bark', 0, 0, .12], [.09, -.26, -.02, .08, .3, .07, bark, 'bark', 0, 0, -.1]]);
    body.glow([[-.142, .28, .06, .014, .64, .045, rim], [-.27, .6, .06, .014, .1, .09, rim], [-.14, .645, .08, .24, .014, .06, rim], [0, .29, .02, .12, .12, .08, '#fff6a0', 'plain', .6, .785], [0, .29, .075, .06, .06, .02, WHITE]]);
    const head = R.joint(body, 0, .66, 0);
    head.add([[0, .06, 0, .09, .2, .09, limb, 'bark'], [0, .33, 0, .32, .4, .29, bark, 'bark'], [0, .545, 0, .22, .07, .2, bark, 'bark']]);
    for (const s of [-1, 1]) head.glow([[s * .2, .54, 0, .065, .28, .065, antler, 'bark', 0, 0, s * -.9], [s * .37, .65, 0, .055, .22, .055, antler, 'bark', 0, 0, s * -.45], [s * .39, .57, 0, .2, .045, .045, antler, 'bark', 0, 0, s * .2], [s * .29, .69, 0, .04, .17, .04, antler, 'bark', 0, 0, s * .5]]);
    head.glow([[-.163, .33, .1, .012, .38, .06, rim], [-.09, .535, .1, .15, .012, .06, rim], [.04, .24, .148, .012, .2, .008, shade(c, .4)], [-.05, .42, .148, .012, .12, .008, shade(c, .4)]]);
    const grin = R.joint(head, 0, .29, .154);
    grin.glow([[0, -.07, 0, .22, .06, .012, '#f4fff0'], [-.125, -.035, 0, .075, .06, .012, '#f4fff0', 'plain', 0, 0, -.65], [.125, -.035, 0, .075, .06, .012, '#f4fff0', 'plain', 0, 0, .65], [-.075, .095, 0, .065, .065, .012, '#f4fff0'], [.075, .095, 0, .065, .065, .012, '#f4fff0']]);
    grin.add([[-.05, -.07, .008, .016, .06, .008, DARK], [.01, -.07, .008, .016, .06, .008, DARK], [.07, -.07, .008, .016, .06, .008, DARK]]);
    const arms = [-1, 1].map(s => {
      const j = R.joint(body, s * .29, .57, 0), low = R.joint(j, s * .06, -.6, 0);
      j.add([[s * .03, -.3, 0, .095, .64, .095, limb, 'bark', 0, 0, s * .1]]);
      low.add([[0, -.28, .02, .08, .58, .08, bark, 'bark'], [0, -.59, .03, .14, .11, .1, bark, 'bark']]).glow([[-.065, -.75, .05, .034, .27, .034, glint, 'bark', 0, 0, -.16], [0, -.79, .05, .034, .32, .034, glint, 'bark'], [.065, -.75, .05, .034, .27, .034, glint, 'bark', 0, 0, .16], [s * .045, -.3, .02, .012, .56, .04, rim]]);
      return { j, low, s };
    });
    const legs = [-1, 1].map(s => { const j = R.joint(body, s * .1, -.12, 0); j.add([[0, -.27, 0, .11, .56, .12, limb, 'bark'], [0, -.7, 0, .09, .44, .1, bark, 'bark'], [0, -.93, .07, .14, .07, .28, bark, 'bark']]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.5, w = ease(clamp(m.wind)), k = m.strike, boing = jig(m), twitch = clamp(sin(t * 2.7 + m.id) * 8 - 7);
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .5 * a);
      body.position.y = 1.08 + abs(cos(g)) * .06 * a - w * .08 + sin(t * 1.3 + m.id) * .012;
      body.rotation.set(swing(m, a * .1, -.18, .4) + boing * .2, 0, sin(t * .8 + m.id) * .06 + sin(g) * .07 * a);
      // the head tips slowly to one side, further than a neck should
      head.rotation.set(swing(m, 0, -.2, .3), twitch * .3, swing(m, sin(t * .45 + m.id) * .2 + clamp(sin(t * .31 + m.id) * 4 - 2.6) * .9, .55, .1) + boing * .6);
      grin.visible = m.wind > .05 || k > 0 || sin(t * .9 + m.id * 3) > .9; grin.scale.set(.5 + w * .65 + (k > 0 ? .5 : 0), .6 + w * .7, 1);
      arms.forEach((q, i) => {
        const hang = sin(t * 1.3 + i * 2 + m.id) * .08 - sin(g + i * PI) * .34 * a;
        q.j.rotation.set(swing(m, hang, -2.6, -.85), 0, q.s * (swing(m, .14, .85, -.18) + boing * .4));
        q.low.rotation.set(swing(m, -.1 - a * .12 + max(0, sin(g + i * PI - 1)) * -.3 * a, -.6, -.3) + twitch * (i ? -.4 : 0), 0, q.s * swing(m, 0, -.35, 0));
      });
    };
  }, {
    every: 5.5,
    act(m, ctx, t) {
      if (!t || far(m, t) < 3.5 || far(m, t) > 12) return;
      for (let k = 0; k < 6; k++) {
        const a = m.id + k * 1.05 + (data(m).steps = (data(m).steps ?? 0) + 1), x = t.x + sin(a) * 1.9, z = t.z + cos(a) * 1.9;
        if (!free(ctx, x, z)) continue;
        ctx.emit(m.x, m.y + 1.2, m.z, ['#3a3252', '#8affb0'], { n: 16, speed: 1.5, up: .5, g: 0 });
        m.x = x; m.z = z; m.face = aim(m, t);
        ctx.emit(x, (m.y ?? 0) + 1.2, z, ['#3a3252', '#8affb0'], { n: 16, speed: 1.5, up: .5, g: 0 }); ctx.tone(90, 60, .7, 'triangle', .12);
        return;
      }
    }
  });

  return C;
}
