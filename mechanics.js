// Movement mechanics for layered maps: clock-driven motions, volumes (wind, water, dark ...), switches and lights.
// Everything timed is a pure function of the floor time, so all devices agree without sending anything.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;

export const SURF = { ice: { speed: 1 }, slow: { speed: .5 }, sticky: { speed: .5, noHop: true }, squeak: { speed: 1 }, grip: { speed: 1 }, slide: { speed: 1 } };
export const VOLUMES = ['wind', 'grav', 'water', 'dark', 'cold', 'watch', 'roller', 'bumper', 'strike', 'veil'];
export const SWITCHES = ['lever', 'plate', 'crank', 'bell', 'valve', 'brazier', 'boulder'];
export const BEHAVIOURS = ['spin', 'orbit', 'swing', 'heave', 'tilt', 'route', 'cycle', 'belt', 'surf', 'bounce', 'sink', 'crumble', 'when', 'float'];

/* ================= motions ================= */
function routePoint(r, t) {
  const loop = r.loop !== false, P = r.pts, pts = loop ? [...P, P[0]] : P;
  const lens = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]); lens.push(l); total += l; }
  if (!total) return P[0];
  const stops = r.stops ?? 0, legs = loop ? lens.length : lens.length * 2;       // without a loop it goes there and back
  const run = Math.max(.1, r.period - stops * legs);
  let q = mod(t + (r.phase ?? 0), r.period);
  for (let n = 0; n < legs; n++) {
    const back = n >= lens.length, i = back ? legs - 1 - n : n, a = pts[back ? i + 1 : i], b = pts[back ? i : i + 1];
    if (q < stops) return a;
    q -= stops;
    const go = run * lens[i] / total / (loop ? 1 : 2);
    if (q <= go) { const u = stops ? smooth(q / go) : q / go; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
    q -= go;
  }
  return loop ? P[0] : pts[0];
}

/** angle of a turning piece at floor time t, and whether it is about to step */
export function spinAt(s, t) {
  const dir = s.dir ?? 1, q = (t + (s.phase ?? 0)) / s.period;
  if (!s.notches) return { a: dir * TAU * mod(q, 1), tell: false };
  const step = s.period / s.notches, k = Math.floor(q * s.notches), r = (q * s.notches - k) * step, hold = Math.min(step - .2, s.hold || step * .6);
  const u = r <= hold ? 0 : smooth((r - hold) / (step - hold));
  return { a: dir * TAU * (mod(k, s.notches) + u) / s.notches, tell: r > hold - .8 && r <= hold };
}

/** pose {x, y, z, yaw} of a piece's origin from its clock-driven fields; `home` is its resting pose */
export function motion(p, home, t) {
  let { x, y, z, yaw } = home;
  if (p.spin) {
    const { a } = spinAt(p.spin, t), cx = p.spin.cx ?? home.x, cz = p.spin.cz ?? home.z, c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz;
    x = cx + dx * c + dz * s; z = cz - dx * s + dz * c; yaw += a;
  }
  if (p.orbit) {
    const o = p.orbit, a = TAU * (t + (o.phase ?? 0)) / o.period;
    if (o.plane === 'x') { x = o.cx + Math.sin(a) * o.r; y = (o.cy ?? home.y) - Math.cos(a) * o.r; }
    else if (o.plane === 'z') { z = o.cz + Math.sin(a) * o.r; y = (o.cy ?? home.y) - Math.cos(a) * o.r; }
    else { x = o.cx + Math.sin(a) * o.r; z = o.cz + Math.cos(a) * o.r; }
  }
  if (p.swing) {
    const w = p.swing, len = w.pivot[1] - home.y, a = w.amp * Math.sin(TAU * (t + (w.phase ?? 0)) / w.period);
    if (w.plane === 'z') { z = w.pivot[2] + Math.sin(a) * len; x = home.x; } else { x = w.pivot[0] + Math.sin(a) * len; z = home.z; }
    y = w.pivot[1] - Math.cos(a) * len;
  }
  if (p.route) { const q = routePoint(p.route, t); x = q[0]; y = q[1]; z = q[2]; }
  if (p.heave) { const h = p.heave; y += h.amp * (.5 - .5 * Math.cos(TAU * ((t + (h.phase ?? 0)) / h.period + (h.kx ?? 0) * home.x + (h.kz ?? 0) * home.z))); }
  return { x, y, z, yaw };
}
export const periodOf = p => Math.max(p.move?.period ?? 0, p.spin?.period ?? 0, p.orbit?.period ?? 0, p.swing?.period ?? 0, p.heave?.period ?? 0, p.route?.period ?? 0);

