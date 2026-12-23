// The extra creatures of the last eight places. Each is built around one idea that only works where it lives.
// Hooks run on the host; special attacks start the normal wind-up so the body acts out the marker on the floor.
export function createCrittersF(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', BONE = '#e8dfc4', IRON = '#7a7e92', GOLD = '#e0ac3c', BRASS = '#e8b848';

  /* ---------- shared shapes ---------- */
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  const disc = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 1.85, h, r * 1.85, c, kind], [x, y, z, r * 1.82, h * .94, r * 1.82, c, kind, 0, .785]];
  // a round tier with a flat front, so faces on it are not buried in a corner
  const drum = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 2, h, r * 1.3, c, kind], [x, y, z, r * 1.3, h * .96, r * 2, c, kind], [x, y, z, r * 1.72, h * .98, r * 1.72, c, kind]];
  const orb = (r, c, kind) => [[2, 1, 1], [1, 2, 1], [1, 1, 2], [1.75, 1.45, 1.2], [1.2, 1.75, 1.45], [1.45, 1.2, 1.75], [1.55, 1.55, 1.55]].map(([w, h, d]) => [0, 0, 0, w * r, h * r, d * r, c, kind]);
  const eye = (j, x, y, z, s, pupil = DARK, white = WHITE, look = 0) => {
    j.glow([[x, y, z, s, s, .03, white], [x - s * .14 + look * s, y + s * .14, z + .032, s * .17, s * .17, .012, WHITE]]);
    j.add([[x + look * s, y - s * .04, z + .018, s * .52, s * .58, .016, pupil]]);
  };
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });

  /* ---------- hook helpers ---------- */
  const far = (m, t) => Math.hypot(t.x - m.x, t.z - m.z), aim = (m, t) => Math.atan2(t.x - m.x, t.z - m.z);
  const open = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  // every `cd` seconds: face the goblin, start the wind-up and lay the markers; `later` runs as the blow lands
  const spell = (cd, range, cast, later) => s => ({
    every: .1,
    act(m, ctx, t) {
      const d = m.data ??= {};
      if (d.due !== undefined && (d.due -= .1) <= .001) { d.due = undefined; later(m, ctx, d, t); }
      d.cd = (d.cd ?? cd * .4) - .1;
      if (d.cd > 0 || d.due !== undefined || m.wind > 0 || m.strike > 0 || m.stun > 0 || far(m, t) > range) return;
      d.cd = cd; m.face = aim(m, t); m.wind = .001;
      if (later) d.due = s.wind;
      cast(m, ctx, t, s.wind, d);
    }
  });

  const C = {};
  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const mob = (key, id, name, stats, build, hooks) => (C[key] ??= []).push({ id, name, stats, rig: make(build), ...(hooks ? { hooks: hooks(stats) } : {}) });

  /* ================= the Ghost Railway: what the midnight train left behind ================= */

  // three lost suitcases stacked on somebody's boots; the top one is the mouth, and they all fly apart
  mob('railway', 'luggage', 'Lost Luggage', { hp: 60, speed: 2.1, reach: 1.7, wind: .7, rest: 1.3, dmg: 13, r: .42, xp: 15, colors: ['#9a5a30', '#3a7a8a', '#9a3a5a'] }, (R, c) => {
    const strap = '#3a2418', low = shade(c, .72), mid = tint(c, '#c8b070', .55);
    const hips = R.joint(R.root, 0, .3, 0);
    const boots = [-1, 1].map(s => { const l = R.joint(hips, s * .24, 0, 0); l.add([[0, -.1, 0, .12, .2, .12, DARK], [0, -.23, .05, .22, .14, .34, '#241a22', 'cloth'], [0, -.17, .1, .12, .03, .2, BONE]]); return l; });
    const bottom = R.joint(hips, 0, .2, 0);
    bottom.add([[0, 0, 0, .96, .38, .5, low, 'cloth'], [-.26, 0, 0, .1, .4, .52, strap, 'wood'], [.26, 0, 0, .1, .4, .52, strap, 'wood'], [-.45, -.16, .22, .1, .1, .1, BRASS, 'metal'], [.45, -.16, .22, .1, .1, .1, BRASS, 'metal'],
      [0, .03, .256, .2, .15, .012, '#f4ecd8'], [0, .03, .265, .13, .04, .012, '#c8283a'], [.4, .06, .256, .13, .13, .012, '#5ad8c8', 'plain', 0, 0, .5]]);
    const middle = R.joint(bottom, 0, .35, 0);
    middle.add([[0, 0, 0, .76, .32, .44, mid, 'wood'], [-.37, 0, 0, .05, .34, .46, BRASS, 'metal'], [.37, 0, 0, .05, .34, .46, BRASS, 'metal'], [0, .01, .226, .54, .15, .012, '#08060c'], [-.29, -.11, .228, .12, .09, .012, '#ffd23d', 'plain', 0, 0, -.3]]);
    middle.glow([[-.11, .02, .236, .11, .09, .012, '#8affd8'], [.13, .02, .236, .09, .07, .012, '#8affd8']]);
    const tag = R.joint(middle, .4, .06, .14); tag.add([[.02, -.09, 0, .012, .18, .012, BONE], [.03, -.23, 0, .13, .17, .02, '#f4ecd8', 'cloth'], [.03, -.19, .013, .05, .05, .008, DARK]]);
    const top = R.joint(middle, 0, .25, 0);
    top.add([[0, -.04, 0, .66, .1, .46, c, 'cloth'], [0, .02, 0, .56, .03, .38, '#6a1c3a', 'cloth']]);
    for (let k = -2; k <= 2; k++) top.add([[k * .12, .06, .19, .06, .11, .05, CREAM, 'bone']]);
    const tongue = R.joint(top, 0, .03, .1); tongue.add([[0, .02, .14, .16, .05, .34, '#e8e4f0', 'cloth'], [0, .02, .33, .17, .06, .1, '#c8283a', 'cloth']]);
    const lid = R.joint(top, 0, .03, -.23);
    lid.add([[0, .13, .23, .68, .2, .48, c, 'cloth'], [0, .26, .23, .26, .05, .08, strap, 'wood'], [-.11, .235, .23, .05, .05, .08, BRASS, 'metal'], [.11, .235, .23, .05, .05, .08, BRASS, 'metal'], [0, .12, .476, .1, .08, .03, BRASS, 'metal'], [-.2, .14, .475, .12, .1, .012, '#ffd23d', 'plain', 0, 0, .25]]);
    for (let k = -2; k <= 2; k++) lid.add([[k * .12 + .06, .0, .44, .06, .11 + abs(k % 2) * .04, .05, CREAM, 'bone']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, w = ease(clamp(m.wind)), sway = sin(g) * a + sin(t * 1.7 + m.id) * .25;
      boots.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .8 * a; l.position.y = clamp(cos(g + k * PI)) * .08 * a; });
      hips.position.y = .3 + abs(sin(g)) * .05 * a - swing(m, 0, .04, .02);
      bottom.rotation.set(swing(m, 0, -.1, .06), 0, sway * .07);
      middle.rotation.set(swing(m, 0, -.14, .1), sin(t * .9 + m.id) * .15, -sway * .16); middle.position.x = sin(g - .6) * .05 * a;
      top.rotation.set(swing(m, 0, -.18, .14), -sin(t * .9 + m.id) * .2, sway * .2); top.position.x = sin(g - 1.2) * .08 * a;
      lid.rotation.x = swing(m, -.16 - abs(sin(t * 2 + m.id)) * .07 - abs(sin(g)) * .22 * a, -1.25, -.1);
      tongue.rotation.y = sin(t * 3 + m.id) * .25; tongue.position.z = .1 + swing(m, 0, -.05, .16); tongue.rotation.x = .12 + w * -.35;
      tag.rotation.z = sin(t * 3 + g * .5) * .25 + a * .3;
    };
  }, () => ({
    death(m, ctx) {
      for (let k = 0; k < 3; k++) { const a = (m.face ?? 0) + PI + (k - 1) * 2.1, x = m.x + sin(a) * 2.3, z = m.z + cos(a) * 2.3; ctx.warn({ x, z, r: 1, time: .9 + k * .12, dmg: 9, knock: 8, color: '#d8a860', fx: 'boom' }); }
      ctx.emit(m.x, m.y + 1, m.z, ['#f4ecd8', '#c8283a', '#5ad8c8'], { n: 26, speed: 5, up: 5 }); ctx.tone(300, 80, .3, 'square', .08);
    }
  }));

  // a signal post on a bogie: when its arm drops, a ghost train obeys
  mob('railway', 'signal', 'Phantom Signal', { hp: 45, speed: 1.5, reach: 1.4, wind: 1.2, rest: 1.6, dmg: 14, r: .34, xp: 16, colors: ['#c8283a', '#e8922a', '#8a3ac8'] }, (R, c) => {
    const post = '#2c3440';
    const bogie = R.joint(R.root, 0, .17, 0);
    bogie.add([[0, .06, 0, .46, .1, .62, post, 'metal'], [0, .16, 0, .34, .12, .34, IRON, 'metal']]);
    const wheels = [-.2, .2].map(z => { const w = R.joint(bogie, 0, 0, z); w.add([[-.27, 0, 0, .07, .3, .3, IRON, 'metal'], [.27, 0, 0, .07, .3, .3, IRON, 'metal'], [-.27, 0, 0, .075, .24, .24, IRON, 'metal', .785], [.27, 0, 0, .075, .24, .24, IRON, 'metal', .785], [0, 0, 0, .5, .06, .06, post, 'metal']]); return w; });
    const mast = R.joint(bogie, 0, .2, 0);
    for (let k = 0; k < 6; k++) mast.add([[0, .11 + k * .2, 0, .14, .2, .14, k % 2 ? '#e8e4dc' : post, 'metal']]);
    mast.add([[0, 1.32, 0, .24, .08, .24, BRASS, 'metal']]);
    const head = R.joint(mast, 0, 1.58, 0);
    head.add([[0, 0, 0, .42, .46, .3, post, 'metal'], [0, .27, .04, .48, .08, .4, post, 'roof'], [0, .35, 0, .12, .1, .12, BRASS, 'metal'], [-.12, .2, .17, .16, .05, .05, post, 'metal', 0, 0, -.35], [.12, .2, .17, .16, .05, .05, post, 'metal', 0, 0, .35]]);
    head.add([[0, 0, .155, .34, .34, .02, BRASS, 'metal'], [0, 0, .157, .34, .34, .018, BRASS, 'metal', 0, 0, .785]]);
    const stop = R.joint(head, 0, 0, .175), go = R.joint(head, 0, 0, .175);
    stop.glow([[0, 0, 0, .26, .26, .012, '#ff3a3a'], [0, 0, .002, .26, .26, .01, '#ff3a3a', 'plain', 0, 0, .785], [0, 0, .012, .07, .18, .012, '#ffe0a0']]);
    go.glow([[0, 0, 0, .26, .26, .012, '#3aff8a'], [0, 0, .002, .26, .26, .01, '#3aff8a', 'plain', 0, 0, .785], [0, 0, .012, .07, .18, .012, '#eaffd0']]);
    const arm = R.joint(mast, .08, 1.05, .09);
    arm.add([[.34, 0, 0, .62, .2, .05, c, 'wood'], [.44, 0, .028, .1, .2, .012, WHITE], [.71, 0, 0, .12, .26, .06, c, 'wood'], [-.1, 0, 0, .2, .14, .06, post, 'metal'], [0, 0, .04, .09, .09, .04, BRASS, 'metal']]);
    const lantern = R.joint(mast, -.11, .92, 0);
    lantern.add([[-.1, 0, 0, .16, .04, .04, post, 'metal'], [-.18, -.2, 0, .17, .04, .17, BRASS, 'metal'], [-.18, -.4, 0, .17, .04, .17, BRASS, 'metal']]).glow([[-.18, -.3, 0, .12, .16, .12, '#8affd8']]);
    return (m, t) => {
      const w = ease(clamp(m.wind)), a = m.moving;
      wheels.forEach(x => x.rotation.x = m.gait * 2.6);
      mast.rotation.set(swing(m, sin(t * 1.3 + m.id) * .03, -.22, .02), 0, sin(t * 1.9 + m.id) * .04 + sin(m.gait * 3) * .05 * a);
      arm.rotation.z = swing(m, -.75 + sin(t * 2 + m.id) * .04, .95 + sin(t * 30) * .05 * w, -1.15);
      stop.visible = m.strike <= 0 && (m.wind <= 0 ? sin(t * 2 + m.id) > -.6 : sin(t * (10 + w * 30)) > -.2); go.visible = m.strike > 0;
      head.rotation.y = m.wind > 0 || m.strike > 0 ? 0 : sin(t * .8 + m.id) * .45; head.scale.setScalar(1 + w * .2);
      lantern.rotation.z = sin(t * 2.6 + m.id) * .2 + a * sin(m.gait * 2) * .3;
      bogie.position.y = .17 + abs(sin(m.gait * 4)) * .02 * a;
    };
  }, spell(5.5, 12, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, dir: m.face, len: 13, width: 1.4, time, dmg: 14, knock: 16, color: '#8affd8' });
    ctx.tone(620, 600, .5, 'sawtooth', .08); ctx.tone(470, 455, .5, 'sawtooth', .07);
  }, (m, ctx) => {
    for (let k = 1; k < 13; k += 1.5) ctx.emit(m.x + sin(m.face) * k, m.y + .7, m.z + cos(m.face) * k, ['#8affd8', '#e8fff8'], { n: 6, speed: 2, up: 2 });
    ctx.tone(120, 60, .5, 'square', .08);
  }));

  // two ghost navvies pumping a handcar that does not stop when they do
  mob('railway', 'handcar', 'Pump Trolley Ghosts', { hp: 55, speed: 2.2, reach: 7, wind: .8, rest: 2.1, dmg: 15, r: .5, xp: 16, charge: true, colors: ['#8a5a34', '#5a6a3a', '#6a3a4a'] }, (R, c) => {
    const ghost = '#bfffea', pale = '#7ae0c4';
    const deck = R.joint(R.root, 0, .34, 0);
    deck.add([[0, 0, 0, .72, .1, 1.24, c, 'wood'], [0, -.08, 0, .5, .08, 1.3, shade(c, .6), 'wood'], [0, .2, 0, .12, .32, .2, IRON, 'metal'], [-.12, .08, 0, .08, .1, .4, IRON, 'metal'], [.12, .08, 0, .08, .1, .4, IRON, 'metal']]);
    deck.glow([[0, -.02, .66, .14, .12, .05, '#fff2a0']]);
    const wheels = [-.44, .44].map(z => { const w = R.joint(deck, 0, -.12, z); for (const s of [-1, 1]) w.add([[s * .42, 0, 0, .08, .4, .4, IRON, 'metal'], [s * .42, 0, 0, .085, .34, .34, IRON, 'metal', .785], [s * .47, 0, 0, .02, .3, .05, BRASS, 'metal']]); return w; });
    const lever = R.joint(deck, 0, .39, 0);
    lever.add([[0, 0, 0, .09, .08, .96, '#c8283a', 'metal'], [0, 0, -.5, .52, .07, .07, BRASS, 'metal'], [0, 0, .5, .52, .07, .07, BRASS, 'metal']]);
    const crew = [-1, 1].map(s => {
      const body = R.joint(deck, 0, .28, s * .66);
      body.glow([[0, .14, 0, .34, .36, .24, ghost], [0, -.08, .01, .26, .14, .18, pale], [s * .03, -.2, .02, .14, .12, .1, pale], [-.19, .22, -s * .1, .08, .08, .28, ghost], [.19, .22, -s * .1, .08, .08, .28, ghost]]);
      const head = R.joint(body, 0, .48, 0); head.glow([[0, 0, 0, .3, .28, .26, ghost]]);
      head.add([[-.07, .02, -s * .135, .065, .09, .015, DARK], [.07, .02, -s * .135, .065, .09, .015, DARK], [0, -.08, -s * .135, .1, .045, .015, DARK]]);
      if (s < 0) head.add([[0, .17, 0, .34, .09, .3, '#c8283a', 'cloth'], [0, .14, .17, .3, .03, .12, '#8a1e2a', 'cloth'], [0, .23, -.02, .1, .05, .1, '#8a1e2a', 'cloth']]);
      else head.add([[0, .16, 0, .42, .04, .36, DARK, 'cloth'], [0, .24, 0, .26, .15, .24, DARK, 'cloth']]);
      return { body, head, s };
    });
    return (m, t) => {
      const rush = m.charging > 0, w = ease(clamp(m.wind));
      const beat = rush ? t * 26 : m.wind > 0 ? t * (8 + w * 16) : m.gait * 2 + t * .8;
      const rock = sin(beat) * (.16 + m.moving * .2 + w * .1 + (rush ? .25 : 0));
      lever.rotation.x = rock;
      wheels.forEach(x => x.rotation.x = rush ? t * 30 : m.wind > 0 ? -t * w * 14 : m.gait * 2.4);
      crew.forEach(({ body, head, s }) => { body.position.y = .28 - rock * s * .28 + sin(t * 2.4 + s + m.id) * .03; body.rotation.x = -s * (.18 + rock * s * .9) + swing(m, 0, -.25, .3); head.rotation.z = sin(t * 3 + s) * .1; head.rotation.x = rush ? -.3 : 0; });
      deck.rotation.x = swing(m, 0, -.14, .06) + (rush ? .07 : 0); deck.position.y = .34 + abs(sin(m.gait * 5)) * .02 * m.moving + (rush ? abs(sin(t * 40)) * .05 : 0);
    };
  }, () => ({
    death(m, ctx) {
      ctx.warn({ x: m.x, z: m.z, dir: m.face ?? 0, len: 9, width: 1.2, time: .9, dmg: 11, knock: 14, color: '#8affd8' });
      ctx.emit(m.x, m.y + .9, m.z, ['#bfffea', '#7ae0c4'], { n: 30, speed: 2, up: 4, g: -1 }); ctx.tone(200, 700, .5, 'triangle', .07);
    }
  }));

  // a length of living track: it rears, slams, and the buckle travels along the ground to you
  mob('railway', 'trackworm', 'Trackworm', { hp: 50, speed: 2.4, reach: 1.6, wind: .8, rest: 1.4, dmg: 11, r: .4, xp: 14, weave: true, colors: ['#8a5a34', '#4a5a64', '#7a3a2a'] }, (R, c) => {
    const rail = '#b8bcd0';
    const links = [];
    let p = R.joint(R.root, 0, .14, .28);
    for (let k = 0; k < 6; k++) {
      const j = k ? R.joint(p, 0, 0, -.29) : p, w = .74 - k * .05;
      j.add([[0, 0, 0, w, .12, .2, k % 2 ? c : shade(c, .78), 'wood'], [-w * .3, .09, -.04, .07, .08, .32, rail, 'metal'], [w * .3, .09, -.04, .07, .08, .32, rail, 'metal'], [-w * .42, .08, 0, .05, .05, .05, DARK], [w * .42, .08, 0, .05, .05, .05, DARK]]);
      links.push(j); p = j;
    }
    const head = R.joint(links[0], 0, .06, .14);
    head.add([[0, .14, .08, .56, .34, .28, '#2c3440', 'metal'], [0, .34, .06, .6, .08, .34, c, 'wood'], [0, .46, .02, .13, .18, .13, DARK, 'metal'], [0, .57, .02, .2, .05, .2, IRON, 'metal']]);
    for (let k = -2; k <= 2; k++) head.add([[k * .12, -.04, .27 - abs(k) * .04, .05, .2, .05, '#c8283a', 'metal', -.55]]);
    for (const s of [-1, 1]) { head.glow([[s * .15, .18, .23, .16, .16, .02, '#fff2a0'], [s * .15, .18, .23, .16, .16, .018, '#ffb02e', 'plain', 0, 0, .785]]); head.add([[s * .15 - s * .01, .17, .247, .06, .09, .012, DARK], [s * .15, .3, .24, .2, .05, .04, DARK, 'metal', 0, 0, s * .35]]); }
    return (m, t) => {
      const a = m.moving, g = m.gait * 2 + t * 1.4, up = swing(m, 0, 1, -.15), w = ease(clamp(m.wind));
      links.forEach((j, k) => {
        j.rotation.y = sin(g - k * .9) * (.1 + a * .2) * (k ? 1 : .4);
        // the front three arch upward when it rears
        j.rotation.x = k === 0 ? -up * .75 : k < 3 ? up * .2 : k === 3 ? up * .35 : 0;
      });
      links[0].position.y = .14 + up * .62 + abs(sin(g)) * .03 * a + w * .26; links[0].position.z = .28 - up * .15;
      links[1].position.y = -up * .06; head.rotation.x = up * .5 + sin(t * 2 + m.id) * .05; head.rotation.y = sin(g + .9) * .15;
    };
  }, spell(4.5, 9, (m, ctx, t, time) => {
    for (let k = 1; k <= 4; k++) ctx.warn({ x: m.x + sin(m.face) * k * 1.7, z: m.z + cos(m.face) * k * 1.7, r: .9, time: time + (k - 1) * .18, dmg: 10, knock: 9, color: '#d8a860', fx: 'boom' });
    ctx.tone(90, 240, .5, 'sawtooth', .07);
  }));

  /* ================= the Skeleton Wedding: the party has got completely out of hand ================= */

  // the wedding photographer, long dead, still getting one more shot; do not be in the picture
  mob('wedding', 'photographer', 'Flash Photographer', { hp: 58, speed: 2, reach: 1.5, wind: 1.1, rest: 1.4, dmg: 12, r: .42, xp: 18, colors: ['#8a2a4a', '#2a4a8a', '#3a6a4a'] }, (R, c) => {
    const wood = '#8a5a30', black = '#1c1424';
    const rig_ = R.joint(R.root);
    const legs = [[0, .3, 0], [-.3, -.22, -1], [.3, -.22, 1]].map(([x, z, s], i) => {
      const hip = R.joint(rig_, x * .2, .86, z * .2);
      // two thin lengths and a shoe, leaning outward
      hip.add([[x * .2, -.21, z * .2, .08, .46, .08, wood, 'wood', -z * .42, 0, x * .42], [x * .56, -.61, z * .56, .055, .44, .055, BRASS, 'metal', -z * .42, 0, x * .42], [x * .78, -.82, z * .78, .15, .08, .22, black, 'cloth']]);
      return hip;
    });
    const box = R.joint(rig_, 0, .98, 0);
    box.add([[0, 0, 0, .46, .42, .34, wood, 'wood'], [0, .24, 0, .5, .06, .38, BRASS, 'metal'], [0, -.23, 0, .5, .06, .38, BRASS, 'metal']]);
    // the bellows and the great staring lens
    const bellows = R.joint(box, 0, 0, .18);
    for (let k = 0; k < 3; k++) bellows.add([[0, 0, .03 + k * .07, .34 - k * .05, .32 - k * .05, .06, k % 2 ? black : c, 'cloth']]);
    const lens = R.joint(bellows, 0, 0, .25);
    lens.add([[0, 0, 0, .25, .25, .08, BRASS, 'metal'], [0, 0, 0, .25, .25, .075, BRASS, 'metal', 0, 0, .785]]).glow([[0, 0, .045, .17, .17, .012, '#8ad8ff'], [0, 0, .052, .08, .08, .012, DARK], [-.04, .04, .06, .045, .045, .008, WHITE]]);
    // the photographer lives under the cloth
    const hood = R.joint(box, 0, .2, -.2);
    hood.add([[0, .02, -.12, .5, .34, .34, c, 'cloth'], [0, -.2, -.24, .46, .34, .14, shade(c, .72), 'cloth', .3], [0, -.36, -.3, .34, .22, .1, shade(c, .72), 'cloth', .3]]);
    const skull = R.joint(box, 0, .34, -.12);
    skull.add([[0, .08, 0, .3, .26, .28, BONE, 'bone'], [-.07, .1, .145, .09, .09, .012, DARK], [.07, .1, .145, .09, .09, .012, DARK], [0, .02, .145, .04, .05, .012, DARK], [0, -.05, .02, .2, .06, .2, BONE, 'bone']]).glow([[-.07, .1, .155, .04, .04, .008, '#8ad8ff'], [.07, .1, .155, .04, .04, .008, '#8ad8ff']]);
    const arm = R.joint(box, .26, .1, -.08);
    arm.add([[.11, .02, 0, .22, .06, .06, black, 'cloth'], [.22, .22, 0, .06, .4, .06, black, 'cloth'], [.22, .45, 0, .1, .1, .1, BONE, 'bone'], [.22, .53, 0, .08, .08, .08, IRON, 'metal'], [.22, .6, 0, .4, .07, .16, '#c8d0e0', 'metal']]);
    const flash = R.joint(arm, .22, .72, 0);
    flash.glow([[0, 0, 0, .34, .34, .08, WHITE, 'plain', 0, 0, .785], [0, 0, 0, .62, .1, .06, '#fff2a0'], [0, 0, 0, .1, .62, .06, '#fff2a0'], [0, 0, 0, .46, .07, .05, '#fff2a0', 'plain', 0, 0, .785], [0, 0, 0, .46, .07, .05, '#fff2a0', 'plain', 0, 0, -.785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), k = m.strike;
      // a three-legged totter
      legs.forEach((l, i) => { const p = g + i * TAU / 3; l.rotation.x = sin(p) * .34 * a; l.rotation.z = cos(p) * .12 * a; });
      rig_.position.y = abs(sin(g * 1.5)) * .08 * a; rig_.rotation.z = sin(g) * .08 * a;
      box.position.y = .98 - w * .1; box.rotation.set(swing(m, 0, .1, -.18), sin(t * .9 + m.id) * .2 * (1 - w) * (k > 0 ? 0 : 1), 0);
      bellows.scale.z = swing(m, 1 + sin(t * 2 + m.id) * .06, 1.75, .6);
      hood.rotation.x = sin(t * 3 + m.id) * .06 - a * .25; skull.rotation.z = sin(t * 1.3 + m.id) * .18; skull.position.y = .34 + swing(m, 0, -.08, .12);
      arm.rotation.z = swing(m, -.35 + sin(t * 1.7 + m.id) * .05, .12, -.1);
      flash.visible = m.wind > .7 || k > .35; flash.scale.setScalar(k > 0 ? .6 + sin(clamp((k - .35) / .65) * PI) * 1.6 : .15 + abs(sin(t * 25)) * .25);
    };
  }, spell(4.5, 9, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, dir: m.face, len: 8, width: 2.4, time, dmg: 12, knock: 11, color: '#fff2a0' });
    ctx.tone(700, 1500, time, 'sine', .04);
  }, (m, ctx) => {
    for (let r = 1; r < 8; r += 1.4) ctx.emit(m.x + sin(m.face) * r, m.y + 1.1, m.z + cos(m.face) * r, ['#ffffff', '#fff2a0'], { n: 6, speed: 3, up: 1, life: .25 });
    ctx.tone(2200, 300, .12, 'square', .09);
  }));

  // the ring bearer: a bone puppy whose cargo drops a golden hoop around you — stand in the hole
  mob('wedding', 'ringhound', 'Ring Bearer', { hp: 42, speed: 2.9, reach: 1.3, wind: 1.1, rest: 1.2, dmg: 9, r: .36, xp: 15, colors: ['#7a2ab0', '#c8284a', '#2a5ac8'] }, (R, c) => {
    const body = R.joint(R.root, 0, .42, 0);
    body.add([[0, .08, -.02, .14, .12, .6, BONE, 'bone']]);
    for (let k = 0; k < 3; k++) body.add([[0, -.02, .18 - k * .17, .36 - k * .03, .2, .07, BONE, 'bone']]);
    body.add([[0, .18, -.04, .46, .12, .46, c, 'cloth'], [0, .255, -.04, .36, .04, .36, shade(c, 1.25), 'cloth']]);
    for (const x of [-.23, .23]) for (const z of [-.27, .19]) body.add([[x, .14, z, .07, .1, .07, GOLD, 'metal', 0, .785]]);
    const hoop = R.joint(body, 0, .66, -.04);
    hoop.glow(ring(10, (x, y, a) => [x * .26, y * .26, 0, .18, .08, .09, '#ffd84a', 'plain', 0, 0, -a]));
    hoop.glow([[0, .32, 0, .12, .12, .09, '#bff6ff', 'plain', 0, 0, .785], [-.04, .34, .05, .04, .04, .02, WHITE]]);
    const head = R.joint(body, 0, .24, .38);
    head.add([[0, .04, .02, .34, .28, .28, BONE, 'bone'], [0, -.03, .23, .19, .13, .2, BONE, 'bone'], [0, .03, .34, .08, .06, .04, DARK], [-.085, .08, .165, .09, .09, .012, DARK], [.085, .08, .165, .09, .09, .012, DARK], [0, -.2, .03, .12, .07, .06, '#c8283a', 'cloth'], [-.1, -.2, .03, .1, .11, .04, '#c8283a', 'cloth'], [.1, -.2, .03, .1, .11, .04, '#c8283a', 'cloth']]);
    head.glow([[-.085, .08, .176, .04, .04, .008, '#ffe86a'], [.085, .08, .176, .04, .04, .008, '#ffe86a']]);
    const ears = [-1, 1].map(s => { const e = R.joint(head, s * .17, .14, -.02); e.add([[s * .05, -.07, 0, .08, .2, .14, shade(BONE, .8), 'bone', 0, 0, s * .5]]); return e; });
    const jaw = R.joint(head, 0, -.1, .1); jaw.add([[0, -.02, .12, .16, .05, .22, BONE, 'bone'], [0, .02, .18, .08, .02, .1, '#ff6a94']]);
    const tail = R.joint(body, 0, .08, -.34); tail.add([[0, .1, -.05, .06, .24, .06, BONE, 'bone', -.5], [0, .25, -.12, .09, .09, .09, BONE, 'bone']]);
    const legs = [[-.17, .2], [.17, .2], [-.17, -.24], [.17, -.24]].map(([x, z]) => { const l = R.joint(body, x, -.04, z); l.add([[0, -.14, 0, .07, .26, .07, BONE, 'bone'], [0, -.33, .04, .11, .09, .16, BONE, 'bone']]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), sit = w;
      legs.forEach((l, k) => { l.rotation.x = sin(g + (k < 2 ? 0 : PI) + (k % 2) * .5) * .75 * a + (k < 2 ? swing(m, 0, -.25, .4) : -sit * .5); });
      body.position.y = .42 + abs(sin(g)) * .09 * a; body.rotation.x = swing(m, sin(g * 2) * .06 * a, -.32, .25);
      head.rotation.set(swing(m, sin(t * 1.4) * .08, -.5, .35), sin(t * .8 + m.id) * .3 * (1 - a), sin(t * 2 + m.id) * .18);
      jaw.rotation.x = .1 + abs(sin(t * 7)) * .2 * (m.wind > 0 ? .3 : 1) + w * .5;
      ears.forEach((e, k) => { e.rotation.z = (k ? 1 : -1) * (sin(g * 2) * .3 * a + w * .5); });
      tail.rotation.set(0, 0, sin(t * (m.wind > 0 ? 30 : 11) + m.id) * .7);
      hoop.position.y = .66 + sin(t * 2.6 + m.id) * .06 + w * .45; hoop.rotation.set(w * 1.57, t * (1.5 + w * 12), 0); hoop.scale.setScalar(swing(m, 1, 1.8, 2.4));
    };
  }, spell(4.5, 9, (m, ctx, t, time) => {
    ctx.warn({ x: t.x, z: t.z, r: 2.8, width: 1.3, time, dmg: 12, knock: 9, color: '#ffd84a', fx: 'wave' });
    ctx.tone(1200, 1800, .4, 'triangle', .06);
  }, (m, ctx) => ctx.tone(1600, 900, .2, 'triangle', .05)));

  // three tiers of offended cake; it sneezes icing in a plus, then in a cross, then a plus...
  mob('wedding', 'cake', 'Jilted Cake', { hp: 85, speed: 1.4, reach: 1.6, wind: 1.1, rest: 1.6, dmg: 12, r: .55, xp: 20, colors: ['#ff7ab0', '#b07aff', '#5ac8e8'] }, (R, c) => {
    const icing = '#fff6f0', sponge = '#e8c08a';
    const stand = R.joint(R.root, 0, .18, 0);
    stand.add([...disc(0, .06, 0, .56, .08, '#d8dcea', 'metal'), ...ring(4, (x, z) => [x * .38, -.1, z * .38, .13, .18, .13, '#d8dcea', 'metal'], .785)]);
    const low = R.joint(stand, 0, .25, 0);
    low.add([...drum(0, 0, 0, .48, .3, sponge, 'sand'), ...drum(0, .17, 0, .5, .07, icing, 'snow'), [0, -.01, .475, .52, .17, .04, DARK], [0, .07, .495, .52, .03, .02, c, 'cloth']]);
    for (let k = -2; k <= 2; k++) low.add([[k * .1, .04, .505, .06, .08, .03, WHITE, 'bone'], [k * .1 + .05, -.07, .505, .05, .06, .03, WHITE, 'bone']]);
    const mid = R.joint(low, 0, .37, 0);
    mid.add([...drum(0, 0, 0, .34, .28, icing, 'cloth'), ...drum(0, .16, 0, .36, .06, c, 'snow'), ...ring(6, (x, z, a, k) => [x * .35, .1 - (k % 2) * .03, z * .35, .08, .1 + (k % 2) * .07, .08, c, 'snow'])]);
    for (const s of [-1, 1]) { eye(mid, s * .14, -.02, .35, .16, '#8a1040', WHITE, -s * .1); mid.add([[s * .15, .09, .37, .2, .05, .03, DARK, 'plain', 0, 0, s * .45]]); }
    const top = R.joint(mid, 0, .34, 0);
    top.add([...disc(0, 0, 0, .21, .24, sponge, 'sand'), ...disc(0, .14, 0, .23, .06, icing, 'snow'), [-.07, .25, .02, .09, .16, .07, DARK, 'cloth'], [-.07, .37, .02, .08, .08, .07, BONE, 'bone'], [.07, .24, .02, .11, .14, .08, WHITE, 'cloth'], [.07, .36, .02, .08, .08, .07, BONE, 'bone']]);
    const flames = R.joint(top, 0, .33, 0);
    for (const [x, z] of [[-.17, .06], [.17, .06], [0, -.17]]) { top.add([[x, .23, z, .03, .14, .03, c, 'cloth']]); flames.glow([[x, .03, z, .06, .11, .06, '#ffd23d', 'plain', 0, .785]]); }
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), k = m.strike, hop = abs(sin(g)) * a;
      stand.position.y = .18 + hop * .08; stand.rotation.z = sin(g) * .08 * a;
      low.rotation.y = k > 0 ? 0 : w * sin(t * 9) * .15; mid.rotation.y = swing(m, sin(t * .9 + m.id) * .25, 1.2, 0); top.rotation.y = swing(m, -sin(t * .9 + m.id) * .4, -2, 0);
      // the tiers separate and wobble like they were stacked in a hurry
      mid.position.set(sin(g - .7) * .07 * a, .37 + hop * .04 + swing(m, 0, .12, -.05), 0); top.position.set(sin(g - 1.4) * .11 * a + sin(t * 2 + m.id) * .015, .34 + hop * .06 + swing(m, 0, .2, -.07), 0);
      low.scale.set(swing(m, 1, 1.12, .9), swing(m, 1, .88, 1.15), swing(m, 1, 1.12, .9));
      mid.rotation.x = swing(m, 0, -.2, .3); flames.scale.y = 1 + sin(t * 17 + m.id) * .2 + w * 1.4;
    };
  }, spell(5, 8, (m, ctx, t, time, d) => {
    const turn = (d.n = (d.n ?? 0) + 1) % 2 ? 0 : PI / 4;
    for (let k = 0; k < 4; k++) ctx.warn({ x: m.x, z: m.z, dir: turn + k * PI / 2, len: 6, width: 1.1, time, dmg: 12, knock: 9, color: '#ff8ac8' });
    ctx.tone(300, 700, time, 'square', .04);
  }, (m, ctx) => { ctx.emit(m.x, m.y + 1.2, m.z, ['#ffffff', '#ff8ac8', '#ffd23d'], { n: 40, speed: 7, up: 3 }); ctx.tone(500, 90, .25, 'sawtooth', .08); }));

  // a hungry bouquet; with its last breath it throws itself to whoever is next
  mob('wedding', 'bouquet', 'Snapping Bouquet', { hp: 30, speed: 2.8, reach: 4.5, wind: .55, rest: 1.5, dmg: 10, r: .32, xp: 11, leaper: true, colors: ['#ff5a8a', '#8a6aff', '#ffb02e'] }, (R, c) => {
    const leaf = '#3a8a4a', paper = '#f4ecd8';
    const stem = R.joint(R.root, 0, .3, 0);
    for (let k = 0; k < 4; k++) stem.add([[0, .08 + k * .12, 0, .14 + k * .08, .13, .14 + k * .08, k % 2 ? paper : '#e0d4f0', 'cloth', 0, k * .2]]);
    stem.add([[0, .2, .17, .34, .08, .05, c, 'cloth']]);
    const tails = [-1, 1].map(s => { const j = R.joint(stem, s * .06, .16, .1); j.add([[s * .06, -.18, .03, .06, .34, .03, c, 'cloth', 0, 0, s * .35], [s * .14, -.38, .03, .06, .14, .03, c, 'cloth', 0, 0, s * .8]]); return j; });
    const crown = R.joint(stem, 0, .56, 0);
    const blooms = ring(5, (x, z, a, k) => { const j = R.joint(crown, x * .25, .06 + (k % 2) * .07, z * .25); const col = [c, WHITE, tint(c, WHITE, .5), c, '#ffd23d'][k]; j.add([...lump(0, 0, 0, .25, .2, .25, col, 'leaf'), [0, .11, 0, .09, .06, .09, '#ffd23d', 'fur'], [x * .13, -.08, z * .13, .1, .05, .16, leaf, 'leaf', 0, a]]); return j; }, PI);
    const lower = R.joint(crown, 0, .08, .1), upper = R.joint(crown, 0, .12, .1);
    lower.add([[0, -.04, .16, .36, .09, .3, leaf, 'leaf'], [0, .015, .16, .3, .02, .24, '#8a1e40']]);
    upper.add([[0, .09, .16, .38, .13, .32, c, 'scale'], [0, .02, .16, .3, .02, .24, '#8a1e40']]);
    for (let k = -2; k <= 2; k++) { upper.add([[k * .07, -.01, .3, .035, .09, .035, CREAM, 'bone']]); lower.add([[k * .07 + .035, .04, .29, .035, .08, .035, CREAM, 'bone']]); }
    eye(upper, -.1, .2, .26, .09); eye(upper, .1, .2, .26, .09);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.1, hop = abs(sin(g)) * a, w = ease(clamp(m.wind));
      stem.position.y = .3 + hop * .3 + (m.leap > 0 ? .25 : 0); stem.scale.set(1 + (1 - hop) * .08 * a + w * .2, 1 - w * .28 + hop * .1, 1 + (1 - hop) * .08 * a + w * .2);
      stem.rotation.set(m.leap > 0 ? .7 : swing(m, 0, -.3, .5), 0, sin(t * 2.3 + m.id) * .1);
      crown.rotation.y = sin(t * .9 + m.id) * .2;
      blooms.forEach((j, k) => { j.scale.setScalar(1 + sin(t * 3 + k * 1.3 + m.id) * .07 + w * .2); });
      upper.rotation.x = m.leap > 0 ? -.9 : swing(m, -.15 - abs(sin(t * 2.4 + m.id)) * .18, -1.05, .05); lower.rotation.x = m.leap > 0 ? .5 : swing(m, .12, .55, 0);
      tails.forEach((j, k) => { j.rotation.z = sin(t * 4 + k * 3) * .2 + (k ? 1 : -1) * hop * .6; j.rotation.x = a * .4; });
    };
  }, () => ({
    every: .25,
    act(m, ctx, t) { const d = m.data ??= {}; d.tx = t.x; d.tz = t.z; },
    death(m, ctx) {
      const x = m.data?.tx ?? m.x, z = m.data?.tz ?? m.z;
      ctx.warn({ x, z, r: 1.3, time: 1.1, dmg: 10, knock: 8, color: '#ff6aa0', fx: 'boom' });
      ctx.emit(m.x, m.y + 1.2, m.z, ['#ff6aa0', '#ffffff', '#ffd23d'], { n: 26, speed: 3, up: 8 }); ctx.tone(500, 1100, .5, 'triangle', .07);
    }
  }));

  // the boot and tin cans off the getaway carriage; cans keep dropping off and going bang
  mob('wedding', 'tincans', 'Just Married', { hp: 34, speed: 3.3, reach: 1.4, wind: .45, rest: 1.1, dmg: 8, r: .32, xp: 10, weave: true, colors: ['#6a4428', '#2a2438', '#8a2c3a'] }, (R, c) => {
    const tin = '#c8d0e0';
    const boot = R.joint(R.root, 0, .26, .26);
    boot.add([[0, -.08, .08, .34, .2, .5, c, 'cloth'], [0, -.2, .08, .37, .05, .54, DARK], [0, .12, -.08, .32, .34, .28, c, 'cloth'], [0, .31, -.08, .36, .06, .32, shade(c, 1.4), 'cloth'], [0, .09, .08, .1, .26, .04, BONE, 'cloth', -.3]]);
    for (let k = 0; k < 3; k++) boot.add([[0, .02 + k * .08, .11 - k * .03, .22, .025, .02, BONE]]);
    eye(boot, -.09, .2, .07, .13); eye(boot, .09, .2, .07, .15, DARK, WHITE, .1);
    const flap = R.joint(boot, 0, -.13, .32); flap.add([[0, -.04, .02, .32, .05, .2, DARK], [0, .0, .03, .2, .02, .14, '#ff6a94']]);
    for (let k = -1; k <= 1; k++) boot.add([[k * .1, -.16, .34, .045, .09, .03, CREAM, 'bone']]);
    const sign = R.joint(boot, 0, .42, -.12);
    sign.add([[0, .06, 0, .03, .18, .03, IRON, 'metal'], [0, .24, 0, .46, .24, .04, CREAM, 'wood']]).glow([[-.12, .25, .024, .09, .08, .008, '#ff3a6a', 'plain', 0, 0, .785], [.12, .25, .024, .09, .08, .008, '#ff3a6a', 'plain', 0, 0, .785], [0, .25, .024, .03, .14, .008, DARK]]);
    const cans = [];
    let p = R.joint(R.root, 0, .2, -.06);
    for (let k = 0; k < 5; k++) {
      const j = k ? R.joint(p, 0, 0, -.25) : p;
      j.add([[0, 0, -.08, .02, .02, .18, BONE], [0, 0, -.2, .2, .2, .17, tin, 'metal'], [0, 0, -.2, .21, .09, .18, ['#e0342e', '#3478e0', '#ffd23d', '#3aa85a', '#ea3a90'][k], 'plain']]);
      cans.push(j); p = j;
    }
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind));
      boot.position.y = .26 + abs(sin(g)) * .16 * a + swing(m, 0, .18, -.02); boot.rotation.set(swing(m, sin(g) * .14 * a, -.55, .5), 0, sin(t * 3 + m.id) * .05);
      flap.rotation.x = .1 + abs(sin(t * 8 + g)) * .25 * (.3 + a) + swing(m, 0, .7, 0);
      sign.rotation.z = sin(g * .8 + t) * .2; sign.rotation.x = -a * .25;
      cans.forEach((j, k) => { j.rotation.y = sin(g - k * 1.1 + t * 2) * (.14 + a * .32); j.position.y = k ? abs(sin(g * 1.6 - k * 1.7)) * .12 * a + abs(sin(t * 20 + k * 2)) * .05 * w : .2 + w * .24; });
    };
  }, () => ({
    every: .2,
    act(m, ctx) {
      const d = m.data ??= {};
      d.run = (d.run ?? 0) + (d.px === undefined ? 0 : Math.hypot(m.x - d.px, m.z - d.pz));
      d.px = m.x; d.pz = m.z; d.cd = (d.cd ?? 1) - .2;
      if (d.run < 2.4 || d.cd > 0) return;
      d.run = 0; d.cd = 1;
      const x = m.x - sin(m.face) * 1.2, z = m.z - cos(m.face) * 1.2;
      if (!open(ctx, x, z)) return;
      ctx.warn({ x, z, r: .85, time: 1.2, dmg: 8, knock: 8, color: '#c8d0e0', fx: 'boom' }); ctx.tone(900, 700, .08, 'square', .04);
    }
  }));

  /* ================= the Lantern Moon Shrine: old things that woke up to look at the moon ================= */

  // a torn paper lantern with a mile of tongue; when it dies the candle falls out
  mob('shrine', 'chochin', 'Lolling Lantern', { hp: 32, speed: 2.6, reach: 2.3, wind: .65, rest: 1.2, dmg: 10, r: .34, xp: 12, weave: true, colors: ['#e8452a', '#e89a2a', '#c83a7a'] }, (R, c) => {
    const paper = tint(c, '#ffd890', .25), black = '#1c1420';
    const float = R.joint(R.root, 0, .9, 0), lower = R.joint(float), upper = R.joint(float, 0, .02, -.24);
    lower.add([...drum(0, -.08, 0, .34, .14, paper, 'cloth'), ...drum(0, -.22, 0, .29, .14, c, 'cloth'), ...disc(0, -.34, 0, .2, .1, black, 'wood'), [0, -.46, 0, .03, .14, .03, GOLD, 'metal'], [0, -.56, 0, .09, .11, .09, c, 'fur']]);
    lower.glow([[0, 0, 0, .46, .03, .46, '#ffe86a']]);
    for (let k = -2; k <= 2; k++) lower.add([[k * .1, .02, .345, .05, .09, .04, CREAM, 'bone']]);
    // the top half hinges at the back, so the split is its mouth
    upper.add([...drum(0, .13, .24, .34, .2, paper, 'cloth'), ...drum(0, .31, .24, .29, .17, c, 'cloth'), ...disc(0, .44, .24, .2, .1, black, 'wood'), [0, .58, .24, .2, .04, .04, black, 'wood'], [-.1, .54, .24, .04, .1, .04, black, 'wood'], [.1, .54, .24, .04, .1, .04, black, 'wood']]);
    for (let k = -2; k <= 1; k++) upper.add([[k * .1 + .05, .0, .575, .05, .1, .04, CREAM, 'bone']]);
    eye(upper, .03, .22, .6, .26, '#3a0a10', '#fff6c8', .02); upper.add([[.03, .37, .59, .33, .06, .03, black, 'plain', 0, 0, -.12], [-.2, .19, .595, .09, .22, .02, CREAM, 'cloth', 0, 0, .2], [-.2, .19, .61, .03, .15, .008, '#c8283a', 'plain', 0, 0, .2]]);
    const root = R.joint(lower, 0, .02, .14), mid = R.joint(root, 0, 0, .26), tip = R.joint(mid, 0, 0, .26);
    root.add([[0, -.01, .14, .2, .06, .3, '#ff5a80', 'scale']]); mid.add([[0, -.01, .14, .19, .055, .3, '#ff5a80', 'scale'], [0, .02, .14, .025, .015, .26, '#c83a5a']]); tip.add([[0, -.01, .1, .2, .06, .22, '#ff6a8a', 'scale'], [0, -.01, .24, .12, .055, .08, '#ff6a8a', 'scale']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), k = m.strike, bob = sin(t * 2.4 + m.id);
      float.position.set(sin(t * 1.5 + m.id) * .08 * (1 - w), .9 + bob * .09 + swing(m, 0, .14, -.18), swing(m, 0, -.16, .2));
      float.rotation.set(a * .2 + swing(m, 0, -.25, .2), 0, sin(t * 1.5 + m.id) * .14 * (1 - w));
      upper.rotation.x = swing(m, -.18 - abs(sin(t * 3 + m.id)) * .12, -.85, -.3);
      const s = swing(m, 1, .25, 2.5); root.scale.z = s; mid.scale.z = 1; tip.scale.z = 1 / Math.sqrt(s);
      root.rotation.set(swing(m, .75, -.5, .42), sin(t * 2.1) * .25 * (1 - w), 0); mid.rotation.x = swing(m, .5 + bob * .2, -1.6, .02); tip.rotation.x = swing(m, -.5 - bob * .3, -1.4, .15);
      lower.rotation.x = swing(m, 0, .2, 0);
    };
  }, () => ({
    death(m, ctx) {
      ctx.warn({ x: m.x, z: m.z, r: 1.7, time: 1, dmg: 10, knock: 9, color: '#ff8a2a', fx: 'boom' });
      ctx.emit(m.x, m.y + .9, m.z, ['#ff8a2a', '#ffe86a'], { n: 24, speed: 2, up: 5 }); ctx.tone(400, 90, .5, 'sawtooth', .06);
    }
  }));

  // a one-legged umbrella that hops about and, now and then, shakes itself dry in a long spiral
  mob('shrine', 'kasa', 'Hopping Parasol', { hp: 48, speed: 2.2, reach: 1.3, wind: 1, rest: 1.4, dmg: 10, r: .36, xp: 15, colors: ['#7a3aa8', '#2a7a8a', '#b8283a'] }, (R, c) => {
    const skin = '#e8b890', rib = '#3a2418';
    const hop = R.joint(R.root), leg = R.joint(hop, 0, .62, 0), shin = R.joint(leg, 0, -.26, 0);
    leg.add([[0, -.13, 0, .13, .3, .13, skin, 'plain']]);
    shin.add([[0, -.12, 0, .11, .28, .11, skin, 'plain'], [0, -.26, .05, .15, .07, .23, skin], [0, -.31, .04, .24, .05, .34, '#8a5a30', 'wood'], [0, -.35, -.05, .22, .07, .05, rib, 'wood'], [0, -.35, .13, .22, .07, .05, rib, 'wood']]);
    const body = R.joint(hop, 0, .62, 0);
    body.add([[0, .22, 0, .3, .5, .3, c, 'cloth'], [0, .22, 0, .29, .48, .29, shade(c, .75), 'cloth', 0, .785], [0, -.04, 0, .11, .1, .11, GOLD, 'metal']]);
    eye(body, 0, .3, .165, .24, '#201008', '#fff6c8'); body.add([[0, .46, .17, .28, .05, .04, rib, 'plain', 0, 0, .12], [0, .09, .16, .2, .07, .012, DARK]]);
    const tongue = R.joint(body, 0, .08, .17); tongue.add([[0, -.1, .02, .12, .2, .05, '#ff5a80', 'scale'], [0, -.2, .03, .09, .07, .05, '#ff5a80', 'scale']]);
    const canopy = R.joint(body, 0, .5, 0);
    canopy.add(ring(8, (x, z, a, k) => [x * .26, .06, z * .26, .34, .05, .48, k % 2 ? c : tint(c, WHITE, .22), 'cloth', .5, a]));
    canopy.add(ring(8, (x, z, a) => [x * .34, .06, z * .34, .025, .035, .66, rib, 'wood', .5, a], PI / 8));
    canopy.add([[0, .22, 0, .15, .1, .15, rib, 'wood'], [0, .31, 0, .06, .12, .06, GOLD, 'metal']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), k = m.strike, g = m.gait * 2, air = abs(sin(g)) * a, land = (1 - abs(sin(g))) * a;
      hop.position.y = air * .42 + swing(m, 0, -.05, .14);
      leg.rotation.x = -.1 - land * .5 + air * .4 - w * .5; shin.rotation.x = .2 + land * 1 - air * .4 + w * 1;
      body.position.y = .62 - land * .1 - w * .1; body.rotation.set(swing(m, a * .14, -.2, .3), 0, sin(t * 1.8 + m.id) * .07);
      // furls tight, then bursts open and whirls
      const spread = swing(m, 1 + air * .12 - land * .1 + sin(t * 1.3 + m.id) * .03, .45, 1.3);
      canopy.scale.set(spread, swing(m, 1, 1.7, .7), spread); canopy.rotation.y = t * .5 + w * w * 14 + (k > 0 ? out(1 - k) * TAU * 3 : 0);
      tongue.rotation.x = sin(t * 3 + m.id) * .2 - a * .3 - air * .6; tongue.scale.y = 1 + w * .5;
    };
  }, stats => {
    const open_ = spell(6, 8, (m, ctx, t, time, d) => {
      d.shots = 12; d.spin = m.face; d.pour = false;
      ctx.warn({ x: m.x, z: m.z, r: 1.3, time, color: '#8ac8ff' }); ctx.tone(300, 900, time, 'sine', .07);
    }, (m, ctx, d) => { d.pour = true; })(stats);
    return {
      every: .1,
      act(m, ctx, t) {
        open_.act(m, ctx, t);
        const d = m.data;
        // one drop every other tick once the canopy has burst open
        if (!d.pour || (d.tick = (d.tick ?? 0) + 1) % 2) return;
        d.spin += .85; d.pour = --d.shots > 0;
        ctx.bolt(m.x + sin(d.spin) * .5, m.y + .9, m.z + cos(d.spin) * .5, d.spin, 4.6, '#8ac8ff', 8, .24); ctx.tone(700 + d.shots * 40, 500, .06, 'sine', .04);
      }
    };
  });

  // a rice mortar the moon rabbit walked out on; its mallet carries on alone: pound, pound, POUND
  mob('shrine', 'mortar', 'Mochi Mortar', { hp: 62, speed: 2.1, reach: 1.6, wind: .9, rest: 1.2, dmg: 12, r: .48, xp: 16, colors: ['#8a5a34', '#6a3a2a', '#5a5a6a'] }, (R, c) => {
    const dough = '#f4f4ff', rope = '#f0d890';
    const legs = [-1, 1].map(s => { const l = R.joint(R.root, s * .24, .24, 0); l.add([[0, -.09, 0, .15, .2, .15, shade(c, .7), 'bark'], [0, -.2, .08, .24, .09, .34, shade(c, .55), 'wood']]); return l; });
    const tub = R.joint(R.root, 0, .24, 0);
    tub.add([...drum(0, .06, 0, .3, .14, shade(c, .7), 'wood'), ...drum(0, .27, 0, .4, .3, c, 'bark'), ...drum(0, .52, 0, .47, .22, c, 'wood'), ...drum(0, .37, 0, .475, .07, rope, 'cloth')]);
    for (const x of [-.24, .02, .28]) tub.add([[x, .29, .48, .1, .12, .02, WHITE, 'cloth', 0, 0, .785], [x, .2, .48, .05, .1, .02, WHITE, 'cloth']]);
    for (const s of [-1, 1]) { eye(tub, s * .15, .54, .47, .15, DARK, '#fff6c8', -s * .07); tub.add([[s * .16, .66, .49, .2, .05, .04, DARK, 'wood', 0, 0, s * .4]]); }
    const lump_ = R.joint(tub, 0, .66, 0);
    lump_.add([...lump(0, 0, 0, .64, .26, .6, dough, 'snow'), [-.22, .1, .12, .18, .14, .18, dough, 'snow'], [.2, .1, -.1, .2, .16, .2, '#ffe0ec', 'snow']]);
    lump_.glow([[.02, .15, .12, .1, .04, .1, '#fff6c8']]);
    const blobs = [-1, 1].map(s => { const b = R.joint(tub, s * .5, .5, .1); b.add([[0, -.08, 0, .13, .2, .14, dough, 'snow'], [0, -.22, .01, .09, .1, .09, dough, 'snow']]); return b; });
    const mallet = R.joint(R.root, 0, 1.5, 0);
    mallet.add([[0, .12, 0, .54, .3, .34, '#b8844a', 'wood'], [-.28, .12, 0, .07, .33, .37, '#6a4428', 'metal'], [.28, .12, 0, .07, .33, .37, '#6a4428', 'metal'], [0, .46, 0, .08, .4, .08, '#8a5a30', 'wood'], [0, .68, 0, .13, .07, .13, '#c8283a', 'cloth']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => { l.rotation.x = sin(g + i * PI) * .6 * a; l.position.y = .24 + clamp(cos(g + i * PI)) * .09 * a; });
      tub.position.y = .24 + abs(sin(g)) * .05 * a; tub.rotation.set(0, 0, sin(g) * .1 * a);
      // the mallet keeps its own time, high on the wind-up and deep into the dough on the strike
      const beat = m.wind > 0 || k > 0 ? 0 : abs(sin(t * 2.4 + m.id));
      mallet.position.set(0, swing(m, 1.1 + beat * .32, 1.95, .78), 0); mallet.rotation.set(swing(m, 0, -.5, .12), sin(t * 1.3 + m.id) * .3 * (1 - w), swing(m, .15 * sin(t * 1.1), .35, 0));
      const squish = k > 0 ? sin(clamp(k) * PI * .9) : (1 - beat) * .25 * (m.wind > 0 ? 0 : 1);
      lump_.scale.set(1 + squish * .3, 1 - squish * .55 + w * .3, 1 + squish * .3);
      blobs.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = s * (squish * 1.4 + sin(t * 3 + i * 2) * .08); b.scale.y = 1 + sin(t * 2.2 + i * 3 + m.id) * .18; });
    };
  }, spell(5, 8, (m, ctx, t, time) => {
    [[1, 7], [1.6, 9], [2.3, 13]].forEach(([r, dmg], k) => { ctx.warn({ x: t.x, z: t.z, r, time: time + k * .55, dmg, knock: 7 + k * 4, color: k < 2 ? '#c8d8ff' : '#fff2a0', fx: 'boom' }); ctx.tone(140 - k * 30, 60, .2, 'square', .09, time + k * .55); });
  }));

  /* ================= the Pinball Cathedral: parts of the table that want a go ================= */

  // a runaway ball launcher: it lines up a shot off the wall, pulls back the knob and lets fly
  mob('pinball', 'plunger', 'Bank Shot', { hp: 55, speed: 2.1, reach: 1.5, wind: 1.1, rest: 1.5, dmg: 13, r: .46, xp: 17, colors: ['#ff3ad8', '#3affea', '#ffe83a'] }, (R, c) => {
    const chrome = '#c8d0e8', navy = '#2a2458';
    const cart = R.joint(R.root, 0, .36, 0);
    cart.add([[0, -.06, 0, .56, .08, 1.06, navy, 'metal'], [-.3, .03, .06, .08, .16, .96, c, 'metal'], [.3, .03, .06, .08, .16, .96, c, 'metal'], [0, .1, -.46, .66, .34, .12, navy, 'metal']]);
    cart.glow([[-.35, .04, .06, .02, .05, .8, WHITE], [.35, .04, .06, .02, .05, .8, WHITE]]);
    const wheels = [-.3, .34].map(z => { const w = R.joint(cart, 0, -.18, z); for (const s of [-1, 1]) w.add([[s * .34, 0, 0, .1, .3, .3, DARK, 'cloth'], [s * .34, 0, 0, .11, .3, .3, DARK, 'cloth', .785], [s * .4, 0, 0, .02, .12, .12, chrome, 'metal']]); return w; });
    const spring = R.joint(cart, 0, .1, -.4);
    for (let k = 0; k < 6; k++) spring.add([[0, 0, .04 + k * .075, k % 2 ? .3 : .22, k % 2 ? .22 : .3, .035, chrome, 'metal']]);
    const piston = R.joint(cart, 0, .1, .08);
    piston.add([[0, .1, 0, .46, .52, .14, c, 'metal'], [0, .39, 0, .3, .08, .12, chrome, 'metal']]);
    for (const s of [-1, 1]) { eye(piston, s * .11, .21, .08, .18, DARK, WHITE, -s * .1); piston.add([[s * .12, .34, .1, .2, .05, .03, DARK, 'metal', 0, 0, s * .45]]); }
    const rod = R.joint(cart, 0, .1, -.5);
    rod.add([[0, 0, -.06, .09, .09, .5, chrome, 'metal'], [0, 0, -.34, .24, .24, .14, '#e0342e'], [0, 0, -.34, .24, .24, .13, '#e0342e', 'plain', 0, 0, .785]]);
    const ball = R.joint(cart, 0, .14, .38);
    ball.add([...orb(.17, chrome, 'metal'), [-.07, .09, .13, .07, .07, .03, WHITE, 'metal']]);
    const sign = R.joint(cart, 0, .66, -.46);
    sign.add([[0, -.2, 0, .05, .36, .05, chrome, 'metal']]).glow([[0, .08, 0, .18, .18, .1, '#ffe83a', 'plain', 0, 0, .785]]);
    return (m, t) => {
      const w = ease(clamp(m.wind)), k = m.strike, pull = swing(m, 0, 1, -.35);
      wheels.forEach(x => x.rotation.x = m.gait * 2.4);
      cart.position.set(0, .36 + abs(sin(m.gait * 2.4)) * .03 * m.moving, -(k > 0 ? sin(k * PI) * .2 : 0));
      cart.rotation.set(swing(m, 0, -.06, -.14), sin(t * .9 + m.id) * .06 * (1 - w), sin(t * 38) * .025 * w);
      piston.position.z = .08 - pull * .28; rod.position.z = -.5 - pull * .28; spring.scale.z = 1 - pull * .58;
      ball.visible = k <= 0; ball.position.z = .38 - pull * .28; ball.rotation.x = m.gait * 3;
      sign.scale.setScalar(1 + w * .5 + sin(t * 6 + m.id) * .08);
    };
  }, s => ({
    every: .1,
    act(m, ctx, t) {
      const d = m.data ??= {};
      // each leg of the shot is fired as the ball before it reaches the bounce
      if (d.legs?.length) {
        d.clock += .1;
        if (d.clock >= d.legs[0].at - .001) {
          const q = d.legs.shift();
          ctx.bolt(q.x, m.y + .5, q.z, q.dir, 11, '#c8d0e8', 13, .5); ctx.tone(900, 1800, .08, 'square', .07); ctx.emit(q.x, m.y + .5, q.z, ['#ffffff', '#3affea'], { n: 8, speed: 3 });
        }
      }
      d.cd = (d.cd ?? 2) - .1;
      if (d.cd > 0 || d.legs?.length || m.wind > 0 || m.strike > 0 || m.stun > 0 || far(m, t) > 11) return;
      d.cd = 5.5; m.face = aim(m, t); m.wind = .001;
      // march the shot forward and turn it off whatever it hits
      let x = m.x, z = m.z, vx = sin(m.face), vz = cos(m.face), sx = x, sz = z, delay = s.wind, flown = 0;
      d.legs = []; d.clock = 0;
      const lane = () => {
        const len = Math.hypot(x - sx, z - sz), dir = Math.atan2(x - sx, z - sz);
        if (len > .8) { ctx.warn({ x: sx, z: sz, dir, len, width: 1, time: delay + .1, color: '#3affea' }); d.legs.push({ x: sx, z: sz, dir, at: delay }); delay += len / 11; }
        sx = x; sz = z;
      };
      while (flown < 18 && d.legs.length < 2) {
        const nx = x + vx * .6, nz = z + vz * .6;
        flown += .6;
        if (!open(ctx, nx, nz)) {
          lane();
          const a = open(ctx, nx, z), b = open(ctx, x, nz);
          if (!a || b) vx = -vx;
          if (!b || a) vz = -vz;
          continue;
        }
        x = nx; z = nz;
      }
      if (d.legs.length < 2) lane();
      ctx.tone(200, 900, s.wind, 'square', .05);
    }
  }));

  // a pop bumper gone walkabout: it barely stings, but where you land is another matter
  mob('pinball', 'bumper', 'Pop Bumper', { hp: 52, speed: 2.7, reach: 1.5, wind: .6, rest: 1.2, dmg: 8, r: .46, xp: 14, colors: ['#ff3a5a', '#3a8aff', '#8ae83a'] }, (R, c) => {
    const feet = [-1, 1].map(s => { const f = R.joint(R.root, s * .24, .12, 0); f.add([...disc(0, -.04, 0, .12, .15, '#2a2a3a', 'metal')]); return f; });
    const post = R.joint(R.root, 0, .2, 0);
    post.add([...drum(0, .2, 0, .24, .38, '#f4ecd8'), ...drum(0, .06, 0, .29, .08, BRASS, 'metal')]);
    for (const s of [-1, 1]) eye(post, s * .1, .22, .245, .13, DARK, WHITE, s * .06);
    post.add([[0, .09, .25, .16, .05, .02, DARK]]);
    // the metal collar that slams down to throw you
    const collar = R.joint(R.root, 0, .72, 0);
    collar.add([...ring(8, (x, z, a) => [x * .4, 0, z * .4, .34, .06, .07, '#c8d0e8', 'metal', 0, a]), [-.34, .12, -.14, .05, .26, .05, IRON, 'metal'], [.34, .12, -.14, .05, .26, .05, IRON, 'metal']]);
    const cap = R.joint(R.root, 0, .82, 0);
    cap.add([...disc(0, 0, 0, .46, .11, c, 'metal'), ...disc(0, .1, 0, .42, .1, c, 'metal'), ...disc(0, .2, 0, .3, .09, '#f4ecd8')]);
    cap.glow([...disc(0, .27, 0, .17, .07, '#ffe83a'), ...ring(8, (x, z, a, k) => [x * .47, .06, z * .47, .08, .08, .08, k % 2 ? WHITE : '#fff2a0', 'plain', 0, a])]);
    const zap = R.joint(R.root, 0, .6, 0);
    zap.glow(ring(10, (x, z, a) => [x * .7, 0, z * .7, .26, .05, .06, '#ffe83a', 'plain', 0, a]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), k = m.strike, boing = abs(sin(g)) * a;
      post.position.y = .2 + boing * .22; post.rotation.z = sin(g) * .09 * a + sin(t * 2 + m.id) * .03;
      collar.position.y = swing(m, .7 + boing * .3, .98, .34); collar.rotation.z = post.rotation.z;
      cap.position.y = .82 + boing * .34 + swing(m, 0, .2, -.14); cap.rotation.y = t * .6 + w * w * 12; cap.rotation.z = sin(g - .8) * .12 * a;
      cap.scale.set(swing(m, 1, .88, 1.18), swing(m, 1, 1.25, .8), swing(m, 1, .88, 1.18));
      feet.forEach((f, i) => f.position.y = .12 + clamp(sin(g + i * PI)) * .14 * a);
      zap.visible = k > .25; zap.scale.setScalar(1 + (1 - k) * 1.6); zap.rotation.y = t * 9;
    };
  }, spell(3.5, 3, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, r: 2.1, time, dmg: 8, knock: 28, color: '#ffe83a', fx: 'ring' });
  }, (m, ctx) => { ctx.tone(1600, 1590, .25, 'square', .09); ctx.tone(2100, 2090, .25, 'triangle', .07, .06); ctx.emit(m.x, m.y + .8, m.z, ['#ffe83a', '#ffffff'], { n: 26, speed: 8, up: 3 }); }));

  // a fruit machine that pulls its own arm: it might heal, spray coins, or drop the jackpot on you
  mob('pinball', 'bandit', 'One-Armed Bandit', { hp: 70, speed: 1.6, reach: 1.5, wind: 1, rest: 1.5, dmg: 12, r: .45, xp: 19, colors: ['#8a2ac8', '#c8283a', '#2a6ac8'] }, (R, c) => {
    const legs = [-1, 1].map(s => { const l = R.joint(R.root, s * .22, .34, 0); l.add([[0, -.14, 0, .14, .24, .14, IRON, 'metal'], [0, -.29, .06, .24, .1, .32, shade(c, .6), 'metal']]); return l; });
    const body = R.joint(R.root, 0, .34, 0);
    body.add([[0, .24, 0, .8, .46, .5, c, 'metal'], [0, .74, -.04, .8, .56, .4, c, 'metal'], [0, 1.06, 0, .86, .1, .52, BRASS, 'metal'], [0, .49, .02, .86, .06, .56, BRASS, 'metal'], [0, .76, .165, .68, .34, .03, '#14101c'], [0, .22, .258, .5, .13, .02, DARK]]);
    for (let k = -2; k <= 2; k++) body.add([[k * .1, .28, .28, .05, .07, .03, WHITE, 'bone']]);
    for (let k = -1; k <= 1; k++) body.add([[k * .08 + .02, .15, .3, .11, .04, .11, GOLD, 'metal', 0, k]]);
    const reels = [-1, 0, 1].map(k => {
      const j = R.joint(body, k * .21, .76, .1);
      j.add([[0, 0, 0, .18, .2, .2, CREAM]]);
      for (let f = 0; f < 4; f++) { const a = f * PI / 2; j.glow([[0, -sin(a) * .105, cos(a) * .105, .1, .1, .012, ['#ff3a5a', '#3affea', '#ffe83a', '#8aff5a'][(f + k + 1) % 4], 'plain', a, 0, f % 2 ? .785 : 0]]); }
      return j;
    });
    const marquee = R.joint(body, 0, 1.24, 0);
    marquee.add([[0, 0, 0, .62, .26, .2, shade(c, .7), 'metal']]).glow([[-.18, 0, .11, .11, .14, .012, '#ffe83a'], [0, 0, .11, .11, .14, .012, '#ff3ad8'], [.18, 0, .11, .11, .14, .012, '#3affea'], [0, .18, 0, .14, .1, .14, '#ff5a5a', 'plain', 0, .785]]);
    const lever = R.joint(body, .46, .6, .06);
    lever.add([[0, 0, 0, .12, .16, .16, BRASS, 'metal'], [.08, .23, 0, .06, .44, .06, '#c8d0e8', 'metal'], [.08, .5, 0, .17, .17, .17, '#e0342e', 'plain', 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => { l.rotation.x = sin(g + i * PI) * .5 * a; l.position.y = .34 + clamp(cos(g + i * PI)) * .1 * a; });
      body.position.y = .34 + abs(sin(g)) * .04 * a; body.rotation.set(swing(m, 0, -.16, .04), 0, sin(g) * .11 * a + sin(t * 25) * .03 * w);
      reels.forEach((j, i) => { j.rotation.x = m.wind > 0 ? t * (22 - i * 3) : k > 0 ? (k > .5 + i * .15 ? t * 18 : 0) : 0; });
      lever.rotation.x = swing(m, 0, 1.9, .2);
      marquee.scale.setScalar(1 + (m.wind > 0 ? abs(sin(t * 14)) * .18 : 0) + (k > 0 ? sin(k * PI) * .3 : 0)); marquee.rotation.z = sin(t * 1.5 + m.id) * .04;
    };
  }, spell(5.5, 10, (m, ctx, t, time, d) => {
    d.spin = Math.floor(Math.random() * 3);
    ctx.tone(500, 1000, .15, 'square', .06); ctx.tone(600, 1200, .15, 'square', .06, .3); ctx.tone(700, 1400, .15, 'square', .06, .6);
    if (d.spin === 2) ctx.warn({ x: t.x, z: t.z, r: 1.8, time: time + .4, dmg: 16, knock: 12, color: '#ffe83a', fx: 'boom' });
  }, (m, ctx, d) => {
    if (d.spin === 0) { ctx.heal(m, 18); ctx.emit(m.x, m.y + 1.4, m.z, ['#8aff5a', '#ffffff'], { n: 22, speed: 2, up: 3 }); ctx.tone(500, 1500, .4, 'triangle', .08); }
    else if (d.spin === 1) { for (let k = -2; k <= 2; k++) ctx.bolt(m.x + sin(m.face) * .6, m.y + .7, m.z + cos(m.face) * .6, m.face + k * .3, 6, '#ffd23d', 8, .26); ctx.tone(1400, 700, .2, 'square', .07); }
    else ctx.tone(900, 200, .3, 'sawtooth', .08);
  }));

  /* ================= the Great Thaw: things coming out of the ice in the wrong order ================= */

  // a marmot and a snowball far bigger than it; when it boots the ball, get out of the groove
  mob('mammoth', 'snowroller', 'Snowball Marmot', { hp: 50, speed: 2, reach: 1.4, wind: 1.1, rest: 1.5, dmg: 14, r: .45, xp: 15, colors: ['#d8483a', '#3a78d8', '#3aa85a'] }, (R, c) => {
    const fur = '#8a5a3a', belly = '#d8b488', snow = '#eef6ff';
    const ball = R.joint(R.root, 0, .42, .38), spin = R.joint(ball);
    spin.add([...lump(0, 0, 0, .8, .8, .8, snow, 'snow'), [-.26, .24, .16, .24, .2, .24, '#d8ecff', 'snow'], [.27, -.18, .2, .2, .2, .2, '#c8e0f8', 'snow'], [.12, .28, -.26, .22, .18, .2, WHITE, 'snow'], [-.36, -.08, -.1, .14, .07, .07, '#8a6a4a', 'wood', 0, .4, .5], [.36, .16, -.04, .14, .1, .14, '#5a8a5a', 'leaf']]);
    const marmot = R.joint(R.root, 0, .28, -.28);
    marmot.add([...lump(0, .18, 0, .46, .52, .38, fur, 'fur'), [0, .14, .17, .3, .34, .06, belly, 'fur'], [0, .4, .01, .44, .13, .4, c, 'cloth'], [0, .12, -.24, .17, .14, .22, shade(fur, .7), 'fur', .5]]);
    const scarf = R.joint(marmot, -.14, .4, -.18); scarf.add([[0, 0, -.14, .14, .08, .3, c, 'cloth'], [0, 0, -.3, .14, .085, .07, WHITE, 'cloth']]);
    const head = R.joint(marmot, 0, .62, .03);
    head.add([...lump(0, 0, 0, .4, .32, .32, fur, 'fur'), [0, -.07, .17, .24, .15, .1, belly, 'fur'], [0, -.02, .23, .08, .06, .03, DARK], [-.035, -.15, .2, .06, .09, .03, CREAM, 'bone'], [.035, -.15, .2, .06, .09, .03, CREAM, 'bone'], [-.16, .17, -.03, .1, .1, .07, shade(fur, .8), 'fur'], [.16, .17, -.03, .1, .1, .07, shade(fur, .8), 'fur']]);
    eye(head, -.1, .05, .165, .09); eye(head, .1, .05, .165, .09);
    const paws = R.joint(marmot, 0, .3, .12); paws.add([[-.21, 0, .16, .11, .11, .3, fur, 'fur'], [.21, 0, .16, .11, .11, .3, fur, 'fur'], [-.19, 0, .33, .13, .13, .09, DARK, 'fur'], [.19, 0, .33, .13, .13, .09, DARK, 'fur']]);
    const legs = [-1, 1].map(s => { const l = R.joint(marmot, s * .17, -.04, 0); l.add([[0, -.1, 0, .15, .2, .17, fur, 'fur'], [0, -.2, .07, .17, .09, .28, DARK, 'fur']]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), k = m.strike, kick = k > 0 ? sin(clamp((1 - k) * 1.6) * PI) : 0;
      // the ball grows while it is packed, leaves, then a new one is scraped together
      const size = k > 0 ? (k > .5 ? 1.4 : .25 + (.5 - k) * 1.5) : 1 + w * .4;
      ball.scale.setScalar(size); ball.position.set(0, .42 * size, .38 + w * .1 + (k > .5 ? (1 - k) * 4 : 0));
      spin.rotation.x = m.gait * 2 - w * 2 + (k > .5 ? (1 - k) * 14 : 0);
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .8 * a + (i ? swing(m, 0, .6, -1.5) : 0));
      marmot.position.set(0, .28 + abs(sin(g)) * .06 * a, -.28 - w * .08 + kick * .2);
      marmot.rotation.x = swing(m, .18 * a, -.3, .4);
      paws.rotation.x = swing(m, sin(g) * .15 * a, -.5, -.1); head.rotation.set(swing(m, 0, -.15, .2), sin(t * .9 + m.id) * .2 * (1 - a), 0);
      scarf.rotation.set(.1 + a * .3 + sin(t * 7 + m.id) * .12, sin(t * 4) * .2, 0);
    };
  }, spell(4.5, 10, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, dir: m.face, len: 10, width: 1.2, time, color: '#bfe8ff' }); ctx.tone(100, 200, time, 'sine', .08);
  }, (m, ctx) => { ctx.bolt(m.x + sin(m.face), m.y + .6, m.z + cos(m.face), m.face, 9, '#eef6ff', 14, .95); ctx.tone(240, 80, .3, 'square', .08); }));

  // a fish still frozen in its ice cube, getting about by hopping; break the cube and the shards fly
  mob('mammoth', 'icefish', 'Fish Finger', { hp: 40, speed: 2.2, reach: 4.5, wind: .7, rest: 1.6, dmg: 12, r: .42, xp: 13, leaper: true, colors: ['#e8823a', '#8a5ac8', '#4aa86a'] }, (R, c) => {
    const ice = '#d8f4ff', edge = '#8ad0f0';
    const cube = R.joint(R.root, 0, .5, 0);
    // only the edges of the cube, so what is inside stays visible
    for (const a of [-.42, .42]) for (const b of [-.4, .4]) { cube.glow([[a, b, 0, .07, .07, .84, ice], [a, 0, b, .07, .8, .07, edge]]); cube.glow([[0, a * .95, b * 1.02, .84, .07, .07, ice]]); }
    cube.glow([[0, 0, -.43, .8, .76, .02, '#9ccfe8'], [0, -.42, 0, .8, .02, .8, '#c0e6f8']]);
    for (const [x, y, z, s] of [[-.42, .4, .4, .17], [.42, -.4, .4, .14], [.42, .4, -.4, .15], [-.42, -.4, -.4, .13]]) cube.add([[x, y, z, s, s, s, WHITE, 'snow', .6, .7]]);
    cube.glow([[-.22, .2, .43, .05, .3, .012, WHITE, 'plain', 0, 0, -.7], [-.1, .22, .43, .035, .16, .012, WHITE, 'plain', 0, 0, -.7]]);
    const fish = R.joint(cube, 0, -.03, .02), tail = R.joint(fish, -.2, 0, 0), jaw = R.joint(fish, .16, -.1, 0);
    // seen side-on through the front pane
    fish.add([[0, 0, 0, .4, .34, .24, c, 'scale'], [.2, .03, 0, .16, .28, .23, shade(c, 1.2), 'scale'], [0, .22, 0, .22, .12, .06, shade(c, .65), 'bone'], [.02, -.02, .13, .09, .17, .06, shade(c, .65), 'bone', 0, 0, .5]]);
    eye(fish, .17, .07, .13, .17, DARK, '#fff6c8', .08); fish.scale.setScalar(1.18);
    tail.add([[-.06, 0, 0, .14, .16, .14, c, 'scale'], [-.17, .08, 0, .12, .17, .05, shade(c, .65), 'bone', 0, 0, .6], [-.17, -.08, 0, .12, .17, .05, shade(c, .65), 'bone', 0, 0, -.6]]);
    jaw.add([[.09, -.02, 0, .24, .08, .22, shade(c, .8), 'scale'], [.14, .045, .08, .03, .08, .03, WHITE, 'bone'], [.19, .045, .03, .03, .07, .03, WHITE, 'bone']]);
    const fins = [-1, 1].map(s => { const f = R.joint(R.root, s * .28, .12, 0); f.add([[0, -.04, .02, .22, .08, .3, c, 'scale'], [0, -.07, .2, .26, .03, .1, shade(c, .65), 'bone']]); return f; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.9, air = m.leap > 0, hop = abs(sin(g)) * a, w = ease(clamp(m.wind));
      cube.position.set(0, .5 + hop * .32 + (air ? .35 : 0) + swing(m, 0, -.04, 0), 0);
      cube.rotation.set(air ? .8 : swing(m, 0, -.35, .3), 0, sin(g) * .2 * a + sin(t * 45) * .07 * w);
      cube.scale.set(1 + (1 - hop) * .06 * a, swing(m, 1 - (1 - hop) * .08 * a, .82, 1.08), 1);
      fins.forEach((f, k) => { f.position.y = .12 + hop * .18 + (air ? .3 : 0); f.rotation.x = sin(t * 5 + k * PI) * .2 + (air ? .6 : 0); });
      fish.rotation.set(0, sin(t * 2 + m.id) * .25 * (1 - w), sin(t * 1.4 + m.id) * .08); fish.position.x = sin(t * .9 + m.id) * .05;
      tail.rotation.y = sin(t * (m.wind > 0 ? 22 : 5) + m.id) * .55; jaw.rotation.z = -abs(sin(t * 3 + m.id)) * .2 - swing(m, 0, .7, .1);
    };
  }, () => ({
    death(m, ctx) {
      for (let k = 0; k < 6; k++) ctx.bolt(m.x, m.y + .6, m.z, (m.face ?? 0) + k / 6 * TAU + PI / 6, 5, '#bfe8ff', 7, .28);
      ctx.emit(m.x, m.y + .6, m.z, ['#d8f4ff', '#ffffff', '#8ad0f0'], { n: 34, speed: 6, up: 4 }); ctx.tone(1800, 500, .25, 'triangle', .08);
    }
  }));

  // the front half of a sabretooth has thawed; the back half has not, so it stretches
  mob('mammoth', 'halfsabre', 'Half-Thawed Sabre', { hp: 75, speed: 1.8, reach: 2.7, wind: .75, rest: 1.4, dmg: 17, r: .5, xp: 18, colors: ['#e8a040', '#c86a3a', '#d8d0c8'] }, (R, c) => {
    const dark = shade(c, .5), pale = tint(c, '#fff0d8', .6), ice = '#a8d8f8';
    const block = R.joint(R.root, 0, 0, -.42);
    block.add([[0, .34, -.08, .82, .68, .62, ice, 'snow'], [-.2, .72, -.12, .3, .2, .34, '#d8f0ff', 'snow', 0, .5, .2], [.26, .68, .02, .22, .14, .24, WHITE, 'snow', 0, .2, -.2], [.44, .14, .1, .2, .28, .24, '#d8f0ff', 'snow', 0, .5], [-.45, .1, -.2, .18, .2, .22, WHITE, 'snow', 0, .3], [0, .72, -.34, .1, .24, .1, dark, 'fur', -.5]]);
    block.glow([[-.2, .44, .235, .05, .38, .012, WHITE, 'plain', 0, 0, -.6], [.18, .2, .235, .04, .2, .012, WHITE, 'plain', 0, 0, -.6]]);
    const waist = R.joint(R.root, 0, .46, -.16);
    waist.add([[0, 0, .14, .46, .34, .32, c, 'fur'], [0, .18, .14, .16, .03, .3, dark, 'fur']]);
    const front = R.joint(R.root, 0, .5, .22);
    front.add([...lump(0, .02, 0, .6, .52, .48, c, 'fur'), [0, -.18, .1, .34, .14, .3, pale, 'fur'], [-.29, .08, 0, .05, .08, .26, dark, 'fur', .3], [.29, .08, 0, .05, .08, .26, dark, 'fur', .3], [0, .25, -.06, .36, .1, .2, dark, 'fur']]);
    const head = R.joint(front, 0, .16, .3);
    head.add([[0, .06, .06, .5, .34, .32, c, 'fur'], [0, .0, .27, .34, .18, .16, pale, 'fur'], [0, .08, .36, .14, .08, .05, '#8a2c3a'], [-.21, .26, -.02, .12, .14, .08, dark, 'fur'], [.21, .26, -.02, .12, .14, .08, dark, 'fur'], [0, .25, .12, .06, .06, .24, dark, 'fur']]);
    for (const s of [-1, 1]) { eye(head, s * .13, .11, .225, .1, DARK, '#ffe86a'); head.add([[s * .13, .2, .23, .17, .05, .04, dark, 'fur', 0, 0, s * .4], [s * .13, -.17, .32, .08, .32, .08, CREAM, 'bone', -.1], [s * .13, -.34, .34, .05, .12, .05, CREAM, 'bone', -.35]]); }
    const jaw = R.joint(head, 0, -.1, .12); jaw.add([[0, -.04, .08, .24, .08, .22, pale, 'fur'], [0, .005, .08, .18, .02, .16, '#8a2c3a']]);
    const paws = [-1, 1].map(s => { const p = R.joint(front, s * .27, -.12, .1); p.add([[0, -.14, 0, .17, .28, .19, c, 'fur'], [0, -.31, .08, .22, .13, .3, pale, 'fur'], [-.06, -.35, .25, .04, .05, .07, CREAM, 'bone'], [.06, -.35, .25, .04, .05, .07, CREAM, 'bone']]); return p; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike;
      // how far the front half is from the block it is stuck to
      const reach = swing(m, sin(g) * .14 * a, -.22, 1.35);
      front.position.set(0, .5 + swing(m, 0, -.08, .04) + abs(cos(g)) * .05 * a, .22 + reach);
      front.rotation.x = swing(m, 0, -.18, .1);
      const len = front.position.z; waist.scale.set(1 - clamp(len - .25) * .4, 1 - clamp(len - .25) * .45, Math.max(.3, (len - .04) / .3));
      block.position.z = -.42 + clamp(-sin(g)) * .1 * a + (k > 0 ? sin(k * PI) * .14 : 0); block.rotation.y = sin(g) * .06 * a; block.rotation.z = sin(t * 30) * .02 * w;
      head.rotation.set(swing(m, sin(t * 1.3 + m.id) * .05, .2, -.2), sin(t * .8 + m.id) * .2 * (1 - w), sin(g) * .06 * a);
      jaw.rotation.x = .12 + abs(sin(t * 4)) * .06 + swing(m, 0, .75, .1);
      paws.forEach((p, i) => { p.rotation.x = sin(g + i * PI) * .7 * a + swing(m, 0, .3, -1.05); });
    };
  });

  /* ================= Stairs to Nowhere: you have met all of these before ================= */

  // it cannot see where you are, only where you were
  mob('stairs', 'yesterself', 'Yesterday’s Guest', { hp: 46, speed: 2, reach: 1.4, wind: 1, rest: 1.5, dmg: 9, r: .34, xp: 16, colors: ['#6a3ab8', '#2a5a9a', '#a83a7a'] }, (R, c) => {
    const cloak = c, pale = tint(c, '#ffffff', .55);
    const self = R.joint(R.root, 0, .3, 0);
    self.add([[0, .16, 0, .3, .3, .24, shade(cloak, .7), 'cloth'], [0, .42, 0, .42, .34, .3, cloak, 'cloth'], [0, .72, 0, .52, .3, .34, cloak, 'cloth'], [-.1, -.04, 0, .08, .14, .08, shade(cloak, .55), 'cloth'], [.1, .0, -.04, .08, .12, .08, shade(cloak, .55), 'cloth']]);
    const head = R.joint(self, 0, 1.06, 0);
    head.add([[0, .02, -.06, .46, .46, .34, cloak, 'cloth'], [0, .3, -.1, .28, .14, .24, cloak, 'cloth'], [0, .0, .1, .34, .36, .05, DARK]]);
    head.add([[0, 0, .15, .28, .28, .02, CREAM], [0, 0, .152, .28, .28, .018, CREAM, 'plain', 0, 0, .785], [-.06, -.06, .17, .02, .16, .008, DARK, 'plain', 0, 0, -.8]]);
    const hourHand = R.joint(head, 0, 0, .178), minuteHand = R.joint(head, 0, 0, .186);
    hourHand.add([[0, .045, 0, .035, .11, .008, DARK]]); minuteHand.add([[0, .07, 0, .024, .17, .008, '#c8283a']]);
    const hands = [-1, 1].map(s => { const h = R.joint(self, s * .4, .62, .1); h.add([[0, .08, -.04, .12, .12, .12, cloak, 'cloth'], [0, 0, 0, .11, .12, .11, pale], [-s * .04, -.09, .03, .035, .09, .035, pale], [s * .04, -.09, .03, .035, .09, .035, pale]]); return h; });
    // two earlier copies of itself, still catching up
    const echoes = [1, 2].map(k => {
      const e = R.joint(R.root, 0, .3, -k * .3), col = tint(c, '#ffffff', k * .22), q = 1 - k * .12;
      e.glow([[0, .42, 0, .34 * q, .3, .05, col], [0, .72, 0, .46 * q, .24, .06, col], [0, 1.08, 0, .4 * q, .4 * q, .06, col], [0, 1.08, .034, .2 * q, .2 * q, .01, CREAM, 'plain', 0, 0, .785]]);
      return e;
    });
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), k = m.strike, beat = t * 2 + m.id;
      self.position.set(0, .3 + sin(beat) * .07, swing(m, 0, -.12, .18)); self.rotation.set(a * .2 + swing(m, 0, -.2, .02), 0, sin(beat * .5) * .06);
      echoes.forEach((e, i) => { const lag = (i + 1); e.position.set(-.2 * lag + sin(beat * .5 - lag) * .12 * lag, .3 + sin(beat - lag * .9) * .09, -lag * (.2 + a * .16) + swing(m, 0, lag * .12, 0)); e.rotation.z = sin(beat * .5 - lag) * .06; e.scale.setScalar(1 + w * .12 * lag); });
      // the clock face runs backwards
      minuteHand.rotation.z = m.wind > 0 ? w * TAU * 3 : t * 1.6; hourHand.rotation.z = m.wind > 0 ? w * TAU : t * .2;
      head.rotation.set(0, sin(t * .7 + m.id) * .2 * (1 - w), sin(t * 1.1 + m.id) * .14);
      hands.forEach((h, i) => { const s = i ? 1 : -1; h.position.set(s * swing(m, .4, .62, .14), .62 + sin(beat + i * 2) * .08 + swing(m, 0, .5, -.05), swing(m, .1, -.05, .44)); h.rotation.z = s * swing(m, .15, 1.9, -.5); });
    };
  }, s => ({
    every: .1,
    act(m, ctx, t) {
      const d = m.data ??= {};
      const trail = d.trail ??= []; trail.push([t.x, t.z]); if (trail.length > 19) trail.shift();
      d.cd = (d.cd ?? 2.4) - .1;
      if (d.cd > 0 || m.wind > 0 || m.strike > 0 || m.stun > 0 || far(m, t) > 11) return;
      d.cd = 5; m.face = aim(m, t); m.wind = .001;
      [18, 12, 6, 0].forEach((ago, k) => { const [x, z] = trail[Math.max(0, trail.length - 1 - ago)]; ctx.warn({ x, z, r: 1, time: s.wind + k * .3, dmg: 9, knock: 8, color: '#c8a0ff', fx: 'ring' }); ctx.tone(900 - k * 120, 700 - k * 120, .12, 'sine', .06, s.wind + k * .3); });
    }
  }));

  // a flight of stairs that got loose; it inches along like a spring and then unfolds at you
  mob('stairs', 'tumblestair', 'Runaway Flight', { hp: 58, speed: 2.2, reach: 2.4, wind: .65, rest: 1.3, dmg: 14, r: .44, xp: 15, colors: ['#e8d8ff', '#ffd0e0', '#d0ecff'] }, (R, c) => {
    const under = '#8a70c0', rail = '#ffd27a';
    const steps = [0, 1, 2, 3, 4].map(k => {
      const j = R.joint(R.root, 0, .1 + k * .17, .42 - k * .21);
      j.add([[0, 0, 0, .76, .11, .26, c, 'brick'], [0, -.1, -.02, .62, .1, .2, under, 'brick'], [-.34, .2, 0, .05, .3, .05, rail, 'wood'], [-.34, .37, -.02, .08, .06, .24, rail, 'wood']]);
      return j;
    });
    const top = R.joint(steps[4], 0, .06, 0);
    top.add([[.04, .2, 0, .46, .36, .1, rail, 'wood'], [.04, .19, .055, .34, .3, .012, DARK]]);
    eye(top, -.06, .22, .075, .13, DARK, '#fff6c8'); eye(top, .14, .22, .075, .11, DARK, '#fff6c8');
    const tongue = R.joint(steps[0], 0, .06, .12);
    tongue.add([[0, .005, .1, .26, .03, .24, '#c8385a', 'cloth'], [0, -.06, .23, .26, .14, .03, '#c8385a', 'cloth'], [-.14, .005, .1, .02, .034, .24, rail], [.14, .005, .1, .02, .034, .24, rail]]);
    for (const s of [-1, 1]) steps[0].add([[s * .24, -.02, .15, .07, .12, .06, CREAM, 'bone']]);
    return (m, t) => {
      const g = m.gait * 2 + m.id, a = m.moving, w = ease(clamp(m.wind)), k = m.strike;
      const hump = sin(g) * a, stretch = swing(m, 1 + hump * .3, .45, 1.8), rise = swing(m, 1 + cos(g) * .25 * a + sin(t * 2 + m.id) * .04, 1.55, .45);
      steps.forEach((j, i) => {
        const arc = sin(i / 4 * PI) * clamp(-hump) * .28 + abs(sin(g - i * .7)) * .05 * a;
        // stretching pushes the low steps out ahead while the top stays put
        j.position.set(sin(t * 1.7 + i * .8 + m.id) * .025 * i * (1 - w), .1 + i * .17 * rise + arc, -.42 + (4 - i) * .21 * stretch);
        j.rotation.x = swing(m, 0, -.09, .03) * i; j.rotation.y = sin(g * .5 + i * .5) * .08 * a; j.scale.z = Math.max(1, stretch * .82);
      });
      tongue.rotation.x = .1 + sin(t * 4 + m.id) * .12 + swing(m, 0, -.8, .1); tongue.scale.z = swing(m, 1, .5, 1.8);
      top.rotation.set(swing(m, 0, -.2, .35), sin(t * .8 + m.id) * .4 * (1 - w), 0);
    };
  });

  // somebody's gran's rocking chair, still knitting; you look away and it is behind you
  mob('stairs', 'armchair', 'Empty Chair', { hp: 62, speed: 1.7, reach: 1.6, wind: 1, rest: 1.3, dmg: 13, r: .46, xp: 17, colors: ['#a8485a', '#3a7a6a', '#5a5aa8'] }, (R, c) => {
    const wood = '#8a5a34', dk = shade(wood, .65), ghost = '#d8e8ff';
    const chair = R.joint(R.root, 0, .06, 0);
    for (const s of [-1, 1]) chair.add([[s * .36, .02, 0, .08, .07, .8, dk, 'wood'], [s * .36, .08, .47, .08, .07, .2, dk, 'wood', -.55], [s * .36, .08, -.47, .08, .07, .2, dk, 'wood', .55],
      [s * .36, .27, .22, .07, .46, .07, wood, 'wood'], [s * .36, .7, -.3, .08, 1.3, .08, wood, 'wood'], [s * .38, .74, .0, .1, .07, .62, wood, 'wood'], [s * .36, .62, .24, .06, .2, .06, wood, 'wood'], [s * .36, 1.4, -.3, .13, .13, .13, BRASS, 'metal', 0, .785]]);
    chair.add([[0, .5, 0, .72, .09, .66, wood, 'wood'], [0, .58, .02, .62, .11, .56, c, 'cloth'], [0, 1.02, -.3, .62, .5, .08, c, 'cloth'], [0, 1.33, -.3, .66, .09, .1, wood, 'wood']]);
    for (let k = -1; k <= 1; k++) chair.add([[k * .18, 1.02, -.255, .06, .06, .02, '#ffd27a', 'metal', 0, 0, .785]]);
    // only the things she wore are left
    const head = R.joint(chair, 0, 1.2, -.14);
    head.glow([[-.11, 0, .1, .15, .02, .02, BRASS], [.11, 0, .1, .15, .02, .02, BRASS], [-.11, -.11, .1, .15, .02, .02, BRASS], [.11, -.11, .1, .15, .02, .02, BRASS], [-.18, -.055, .1, .02, .11, .02, BRASS], [-.04, -.055, .1, .02, .11, .02, BRASS], [.04, -.055, .1, .02, .11, .02, BRASS], [.18, -.055, .1, .02, .11, .02, BRASS],
      [-.11, -.055, .08, .045, .045, .01, ghost], [.11, -.055, .08, .045, .045, .01, ghost]]);
    head.add([...lump(0, .14, -.04, .28, .22, .22, '#d8d0e0', 'fur')]);
    const shawl = R.joint(chair, 0, .98, -.18);
    shawl.add([[0, 0, 0, .56, .1, .2, '#e8c8e8', 'cloth'], [-.2, -.15, .06, .14, .26, .06, '#e8c8e8', 'cloth', 0, 0, -.3], [.2, -.15, .06, .14, .26, .06, '#e8c8e8', 'cloth', 0, 0, .3]]);
    const hands = [-1, 1].map(s => {
      const h = R.joint(chair, s * .16, .82, .2);
      h.glow([[0, 0, 0, .12, .11, .12, ghost]]).add([[-s * .06, .02, .2, .035, .035, .46, '#c8d0e0', 'metal', 0, -s * .35], [-s * .14, .02, .42, .07, .07, .07, c]]);
      return h;
    });
    const knit = R.joint(chair, 0, .76, .32);
    knit.add([[0, -.08, .0, .26, .2, .04, '#5ad8c8', 'cloth'], [0, -.22, .01, .26, .08, .04, '#ffd23d', 'cloth']]);
    const yarn = R.joint(R.root, .5, .13, .3);
    yarn.add([...lump(0, 0, 0, .24, .24, .24, '#5ad8c8', 'cloth'), [-.14, -.11, -.02, .22, .025, .025, '#5ad8c8']]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), k = m.strike;
      // it gets about by rocking itself along
      const rock = sin(m.wind > 0 ? t * 18 : t * 2 + m.gait * 1.6 + m.id);
      chair.rotation.x = rock * (.07 + a * .2) * (1 - w * .7) + swing(m, 0, -.26, .2);
      chair.position.set(0, .06 + abs(rock) * .06 * a, 0);
      head.position.y = 1.2 + sin(t * 1.5 + m.id) * .03 + w * .2; head.rotation.set(swing(m, .18, -.25, .3), sin(t * .6 + m.id) * .3 * (1 - w), sin(t * 1.1) * .06);
      shawl.rotation.x = -a * .2 + sin(t * 2) * .04; shawl.scale.setScalar(1 + w * .15);
      hands.forEach((h, i) => { const s = i ? 1 : -1, click = sin(t * 11 + i * PI) * .03 * (m.wind > 0 || k > 0 ? 0 : 1); h.position.set(s * swing(m, .16, .42, .12), .82 + click + swing(m, 0, .42, -.08), swing(m, .2, .02, .7)); h.rotation.set(swing(m, 0, -.9, .1), s * swing(m, 0, .5, 0), 0); });
      knit.visible = m.wind <= 0 && k <= 0; knit.scale.y = 1 + abs(sin(t * .5 + m.id)) * .5;
      yarn.rotation.x = m.gait * 3; yarn.position.x = .5 + sin(t * 1.3 + m.id) * .06;
    };
  }, spell(6, 12, (m, ctx, t, time, d) => {
    const a = aim(m, t), x = t.x + sin(a) * 1.7, z = t.z + cos(a) * 1.7;
    d.to = open(ctx, x, z) ? [x, z, a + PI] : null;
    if (!d.to) return;
    ctx.warn({ x, z, r: 1.6, time: time + .25, dmg: 13, knock: 12, color: '#d8e8ff', fx: 'ring' }); ctx.tone(160, 90, .6, 'sawtooth', .07);
  }, (m, ctx, d) => {
    if (!d.to) return;
    ctx.emit(m.x, m.y + 1, m.z, ['#2a1c3a', '#d8e8ff'], { n: 22, speed: 3 });
    [m.x, m.z, m.face] = d.to; d.to = null;
    ctx.emit(m.x, m.y + 1, m.z, ['#ffd27a', '#d8e8ff'], { n: 22, speed: 3 }); ctx.tone(90, 60, .25, 'square', .1);
  }));

  /* ================= the Seed of the World: the garden's less helpful residents ================= */

  // a dandelion clock on roots; blow it apart and you have just planted two more
  const puffStats = { hp: 36, speed: 2.5, reach: 1.4, wind: .55, rest: 1.2, dmg: 8, r: .34, xp: 11, colors: ['#4aa83a', '#8ab82a', '#2a9a6a'] };
  mob('seed', 'puffling', 'Dandy Puff', puffStats, (R, c) => {
    const leaf = c, pale = tint(c, '#f4ffc8', .5);
    const bud = R.joint(R.root, 0, .22, 0);
    bud.add([...lump(0, 0, 0, .34, .26, .32, leaf, 'leaf'), ...ring(5, (x, z, a) => [x * .24, -.05, z * .24, .12, .04, .32, shade(leaf, .8), 'leaf', .45, a], .3)]);
    const feet = [-1, 1].map(s => { const f = R.joint(bud, s * .12, -.1, .02); f.add([[0, -.05, .02, .09, .1, .14, pale, 'bark']]); return f; });
    const neck = R.joint(bud, 0, .12, 0), head = R.joint(neck, 0, .5, 0);
    neck.add([[0, .14, 0, .08, .3, .08, pale, 'bark'], [0, .36, .01, .07, .2, .07, pale, 'bark', .1]]);
    head.add([...lump(0, 0, 0, .26, .26, .26, '#e8d878', 'fur')]);
    eye(head, -.07, .02, .14, .1); eye(head, .07, .02, .14, .1); head.add([[0, -.08, .135, .09, .05, .012, DARK]]);
    const puff = R.joint(head), tufts = [];
    ring(10, (x, y, a, k) => puff.glow([[x * .24, y * .24, -.04, .025, .2, .025, '#d8e8c8', 'plain', 0, 0, -a], [x * .36, y * .36, -.04, .11, .11, .05, k % 2 ? WHITE : '#eaf8ff', 'plain', 0, 0, .785 - a]]));
    ring(5, (x, z, a) => puff.glow([[x * .26, z * .2, -.22, .11, .11, .11, WHITE, 'plain', .785, a]], tufts), .4);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, w = ease(clamp(m.wind)), sway = sin(t * 2 + m.id);
      bud.position.y = .22 + abs(sin(g)) * .1 * a; bud.rotation.z = sin(g) * .14 * a;
      feet.forEach((f, k) => f.rotation.x = sin(g + k * PI) * .9 * a);
      neck.rotation.set(swing(m, a * .2, -.75, .42), 0, sway * .12 - sin(g) * .18 * a);
      head.rotation.set(swing(m, -a * .15, .5, -.45), sin(t * .9 + m.id) * .2 * (1 - w), 0);
      puff.scale.setScalar(swing(m, 1 + sin(t * 3 + m.id) * .04, 1.4, .8)); puff.rotation.z = sway * .1 + w * sin(t * 25) * .1;
    };
  }, s => ({
    death(m, ctx) {
      ctx.emit(m.x, m.y + .9, m.z, ['#ffffff', '#eaf8ff', '#d8e8c8'], { n: 34, speed: 3, up: 3, g: -.5, life: 1.4 }); ctx.tone(600, 1200, .3, 'sine', .07);
      // the seedlings never seed again
      if (m.data?.kin) return;
      for (const side of [-1, 1]) {
        const x = m.x + cos(m.face ?? 0) * side * 1.3, z = m.z - sin(m.face ?? 0) * side * 1.3;
        if (!open(ctx, x, z)) continue;
        const kid = ctx.spawnKin(m, x, z); if (kid) (kid.data ??= {}).kin = true;
      }
    }
  }));

  // pull it up and it screams: one ring close in, then another further out
  mob('seed', 'mandrake', 'Screaming Root', { hp: 44, speed: 2, reach: 1.3, wind: 1.1, rest: 1.6, dmg: 9, r: .34, xp: 14, colors: ['#d8a860', '#c87850', '#e0c890'] }, (R, c) => {
    const deep = shade(c, .65), leaf = '#4aa83a';
    const body = R.joint(R.root, 0, .34, 0);
    body.add([...lump(0, .28, 0, .48, .54, .4, c, 'bark'), [0, .02, 0, .3, .14, .26, c, 'bark'], [-.2, .42, .17, .07, .025, .02, deep], [.18, .14, .18, .1, .025, .02, deep], [-.14, .1, .18, .07, .025, .02, deep]]);
    const legs = [-1, 1].map(s => { const l = R.joint(body, s * .12, 0, 0); l.add([[s * .02, -.1, 0, .13, .2, .13, c, 'bark', 0, 0, s * .2], [s * .06, -.25, 0, .08, .16, .08, deep, 'bark', 0, 0, s * .4], [s * .11, -.32, .06, .06, .05, .18, deep, 'bark']]); return l; });
    const face = R.joint(body, 0, .28, .2), mouth = R.joint(face, 0, -.09, .02);
    face.add([[-.1, .09, .01, .11, .035, .02, DARK, 'plain', 0, 0, -.4], [.1, .09, .01, .11, .035, .02, DARK, 'plain', 0, 0, .4], [-.1, .04, .0, .07, .06, .02, DARK], [.1, .04, .0, .07, .06, .02, DARK]]);
    mouth.add([[0, 0, 0, .18, .12, .02, '#3a0a14'], [0, -.03, .012, .1, .04, .01, '#ff6a8a']]);
    const arms = [-1, 1].map(s => { const u = R.joint(body, s * .22, .34, .02); u.add([[s * .13, -.03, 0, .28, .08, .08, c, 'bark', 0, 0, s * -.25], [s * .28, -.1, 0, .07, .13, .07, deep, 'bark', 0, 0, s * .2], [s * .33, -.04, .04, .1, .04, .04, deep, 'bark']]); return u; });
    const crown = R.joint(body, 0, .55, 0);
    const leaves = ring(4, (x, z, a, k) => { const j = R.joint(crown, x * .08, 0, z * .08); j.add([[x * .06, .18, z * .06, .04, .32, .04, '#2a7a2a', 'leaf', z * .35, 0, -x * .35], [x * .16, .38, z * .16, .2, .06, .28, k % 2 ? leaf : '#6ac850', 'leaf', -.3, a]]); return { j, x, z }; });
    crown.glow([[0, .42, 0, .14, .14, .14, '#ff8ac8', 'plain', .785, .785], [0, .52, 0, .07, .07, .07, '#ffe86a']]).add([[0, .2, 0, .04, .36, .04, '#2a7a2a']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), k = m.strike, scream = k > 0 ? sin(clamp(k) * PI * .9) : 0;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * .85 * a);
      body.position.y = .34 + abs(sin(g)) * .08 * a; body.rotation.set(swing(m, a * .12, -.3, .2), sin(t * 41) * .12 * scream, sin(g) * .14 * a + sin(t * 30) * .05 * w);
      body.scale.set(swing(m, 1, 1.25, .88), swing(m, 1 + sin(t * 2.5 + m.id) * .02, .9, 1.16), swing(m, 1, 1.25, .88));
      mouth.scale.set(swing(m, .6 + abs(sin(t * 1.9 + m.id)) * .2, .35, 1.6), swing(m, .4, .25, 2.4), 1);
      arms.forEach((u, i) => { const s = i ? 1 : -1; u.rotation.z = s * swing(m, -.2 + sin(t * 2 + i) * .1 + sin(g) * .2 * a, .9, -.1); u.rotation.y = -s * swing(m, 0, 1.1, -.4); });
      leaves.forEach(({ j, x, z }, i) => { const flare = swing(m, sin(t * 2 + i * 1.4) * .1, -.45, .8); j.rotation.set(z * flare, 0, -x * flare); });
    };
  }, spell(5, 6, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, r: 2.6, time, dmg: 9, knock: 12, color: '#ffe86a', fx: 'ring' });
    ctx.warn({ x: m.x, z: m.z, r: 5, width: 3, time: time + .85, dmg: 9, knock: 10, color: '#ff8ac8', fx: 'wave' });
    ctx.tone(300, 500, time, 'triangle', .05);
  }, (m, ctx) => { ctx.tone(1400, 1900, .5, 'sawtooth', .07); ctx.emit(m.x, m.y + 1.1, m.z, ['#ffe86a', '#ff8ac8', '#ffffff'], { n: 30, speed: 6 }); }));

  // left in peace it stops for a snack and grows back; do not leave it in peace
  mob('seed', 'munchworm', 'Munchworm', { hp: 90, speed: 1.7, reach: 1.6, wind: .7, rest: 1.4, dmg: 12, r: .52, xp: 18, colors: ['#7ad83a', '#e8b02a', '#4ac8a8'] }, (R, c) => {
    const spot = '#ffe86a', foot = shade(c, .5);
    const segs = [0, 1, 2, 3].map(k => {
      const j = R.joint(R.root, 0, .3, .12 - k * .34), s = 1 - k * .11;
      j.add([...lump(0, 0, 0, .56 * s, .48 * s, .4, k % 2 ? tint(c, '#f4ff90', .3) : c, 'fur'), [-.2 * s, -.24 * s, 0, .12, .12, .14, foot], [.2 * s, -.24 * s, 0, .12, .12, .14, foot], [0, .25 * s, 0, .1, .08, .1, spot, 'fur']]);
      return j;
    });
    const neck = R.joint(R.root, 0, .42, .3), head = R.joint(neck, 0, .16, .08);
    neck.add([...lump(0, .02, 0, .46, .42, .34, c, 'fur')]);
    head.add([...lump(0, .06, 0, .56, .48, .42, c, 'fur'), [-.19, -.06, .17, .18, .16, .1, '#ff8a7a', 'fur'], [.19, -.06, .17, .18, .16, .1, '#ff8a7a', 'fur']]);
    eye(head, -.12, .13, .22, .14); eye(head, .12, .13, .22, .14);
    const feelers = [-1, 1].map(s => { const f = R.joint(head, s * .12, .28, .02); f.add([[0, .1, 0, .035, .22, .035, foot]]).glow([[0, .23, 0, .09, .09, .09, spot]]); return f; });
    const jaw = R.joint(head, 0, -.1, .2); jaw.add([[0, -.02, .0, .18, .08, .1, DARK], [-.05, .02, .055, .05, .05, .03, WHITE, 'bone'], [.05, .02, .055, .05, .05, .03, WHITE, 'bone']]);
    const snack = R.joint(neck, 0, -.04, .46); snack.add([[0, 0, 0, .36, .04, .3, '#3aaa4a', 'leaf', -.5, .3], [0, .02, .01, .03, .03, .34, '#c8f088', 'plain', -.5, .3], [-.19, -.07, -.1, .1, .1, .14, foot], [.19, -.07, -.1, .1, .1, .14, foot]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), rear = swing(m, 0, 1, -.1);
      // a hump travels from tail to head as it crawls
      segs.forEach((j, k) => { const h = clamp(sin(g + k * 1.3)) * a; j.position.y = .3 - k * .025 + h * .2 + abs(sin(t * 1.8 + k + m.id)) * .015 + w * k * .09; j.position.z = .12 - k * .34 + h * .05; j.scale.y = 1 + h * .12; });
      neck.position.set(0, .42 + rear * .36 + clamp(sin(g - 1.3)) * .1 * a, .3 - rear * .14); neck.rotation.x = swing(m, 0, -.55, .5);
      const still = a < .3 && m.wind <= 0 && m.strike <= 0;
      snack.visible = still; snack.position.y = -.04 + sin(t * 3 + m.id) * .02;
      jaw.scale.y = 1 + (still ? abs(sin(t * 11)) * 1.1 : 0) + swing(m, 0, 2.2, .3);
      head.rotation.set((still ? sin(t * 11) * .05 : 0) + swing(m, 0, -.2, .3), 0, sin(t * 1.5 + m.id) * .08);
      feelers.forEach((f, k) => f.rotation.set(-a * .3 + swing(m, 0, -.6, .7), 0, (k ? -1 : 1) * (.35 + sin(t * 3 + k * 2) * .15 + w * .4)));
    };
  }, () => ({
    every: 1,
    act(m, ctx, t) {
      const d = m.data ??= {};
      // only when nothing is near and it has not been hit since the last look
      const calm = d.hp === undefined || m.hp >= d.hp;
      if (calm && m.hp < m.max && far(m, t) > 2.8 && !(m.wind > 0)) {
        ctx.heal(m, Math.ceil(m.max * .08)); ctx.emit(m.x + sin(m.face) * .9, m.y + .6, m.z + cos(m.face) * .9, ['#8aff6a', '#3aaa4a'], { n: 10, speed: 2, up: 2 }); ctx.tone(260, 200, .08, 'square', .05); ctx.tone(300, 220, .08, 'square', .05, .15);
      }
      d.hp = m.hp;
    }
  }));

  /* ================= the Throne on the Volcano: the king's extremely hot household ================= */

  // Gertie's prize pepper has got legs; it breathes in three directions at once
  mob('volcano', 'pepper', 'Pepper Imp', { hp: 38, speed: 3, reach: 1.3, wind: .85, rest: 1.2, dmg: 10, r: .32, xp: 13, colors: ['#e8281a', '#f09a10', '#c81a5a'] }, (R, c) => {
    const skin = c, stem = '#3a8a2a';
    const hips = R.joint(R.root, 0, .4, 0), body = R.joint(hips);
    body.add([...lump(0, .42, 0, .5, .46, .42, skin), [0, .16, -.02, .36, .2, .32, skin], [.05, .0, -.08, .24, .18, .22, skin, 'plain', .4, 0, -.2], [.12, -.1, -.2, .13, .13, .18, shade(skin, .8), 'plain', .8, 0, -.4], [-.17, .52, .17, .07, .16, .04, tint(skin, WHITE, .55), 'plain', 0, 0, -.3]]);
    const cap = R.joint(body, 0, .66, 0);
    cap.add([[0, .02, 0, .34, .09, .3, stem, 'leaf'], [-.17, -.03, .06, .12, .05, .1, stem, 'leaf', 0, 0, .7], [.17, -.03, .06, .12, .05, .1, stem, 'leaf', 0, 0, -.7], [0, .13, 0, .09, .2, .09, stem, 'bark', 0, 0, -.2], [.07, .24, 0, .15, .08, .08, stem, 'bark']]);
    for (const s of [-1, 1]) { eye(body, s * .11, .5, .215, .13, DARK, '#ffe86a', -s * .08); body.add([[s * .12, .6, .23, .18, .05, .05, shade(skin, .55), 'plain', 0, 0, s * .45]]); }
    const top = R.joint(body, 0, .36, .2), jaw = R.joint(body, 0, .3, .1);
    top.add([[0, .0, .01, .3, .03, .04, DARK], [-.09, -.035, .02, .05, .07, .03, WHITE, 'bone'], [.09, -.035, .02, .05, .07, .03, WHITE, 'bone']]);
    jaw.add([[0, -.04, .07, .3, .09, .14, shade(skin, .75)]]).glow([[0, .01, .08, .24, .02, .1, '#ffd23d']]);
    const fire = R.joint(body, 0, .32, .28);
    fire.glow([[0, 0, .1, .14, .14, .2, '#ffd23d', 'plain', 0, 0, .785], [0, 0, .28, .22, .2, .2, '#ff8a1f', 'plain', .4], [-.14, .02, .26, .1, .1, .22, '#ff5a1f', 'plain', 0, -.5], [.14, .02, .26, .1, .1, .22, '#ff5a1f', 'plain', 0, .5]]);
    const arms = [-1, 1].map(s => { const u = R.joint(body, s * .24, .34, 0); u.add([[s * .09, -.03, 0, .2, .06, .06, stem, 'bark', 0, 0, s * -.4], [s * .19, -.09, .02, .1, .1, .1, stem, 'leaf']]); return u; });
    const legs = [-1, 1].map(s => { const l = R.joint(hips, s * .13, -.02, 0); l.add([[0, -.17, 0, .06, .34, .06, stem, 'bark'], [0, -.35, .06, .14, .06, .22, DARK]]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => l.rotation.x = sin(g + i * PI) * 1 * a + (i ? .1 : -.1) * w);
      hips.position.y = .4 + abs(sin(g)) * .1 * a - w * .04;
      body.rotation.set(swing(m, a * .3, -.45, .3), sin(t * 3 + m.id) * .12 * (1 - w), sin(g) * .14 * a + sin(t * 44) * .08 * w);
      body.scale.set(swing(m, 1, 1.3, .9), swing(m, 1 + sin(t * 5 + m.id) * .025, 1.05, .95), swing(m, 1, 1.3, .9));
      jaw.rotation.x = swing(m, abs(sin(t * 6 + m.id)) * .15, .1, .8); top.position.y = .36 + swing(m, 0, -.02, .05);
      fire.visible = m.wind > .5 || k > .2; fire.scale.setScalar(k > 0 ? sin(clamp(k) * PI * .8) * 1.9 + .4 : w * .5);
      arms.forEach((u, i) => { const s = i ? 1 : -1; u.rotation.z = s * swing(m, sin(t * 8 + i * 3) * .3, 1.1, -.5); });
      cap.rotation.z = sin(t * 4 + m.id) * .1 - sin(g) * .2 * a;
    };
  }, spell(4, 6, (m, ctx, t, time) => {
    for (let k = -1; k <= 1; k++) ctx.warn({ x: m.x, z: m.z, dir: m.face + k * .6, len: 5.2, width: .9, time, dmg: 10, knock: 8, color: '#ff6a1f' });
    ctx.tone(200, 500, time, 'sawtooth', .04);
  }, (m, ctx) => {
    for (let k = -1; k <= 1; k++) for (let r = 1.2; r < 5; r += 1.2) ctx.emit(m.x + sin(m.face + k * .6) * r, m.y + .6, m.z + cos(m.face + k * .6) * r, ['#ff5a1f', '#ffb02e', '#ffe08a'], { n: 4, speed: 2, up: 2 });
    ctx.tone(500, 80, .4, 'sawtooth', .09);
  }));

  // a tortoise with a volcano of its own, lobbing rocks over its head
  mob('volcano', 'caldera', 'Caldera Tortoise', { hp: 105, speed: 1.3, reach: 1.5, wind: 1.1, rest: 1.8, dmg: 12, r: .62, xp: 22, guard: true, colors: ['#3a2a3e', '#4a2c2a', '#2a3440'] }, (R, c) => {
    const rock = c, lit = tint(c, '#c8a0a0', .22), skin = '#8a4a3a', lava = '#ff7a1f';
    const shell = R.joint(R.root, 0, .44, -.04);
    shell.add([...disc(0, 0, 0, .58, .18, lit, 'stone'), ...disc(0, .18, 0, .5, .22, rock, 'crack'), ...disc(0, .38, 0, .37, .2, rock, 'stone'), ...disc(0, .55, 0, .25, .17, lit, 'crack'), ...disc(0, .68, 0, .17, .11, rock, 'stone')]);
    shell.glow([...disc(0, .75, 0, .11, .04, lava), [-.03, .46, .36, .06, .34, .03, lava, 'plain', -.6, 0, .25], [.2, .3, .44, .05, .26, .03, '#ffb02e', 'plain', -.45, 0, -.5], [-.45, .2, .14, .03, .05, .3, lava, 'plain', .3], [.43, .24, -.16, .03, .05, .26, lava, 'plain', -.4], [-.2, .28, -.44, .05, .24, .03, '#ffb02e', 'plain', .5, 0, .4]]);
    const blow = R.joint(shell, 0, .82, 0);
    blow.glow([[0, .04, 0, .17, .12, .17, '#ffb02e', 'plain', 0, .785], [-.08, .16, .03, .09, .12, .09, lava], [.08, .2, -.04, .08, .14, .08, '#ffe08a'], [0, .3, 0, .07, .07, .07, lava, 'plain', .785, .785]]);
    const neck = R.joint(R.root, 0, .42, .44), head = R.joint(neck, 0, .04, .2);
    neck.add([[0, 0, .08, .23, .2, .3, skin, 'scale']]);
    head.add([[0, .04, .1, .34, .26, .32, skin, 'scale'], [0, .18, .11, .4, .09, .34, rock, 'stone'], [0, -.01, .28, .26, .14, .08, lit, 'stone'], [-.05, .02, .325, .03, .03, .012, DARK], [.05, .02, .325, .03, .03, .012, DARK]]);
    for (const s of [-1, 1]) head.glow([[s * .12, .09, .268, .09, .06, .012, '#ffd23d', 'plain', 0, 0, s * .3]]);
    const jaw = R.joint(head, 0, -.09, .02); jaw.add([[0, -.03, .14, .28, .08, .28, skin, 'scale']]).glow([[0, .015, .14, .2, .015, .22, lava]]);
    const legs = [[-.42, .3], [.42, .3], [-.42, -.34], [.42, -.34]].map(([x, z]) => { const l = R.joint(R.root, x, .34, z); l.add([[0, -.13, 0, .24, .3, .26, skin, 'scale'], [0, -.29, .02, .29, .1, .31, rock, 'stone']]); return l; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => { const p = g + [0, PI, PI, 0][i]; l.rotation.x = sin(p) * .45 * a; l.position.y = .34 + clamp(cos(p)) * .1 * a; });
      shell.position.y = .44 + abs(sin(g)) * .04 * a + swing(m, 0, -.1, .1); shell.rotation.set(swing(m, 0, -.14, .12), 0, sin(g) * .05 * a + sin(t * 36) * .03 * w);
      shell.scale.set(swing(m, 1, 1.06, .96), swing(m, 1 + sin(t * 1.6 + m.id) * .015, .9, 1.14), swing(m, 1, 1.06, .96));
      blow.scale.setScalar(k > 0 ? 1 + sin(k * PI) * 2 : .45 + abs(sin(t * 3 + m.id)) * .25 + w * .9); blow.rotation.y = t * 2;
      neck.position.z = .44 - w * .12; head.position.z = .2 - w * .1; head.rotation.set(swing(m, sin(t * 1.1 + m.id) * .06, .25, -.3), sin(t * .7 + m.id) * .22 * (1 - w), 0);
      jaw.rotation.x = .06 + swing(m, 0, .2, .6);
    };
  }, spell(5.5, 11, (m, ctx, t, time) => {
    const turn = Math.random() * TAU;
    for (let k = 0; k < 3; k++) { const x = t.x + (k ? sin(turn + k * 2.4) * 2.4 : 0), z = t.z + (k ? cos(turn + k * 2.4) * 2.4 : 0); ctx.warn({ x, z, r: 1.3, time: time + k * .3, dmg: 12, knock: 11, color: '#ff6a1f', fx: 'boom' }); }
    ctx.tone(60, 120, time, 'sawtooth', .08);
  }, (m, ctx) => { ctx.emit(m.x, m.y + 1.4, m.z, ['#ff5a1f', '#ffb02e', '#3a2428'], { n: 34, speed: 4, up: 10 }); ctx.tone(160, 40, .5, 'square', .09); }));

  // a walking lava lamp whose blobs drift off at a lazy, very hot pace
  mob('volcano', 'lavalamp', 'Lava Lamp', { hp: 58, speed: 1.7, reach: 1.4, wind: .9, rest: 1.6, dmg: 10, r: .36, xp: 16, colors: ['#ff5a1f', '#ff2a8a', '#c8e81a'] }, (R, c) => {
    const metal = '#8a7a94', deep = '#4a3a58', hot = tint(c, '#ffffff', .4);
    const legs = [[0, .24], [-.22, -.12], [.22, -.12]].map(([x, z]) => { const l = R.joint(R.root, x, .24, z); l.add([[0, -.1, 0, .09, .22, .09, deep, 'metal'], [0, -.21, .03, .15, .07, .18, metal, 'metal']]); return l; });
    const lamp = R.joint(R.root, 0, .24, 0);
    lamp.add([...disc(0, .06, 0, .31, .14, deep, 'metal'), ...disc(0, .2, 0, .26, .16, metal, 'metal'), ...disc(0, .34, 0, .19, .13, metal, 'metal'),
      ...disc(0, 1.34, 0, .17, .12, metal, 'metal'), ...disc(0, 1.46, 0, .11, .12, deep, 'metal')]);
    // the glass is only its ribs, so the blobs show
    for (const s of [-1, 1]) lamp.glow([[s * .2, .66, 0, .04, .56, .05, hot, 'plain', 0, 0, s * .1], [s * .19, 1.1, 0, .04, .4, .05, hot, 'plain', 0, 0, s * .2], [0, .66, -.2, .2, .56, .03, shade(c, .45)]]);
    eye(lamp, -.08, .23, .275, .11, DARK, '#fff6c8'); eye(lamp, .08, .23, .275, .11, DARK, '#fff6c8');
    const pool = R.joint(lamp, 0, .48, 0); pool.glow([...lump(0, 0, 0, .36, .18, .34, c)]);
    const blobs = [[.24, .0], [.19, 2.1], [.15, 4.2]].map(([s, p]) => { const j = R.joint(lamp, 0, .8, 0); j.glow([...lump(0, 0, 0, s, s * 1.15, s, c), [-s * .2, s * .24, s * .5, s * .22, s * .22, .012, hot]]); return { j, p }; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach((l, i) => { const p = g + i * TAU / 3; l.rotation.x = sin(p) * .5 * a; l.position.y = .24 + clamp(cos(p)) * .1 * a; });
      lamp.position.y = .24 + abs(sin(g * 1.5)) * .04 * a; lamp.rotation.set(swing(m, 0, -.14, .2), 0, sin(g) * .09 * a + sin(t * 33) * .05 * w);
      lamp.scale.set(swing(m, 1, 1.14, .94), swing(m, 1, .92, 1.1), swing(m, 1, 1.14, .94));
      // boiling faster while it winds up, then the blobs burst out of the glass
      blobs.forEach(({ j, p }, i) => { const u = t * (.8 + w * 5) + p + m.id; j.position.set(sin(u * 1.7) * .03 + (k > 0 ? sin(p) * sin(k * PI) * .5 : 0), .9 + sin(u) * .32, k > 0 ? cos(p) * sin(k * PI) * .5 : 0); j.scale.set(1 - cos(u) * .1 + w * .12, 1 + cos(u) * .25, 1 - cos(u) * .1 + w * .12); });
      pool.scale.set(1, 1 + sin(t * 3 + m.id) * .2 + w * .9, 1);
    };
  }, spell(5, 9, (m, ctx, t, time) => {
    ctx.warn({ x: m.x, z: m.z, r: 1.4, time, color: '#ffb02e' }); ctx.tone(120, 420, time, 'sine', .08);
  }, (m, ctx, d) => {
    d.turn = (d.turn ?? 0) + .52;
    for (let k = 0; k < 6; k++) { const a = d.turn + k / 6 * TAU; ctx.bolt(m.x + sin(a) * .6, m.y + .8, m.z + cos(a) * .6, a, 2.6, '#ff7a1f', 9, .52); }
    ctx.tone(500, 200, .3, 'sine', .09);
  }));

  // a salamander that pays the toll with its tail: at half health it leaves it behind, ticking
  mob('volcano', 'cindernewt', 'Cinder Newt', { hp: 40, speed: 3.2, reach: 1.4, wind: .45, rest: 1.1, dmg: 10, r: .36, xp: 12, weave: true, colors: ['#ff8a1f', '#ffd21f', '#ff3a6a'] }, (R, c) => {
    const skin = '#2a1c24';
    const body = R.joint(R.root, 0, .28, 0);
    body.add([[0, 0, .08, .4, .22, .34, skin, 'scale'], [0, -.01, -.2, .34, .2, .3, skin, 'scale'], [0, -.1, .0, .28, .06, .56, c, 'scale']]);
    body.glow([[-.1, .115, .12, .11, .012, .1, c], [.09, .115, -.06, .09, .012, .12, c], [-.06, .105, -.24, .08, .012, .08, c]]);
    const head = R.joint(body, 0, .04, .3);
    head.add([[0, .03, .14, .46, .2, .32, skin, 'scale'], [0, .0, .32, .34, .13, .1, skin, 'scale'], [-.07, .04, .375, .03, .025, .012, c], [.07, .04, .375, .03, .025, .012, c]]);
    for (const s of [-1, 1]) eye(head, s * .17, .14, .24, .14, DARK, '#ffe86a', s * .06);
    head.glow([[-.11, .14, .02, .1, .012, .1, c], [.11, .14, .02, .1, .012, .1, c]]);
    const jaw = R.joint(head, 0, -.07, .06); jaw.add([[0, -.02, .14, .4, .06, .28, c, 'scale'], [0, .015, .14, .32, .015, .22, '#8a1e2a']]);
    const tail = R.joint(body, 0, .0, -.34), mid = R.joint(tail, 0, .02, -.24), tip = R.joint(mid, 0, .02, -.22);
    tail.add([[0, 0, -.12, .22, .15, .28, skin, 'scale'], [0, .08, -.12, .08, .012, .1, c]]); mid.add([[0, 0, -.11, .15, .12, .26, skin, 'scale'], [0, .065, -.11, .06, .012, .09, c]]);
    tip.glow([[0, 0, -.1, .11, .11, .2, c], [0, .08, -.2, .14, .2, .14, '#ff5a1f', 'plain', .785, .785], [0, .19, -.22, .07, .12, .07, '#ffe08a', 'plain', 0, .785]]);
    const legs = [[-1, .18], [1, .18], [-1, -.24], [1, -.24]].map(([s, z]) => { const l = R.joint(body, s * .18, -.04, z); l.add([[s * .1, -.02, 0, .2, .08, .1, skin, 'scale'], [s * .2, -.14, .02, .09, .22, .09, skin, 'scale'], [s * .21, -.23, .08, .15, .04, .17, c, 'scale']]); return { l, s, front: z > 0 }; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), wig = sin(g) * a;
      legs.forEach(({ l, s, front }) => { const p = g + (front ? 0 : PI) + (s > 0 ? PI : 0); l.rotation.set(0, sin(p) * .65 * a * s, s * clamp(cos(p)) * .3 * a); });
      body.position.set(0, .28 + swing(m, 0, .12, .08), swing(m, 0, -.16, .24)); body.rotation.set(swing(m, 0, -.2, .12), wig * .22, 0);
      head.rotation.set(swing(m, sin(t * 2 + m.id) * .05, -.3, .15), -wig * .3 + sin(t * .9 + m.id) * .2 * (1 - a), 0);
      jaw.rotation.x = .05 + swing(m, clamp(sin(t * 1.7 + m.id) * 4 - 3) * .4, .8, .05);
      // the stump is all that is left once it has paid
      const paid = m.max > 0 && m.hp < m.max * .5;
      mid.visible = !paid; tail.scale.z = paid ? .5 : 1;
      tail.rotation.set(swing(m, .16, .5, -.05), -wig * .5 + sin(t * 2.6 + m.id) * .2, 0); mid.rotation.y = -sin(g - 1) * .5 * a + sin(t * 2.6 + m.id - 1) * .3; tip.rotation.y = -sin(g - 2) * .6 * a + sin(t * 2.6 + m.id - 2) * .35;
      tip.scale.setScalar(1 + sin(t * 9 + m.id) * .12 + w * .3);
    };
  }, () => ({
    every: .2,
    act(m, ctx) {
      const d = m.data ??= {};
      if (d.paid || !(m.hp < m.max * .5)) return;
      d.paid = true;
      const x = m.x - sin(m.face) * .9, z = m.z - cos(m.face) * .9;
      ctx.warn({ x, z, r: 1.7, time: 1.3, dmg: 14, knock: 13, color: '#ff8a1f', fx: 'boom' });
      ctx.emit(x, m.y + .3, z, ['#ff5a1f', '#ffe08a'], { n: 24, speed: 4, up: 4 }); ctx.tone(800, 200, .25, 'square', .08);
    }
  }));

  return C;
}