/** a barrier that withdraws and returns: shut, how far out (0..1), and the warning before it closes */
export function cycleAt(c, t) {
  const P = c.open + c.shut, q = mod(t + (c.phase ?? 0), P), shut = q < c.shut;
  return { shut, u: shut ? Math.min(1, q / .35, (c.shut - q) / .35) : 0, warn: !shut && P - q < .9 };
}
/** beat bounce: fires for a moment on each beat and swells just before */
export function beatAt(b, t) {
  const q = mod(t + (b.phase ?? 0), b.every);
  return { fire: q < .18, swell: q > b.every - .8 ? (q - (b.every - .8)) / .8 : 0 };
}
/** belt velocity at a spot; (cx, cz) is the middle of the piece, `flip` whether its switch is on */
export function beltAt(b, x, z, cx, cz, t, flip) {
  let vx = b.v?.[0] ?? 0, vz = b.v?.[1] ?? 0;
  if (b.w) { vx += b.w * (z - cz); vz += -b.w * (x - cx); }
  let k = flip ? -1 : 1;
  if (b.period) { const q = mod(t + (b.phase ?? 0), b.period) / b.period; k *= q < .35 ? 1 : q < .5 ? 0 : q < .85 ? -1 : 0; }   // drag, rest, drag back, rest
  return [vx * k, vz * k];
}
/** water height; a flag water moves to levels[1] while set (`u` is how far it has got) */
export function waterAt(v, t, u = 0) {
  const L = v.levels, lo = L[0], hi = L[1] ?? L[0], l = v.level;
  if (l?.period) {
    const hold = l.hold ?? l.period * .25, go = Math.max(.1, l.period / 2 - hold), q = mod(t + (l.phase ?? 0), l.period);
    const k = q < hold ? 0 : q < hold + go ? smooth((q - hold) / go) : q < 2 * hold + go ? 1 : 1 - smooth((q - 2 * hold - go) / go);
    return lo + (hi - lo) * k;
  }
  return lo + (hi - lo) * smooth(u);
}
export function windAt(v, t) {
  let [x, y, z] = v.v, soon = false;
  if (v.cycle) {
    const step = v.cycle.period, q = mod(t + (v.cycle.phase ?? 0), step * (v.cycle.turns ?? 4)), k = Math.floor(q / step), a = k * TAU / (v.cycle.turns ?? 4);
    [x, z] = [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
    soon = step - mod(q, step) < .9;
  }
  return { x, y, z, soon };
}
export function watchAt(v, t) {
  const c = v.cycle ?? { open: 3, closed: 4 }, P = c.open + c.closed, q = mod(t + (c.phase ?? 0), P);
  return { open: q >= c.closed, soon: q > c.closed - .9 && q < c.closed };
}
export const tiltClock = (tl, t) => { const P = tl.period ?? 7, q = mod(t + (tl.phase ?? 0), P * 2), k = Math.floor(q / P), r = q - k * P; return { v: (k ? 1 : -1) * (2 * smooth(r / 1.2) - 1), tell: P - r < .9 }; };
export function strikeAt(v, t) {
  const c = typeof v.cycle === 'number' ? { period: v.cycle } : v.cycle ?? { period: 3 }, warn = c.warn ?? 1.2;
  const q = t + (c.phase ?? 0), beat = Math.floor(q / c.period), r = q - beat * c.period;
  return { beat, i: mod(beat, v.squares.length), warn: r > c.period - warn ? (r - (c.period - warn)) / warn : 0, r };
}
export function rollerAt(v, t) {
  const pts = v.pts, lens = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]); lens.push(l); total += l; }
  const every = v.every ?? 4, T = total / v.speed, balls = [];
  const q = t + (v.phase ?? 0);
  for (let k = Math.floor((q - T) / every); k * every <= q; k++) {
    let d = (q - k * every) * v.speed;
    if (d < 0 || d > total) continue;
    let i = 0;
    while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
    const a = pts[i], b = pts[i + 1], u = d / Math.max(.001, lens[i]);
    balls.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, dx: (b[0] - a[0]) / lens[i], dz: (b[2] - a[2]) / lens[i], spin: (q - k * every) * v.speed / v.r });
  }
  return balls;
}

const inBox = (v, x, y, z, pad = 0) => Math.abs(x - v.x) <= v.w / 2 + pad && Math.abs(z - v.z) <= v.d / 2 + pad && y >= v.y - .5 - pad && y <= v.y + (v.h ?? 4) + pad;
const inSite = (s, x, y, z) => Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2 && y > s.y - 2 && y < s.y + 5;

/* ================= the running state of one map's flags, switches, volumes and lights ================= */
export function createMechanics({ THREE, kit, map, root, writer, own, puff, sing, event }) {
  const names = (map.flags ?? []).slice(0, 30), flags = names.map(() => false);
  const volumes = map.volumes ?? [], switches = map.switches ?? [], lights = map.lights ?? [];
  const sites = map.sites ?? {};
  const sw = switches.map(s => ({ s, until: 0, down: false, shake: 0, view: null }));
  const holder = lights.map(() => -1);
  const calm = new Set();
  // which sites each volume reaches, so it can ease to rest while that site is calm
  const reaches = v => Object.keys(sites).filter(id => {
    const s = sites[id];
    if (v.site === id) return true;
    const x = v.x ?? v.pts?.[0]?.[0], z = v.z ?? v.pts?.[0]?.[2], y = v.y ?? v.bed ?? v.pts?.[0]?.[1] ?? s.y;
    if (v.pts) return v.pts.some(p => inSite(s, ...p));
    return x !== undefined && Math.abs(x - s.x) < s.w / 2 + (v.w ?? 2) / 2 - .5 && Math.abs(z - s.z) < s.d / 2 + (v.d ?? 2) / 2 - .5 && y < s.y + 5 && y + (v.h ?? 4) > s.y - 1;
  });
  const vols = volumes.map((v, n) => ({ v, n, sites: reaches(v), k: 0, u: 0, view: null, open: 0, lastBeat: null, balls: [] }));
  let now = 0, noise = 0, snap = true;

  const M = {
    flags, names, noise: () => noise, calm,
    flag: name => { const i = names.indexOf(name); return i >= 0 && flags[i]; },
    set(name, on) {
      const i = names.indexOf(name);
      if (i < 0 || flags[i] === !!on) return false;
      flags[i] = !!on;
      event({ type: 'flag', name, on: !!on });
      return true;
    },
    cond: list => (Array.isArray(list) ? list : [list]).every(f => M.flag(f)),
    calmAt: (x, y, z) => { for (const id of calm) if (sites[id] && inSite(sites[id], x, y, z)) return true; return false; },
    level: id => { const e = vols.find(q => q.v.k === 'water' && q.v.id === id); return e ? e.y ?? e.v.levels[0] : null; },
    vols, sw, holder
  };

  function press(e, t) {
    const s = e.s, mode = s.mode ?? (s.k === 'plate' ? 'hold' : s.k === 'boulder' ? 'once' : 'toggle');
    e.shake = 1;
    if (s.k === 'boulder') {
      if (M.flag(s.flag)) return;
      puff(s.at[0], s.at[1] + .6, s.at[2], ['#d8d0c0', '#8a8078', '#6a5a50'], { n: 34, speed: 6, up: 4, life: .9, size: .24 });
      sing(110, 45, .6, 'sawtooth', .16);
    }
    if (mode === 'toggle') M.set(s.flag, !M.flag(s.flag));
    else if (mode === 'once') M.set(s.flag, true);
    else { M.set(s.flag, true); e.until = t + (s.secs ?? 6); }
    sing(s.k === 'bell' ? 880 : 330, s.k === 'bell' ? 870 : 520, s.k === 'bell' ? .6 : .14, 'triangle', .12);
  }
  // a flag with several switches stays up as long as the last one worked says: an untouched twin must not drop it
  const lasts = flag => sw.reduce((t, e) => e.s.flag === flag ? Math.max(t, e.until) : t, 0);
  /** an attack at (x, y, z): which switches it reaches; the host also works them */
  M.hit = (x, y, z, r, host) => {
    const got = [];
    sw.forEach((e, i) => {
      const s = e.s;
      if (s.k === 'plate' || Math.hypot(x - s.at[0], z - s.at[2]) > r + .8 || Math.abs(y - s.at[1]) > 2.2) return;
      got.push(i);
      if (host) press(e, now); else e.shake = 1;
    });
    return got;
  };
  M.work = i => { if (sw[i]) press(sw[i], now); };

  /** once a frame. party: every goblin's feet {x, y, z}; host decides switches */
  M.update = (dt, t, party, host) => {
    now = t;
    noise = Math.max(0, noise - dt * .18);
    for (const c of map.clocks ?? []) {                       // flags driven by the floor's clock, on every device alike
      const on = mod(t + (c.phase ?? 0), c.period) < c.on;
      if (on !== M.flag(c.flag)) M.set(c.flag, on);
    }
    if (host) for (const e of sw) {
      const s = e.s, mode = s.mode ?? (s.k === 'plate' ? 'hold' : s.k === 'boulder' ? 'once' : 'toggle');
      if (s.k === 'plate') {
        const on = party.filter(p => Math.hypot(p.x - s.at[0], p.z - s.at[2]) < .95 && Math.abs(p.y - s.at[1]) < .7).length >= Math.max(1, Math.min(s.need ?? 1, party.length));
        if (on && !e.down) { if (mode === 'hold') { M.set(s.flag, true); sing(440, 660, .1, 'square', .08); } else press(e, t); }
        if (mode === 'hold') {
          if (on) e.until = t + (party.length < 2 ? 6 : 0);                // a lone goblin gets six seconds to run through
          else if (t >= lasts(s.flag) && M.flag(s.flag) && !sw.some(o => o !== e && o.s.flag === s.flag && o.down)) M.set(s.flag, false);
        }
        e.down = on;
      }
      if (mode !== 'toggle' && mode !== 'once' && mode !== 'hold' && M.flag(s.flag) && t >= lasts(s.flag)) M.set(s.flag, false);
      if (mode === 'hold' && s.k !== 'plate' && M.flag(s.flag) && t >= lasts(s.flag)) M.set(s.flag, false);
    }
    lights.forEach((l, i) => {                              // carried lamps go to whoever touches them first
      if (!l.carry || !host || holder[i] >= 0) return;
      const who = party.findIndex((p, j) => !holder.includes(j) && Math.hypot(p.x - l.at[0], p.z - l.at[2]) < .9 && Math.abs(p.y - l.at[1]) < 2);
      if (who >= 0) { holder[i] = who; sing(520, 780, .2, 'sine', .1); }
    });
    for (const e of vols) {
      const v = e.v, quiet = e.sites.some(id => calm.has(id));
      e.k = clamp(e.k + (quiet ? 1 : -1) * dt / 1.2, 0, 1);
      if (v.k === 'water') {
        const want = v.level?.flag && M.cond(v.level.flag) ? 1 : 0;
        e.u = snap ? want : clamp(e.u + Math.sign(want - e.u) * dt / (v.level?.secs ?? 3), 0, 1);
        if (!quiet) e.y = waterAt(v, t, e.u);              // a calm site holds the water where it is
        const turning = !quiet && !!v.level?.period && Math.abs(waterAt(v, t + .9) - waterAt(v, t)) > .02 && Math.abs(waterAt(v, t) - waterAt(v, t - .1)) < .002;
        if (turning && !e.told) { event({ type: 'tide', id: v.id }); sing(660, 650, .9, 'triangle', .1); sing(440, 436, 1.1, 'sine', .08, .15); }   // the bell before the tide
        e.told = turning;
        e.y ??= v.levels[0];
      } else if (v.k === 'veil') {
        e.seen ||= party.some(p => inBox(v, p.x, p.y, p.z));
        e.u = Math.min(1, e.u + (e.seen ? dt / .9 : 0));
      } else if (v.k === 'watch') {
        e.open = Math.max(0, e.open - dt);
        const w = watchAt(v, t);
        e.watching = e.k < .5 && (e.open > 0 || w.open);
        e.soon = e.k < .5 && !e.watching && w.soon;
      } else if (v.k === 'roller') e.balls = quiet ? [] : rollerAt(v, t);
      else if (v.k === 'strike') {
        const s = sites[v.site], s2 = strikeAt(v, t);
        e.live = !quiet && !!s && party.some(p => inSite(s, p.x, p.y, p.z));
        if (!e.live) { e.lastBeat = null; e.warned = null; continue; }        // nothing queued survives
        const sq = v.squares[s2.i];
        if (s2.warn > 0 && e.warned !== s2.beat) { e.warned = s2.beat; event({ type: 'warn', x: sq[0], y: sq[1], z: sq[2], r: sq[3], in: (1 - s2.warn) * (v.cycle?.warn ?? 1.2), site: v.site }); sing(140, 220, .5, 'sawtooth', .08); }
        if (e.lastBeat !== null && s2.beat !== e.lastBeat) {
          const hit = v.squares[((s2.beat - 1) % v.squares.length + v.squares.length) % v.squares.length];
          if (e.warned === s2.beat - 1) {
            event({ type: 'strike', x: hit[0], y: hit[1], z: hit[2], r: hit[3], site: v.site });
            puff(hit[0], hit[1] + .2, hit[2], ['#d8d0c0', '#ffffff'], { n: 22, speed: 4, up: 1.5, life: .6, size: .2 }); sing(90, 40, .3, 'sawtooth', .16);
          }
        }
        e.lastBeat = s2.beat;
      }
    }
    snap = false;
    draw(dt, t, party);
  };

  /** what the volumes do to one goblin this frame */
  M.effects = (body, mem, dt, t, party) => {
    const fx = { vx: 0, vz: 0, lift: 0, g: 18, water: 0, chill: false, speed: 1, reset: null, watched: null, bumped: false };
    const x = body.x, y = body.y, z = body.z;
    for (const e of vols) {
      const v = e.v, k = 1 - e.k;
      if (k <= 0) continue;
      if (v.k === 'wind') { if (inBox(v, x, y, z)) { const w = windAt(v, t); fx.vx += w.x * k; fx.vz += w.z * k; fx.lift = Math.max(fx.lift, w.y * k); } }
      else if (v.k === 'grav') { if (inBox(v, x, y, z)) fx.g = v.g; }
      else if (v.k === 'water') {
        if (Math.abs(x - v.x) > v.w / 2 || Math.abs(z - v.z) > v.d / 2 || y < (v.bed ?? -99) - .5) continue;
        const deep = (e.y ?? v.levels[0]) - y;
        if (deep <= .02) continue;
        fx.water = deep;
        if (deep >= .6 && (v.deep ?? 'reset') === 'reset') fx.reset = { kind: v.kind ?? 'water', wash: v.wash };
        else if (deep >= .6 && v.deep === 'swim') { fx.swim = e.y ?? v.levels[0]; fx.speed = Math.min(fx.speed, .55); }
        else fx.speed = Math.min(fx.speed, .6);
      } else if (v.k === 'cold') {
        if (!inBox(v, x, y, z)) continue;
        const warm = (v.warm ?? []).some(q => Math.hypot(x - q[0], z - q[2]) < q[3] && Math.abs(y - q[1]) < 3) || party.some(p => p !== body && Math.hypot(p.x - x, p.z - z) < 2.2 && Math.hypot(p.x - x, p.z - z) > .05);
        mem.chill = clamp((mem.chill ?? 0) + (warm ? -3 : 1) * dt, 0, 8);
        fx.chill = true;
      } else if (v.k === 'watch') {
        if (!e.watching || !inBox(v, x, y, z) || (v.cover ?? []).some(q => Math.hypot(x - q[0], z - q[2]) < q[3] && Math.abs(y - q[1]) < 2.5)) continue;
        if (v.noise && noise < 1 && e.open <= 0 && !watchAt(v, t).open) continue;
        const moved = mem.was ? Math.hypot(x - mem.was.x, z - mem.was.z) / Math.max(dt, .001) : 0;
        mem.seen = moved > .5 && moved < 30 ? (mem.seen ?? 0) + dt : 0;
        if (mem.seen > .3) { fx.watched = { back: v.back ?? 4 }; mem.seen = 0; }
      } else if (v.k === 'bumper') {
        const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz);
        if (d < v.r + .42 && Math.abs(y - v.y) < 1.3 && !(mem.bumpT > t)) {
          mem.bumpT = t + .4; e.pop = 1;
          const dir = v.dir ?? [dx / (d || 1), dz / (d || 1)], L = Math.hypot(...dir) || 1;
          mem.kick = { x: dir[0] / L * v.force, z: dir[1] / L * v.force, vy: v.vy ?? 4 };
          fx.bumped = true; sing(300, 900, .18, 'square', .1);
        }
      } else if (v.k === 'roller') {
        for (const b of e.balls) {
          const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz);
          if (d < v.r + .38 && y > b.y - 1 && y < b.y + v.r * 2 && !(mem.bumpT > t)) {
            mem.bumpT = t + .5;
            mem.kick = { x: b.dx * 4 + dx / (d || 1) * 4, z: b.dz * 4 + dz / (d || 1) * 4, vy: 3.5 };
            fx.bumped = true; sing(160, 90, .2, 'square', .1);
          }
        }
      }
    }
    if (mem.chill > 0) { if (!fx.chill) mem.chill = Math.max(0, mem.chill - dt * 2); fx.speed *= 1 - .45 * mem.chill / 8; }
    return fx;
  };

  /** squeaky boards fill the noise bar; a full bar wakes the watchers */
  M.squeak = amount => {
    noise = Math.min(1, noise + amount);
    if (noise < 1) return;
    let woke = false;
    for (const e of vols) if (e.v.k === 'watch' && e.v.noise && e.open <= 0 && e.k < .5) { e.open = 3; woke = true; if (e.v.flag) M.set(e.v.flag, !M.flag(e.v.flag)); }
    if (woke) { noise = .35; event({ type: 'noise' }); sing(220, 180, .5, 'sawtooth', .12); }
  };

  /** up to `n` lit lamps nearest to a point, as [x, y, z, r] */
  M.lightsNear = (p, party, n = 8) => {
    const list = [];
    lights.forEach((l, i) => {
      if (l.flag ? !M.cond(l.flag) : l.lit === false) return;
      const at = holder[i] >= 0 && party[holder[i]] ? [party[holder[i]].x, party[holder[i]].y + 1.6, party[holder[i]].z] : l.at;
      list.push([at[0], at[1], at[2], l.r, Math.hypot(at[0] - p.x, at[2] - p.z) - l.r]);
    });
    return list.sort((a, b) => a[4] - b[4]).slice(0, n);
  };
  /** the dark boxes to draw: dark volumes and veils still down, the nearest four to `p` */
  M.darks = p => {
    const list = [];
    for (const e of vols) {
      if (e.v.k === 'dark') list.push(e.v);
      else if (e.v.k === 'veil' && e.u < 1) list.push({ ...e.v, ambient: -((e.v.ambient ?? .04) + (1 - (e.v.ambient ?? .04)) * e.u) - 1e-4 });   // negative: no lamp reaches in
    }
    if (list.length <= 4 || !p) return list.slice(0, 4);
    const off = v => Math.hypot(Math.max(0, Math.abs(p.x - v.x) - v.w / 2), Math.max(0, Math.abs(p.z - v.z) - v.d / 2), Math.max(0, v.y - p.y, p.y - v.y - (v.h ?? 6)));
    return list.sort((a, b) => off(a) - off(b)).slice(0, 4);
  };

  /* ---------- how it all looks ---------- */
  const views = [], dummy = new THREE.Object3D(), color = new THREE.Color();
  const WATER = { water: ['#3a8ad8', '#bfeaff', .62], cave: ['#17425a', '#5ac8c8', .72], choco: ['#6a3a1a', '#c08a5a', .95], honey: ['#e8a012', '#ffe08a', .88], lava: ['#e8481a', '#ffd23a', 1], sand: ['#d8b468', '#f4dca0', 1] };
  const meshOf = (parent, build, mat = kit.MATS.world) => { const w = writer(); build(w); return w.mesh(parent, mat); };
  const holderGroup = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); root.add(g); return g; };
  function swarm(count, sx, sy, sz, col, glow = true) {
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: glow ? .75 : .9, depthWrite: false });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(sx, sy, sz), mat, count);
    mesh.frustumCulled = false; root.add(mesh); own.push(mat);
    return mesh;
  }
  const rnd = (a, b) => { const v = Math.sin(a * 91.3 + b * 47.7) * 43758.5453; return v - Math.floor(v); };

  function build() {
    for (const e of vols) {
      const v = e.v;
      if (v.k === 'water') {
        const [base, foam, alpha] = WATER[v.kind ?? 'water'] ?? WATER.water;
        const g = holderGroup(v.x, v.levels[0], v.z);
        const mat = new THREE.MeshBasicMaterial({ color: base, transparent: alpha < 1, opacity: alpha, depthWrite: alpha >= 1, side: THREE.DoubleSide });
        const geo = new THREE.PlaneGeometry(v.w, v.d); geo.rotateX(-Math.PI / 2);
        g.add(new THREE.Mesh(geo, mat)); own.push(mat);
        const flecks = new THREE.Group(); g.add(flecks);
        meshOf(flecks, w => { for (let i = 0; i < Math.min(160, v.w * v.d / 5); i++) w.box((rnd(i, 1) - .5) * (v.w - 2.4), .012, (rnd(i, 2) - .5) * (v.d - 2.4), .3 + rnd(i, 3) * .8, .01, .1, foam); }, kit.MATS.worldGlow);
        e.view = { g, flecks };
      } else if (v.k === 'wind' || v.k === 'grav') {
        const n = Math.min(90, Math.max(12, Math.round(v.w * v.d * (v.h ?? 4) / 14)));
        e.view = { mesh: v.k === 'wind' ? swarm(n, .07, .07, .9, '#f4fbff') : swarm(n, .18, .18, .18, '#bfe8ff'), n };
        const rim = holderGroup(v.x, v.y, v.z);
        meshOf(rim, w => { for (let i = 0; i < 24; i++) { const u = i / 24 * 4, side = Math.floor(u), f = u - side - .5; const x = side === 0 ? f * v.w : side === 2 ? -f * v.w : side === 1 ? v.w / 2 : -v.w / 2, z = side === 1 ? f * v.d : side === 3 ? -f * v.d : side === 2 ? v.d / 2 : -v.d / 2; w.box(x, .02, z, .3, .03, .3, v.k === 'wind' ? '#e8f4ff' : '#9ad8ff', 'plain', 0, .785, 0); } }, kit.MATS.worldGlow);
      } else if (v.k === 'cold') {
        const g = holderGroup(0, 0, 0);
        meshOf(g, w => { for (const q of v.warm ?? []) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; w.box(q[0] + Math.sin(a) * q[3], q[1] + .02, q[2] + Math.cos(a) * q[3], .4, .03, .14, i % 2 ? '#ffb347' : '#ff7a3d', 'plain', 0, a, 0); } }, kit.MATS.worldGlow);
        e.view = { mesh: swarm(60, .08, .08, .08, '#ffffff'), n: 60 };
      } else if (v.k === 'watch') {
        const g = holderGroup(v.x, v.y + Math.min(v.h ?? 4, 5), v.z - v.d / 2);
        meshOf(g, w => { for (const s of [-1, 1]) { w.box(s * .9, 0, 0, 1.5, 1, .5, '#3a2a4a', 'stone'); w.box(s * .9, .65, .05, 1.7, .3, .6, '#2a1a3a', 'stone'); } });
        const lids = [-1, 1].map(s => { const lid = new THREE.Group(); lid.position.set(s * .9, 0, .28); g.add(lid); meshOf(lid, w => { w.box(0, 0, 0, 1.15, .7, .08, '#ffe25a'); w.box(0, 0, .05, .22, .66, .06, '#2a0a1a'); }, kit.MATS.glow); return lid; });
        const floor = holderGroup(v.x, v.y + .03, v.z);
        const ring = meshOf(floor, w => { for (let x = -v.w / 2 + .5; x < v.w / 2; x += 1.2) for (const z of [-v.d / 2 + .15, v.d / 2 - .15]) w.box(x, 0, z, .7, .02, .18, '#ffe25a'); for (let z = -v.d / 2 + .5; z < v.d / 2; z += 1.2) for (const x of [-v.w / 2 + .15, v.w / 2 - .15]) w.box(x, 0, z, .18, .02, .7, '#ffe25a'); }, kit.MATS.worldGlow);
        e.view = { lids, ring, open: 0 };
      } else if (v.k === 'roller') {
        const g = holderGroup(0, 0, 0);
        meshOf(g, w => { for (let i = 0; i + 1 < v.pts.length; i++) { const a = v.pts[i], b = v.pts[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); for (const s of [-1, 1]) w.box((a[0] + b[0]) / 2 + Math.cos(yaw) * s * v.r, (a[1] + b[1]) / 2 + .04, (a[2] + b[2]) / 2 - Math.sin(yaw) * s * v.r, .14, .08, len, '#4a4458', 'metal', -Math.atan2(b[1] - a[1], len), yaw, 0); for (let d = .5; d < len; d += 1.4) w.box(a[0] + (b[0] - a[0]) * d / len, a[1] + (b[1] - a[1]) * d / len + .015, a[2] + (b[2] - a[2]) * d / len, v.r * 1.2, .012, .3, '#d8a848', 'plain', 0, yaw, 0); } });
        const max = Math.min(16, Math.ceil(v.pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - v.pts[i - 1][0], p[2] - v.pts[i - 1][2]) : 0, 0) / v.speed / (v.every ?? 4)) + 1);
        e.view = { balls: Array.from({ length: max }, (_, i) => { const b = holderGroup(0, -99, 0), turn = new THREE.Group(); b.add(turn); meshOf(turn, w => { const s = v.r * 1.6; for (const [rx, ry] of [[0, 0], [0, .785], [.785, 0]]) w.box(0, 0, 0, s, s, s, i % 2 ? '#d8486a' : '#4a9ae8', 'plain', rx, ry, 0); }); return { b, turn }; }) };
      } else if (v.k === 'bumper') {
        const g = holderGroup(v.x, v.y, v.z);
        meshOf(g, w => { for (const yaw of [0, .785]) { w.box(0, .22, 0, v.r * 1.5, .44, v.r * 1.5, '#4a3a6a', 'metal', 0, yaw, 0); w.box(0, .55 + yaw * .01, 0, v.r * 1.75, .24, v.r * 1.75, '#ff5a6a', 'cloth', 0, yaw, 0); w.box(0, .72 + yaw * .01, 0, v.r, .14, v.r, '#ffd66a', 'cloth', 0, yaw, 0); } });
        e.view = { g };
      } else if (v.k === 'strike') {
        const marks = v.squares.map(([x, y, z, r]) => { const g = holderGroup(x, y + .035, z); meshOf(g, w => { for (const s of [-1, 1]) { w.box(s * r, 0, 0, .22, .03, r * 2 + .22, '#ff5a3a'); w.box(0, .001, s * r, r * 2 - .22, .03, .22, '#ff5a3a'); w.box(0, .003 + s * .001, 0, .16, .02, r * 2.4, '#ffd23a', 'plain', 0, s * .785, 0); } }, kit.MATS.worldGlow); g.visible = false; return g; });
        const drop = holderGroup(0, -99, 0), R = v.squares[0][3];
        meshOf(drop, w => { if (v.look === 'hammer') { w.box(0, R * .6, 0, R * 1.8, R * 1.2, R * 1.4, '#5a5a70', 'metal'); w.box(0, R * 2.6, 0, .6, R * 2.8, .6, '#7a4a2a', 'wood'); } else { w.box(0, .3, 0, R * 1.4, .6, R * 1.4, '#e8e0d0', 'bone'); w.box(0, R * .9 + .6, 0, R * .8, R * 1.8, R * .8, '#e8e0d0', 'bone'); w.box(0, R * 1.9 + .7, 0, R * 1.1, R * .5, R * 1.1, '#d8c8a8', 'bone'); } });
        e.view = { marks, drop };
      }
    }
    for (const e of sw) {
      const s = e.s, g = holderGroup(...s.at), part = new THREE.Group(), lamp = new THREE.Group(); g.add(part, lamp);
      if (s.k === 'plate') {
        meshOf(g, w => w.box(0, .02, 0, 1.6, .05, 1.6, '#4a4458', 'metal'));
        meshOf(part, w => { w.box(0, .09, 0, 1.25, .08, 1.25, '#b8a878', 'stone'); w.box(0, .134, 0, .5, .008, .5, '#ffd66a', 'rune', 0, .785, 0); });
      } else if (s.k === 'lever') {
        meshOf(g, w => { w.box(0, .14, 0, .8, .28, .6, '#6a6478', 'stone'); });
        part.position.y = .25; meshOf(part, w => { w.box(0, .5, 0, .14, 1, .14, '#8a5a2a', 'wood'); w.box(0, 1.05, 0, .3, .3, .3, '#ff5a4a', 'cloth'); });
      } else if (s.k === 'crank' || s.k === 'valve') {
        meshOf(g, w => { w.box(0, .45, -.15, .3, .9, .3, '#6a6478', 'metal'); });
        part.position.set(0, .95, .08); meshOf(part, w => { const col = s.k === 'valve' ? '#d8483a' : '#c89a4a'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; w.box(Math.sin(a) * .45, Math.cos(a) * .45, 0, .3, .12, .1, col, 'metal', 0, 0, -a); } w.box(0, 0, .002, .86, .09, .06, col, 'metal'); w.box(0, 0, -.002, .09, .86, .06, col, 'metal'); w.box(.45, 0, .12, .1, .1, .22, '#e8e0d0', 'wood'); });
      } else if (s.k === 'boulder') {                        // a cracked rock that bursts when hit
        meshOf(g, w => { for (let i = 0; i < 6; i++) w.box((rnd(i, 1) - .5) * 1.5, .1, (rnd(i, 2) - .5) * 1.5, .22 + rnd(i, 3) * .2, .18, .22, '#6a5a50', 'stone', 0, rnd(i, 4) * 3, 0); });
        meshOf(part, w => { w.box(0, .7, 0, 1.2, 1.2, 1.2, '#8a7a6a', 'crack', .2, .5, .1); w.box(.1, .85, 0, 1, 1, 1.35, '#7a6a5c', 'stone', -.3, 1.2, .2); w.box(-.05, 1.35, .05, .7, .45, .7, '#9a8a78', 'crack', .1, .9, -.2); });
      } else if (s.k === 'bell') {
        meshOf(g, w => { for (const x of [-.6, .6]) w.box(x, .9, 0, .18, 1.8, .18, '#7a4a2a', 'wood'); w.box(0, 1.85, 0, 1.5, .18, .22, '#7a4a2a', 'wood'); });
        part.position.y = 1.75; meshOf(part, w => { w.box(0, -.3, 0, .46, .4, .46, '#e8b83a', 'metal'); w.box(0, -.58, 0, .72, .2, .72, '#d8a828', 'metal'); w.box(0, -.75, 0, .14, .18, .14, '#7a5a18', 'metal'); });
      } else {
        meshOf(g, w => { w.box(0, .35, 0, .3, .7, .3, '#4a4458', 'metal'); w.box(0, .78, 0, .9, .2, .9, '#6a6478', 'metal'); w.box(0, .9, 0, .5, .06, .5, '#3a2a20'); });
        meshOf(lamp, w => { w.box(0, 1.15, 0, .42, .5, .42, '#ff8a2a', 'plain', 0, .4, 0); w.box(0, 1.45, 0, .24, .4, .24, '#ffd23a', 'plain', 0, 1.1, 0); }, kit.MATS.worldGlow);
      }
      if (s.k !== 'brazier' && s.k !== 'boulder') meshOf(lamp, w => w.box(0, s.k === 'plate' ? .142 : .3, s.k === 'plate' ? .5 : .33, .16, s.k === 'plate' ? .008 : .12, .12, '#8aff8a'), kit.MATS.worldGlow);
      e.view = { g, part, lamp, a: 0 };
    }
    if (lights.length) views.push({ orbs: swarm(lights.length, .3, .36, .3, '#fff2b0') });
  }

  function draw(dt, t, party) {
    for (const e of vols) {
      const v = e.v, q = e.view;
      if (!q) continue;
      if (v.k === 'water') { q.g.position.y = (e.y ?? v.levels[0]) + Math.sin(t * 1.6 + e.n) * .025; q.flecks.position.x = Math.sin(t * .5 + e.n) * .6; q.flecks.position.z = Math.cos(t * .4) * .5; }
      else if (v.k === 'wind' || v.k === 'grav') {
        const w = v.k === 'wind' ? windAt(v, t) : { x: 0, y: 2.2, z: 0 }, sp = Math.hypot(w.x, w.y, w.z) || 1, h = v.h ?? 4, k = (1 - e.k) * (w.soon && Math.floor(t * 10) % 2 ? .25 : 1);
        for (let i = 0; i < q.n; i++) {
          const f = (at, speed, size) => mod(at * size + speed * t, size) - size / 2;
          dummy.position.set(v.x + f(rnd(i, 1), w.x, v.w), v.y + f(rnd(i, 2), w.y, h) + h / 2, v.z + f(rnd(i, 3), w.z, v.d));
          dummy.scale.setScalar(k);
          if (v.k === 'wind') dummy.lookAt(dummy.position.x + w.x / sp, dummy.position.y + w.y / sp, dummy.position.z + w.z / sp); else dummy.rotation.set(t + i, i, 0);
          dummy.updateMatrix(); q.mesh.setMatrixAt(i, dummy.matrix);
        }
        q.mesh.instanceMatrix.needsUpdate = true;
      } else if (v.k === 'cold') {
        for (let i = 0; i < q.n; i++) {
          dummy.position.set(v.x + (mod(rnd(i, 1) * v.w + t * .7, v.w) - v.w / 2), v.y + (v.h ?? 4) - mod(rnd(i, 2) * (v.h ?? 4) + t * 1.1, v.h ?? 4), v.z + (rnd(i, 3) - .5) * v.d);
          dummy.scale.setScalar(1 - e.k); dummy.rotation.set(t, i, 0); dummy.updateMatrix(); q.mesh.setMatrixAt(i, dummy.matrix);
        }
        q.mesh.instanceMatrix.needsUpdate = true;
      } else if (v.k === 'watch') {
        q.open += ((e.watching ? 1 : e.soon ? .28 : .06) - q.open) * Math.min(1, dt * 9);
        for (const lid of q.lids) lid.scale.y = q.open;
        q.ring.visible = e.watching || (e.soon && Math.floor(t * 8) % 2 === 0);
      } else if (v.k === 'roller') q.balls.forEach((o, i) => { const b = e.balls[i]; o.b.visible = !!b; if (b) { o.b.position.set(b.x, b.y + v.r * .9, b.z); o.b.rotation.y = Math.atan2(b.dx, b.dz); o.turn.rotation.x = b.spin; } });
      else if (v.k === 'bumper') { e.pop = Math.max(0, (e.pop ?? 0) - dt * 4); const s = 1 + e.pop * .3; q.g.scale.set(s, 1 - e.pop * .25, s); }
      else if (v.k === 'strike') {
        const s = strikeAt(v, t);
        q.marks.forEach((m, i) => m.visible = e.live && i === s.i && s.warn > 0 && (s.warn > .5 || Math.floor(t * 10) % 2 === 0));
        const falling = e.live && s.warn > .7, resting = e.live && s.r < .45 && e.warned === s.beat - 1;
        q.drop.visible = falling || resting;
        if (q.drop.visible) { const sq = v.squares[resting && !falling ? ((s.i - 1) + v.squares.length) % v.squares.length : s.i]; q.drop.position.set(sq[0], sq[1] + (falling ? 14 * (1 - (s.warn - .7) / .3) : 0), sq[2]); }
      }
    }
    for (const e of sw) {
      const q = e.view, s = e.s, on = M.flag(s.flag);
      if (!q) continue;
      e.shake = Math.max(0, e.shake - dt * 2);
      q.a += ((on ? 1 : 0) - q.a) * Math.min(1, dt * 8);
      if (s.k === 'plate') q.part.position.y = e.down ? -.055 : 0;
      else if (s.k === 'lever') q.part.rotation.z = .7 - q.a * 1.4;
      else if (s.k === 'bell') q.part.rotation.z = Math.sin(t * 14) * e.shake * .6;
      else if (s.k === 'boulder') { q.part.visible = !on; q.part.position.x = Math.sin(t * 40) * e.shake * .08; }
      else if (s.k !== 'brazier') q.part.rotation.z = -q.a * 4.2;
      q.lamp.visible = on;
      if (s.k === 'brazier') q.lamp.scale.y = 1 + Math.sin(t * 11 + s.at[0]) * .12;
    }
    for (const q of views) if (q.orbs) {
      lights.forEach((l, i) => {
        const on = l.flag ? M.cond(l.flag) : l.lit !== false, p = holder[i] >= 0 ? party[holder[i]] : null;
        dummy.position.set(p ? p.x : l.at[0], p ? p.y + 1.9 : l.at[1], p ? p.z : l.at[2]);
        dummy.scale.setScalar(on || l.carry ? 1 : .4); dummy.rotation.set(0, t + i, 0); dummy.updateMatrix();
        q.orbs.setMatrixAt(i, dummy.matrix); q.orbs.setColorAt(i, color.set(on ? '#ffffff' : '#5a5070'));
      });
      q.orbs.instanceMatrix.needsUpdate = true; if (q.orbs.instanceColor) q.orbs.instanceColor.needsUpdate = true;
    }
  }

  build();
  return M;
}
