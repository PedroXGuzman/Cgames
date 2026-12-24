// One-off events: stealth and heists. The host moves each job on from where goblins stand, their swings, rolls
// and the clock; every device draws from the state numbers and judges its own goblin for its own bumps.
// Every stage climbs: galleries, roofs, stairs and bridges. A goblin only counts for things on its own level.
// State: [0] 0 waiting 1 running 2 done, [1] start time, [2] fails, [3] end time, then the event's own numbers.
export function createEventsB(ctx) {
  const { THREE, kit } = ctx;
  const TAU = Math.PI * 2, PI = Math.PI, hyp = Math.hypot;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
  const bits = m => { let n = 0; for (; m > 0; m >>>= 1) n += m & 1; return n; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const r2 = v => Math.round(v * 100) / 100;
  // goblins are named by a small number so the host can say who holds or who was seen
  const hashPeer = p => { let h = 2166136261; for (const c of String(p)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 999983 + 1; };
  const emit = (x, y, z, c, o) => ctx.emit?.(x, y, z, c, o);
  const tone = (...a) => ctx.tone?.(...a);
  const tune = (notes, wave = 'square', vol = .09, gap = .11, len = .18) => notes.forEach((f, i) => tone(f, f * 1.01, len, wave, vol, i * gap));
  const has = id => !!ctx.has?.(id);
  const level = (q, y, d = 1.5) => Math.abs((q.y ?? 0) - y) < d;
  // on a 0..1 there-and-back track with a wait at each end
  const shuttle = (t, period, hold, phase = 0) => {
    const go = Math.max(.1, (period - 2 * hold) / 2), q = (((t + phase) % period) + period) % period;
    return q < hold ? 0 : q < hold + go ? smooth((q - hold) / go) : q < 2 * hold + go ? 1 : 1 - smooth((q - 2 * hold - go) / go);
  };
  // is the straight line a-b cut by any of these circles {x,z,r} or boxes {x,z,w,d}?
  function hidden(ax, az, bx, bz, blockers) {
    const dx = bx - ax, dz = bz - az, len = hyp(dx, dz), n = Math.ceil(len / .3);
    for (let i = 1; i < n; i++) {
      const x = ax + dx * i / n, z = az + dz * i / n;
      for (const c of blockers) if (c.r ? hyp(x - c.x, z - c.z) < c.r : Math.abs(x - c.x) < c.w / 2 && Math.abs(z - c.z) < c.d / 2) return true;
    }
    return false;
  }

  /* ---------- meshes a mission owns ---------- */
  function stagehand() {
    const root = new THREE.Group(), own = [], geos = new Set();
    const group = (parent = root, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    function model(draw, { parent = root, at = [0, 0, 0], world = false, shadow = true } = {}) {
      const g = group(parent, ...at), b = kit.builder(2), l = kit.builder(2);
      draw(b, l);
      const m = b.mesh(g, world ? kit.MATS.world : kit.MATS.body); l.mesh(g, world ? kit.MATS.worldGlow : kit.MATS.glow);
      if (m) m.castShadow = shadow && m.geometry.boundingSphere.radius > 1;   // tiny props skip the shadow pass
      return g;
    }
    // many copies of one block model in two draw calls
    function crowd(draw, n, parent = root) {
      const b = kit.builder(2), tmp = new THREE.Group(); draw(b);
      const m = b.mesh(tmp, kit.MATS.body), inst = new THREE.InstancedMesh(m.geometry, kit.MATS.body, n);
      inst.frustumCulled = false; parent.add(inst);
      return inst;
    }
    const mat = (color, opacity = 1, add = true) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }); own.push(m); return m; };
    const mesh = (geo, m, parent = root) => { geos.add(geo); const q = new THREE.Mesh(geo, m); parent.add(q); return q; };
    const flatDisc = r => { const g = new THREE.CircleGeometry(r, 36); g.rotateX(-PI / 2); return g; };
    const flatRing = (a, b) => { const g = new THREE.RingGeometry(a, b, 40); g.rotateX(-PI / 2); return g; };
    // a lit patch on the floor with a bright rim
    function pool(r, color, fill = .26, parent = root) {
      const g = group(parent), m = mat(color, fill), e = mat(color, .85);
      mesh(flatDisc(r), m, g); mesh(flatRing(r - .14, r), e, g);
      g.userData = { m, e, color: (c, o) => { m.color.set(c); e.color.set(c); if (o !== undefined) m.opacity = o; } };
      return g;
    }
    // a wedge of sight on the floor, pointing +z at rotation 0
    function wedge(range, half, color, fill = .24, parent = root) {
      const g = group(parent), m = mat(color, fill), e = mat(color, .8);
      const geo = new THREE.CircleGeometry(range, 20, -PI / 2 - half, half * 2); geo.rotateX(-PI / 2); mesh(geo, m, g);
      const arc = new THREE.RingGeometry(range - .16, range, 20, 1, -PI / 2 - half, half * 2); arc.rotateX(-PI / 2); mesh(arc, e, g);
      for (const s of [-1, 1]) { const l = new THREE.PlaneGeometry(.09, range); l.rotateX(-PI / 2); l.translate(0, 0, range / 2); l.rotateY(s * half); mesh(l, e, g); }
      g.userData = { m, e, color: (c, o) => { m.color.set(c); e.color.set(c); if (o !== undefined) { m.opacity = o; e.opacity = Math.min(1, o * 3.2); } } };
      return g;
    }
    // a soft shaft of light from a lamp down to a spot
    function beam(r, color, opacity = .085) {
      const m = mat(color, opacity), geo = new THREE.CylinderGeometry(.3, r, 1, 18, 1, true);
      const q = mesh(geo, m), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
      q.userData = { m, aim(x, y, z, tx, ty, tz) { dir.set(x - tx, y - ty, z - tz); const len = dir.length(); q.scale.y = len; q.position.set((x + tx) / 2, (y + ty) / 2, (z + tz) / 2); q.quaternion.setFromUnitVectors(up, dir.normalize()); } };
      return q;
    }
    // many lamps in one draw call: draw them in order, one box each, then light the first n
    function meter(draw, o = {}) {
      const g = model((b, l) => draw(l), o), m = g.children[0];
      g.set = n => { g.visible = n > 0; m?.geometry.setDrawRange(0, n * 36); };
      g.set(0);
      return g;
    }
    // a ring that fills like a clock
    function dial(r0, r1, color, parent = root) {
      const geo = new THREE.RingGeometry(r0, r1, 32, 1, PI / 2, TAU); geo.rotateX(-PI / 2);
      const q = mesh(geo, mat(color, .95, false), parent);
      q.userData.set = f => { q.visible = f > .02; geo.setDrawRange(0, Math.round(clamp(f, 0, 1) * 32) * 6); };
      return q;
    }
    function dispose() {
      root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      geos.forEach(g => g.dispose()); own.forEach(m => m.dispose()); ctx.stage.remove(root);
    }
    return { root, group, model, crowd, mat, mesh, flatDisc, flatRing, pool, wedge, beam, meter, dial, dispose };
  }

  /* ---------- the parts every job shares ---------- */
  function job(def, K, spec) {
    const S = [0, 0, 0, 0, ...(spec.state ?? [])];
    const past = new Map(), marks = new Map();
    let born = 0, phase = 0, eased = false, party = 0, burst = 0, crew = [];
    function look() {
      const now = ctx.time();
      return ctx.party().map((q, k) => {
        let p = past.get(q.peer); if (!p) past.set(q.peer, p = []);
        p.push([now, q.x, q.z]); while (p.length > 2 && now - p[1][0] > .18) p.shift();
        const span = Math.max(.05, now - p[0][0]);
        let vx = (q.x - p[0][1]) / span, vz = (q.z - p[0][2]) / span;
        if (hyp(vx, vz) > 13) vx = vz = 0;                  // put somewhere else, not walking
        return { ...q, k, h: hashPeer(q.peer), vx, vz, sp: hyp(vx, vz) };
      });
    }
    const J = {
      S, K, ease: () => S[2] >= 5, running: () => S[0] === 1,
      // true once `bad` has lasted `grace` seconds; then a short truce
      caught(key, bad, dt, grace, truce = 2.2) {
        let w = marks.get(key); if (!w) marks.set(key, w = { t: 0, safe: 0 });
        if (w.safe > 0) { w.safe -= dt; w.t = 0; return false; }
        w.t = bad ? w.t + dt : Math.max(0, w.t - dt * 2);
        if (w.t > grace) { w.t = 0; w.safe = truce; return true; }
        return false;
      },
      heat(key) { return marks.get(key)?.t ?? 0; },
      truce(key, s) { let w = marks.get(key); if (!w) marks.set(key, w = { t: 0, safe: 0 }); w.safe = s; w.t = 0; },
      // send my own goblin back, with a bump that can never finish anyone off
      back(spot, msg, dmg = 4) {
        const me = crew[0], off = ((me.h % 5) - 2) * .55;
        emit(me.x, me.y + 1, me.z, ['#ff5a6a', '#fff2a8'], { n: 22, speed: 4, up: 4, life: .6, size: .16 });
        ctx.place(spot[0] + off, spot[1], spot[2], PI); ctx.hold(.8); ctx.flash?.('#ff3b4f'); ctx.callout?.(msg);
        tone(900, 220, .4, 'square', .1); ctx.shake?.(.3);
        if (dmg && !(ctx.me?.dead > 0)) ctx.strike?.(dmg, 0, 0, 0);
      },
      finish() { if (S[0] !== 1) return; S[0] = 2; S[3] = ctx.time(); },
      fail() { S[2] = Math.min(99, S[2] + 1); }
    };
    const M = {
      setup() {
        born = ctx.time(); ctx.stage.add(K.root);
        spec.setup?.(J);
        ctx.banner?.(def.name, def.hint, spec.color ?? '#ffd66a');
        ctx.say?.('Nib', spec.line, '#9affd8');
      },
      update(dt) {
        dt = Math.min(dt || 0, .1);                       // a stalled tab must not fling things through walls
        crew = look();
        const now = ctx.time(), host = ctx.isHost();
        if (host) {
          if (S[0] === 0 && now - born > 2.6) { S[0] = 1; S[1] = now; spec.begin?.(J, crew); }
          if (S[0] === 1) spec.host(dt, now - S[1], crew, J);
        }
        const tau = S[0] ? Math.max(0, now - S[1]) : 0;
        if (S[0] !== phase) {
          if (phase === 0 && S[0] === 1) { ctx.callout?.(spec.go ?? 'GO!'); tune([392, 523, 659]); }
          if (S[0] === 2) { spec.finish?.(J, crew); ctx.flash?.('#fff2c8'); ctx.shake?.(.45); tune([523, 659, 784, 1046, 784, 1046, 1318], 'square', .1, .13, .24); party = 0; }
          phase = S[0];
        }
        if (!eased && S[2] >= 5 && S[0] === 1) { eased = true; ctx.toast?.(spec.easeLine); ctx.callout?.('IT GETS EASIER'); tune([523, 440, 392], 'triangle', .1); }
        spec.step(dt, tau, crew, J);
        if (S[0] === 2) {
          party += dt; burst -= dt;
          if (party < spec.finale && burst <= 0) {
            burst = .28;
            const [x, y, z] = spec.where(J), a = Math.random() * TAU, r = 1 + Math.random() * 5;
            emit(x + Math.cos(a) * r, y + 3 + Math.random() * 2, z + Math.sin(a) * r, ['#ffd23d', '#ff5ab0', '#5ad8ff', '#8aff7a', '#ffffff'], { n: 26, speed: 4.5, up: 3, g: 5, life: 1.4, size: .17 });
            ctx.ring?.(x + Math.cos(a) * r, y + .05, z + Math.sin(a) * r, spec.color ?? '#ffd66a', 2.2, .6);
          }
        }
      },
      state: () => S.map(r2),
      apply(a) { for (let i = 0; i < S.length && i < a.length; i++) if (Number.isFinite(a[i])) S[i] = a[i]; },
      done: () => S[0] === 2 && ctx.time() - S[3] >= spec.finale,
      setback: spec.setback ? () => S[0] === 1 && spec.setback(J) !== false : undefined,      // the team loses ground
      hud: () => S[0] === 0 ? def.hint : S[0] === 2 ? spec.won : spec.hud(J),
      target: () => S[0] === 2 ? null : spec.target(J),
      camera: () => spec.camera(J),
      dispose() { ctx.hideMe?.(false); ctx.pin?.(null); spec.dispose?.(J); K.dispose(); },
      peek: () => ({ S, crew, ...spec.peek?.(J) })
    };
    return M;
  }

  /* ---------- scenery shared by the stages ---------- */
  // a row of house fronts just outside the floor, windows facing in
  function facade(a, x, z0, z1, top, bottom, bricks, trim, lamp = '#ffcf6a') {
    const s = Math.sign(x);
    for (let z = z0, i = 0; z < z1 - .5; z += 5, i++) {
      const w = Math.min(5, z1 - z), mid = z + w / 2, h = top + [0, 1.3, .5, 1.8][(i + (s > 0 ? 1 : 0)) % 4], c = bricks[i % bricks.length];
      a.box(x + s * 1.1, (h + bottom) / 2, mid, 2.2, h - bottom, w - .04, c, 'brick');
      a.box(x + s * .95, h + .16, mid, 2.7, .32, w + .08, trim, 'stone');
      a.box(x + s * 1.3, h + .65, mid, 1.6, .7, w - .3, '#2a2a44', 'roof');
      a.box(x + s * 1.5, h + 1.2, mid + 1, .5, .8, .5, c, 'brick');
      a.box(x - s * .05, .3, mid, .25, .6, w, trim, 'stone');
      for (const dz of [-1.25, 1.25]) for (let y = 1.9; y < h - 1; y += 2.3) {
        const lit = a.R() < .3;
        a.box(x - s * .04, y, mid + dz, .14, 1.5, 1.2, '#1a1828', 'plain');
        if (lit) a.glow(x - s * .13, y, mid + dz, .05, 1.2, .9, lamp); else a.box(x - s * .13, y, mid + dz, .05, 1.2, .9, '#3a4a78', 'plain');
        a.box(x - s * .18, y, mid + dz, .06, 1.2, .1, trim, 'wood');
        a.box(x - s * .18, y + .1, mid + dz, .06, .1, .9, trim, 'wood');
        a.box(x - s * .24, y - .84, mid + dz, .4, .16, 1.4, trim, 'stone');
      }
    }
  }
  const lampPost = (a, x, z, h = 4, color = '#ffd27a') => {
    a.box(x, h / 2 - .4, z, .24, h + .8, .24, '#2c2a38', 'metal');
    a.box(x, h + .12, z, .7, .12, .7, '#2c2a38', 'metal');
    a.glow(x, h + .42, z, .42, .48, .42, color);
    a.box(x, h + .74, z, .6, .14, .6, '#2c2a38', 'metal');
  };
  // a thin painted mark lying on the floor
  const inlay = (a, x, z, w, d, color, y = .012, kind = 'plain') => a.box(x, y, z, w, .02, d, color, kind);

  const defs = {};

  /* =================================================== 1. lights_out ================================================= */
  // The customs quarter at midnight: a yard, two warehouse roofs, a crane gantry and the signal tower. Each fuse
  // kills the searchlights of its own district for good, so a cleared place stays quiet.
  const LO_CP = [[0, 0, 24], [-9, 5, 1], [12, 9, -23.5]];
  const LO_SAFE = [[0, 0, 24, 3], [-9, 5, .8, 2.2], [5, 5, .8, 2.2], [12, 9, -23.6, 1.9], [-7.5, 9, -24, 3], [4, 9, -27.4, 1.6]];   // x y z r
  const LO_FUSES = [[6.4, 0, 14], [-11.4, 5, -12], [14.4, 5, -.4]];
  const LO_LEVER = [-9, 9, -24];
  const LO_POOLS = [                                        // [district, x(t), z(t), floor, lamp x, lamp z]
    [0, t => -2 + 6.6 * Math.sin(t * .72), () => 17, 0, -13.4, 17],
    [0, t => -2 - 6.6 * Math.sin(t * .8 + 1), () => 21, 0, 9.4, 21],
    [1, t => -6 + 3.6 * Math.sin(t * .7), t => -2.6 + 2.8 * Math.cos(t * .7), 5, -14.4, -1],
    [1, t => -6 + 4.6 * Math.sin(2 - t * .8), () => -9.6, 5, -14.4, -12],
    [2, t => 9.6 + 4.2 * Math.sin(t * .6), t => -6 + 4 * Math.sin(t * 1.2), 5, 17.4, -6],
    [2, t => 9.6 + 4.2 * Math.sin(t * .85 + 2), () => -11.4, 5, 17.4, -12],
    [3, t => 2.5 + 5.4 * Math.sin(t * .5), () => -23.6, 9, 2, -31]
  ];
  const LO_CARTS = [                                        // [x0, z0, x1, z1, period, phase, floor]
    [-8, 19, 5.5, 19, 13, 0, 0], [-10.8, -5.8, -1, -5.8, 12, 4, 5], [5, -8.4, 14, -8.4, 13, 7, 5]
  ];
  defs.lights_out = {
    name: 'Lights Out', hint: 'Climb the roofs. Swing at each fuse to kill its lights.', items: ['moth_cloak'], seconds: 110,
    stage(params, R) {
      return {
        name: 'The Customs Quarter', line: 'Every lamp in town is looking for a goblin.',
        theme: { sky: ['#0b1030', '#3a3a72'], fog: [34, 100], sun: '#cfd8ff', light: [.45, .5, .78], air: ['#8a9ad8'], abyss: { type: 'water', colors: ['#121a38', '#22305c', '#7a90d8'] } },
        floorY: -7, start: [0, 0, 24], exit: [LO_LEVER[0], LO_LEVER[1], LO_LEVER[2]], checkpoints: LO_CP,
        palette: { top: '#565c7c', side: '#40445e', under: '#282c42', trim: '#8a90b0', pattern: 'stone' },
        skins: { roof: { top: '#7a4a5c', side: '#4a3a5e', under: '#2a2440', trim: '#c09070', pattern: 'brick' }, iron: { top: '#6a6a78', side: '#4a4654', under: '#2c2a38', trim: '#d8a850', pattern: 'metal' } },
        pieces: [
          { k: 'deck', x: -2, y: 0, z: 19, w: 20, d: 14, thick: 1.2, hold: 'none' },                       // the yard
          { k: 'ramp', a: [-9, 0, 12], b: [-9, 5, 2], w: 4, skin: 'roof', look: 'stairs', hold: 'pillar' },
          { k: 'ramp', a: [5, 0, 12], b: [5, 5, 2], w: 4, skin: 'iron', look: 'plank', hold: 'pillar' },
          { k: 'block', x: -6, z: -6, w: 14, d: 16, y0: -7, y1: 5, top: true, skin: 'roof' },                // two warehouses
          { k: 'block', x: 9.5, z: -6, w: 13, d: 16, y0: -7, y1: 5, top: true, skin: 'roof' },
          { k: 'ramp', a: [1, 5, -8], b: [3, 5, -8], w: 4, skin: 'iron', look: 'plank' },
          { k: 'ramp', a: [12, 5, -14], b: [12, 9, -22], w: 4, skin: 'iron', look: 'stairs', hold: 'pillar' },
          { k: 'deck', x: 6, y: 9, z: -24, w: 20, d: 4, skin: 'iron', hold: 'pillar' },                      // the gantry
          { k: 'disc', x: -7.5, y: 9, z: -24, r: 4.8, skin: 'iron', hold: 'pillar', thick: 1 },              // the signal tower
          { k: 'deck', x: 4, y: 9, z: -27.2, w: 3.6, d: 2.8, skin: 'iron', hold: 'chain' }                   // the crane driver's cab
        ],
        marks: { lever: LO_LEVER },
        art(a) {
          facade(a, -15.6, -14, 27, 5.6, -7, ['#4a3a5e', '#53405a', '#3e3a62'], '#7a7698');
          facade(a, 18.6, -14, 27, 6.6, -7, ['#3e4266', '#4e3c56', '#463a60'], '#7a7698');
          a.box(-2, -3, 26.6, 20.4, 6.4, 1, '#3a3852', 'brick'); a.box(-2, .35, 26.6, 20.6, .35, 1.3, '#7a7698', 'stone');
          // warehouse faces: hoist doors and lit windows toward the yard
          for (const x of [-12, -4.6, -1.4, 1.8, 9.4, 14]) { if (x > -2 && x < 3) continue; a.box(x, 2.4, 2.06, 1.6, 2.2, .14, '#2a1828', 'wood'); a.glow(x, 2.5, 2.16, 1.1, 1.5, .04, x % 3 ? '#ffcf6a' : '#3a4a78'); a.box(x, 3.8, 2.4, 1.9, .2, .8, '#c09070', 'wood'); }
          for (const [x, , , lx, lz] of [[0, 0, 0, -13.4, 17], [0, 0, 0, 9.4, 21], [0, 0, 0, -14.4, -1], [0, 0, 0, -14.4, -12], [0, 0, 0, 17.4, -6], [0, 0, 0, 17.4, -12], [0, 0, 0, 2, -31]]) {
            const h = lz < -28 ? 16 : lz < 2 ? 12 : 7;
            a.box(lx, h / 2 - 3.5, lz, .5, h + 7, .5, '#2c2a38', 'metal'); a.box(lx, h - .3, lz, 1.5, .22, 1.5, '#4a4660', 'wood');
            a.box(lx, h + .4, lz, 1, 1, 1, '#4a4660', 'metal'); a.box(lx, h + 1.02, lz, 1.2, .24, 1.2, '#6a6488', 'metal');
          }
          for (const [x, y, z, r] of LO_SAFE) { inlay(a, x, z, r * 1.5, r * 1.1, '#2f6a5a', y + .012, 'cloth'); for (const e of [-1, 1]) inlay(a, x, z + e * r * .62, r * 1.7, .18, '#9affd8', y + .016); }
          for (const [x0, z0, x1, z1, , , y] of LO_CARTS) for (const e of [-.55, .55]) inlay(a, (x0 + x1) / 2, z0 + e, Math.abs(x1 - x0) + 1.6, .09, '#262838', y + .014);
          // roof furniture kept to the rims: chimneys, vents, a water butt
          for (const [x, z] of [[-12.6, 1.4], [-12.6, -13.6], [.4, -13.6], [3.6, -13.6], [15.6, 1.4]]) { a.box(x, 5.9, z, .8, 1.8, .8, '#7a4038', 'brick'); a.box(x, 6.95, z, 1, .3, 1, '#c09070', 'stone'); a.smoke(x, 7.3, z, ['#8a8aa8', '#a8a8c0'], 2); }
          // fuse posts and cables
          for (const [x, y, z] of LO_FUSES) { const s = x > 0 ? 1 : -1; a.box(x + s * 1.35, y + .9, z, .4, 1.8, .9, '#3a3848', 'metal'); inlay(a, x, z, 1.7, 1.7, '#c8a030', y + .018, 'metal'); inlay(a, x, z, 1.35, 1.35, '#2a2a3c', y + .022); }
          // the crane over the gantry, and the harbour beyond
          a.box(17, 6, -24, .8, 26, .8, '#c8a030', 'metal'); a.box(5, 18.6, -24, 24, .5, .6, '#c8a030', 'metal'); a.box(-4, 15.6, -24, .1, 5.6, .1, '#8a90a0', 'metal'); a.box(-4, 12.6, -24, 1, .5, .5, '#5a606c', 'metal');
          a.far(-22, 30, -90, 7, 7, 1, '#f4f0d0'); a.far(-22, 30, -89.6, 8.4, 5, .5, '#f4f0d0'); a.far(-22, 30, -89.6, 5, 8.4, .5, '#f4f0d0');
          a.sparkle(0, 6, -6, 12, ['#8a9ad8', '#c8d0ff'], 2, -.15);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), cloak = has('moth_cloak');
      const carts = LO_CARTS.map(c => ({ c, x: c[0], z: c[1], y: c[6], g: null }));
      const pools = LO_POOLS.map(([d, fx, fz, y, lx, lz]) => ({ d, fx, fz, y, lx, lz, ly: y === 0 ? 8 : lz < -28 ? 17 : 13, x: fx(0), z: fz(0), r: 2.2, red: 0 }));
      let lever, wings = [], peeks = [], fuses = [], fuseSeen = 0, inCart = false, won = 0;
      const radius = J => J.ease() ? 1.7 : 2.2;
      const cartAt = (x, z, y) => carts.find(c => Math.abs(x - c.x) < 1.15 && Math.abs(z - c.z) < 1.0 && Math.abs(y - c.y) < 1);
      const cranks = (S, i) => Math.floor(S[5] / 4 ** i) % 4;        // each fuse takes three heaves
      const pulled = S => [0, 1, 2].filter(i => cranks(S, i) >= 3);
      const out = (J, d) => d < 3 && cranks(J.S, d) >= 3;           // this district's fuse is out
      const seenBy = (q, J, still) => {
        if (cartAt(q.x, q.z, q.y) || (cloak && still)) return null;
        if (LO_SAFE.some(([x, y, z, r]) => hyp(q.x - x, q.z - z) < r && level(q, y, 1))) return null;
        return pools.find(p => !out(J, p.d) && level(q, p.y, 1.2) && hyp(q.x - p.x, q.z - p.z) < p.r - .2);
      };
      return job(defs.lights_out, K, {
        state: [0, 0],                                     // [4] furthest safe mat reached [5] heaves on each fuse (base 4)
        line: 'Three swings pull a fuse, and that district goes dark. Laundry carts hide you!',
        go: 'SNEAK AND CLIMB', easeLine: 'The lamp-keepers are getting sleepy: smaller, slower lights.', won: 'Lights out!',
        finale: 4.5, color: '#ffe27a',
        setup(J) {
          for (const c of carts) c.g = K.model((b, l) => {
            for (const sx of [-1, 1]) for (const sz of [-.62, .62]) { b.box(sx * .82, .2, sz, .2, .4, .4, '#22202c', 'metal'); b.box(sx * .94, .2, sz, .06, .16, .16, '#c8c0a0', 'metal'); }
            b.box(0, .42, 0, 2, .14, 1.5, '#5a3c28', 'wood');
            for (const sz of [-.76, .76]) { b.box(0, .85, sz, 2.1, .8, .12, '#a8743c', 'wood'); b.box(0, 1.28, sz, 2.22, .12, .2, '#e0b060', 'wood'); for (const sx of [-.95, 0, .95]) b.box(sx, .85, sz * 1.04, .12, .82, .1, '#6a4424', 'wood'); }
            for (const sx of [-1.02, 1.02]) { b.box(sx, .85, 0, .12, .8, 1.5, '#986830', 'wood'); b.box(sx, 1.28, 0, .2, .12, 1.64, '#e0b060', 'wood'); }
            b.box(0, 1.2, 0, 1.9, .4, 1.36, '#e8e4f4', 'cloth');
            b.box(-.45, 1.46, .2, .9, .34, .8, '#d86a80', 'cloth', .12, .4, .1); b.box(.45, 1.5, -.18, .95, .36, .86, '#f4f2ff', 'cloth', -.1, -.3, -.14);
            b.box(.3, 1.44, .34, .7, .26, .6, '#68b0c8', 'cloth', .1, -.5, .12); b.box(-.3, 1.6, -.3, .6, .24, .5, '#f0d478', 'cloth', 0, .7, .1);
            l.box(1.1, .98, -.4, .08, .16, .16, '#ffd66a');
          });
          for (let i = 0; i < 4; i++) peeks.push(K.model((b, l) => {
            for (const s of [-1, 1]) { b.box(s * .38, -.04, 0, .34, .14, .12, '#5ac84a', 'plain', 0, 0, s * -.35); l.box(s * .13, 0, .08, .15, .15, .08, '#ffffff'); l.box(s * .13, -.01, .13, .07, .08, .04, '#202030'); }
            b.box(0, -.12, -.06, .5, .16, .3, '#5ac84a');
          }));
          for (const p of pools) { p.pool = K.pool(2.2, '#ffc62a', .26); p.beam = K.beam(2.2, '#ffd85a', .045); p.lamp = K.model((b, l) => l.box(0, 0, 0, .8, .7, .8, '#fff6c8'), { at: [p.lx, p.ly - .6, p.lz] }); }
          fuses = LO_FUSES.map(([x, y, z]) => {
            const s = x > 0 ? 1 : -1, g = K.group(K.root, x + s * .95, y, z);
            K.model((b, l) => { b.box(0, 1.25, 0, .3, 1.1, 1, '#8a7048', 'metal'); b.box(-s * .17, 1.25, 0, .06, .9, .8, '#2a2a3c', 'metal'); l.box(-s * .2, 1.6, 0, .04, .16, .5, '#ffd23d'); }, { parent: g });
            g.arm = K.group(g, -s * .24, 1.15, 0);
            K.model((b, l) => { b.box(-s * .1, .26, 0, .12, .6, .12, '#c8c8d8', 'metal'); l.box(-s * .1, .62, 0, .28, .24, .4, '#ff4a4a'); }, { parent: g.arm });
            g.off = K.model((b, l) => l.box(0, 2.15, 0, .36, .36, .36, '#ff4a4a'), { parent: g });
            g.on = K.model((b, l) => l.box(0, 2.15, 0, .4, .4, .4, '#8affb0'), { parent: g });
            g.ring = K.mesh(K.flatRing(.95, 1.15), K.mat('#ffd23d', .7)); g.ring.position.set(x, y + .05, z);
            return g;
          });
          lever = K.model((b, l) => {
            b.box(0, .2, 0, 1.9, .4, 1.5, '#5a4a3a', 'metal'); b.box(0, .5, 0, 1.3, .2, 1, '#8a7048', 'metal');
            for (const s of [-1, 1]) l.box(s * .75, .46, .5, .2, .14, .2, '#ff5a4a');
          }, { at: LO_LEVER });
          lever.stick = K.group(lever, 0, .6, 0);
          K.model((b, l) => { b.box(0, .6, 0, .16, 1.2, .16, '#c8c8d8', 'metal'); l.box(0, 1.3, 0, .46, .46, .46, '#ff4a4a'); }, { parent: lever.stick });
          lever.stick.rotation.x = .55;
          if (cloak) for (let i = 0; i < 4; i++) wings.push(K.model((b, l) => { for (const s of [-1, 1]) { l.box(s * .6, 1.05, -.1, .5, .44, .06, '#b8a0ff', 'plain', 0, s * .5, s * .35); l.box(s * .52, .68, -.1, .34, .3, .06, '#8a78d8', 'plain', 0, s * .5, -s * .35); } }));
        },
        host(dt, tau, crew, J) {
          const S = J.S;
          const pull = (x, y, z, r) => LO_FUSES.forEach(([fx, fy, fz], i) => { if (cranks(S, i) < 3 && hyp(x - fx, z - fz) < r && Math.abs(y - fy) < 1) S[5] += 4 ** i; });
          for (const q of crew) {
            if (!q.alive) continue;
            const reach = q.y > 8.5 ? 2 : q.y > 4.5 ? 1 : 0;
            if (reach > S[4] && hyp(q.x - LO_CP[reach][0], q.z - LO_CP[reach][2]) < 14) S[4] = reach;
            if (J.caught('h' + q.h, !!seenBy(q, J, q.sp < .5), dt, .28)) J.fail();
            if (pulled(S).length === 3 && hyp(q.x - LO_LEVER[0], q.z - LO_LEVER[2]) < 1.7 && level(q, 9, 1)) J.finish();
          }
          for (const s of ctx.swings()) {
            pull(s.x, s.y, s.z, 2);
            if (pulled(S).length === 3 && hyp(s.x - LO_LEVER[0], s.z - LO_LEVER[2]) < 2.6 && level(s, 9, 1)) J.finish();
          }
        },
        step(dt, tau, crew, J) {
          const me = crew[0], r = radius(J), S = J.S;
          for (const c of carts) {
            const [x0, z0, x1, z1, per, ph] = c.c, u = shuttle(tau, per * (J.ease() ? 1.2 : 1), 1.5, ph);
            const x = lerp(x0, x1, u), z = lerp(z0, z1, u), moving = hyp(x - c.x, z - c.z) > .002;
            c.x = x; c.z = z; c.g.position.set(x, c.y + (moving ? Math.abs(Math.sin(tau * 14 + ph)) * .035 : 0), z);
          }
          const clock = J.ease() ? tau * .7 : tau;
          for (const p of pools) {
            p.x = p.fx(clock); p.z = p.fz(clock); p.r = r; p.red = Math.max(0, p.red - dt);
            const dead = !!out(J, p.d), up = S[0] === 2 ? smooth((ctx.time() - S[3]) / 1.6) : 0;
            const tx = lerp(p.x, p.lx, up), tz = lerp(p.z, p.lz - 14, up), ty = lerp(p.y + .03, p.y + 30, up);
            p.pool.visible = !dead && up < .1; p.pool.position.set(p.x, p.y + .045, p.z); p.pool.scale.setScalar(r / 2.2);
            p.pool.userData.color(p.red > 0 ? '#ff3a3a' : '#ffc62a', p.red > 0 ? .5 : .26);
            p.beam.userData.m.color.set(p.red > 0 ? '#ff4a4a' : '#ffd85a'); p.beam.scale.x = p.beam.scale.z = r / 2.2;
            p.beam.userData.aim(p.lx, p.ly - .7, p.lz, tx, ty, tz);
            p.beam.visible = !dead && (S[0] !== 2 || ctx.time() - S[3] < 3); p.lamp.visible = !dead;
          }
          let n = 0;
          for (const q of crew) {
            const c = q.alive && cartAt(q.x, q.z, q.y);
            if (c && n < peeks.length) {
              const g = peeks[n++];
              g.visible = true; g.position.set(clamp(q.x, c.x - .5, c.x + .5), c.y + 1.92 + Math.sin(tau * 6 + q.k) * .03, c.z + .25);
              g.rotation.y = Math.sin(tau * 1.7 + q.k * 2) * .6;
            }
          }
          for (; n < peeks.length; n++) peeks[n].visible = false;
          const mine = !!cartAt(me.x, me.z, me.y);
          if (mine !== inCart) { inCart = mine; ctx.hideMe(mine); tone(mine ? 300 : 200, mine ? 160 : 320, .18, 'triangle', .1); if (mine) { ctx.floatText?.(me.x, me.y + 2.6, me.z, 'hidden', '#9affd8'); emit(me.x, me.y + 1.6, me.z, ['#f4f2ff', '#d86a80'], { n: 10, speed: 2, up: 2, life: .5, size: .14 }); } }
          fuses.forEach((f, i) => {
            const on = cranks(S, i) >= 3;
            f.arm.rotation.z = lerp(f.arm.rotation.z, cranks(S, i) * (LO_FUSES[i][0] > 0 ? .63 : -.63), Math.min(1, dt * 12));
            f.on.visible = !!on; f.off.visible = !on && Math.sin(tau * 5 + i) > -.3; f.ring.visible = !on && S[0] !== 2; f.ring.scale.setScalar(1 + Math.sin(tau * 6) * .06);
          });
          if (S[5] !== fuseSeen) {
            const i = [0, 1, 2].find(i => cranks(S, i) !== Math.floor(fuseSeen / 4 ** i) % 4); fuseSeen = S[5];
            if (i !== undefined) {
              const [x, y, z] = LO_FUSES[i];
              emit(x, y + 1.6, z, ['#fff2a8', '#8affb0', '#ffffff'], { n: 12, speed: 4, up: 3, g: 9, life: .6, size: .11 }); tone(200 + cranks(S, i) * 180, 260 + cranks(S, i) * 220, .2, 'square', .1);
              if (cranks(S, i) >= 3) { tune([300, 600, 900], 'square', .12, .07); ctx.callout?.(pulled(S).length === 3 ? 'THE TOWER LEVER HAS POWER!' : ['THE YARD IS DARK!', 'THE WEST ROOF IS DARK!', 'THE EAST ROOF IS DARK!'][i]); }
            }
          }
          lever.stick.visible = true; lever.scale.setScalar(pulled(S).length === 3 ? 1.15 + Math.sin(tau * 6) * .03 : 1);
          wings.forEach((w, i) => { const q = crew[i]; w.visible = !!q && q.alive && q.sp < .5 && !cartAt(q.x, q.z, q.y) && S[0] === 1; if (w.visible) { w.position.set(q.x, q.y, q.z); w.scale.x = 1 + Math.sin(tau * 9 + i) * .14; } });
          if (S[0] === 1 && me.alive) {
            const p = seenBy(me, J, me.sp < .5);
            if (p) p.red = .25;
            if (J.caught('me', !!p, dt, .28)) { if (p) p.red = 1.2; J.back(LO_CP[S[4]], 'SPOTTED!'); tune([880, 660, 880, 660], 'square', .08, .09, .08); }
          }
          if (S[0] === 2) {
            lever.stick.rotation.x = lerp(.55, -.55, smooth((ctx.time() - S[3]) / .25));
            won += dt;
            if (won < 2.2 && Math.random() < dt * 14) { const p = pools[Math.random() * pools.length | 0]; emit(p.lx, p.ly, p.lz, ['#fff6c8', '#ffb02e'], { n: 14, speed: 4, up: 2, g: 9, life: .9, size: .12 }); tone(1400, 200, .1, 'square', .05); }
          }
          if (Math.random() < dt * 5) emit(me.x + (Math.random() - .5) * 10, me.y + .2, me.z + (Math.random() - .5) * 10, ['#9aaae8', '#c8d0ff'], { n: 1, speed: .2, up: .2, g: 0, life: 1.6, size: .06 });
        },
        where: () => [LO_LEVER[0], LO_LEVER[1] + 1, LO_LEVER[2]],
        hud: J => pulled(J.S).length === 3 ? 'Climb the gantry to the tower lever!' : `Fuses ${pulled(J.S).length} of 3 - swing at a fuse, stay out of the light`,
        target: J => { const i = [0, 1, 2].find(i => cranks(J.S, i) < 3); const [x, y, z] = i === undefined ? LO_LEVER : LO_FUSES[i]; return { x, y, z }; },
        camera: J => J.S[0] === 2 ? { dist: 22, pitch: .55, yaw: 0, focus: { x: -4, y: 9, z: -20 } } : { dist: 12, pitch: .96, yaw: 0 },
        peek: J => ({ pools, carts, cartAt, out: d => out(J, d), seenBy: q => seenBy(q, J, false), done: i => cranks(J.S, i) >= 3, FUSES: LO_FUSES, LEVER: LO_LEVER })
      });
    }
  };

  /* =================================================== 2. spy_gala =================================================== */
  // A masked ball on three terraces: each floor of dancers turns against the next, joined by short stairs that
  // are never opposite each other, so the only way between stairs is to dance round. Up top, the private balcony.
  const RINGS = [{ a: 0, b: 3.5, mid: 2.3, y: 3, n: 4, dir: 1 }, { a: 6.5, b: 9.5, mid: 8, y: 1.5, n: 10, dir: -1 }, { a: 12.5, b: 16, mid: 14.2, y: 0, n: 18, dir: 1 }];
  const ringAt = r => RINGS.findIndex(q => r >= q.a && r <= q.b);
  const GALA_STAIRS = [[2, 1, 0], [2, 1, 2.5], [1, 0, PI], [1, 0, -1.2]];   // from floor, to floor, bearing
  const GALA_UP = [0, 5, -30];
  defs.spy_gala = {
    name: 'The Masked Ball', hint: 'Dance WITH the arrows. Climb the terraces for the keys.', items: ['borrowed_face', 'moth_cloak'], seconds: 110,
    stage(params, R) {
      return {
        name: 'The Magistrate\'s Ballroom', line: 'Everyone here is wearing someone else\'s face.',
        theme: { sky: ['#1a0c2c', '#5a2a58'], fog: [32, 90], sun: '#ffd8a0', light: [.72, .55, .62], air: ['#ffd8a0'], abyss: { type: 'dark', colors: ['#0c0616', '#1c0e28', '#ffd27a'] } },
        floorY: -8, start: [0, 0, 18.5], exit: GALA_UP, checkpoints: [[0, 0, 18.5]],
        palette: { top: '#8a5468', side: '#5a3450', under: '#341c34', trim: '#e8c478', pattern: 'stone' },
        skins: { wood: { top: '#9a6a48', side: '#6a4030', under: '#40241c', trim: '#e8c478', pattern: 'wood' }, mid: { top: '#4a5a8a', side: '#303a60', under: '#1c2040', trim: '#e8c478', pattern: 'stone' }, dais: { top: '#8a3a4a', side: '#5a2030', under: '#341018', trim: '#ffd66a', pattern: 'cloth' } },
        pieces: [
          { k: 'disc', x: 0, y: 0, z: 0, r0: 12.5, r: 16, thick: 1, hold: 'none' },
          { k: 'disc', x: 0, y: 1.5, z: 0, r0: 6.5, r: 9.5, thick: 1, skin: 'mid', hold: 'none' },
          { k: 'disc', x: 0, y: 3, z: 0, r: 3.5, thick: 1, skin: 'dais', hold: 'none' },
          ...GALA_STAIRS.map(([from, to, t]) => {
            const s = Math.sin(t), c = Math.cos(t), out = RINGS[from].a + .4, inn = RINGS[to].b - .4;
            return { k: 'ramp', a: [s * out, RINGS[from].y, c * out], b: [s * inn, RINGS[to].y, c * inn], w: 3, flatA: .4, flatB: .4, skin: 'wood', look: 'stairs' };
          }),
          { k: 'deck', x: 0, y: 0, z: 18.2, w: 7, d: 5, skin: 'wood', hold: 'none' },
          { k: 'ramp', a: [0, 0, -15.5], b: [0, 5, -26.5], w: 4, flatA: .5, skin: 'wood', look: 'stairs', hold: 'pillar' },
          { k: 'deck', x: 0, y: 5, z: -29.5, w: 12, d: 6, skin: 'dais', hold: 'pillar' }
        ],
        marks: { door: GALA_UP },
        art(a) {
          // the drums each terrace stands on, with the dark wells between them
          for (const [r, y, c] of [[3.3, 3, '#6a2438'], [6.7, 1.5, '#303a60'], [9.3, 1.5, '#303a60'], [12.7, 0, '#4a2848'], [15.8, 0, '#40223e']]) {
            const n = Math.round(r * 3);
            for (let i = 0; i < n; i++) { const t = (i + .5) / n * TAU; a.box(Math.sin(t) * r, y - 4.5, Math.cos(t) * r, r * TAU / n * 1.06, 7, .4, c, 'brick', 0, t, 0); if (i % 3 === 0) a.glow(Math.sin(t) * (r + (r > 9 && r < 10 || r < 4 ? .22 : -.22)), y - 2.4, Math.cos(t) * (r + (r > 9 && r < 10 || r < 4 ? .22 : -.22)), .3, .5, .3, '#ffd27a'); }
          }
          // inlaid rims at the edge of every floor
          for (const q of RINGS) for (const r of [q.a + .12, q.b - .12]) { if (r < .5) continue; const n = Math.round(r * 6); for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(Math.sin(t) * r, q.y + .012, Math.cos(t) * r, .8, .02, .12, '#e8c478', 'metal', 0, t, 0); } }
          for (let i = 0; i < 8; i++) a.box(Math.sin(i * PI / 4) * .7, 3.016 + i * .0015, Math.cos(i * PI / 4) * .7, .26, .02, i % 2 ? 1.1 : 1.8, i % 2 ? '#c8a050' : '#f4dc9a', 'metal', 0, i * PI / 4, 0);
          // tall windows, curtains and gilt columns round the far side of the room
          for (let i = 0; i < 18; i++) {
            const t = (i + .5) / 18 * TAU, s = Math.sin(t), c = Math.cos(t), R0 = 22;
            if (c > .2 || c < -.93) continue;
            a.box(s * R0, 2, c * R0, 1, 20, 1, '#d8b878', 'stone', 0, t, 0); a.box(s * R0, 12.3, c * R0, 1.5, .6, 1.5, '#e8c478', 'metal', 0, t, 0);
            a.box(s * (R0 + .8), 1, c * (R0 + .8), 6.4, 18, .5, '#3c1c3c', 'brick', 0, t, 0);
            a.glow(s * (R0 + .4), 6, c * (R0 + .4), 2.2, 5.4, .1, '#34407a', 0, t, 0); a.glow(s * (R0 + .35), 7.8, c * (R0 + .35), .9, .9, .1, '#f4f0d0', 0, t, 0);
            for (const o of [-1.9, 1.9]) a.box(s * R0 + c * o, 6, c * R0 - s * o, 1.1, 6.4, .5, '#a82844', 'cloth', 0, t, 0);
          }
          // chandeliers over the wells
          for (const t of [PI * .28, PI * .72, PI * 1.28, PI * 1.72]) {
            const x = Math.sin(t) * 11, z = Math.cos(t) * 11;
            a.box(x, 12, z, .08, 9, .08, '#c8a050', 'metal'); a.box(x, 7.4, z, 2.4, .18, .18, '#c8a050', 'metal'); a.box(x, 7.4, z, .18, .18, 2.4, '#c8a050', 'metal');
            for (const [ox, oz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [0, 0]]) { a.box(x + ox, 7.6, z + oz, .14, .4, .14, '#f4ecd8'); a.glow(x + ox, 7.95, z + oz, .18, .3, .18, '#ffcf6a'); a.glow(x + ox * .8, 7.05, z + oz * .8, .1, .36, .1, '#c8e8ff'); }
          }
          inlay(a, 0, 18.4, 2.6, 4.4, '#a82844', .014, 'cloth');
          // the balcony door frame (the leaves are the mission's)
          for (const s of [-1, 1]) { a.box(s * 3.9, 6.8, -32.9, 1.2, 9, 1.4, '#d8b878', 'stone'); a.box(s * 3.9, 11.5, -32.9, 1.6, .6, 1.8, '#e8c478', 'metal'); a.box(s * 6.1, 5.6, -29.5, .2, 1.2, 6, '#e8c478', 'metal'); }
          a.box(0, 11.6, -33.1, 9.4, 1.4, 1, '#3c1c3c', 'brick'); a.glow(0, 11.6, -32.55, 1.2, 1, .08, '#ffd66a');
          a.box(0, -.6, 21, 7.4, 1.6, .6, '#40223e', 'brick'); a.box(0, .3, 21, 7.6, .22, .8, '#e8c478', 'metal');
          a.sparkle(0, 6, -3, 11, ['#ffd27a', '#ff9ad0', '#9ad0ff'], 4, -.5);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), face = has('borrowed_face'), cloak = has('moth_cloak');
      const speed = [.34, .21, .12];                          // radians a second for each floor
      const dum = new THREE.Object3D();
      let dancers = [], arrows = [], dukes = [], guards = [], doors = [], lamps = [], masks = [], wings = [], w = 0, dir = 1, shown = 1, flip = 0, chimed = -1, lootSeen = 0, openSeen = false;
      const dukePos = (i, J) => { const d = dukes[i], q = RINGS[d.ring], a = d.a0 + w * speed[d.ring] * q.dir; return { x: Math.sin(a) * q.mid, y: q.y, z: Math.cos(a) * q.mid, a, q }; };
      const heading = (i, J) => { const p = dukePos(i, J), s = p.q.dir * J.S[7]; return Math.atan2(Math.cos(p.a) * s, -Math.sin(p.a) * s); };
      const keySpot = (i, J) => { const p = dukePos(i, J), h = heading(i, J); return { x: p.x - Math.sin(h) * .95, y: p.y, z: p.z - Math.cos(h) * .95 }; };
      // 0 easy, 1 about to look back, 2 looking
      const glance = (i, tau) => { const q = (tau + i * 3.7 + 1.5) % 7.4; return q > 6.1 ? 2 : q > 4.9 ? 1 : 0; };
      function against(q, J) {
        const r = hyp(q.x, q.z), k = ringAt(r);
        if (k < 0 || q.sp < 1.2 || !level(q, RINGS[k].y, .3)) return false;      // not on a stair
        if ((k && r - RINGS[k].a < .35) || (k < 2 && RINGS[k].b - r < .35)) return false;   // stepping on or off is fine
        const s = RINGS[k].dir * J.S[7], fx = q.z / r * s, fz = -q.x / r * s;
        return (q.vx * fx + q.vz * fz) / q.sp < -.55;
      }
      const onPorch = q => q.z > 15.8;
      const BACK = [0, 0, 18.5];
      return job(defs.spy_gala, K, {
        // [4] keys taken (bits) [5] how many dukes [6] how far the dance has turned [7] which way [8] [9] pickpocket progress
        state: [0, 0, 0, 1, 0, 0],
        line: 'Follow the floor arrows. Stay behind a duke to lift his key. Freeze if he looks!',
        go: 'MIND THE ARROWS', easeLine: 'The orchestra is tiring: fewer turnabouts, kinder guards.', won: 'The balcony is ours!',
        finale: 4.5, color: '#ff9ad0',
        setup(J) {
          const gowns = [['#8a4ac8', '#c87ae8', '#ffd66a'], ['#1c8a86', '#3ad0b8', '#ff8aa8'], ['#c8384a', '#f06a5a', '#9ad8ff']];
          dancers = gowns.map(([c, c2, mask]) => K.crowd(b => {
            b.box(0, .22, 0, 1.05, .44, 1.05, c, 'cloth'); b.box(0, .58, 0, .82, .34, .82, c2, 'cloth'); b.box(0, .84, 0, .6, .24, .6, c, 'cloth');
            b.box(0, 1.18, 0, .48, .5, .34, c2, 'cloth'); b.box(0, 1.18, .19, .16, .46, .04, '#f4ecd8', 'cloth');
            for (const s of [-1, 1]) { b.box(s * .36, 1.2, .18, .14, .14, .5, c, 'cloth', 0, s * .3, 0); b.box(s * .42, 1.22, .46, .14, .14, .14, '#f4ecd8'); }
            b.box(0, 1.68, 0, .46, .46, .42, '#e8b890'); b.box(0, 1.75, .23, .5, .18, .06, mask); b.box(-.11, 1.75, .265, .09, .07, .02, '#1c1028'); b.box(.11, 1.75, .265, .09, .07, .02, '#1c1028');
            b.box(0, 1.98, -.04, .52, .18, .5, '#2a1830', 'fur'); b.box(.16, 2.24, -.08, .1, .46, .1, mask, 'leaf', 0, 0, -.35); b.box(.3, 2.34, -.08, .1, .3, .1, c2, 'leaf', 0, 0, -.8);
          }, 14));
          if (J.S[5] === 0 && ctx.isHost()) J.S[5] = 2;
          dukes = [{ ring: 1, a0: PI * .6, robe: '#f4f0e0', trim: '#c8a030' }, { ring: 0, a0: PI * .4, robe: '#2a2a4a', trim: '#e86aa8' }].map((d, i) => {
            d.g = K.model((b, l) => {
              b.box(0, .34, 0, 1.3, .68, 1.3, d.robe, 'cloth'); b.box(0, .84, 0, 1.02, .34, 1.02, d.trim, 'cloth'); b.box(0, 1.34, 0, .78, .7, .56, d.robe, 'cloth');
              b.box(0, 1.6, 0, .98, .2, .66, d.trim, 'metal'); b.box(0, 1.16, .3, .2, .7, .05, d.trim, 'metal');
              b.box(0, 2.06, 0, .6, .58, .54, '#e8b890'); b.box(0, 1.88, .29, .46, .14, .06, '#e8e8f0', 'fur'); b.box(0, 2.14, .3, .66, .22, .08, '#ffd23d', 'metal');
              for (const s of [-1, 1]) l.box(s * .14, 2.14, .35, .12, .09, .03, '#2a1040');
              b.box(0, 2.46, 0, .74, .24, .68, d.trim, 'cloth'); b.box(0, 2.7, 0, .5, .24, .46, d.trim, 'cloth');
              for (let k = -2; k <= 2; k++) b.box(k * .17, 3.04 - Math.abs(k) * .08, -.1, .13, .6, .09, k % 2 ? '#ff5ab0' : '#5ad8ff', 'leaf', 0, 0, -k * .24);
              b.box(0, .98, -.56, .24, .2, .1, '#c8a030', 'metal');
            });
            d.key = K.model((b, l) => {                   // the key swinging from the back of his sash
              l.box(0, .28, 0, .34, .1, .1, '#ffe27a'); l.box(0, -.04, 0, .34, .1, .1, '#ffe27a'); l.box(-.17, .12, 0, .1, .32, .1, '#ffe27a'); l.box(.17, .12, 0, .1, .32, .1, '#ffe27a');
              l.box(0, -.36, 0, .11, .56, .11, '#ffd23d'); l.box(.14, -.56, 0, .22, .11, .11, '#ffd23d'); l.box(.12, -.34, 0, .18, .1, .11, '#ffd23d');
            });
            d.sign = K.model((b, l) => { for (const y of [.3, -.02]) l.box(0, y, 0, .34, .09, .09, '#ffe27a'); for (const x of [-.17, .17]) l.box(x, .14, 0, .09, .4, .09, '#ffe27a'); l.box(0, -.34, 0, .1, .56, .1, '#ffd23d'); l.box(.13, -.54, 0, .2, .1, .1, '#ffd23d'); }, { shadow: false });
            d.mark = K.model((b, l) => { l.box(0, .34, 0, .18, .46, .12, '#ff4a4a'); l.box(0, -.06, 0, .18, .18, .12, '#ff4a4a'); });
            d.ask = K.model((b, l) => { for (const [x, y] of [[-.18, .46], [0, .56], [.18, .46], [.18, .3], [0, .16], [0, .02]]) l.box(x, y, 0, .17, .15, .1, '#ffd23d'); l.box(0, -.24, 0, .17, .17, .1, '#ffd23d'); });
            d.cone = K.wedge(3.4, .75, '#ff4a4a', .2);
            d.gauge = K.dial(1.36, 1.62, '#9affd8');
            d.zone = K.pool(1.3, '#9affd8', .14);
            return d;
          });
          // arrows painted by the light of the room, turning with their ring
          arrows = RINGS.map((q, k) => {
            const g = K.group(), m = K.mat(['#ffd66a', '#7ae8ff', '#ff9ad0'][k], .6), n = [6, 10, 14][k];
            // one chevron (two bars), copied round the ring
            const bars = [-1, 1].map(s => { const bar = new THREE.PlaneGeometry(.2, .9).toNonIndexed(); bar.rotateX(-PI / 2); bar.rotateY(s * PI / 4); bar.translate(.02, 0, s * .3); return bar.attributes.position.array; });
            const chevron = new THREE.BufferGeometry(); chevron.setAttribute('position', new THREE.Float32BufferAttribute([...bars[0], ...bars[1]], 3));
            const inst = new THREE.InstancedMesh(chevron, m, n); inst.frustumCulled = false; g.add(inst);
            g.userData = { m, inst, n, mid: q.mid };
            g.userData.point = flipped => {
              const o = new THREE.Object3D();
              for (let i = 0; i < n; i++) { const t = (i + .5) / n * TAU; o.position.set(Math.sin(t) * q.mid, q.y + .05, Math.cos(t) * q.mid); o.rotation.y = t + (flipped ? PI : 0); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }
              inst.instanceMatrix.needsUpdate = true;
            };
            return g;
          });
          for (const [x, y, z] of [[-18.4, 0, 3], [18.4, 0, 3], [7.4, 5, -29]]) guards.push(K.model((b, l) => {
            const px = 0; b.box(px, -1.2, 0, 1.4, 2.4, 1.4, '#3a2438', 'stone'); b.box(px, .1, 0, 1.7, .24, 1.7, '#e8c478', 'metal');
            b.box(px, .9, 0, .9, 1.4, .6, '#b83040', 'cloth'); b.box(px, 1.4, .33, .7, .14, .06, '#ffd66a', 'metal'); b.box(px, 1.9, 0, .56, .56, .5, '#d8a880'); b.box(px, 2.34, 0, .66, .46, .6, '#1c1830', 'fur');
            b.box(.42, 1.9, .4, .2, .2, .5, '#c8a050', 'metal'); l.box(.42, 1.9, .68, .14, .14, .06, '#c8f0ff'); l.box(-.13, 1.96, .27, .1, .08, .02, '#fff');
          }, { at: [x, y, z] }));
          doors = [-1, 1].map(s => K.model((b, l) => {
            b.box(0, 2.6, 0, 3.4, 5.2, .5, '#6a2c3c', 'wood'); for (const y of [.5, 2.6, 4.7]) b.box(0, y, .3, 3.4, .24, .12, '#e8c478', 'metal');
            for (const x of [-1.1, 0, 1.1]) b.box(x, 2.6, .3, .14, 5.2, .1, '#c8a050', 'metal'); l.box(-s * 1.2, 2.5, .42, .3, .3, .1, '#ffd66a');
          }, { at: [s * 1.7, 5, -32.7], world: true }));
          doors.glow = K.mesh(new THREE.PlaneGeometry(6.6, 5.2), K.mat('#ffd27a', 0)); doors.glow.position.set(0, 7.6, -33.05);
          lamps = [0, 1].map(i => K.model((b, l) => { b.box(0, 0, 0, .7, .7, .2, '#3a2438', 'metal'); }, { at: [i ? .9 : -.9, 10.4, -32.5] }));
          for (const q of lamps) { q.on = K.model((b, l) => l.box(0, 0, .14, .46, .46, .14, '#9affd8'), { parent: q }); q.on.visible = false; }
          if (face) for (let i = 0; i < 4; i++) masks.push(K.model((b, l) => { l.box(0, 0, 0, .66, .22, .07, '#ffd66a'); l.box(.36, .2, 0, .1, .4, .07, '#ff5ab0', 'plain', 0, 0, -.5); b.box(-.15, 0, .045, .13, .09, .02, '#1c1028'); b.box(.15, 0, .045, .13, .09, .02, '#1c1028'); }));
          if (cloak) for (let i = 0; i < 4; i++) wings.push(K.model((b, l) => { for (const s of [-1, 1]) l.box(s * .56, .95, -.1, .44, .6, .06, '#b8a0ff', 'plain', 0, s * .5, s * .3); }));
        },
        host(dt, tau, crew, J) {
          J.S[6] += dt * J.S[7];
          w = J.S[6];
          // the band strikes up the other way now and then
          if (!J.ease()) J.S[7] = Math.floor(tau / 17) % 2 ? -1 : 1;
          const need = (1 << J.S[5]) - 1;
          for (let i = 0; i < J.S[5]; i++) {
            if (J.S[4] >> i & 1) continue;
            const k = keySpot(i, J), by = crew.some(q => q.alive && level(q, k.y, .8) && hyp(q.x - k.x, q.z - k.z) < 1.3 && !(glance(i, tau) === 2 && !cloak && !face && q.sp > .6));
            J.S[8 + i] = clamp(J.S[8 + i] + dt * (by ? 1 : -.5), 0, 1.1);
            if (J.S[8 + i] >= 1.1) J.S[4] |= 1 << i;
          }
          for (const q of crew) if (q.alive) {
            if (J.caught('h' + q.h, against(q, J), dt, face ? 1.3 : J.ease() ? 1 : .55)) J.fail();
            if (J.S[4] === need && q.z < -28 && q.y > 4.5) J.finish();
          }
        },
        step(dt, tau, crew, J) {
          const me = crew[0], S = J.S;
          if (!ctx.isHost()) { w += dt * S[7]; if (Math.abs(w - S[6]) > .35) w = S[6]; else w = lerp(w, S[6], .08); } else w = S[6];
          // warning before the turnabout
          const left = 17 - tau % 17;
          flip = S[0] === 1 && !J.ease() && left < 2.2 && tau > 1 ? 1 : 0;
          if (flip && chimed !== Math.floor(tau / 17)) { chimed = Math.floor(tau / 17); ctx.callout?.('TURN ABOUT!'); tune([784, 659, 784, 659, 988], 'triangle', .13, .3); }
          if (S[7] !== shown) { shown = S[7]; J.truce('me', 1.3); for (const q of crew) J.truce('h' + q.h, 1.3); }
          arrows.forEach((g, k) => {
            const q = RINGS[k];
            g.rotation.y = w * speed[k] * q.dir;
            const flipped = q.dir * S[7] < 0;                      // the tips lead the flow
            if (g.userData.flipped !== flipped) { g.userData.flipped = flipped; g.userData.point(flipped); }
            g.userData.m.opacity = flip ? (Math.sin(tau * 16) > 0 ? .95 : .15) : .55;
            g.visible = S[0] !== 2;
          });
          const bow = S[0] === 2 ? smooth((ctx.time() - S[3]) / .8) : 0;
          const n = [0, 0, 0];
          RINGS.forEach((q, k) => {
            for (let i = 0; i < q.n; i++) {
              const t = i / q.n * TAU + w * speed[k] * q.dir, s = q.dir * S[7], kind = (i + k) % 3;
              const sway = Math.sin(tau * 3.1 + i * 1.7) * .16;
              dum.position.set(Math.sin(t) * (q.mid + sway), q.y + Math.abs(Math.sin(tau * 3.1 + i)) * .09, Math.cos(t) * (q.mid + sway));
              // dancers make room for a duke
              let close = false;
              for (let d = 0; d < S[5]; d++) if (dukes[d].ring === k) { const p = dukePos(d, J); if (hyp(dum.position.x - p.x, dum.position.z - p.z) < 2.1) close = true; }
              dum.rotation.set(bow * .5, Math.atan2(Math.cos(t) * s, -Math.sin(t) * s) + Math.sin(tau * 1.55 + i) * .5 * (1 - bow), 0);
              if (bow) dum.rotation.y = Math.atan2(-dum.position.x, -32 - dum.position.z) * bow;
              dum.scale.setScalar(close ? .001 : .96); dum.updateMatrix();
              if (n[kind] < 14) dancers[kind].setMatrixAt(n[kind]++, dum.matrix);
            }
          });
          dancers.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
          dukes.forEach((d, i) => {
            const on = i < S[5], p = dukePos(i, J), h = heading(i, J), taken = S[4] >> i & 1, g = on && !taken && S[0] === 1 ? glance(i, tau) : 0;
            d.g.visible = on; d.key.visible = on && !taken;
            const turn = g === 2 ? PI : g === 1 ? PI * .12 * Math.sin(tau * 18) : 0;
            d.g.position.set(p.x, p.y + Math.abs(Math.sin(tau * 3.1 + i)) * .06 + .001, p.z); d.g.rotation.y = h + turn; d.g.rotation.x = bow * .5;
            const k = keySpot(i, J);
            d.key.position.set(p.x - Math.sin(h) * .78, p.y + 1.1 + Math.sin(tau * 4) * .05, p.z - Math.cos(h) * .78); d.key.rotation.set(0, h + tau * 1.6, Math.sin(tau * 5) * .25); d.key.scale.setScalar(1.15);
            d.mark.visible = on && g === 2; d.ask.visible = on && g === 1;
            d.mark.position.set(p.x, p.y + 3.9, p.z); d.ask.position.set(p.x, p.y + 3.8, p.z);
            d.sign.visible = on && !taken && !g && S[0] !== 2; d.sign.position.set(p.x, p.y + 4.05 + Math.sin(tau * 3 + i) * .18, p.z); d.sign.rotation.y = tau * 2;
            d.cone.visible = on && g === 2 && !cloak; d.cone.position.set(p.x, p.y + .06, p.z); d.cone.rotation.y = h + PI;
            d.zone.visible = on && !taken && S[0] === 1; d.zone.position.set(k.x, k.y + .055, k.z);
            d.zone.userData.color(g === 2 && !cloak && !face ? '#ff4a4a' : '#9affd8', .12 + Math.sin(tau * 6) * .05);
            const fill = clamp(S[8 + i] / 1.1, 0, 1);
            d.gauge.userData.set(on && !taken ? fill : 0); d.gauge.position.set(k.x, k.y + .09, k.z);
            if (on && g === 1 && d.last !== 1) tone(500, 900, .3, 'sine', .08);
            d.last = g;
            // a look catches goblins moving close behind
            if (J.running() && me.alive && g === 2 && !cloak && !face) {
              const dx = me.x - p.x, dz = me.z - p.z, far = hyp(dx, dz);
              if (J.caught('g' + i, level(me, p.y, 1) && far < 3.2 && me.sp > .7 && Math.abs(wrap(Math.atan2(dx, dz) - h - PI)) < .85, dt, .25)) { J.back(BACK, 'THE DUKE SAW YOU!'); if (ctx.isHost()) J.fail(); }
            }
          });
          if (S[4] !== lootSeen) { const i = (S[4] & ~lootSeen) === 2 ? 1 : 0; lootSeen = S[4]; const p = dukePos(i, J); ctx.callout?.('KEY SNATCHED!'); tune([660, 880, 1108, 1320]); emit(p.x, p.y + 1.6, p.z, ['#ffd23d', '#fff2a8'], { n: 30, speed: 5, up: 4, life: .8, size: .15 }); }
          lamps.forEach((q, i) => { q.visible = i < S[5]; q.on.visible = !!(S[4] >> i & 1); });
          const open = S[5] > 0 && S[4] === (1 << S[5]) - 1;
          if (open && !openSeen) { openSeen = true; ctx.callout?.('UP TO THE BALCONY!'); tune([262, 330, 392, 523], 'triangle', .12, .14); }
          const slide = open ? 1 : 0;
          doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.x = lerp(d.position.x, s * (1.7 + slide * 2.9), Math.min(1, dt * 2.5)); });
          doors.glow.material.opacity = lerp(doors.glow.material.opacity, open ? .6 : 0, Math.min(1, dt * 2));
          // guards follow the goblin with their glasses
          guards.forEach(g => g.rotation.y = Math.atan2(me.x - g.position.x, me.z - g.position.z));
          if (J.running() && me.alive) {
            const bad = !onPorch(me) && against(me, J);
            if (J.heat('me') === 0 && bad) ctx.floatText?.(me.x, me.y + 2.3, me.z, 'wrong way!', '#ff8a8a');
            if (J.caught('me', bad, dt, face ? 1.3 : J.ease() ? 1 : .55)) J.back(BACK, 'GUARDS! OUT OF STEP!');
          }
          masks.forEach((m, i) => { const q = crew[i]; m.visible = !!q && q.alive; if (m.visible) { m.position.set(q.x + Math.sin(q.face) * .42, q.y + 1.12, q.z + Math.cos(q.face) * .42); m.rotation.y = q.face; } });
          wings.forEach((m, i) => { const q = crew[i]; m.visible = !!q && q.alive && q.sp < .5; if (m.visible) { m.position.set(q.x, q.y, q.z); m.scale.x = 1 + Math.sin(tau * 9 + i) * .14; } });
        },
        where: () => [0, 5, -28],
        hud: J => { const have = [0, 1].filter(i => J.S[4] >> i & 1).length; return have < J.S[5] ? `Keys ${have} of ${J.S[5]} - get behind a duke` : 'North, up to the balcony!'; },
        target: J => { for (let i = 0; i < J.S[5]; i++) if (!(J.S[4] >> i & 1)) return keySpot(i, J); return { x: 0, y: 5, z: -30 }; },
        camera: J => J.S[0] === 2 ? { dist: 17, pitch: .55, yaw: 0, focus: { x: 0, y: 6, z: -28 } } : { dist: 13, pitch: 1.0, yaw: 0 },
        peek: J => ({ against: q => against(q, J), keySpot: i => keySpot(i, J), glance, ringAt, RINGS, STAIRS: GALA_STAIRS, dukePos: i => dukePos(i, J) })
      });
    }
  };

  /* =================================================== 3. trench_coat ================================================ */
  // The whole team stands on one very tall gentleman's shoulders; the banquet hall slides past underneath.
  const HALL = -9;                                           // the hall floor under the gentleman's boots, below the deck
  // where his feet can go: the ball floor, two stairs, and the gallery they climb to. [x0, x1, z0, z1, y at z1, y at z0]
  const TC_FLOORS = [[-12, 12, -6, 19, 0, 0], [5, 12, -18, -6, 0, 7], [-12, -5, -18, -6, 0, 7], [-12, 12, -28, -18, 7, 7]];
  const tcFloor = (x, z) => { for (const [x0, x1, z0, z1, a, b] of TC_FLOORS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return lerp(a, b, (z1 - z) / (z1 - z0)); return null; };
  // snack towers stand just off the floors, at the height you have to be to reach them: [x, z, floor]
  const TC_STANDS = [[-15, 12, 0], [15.2, 4, 0], [-15, -1, 0], [15.4, -12, 3.5], [0, -11, 3.5], [-15.4, -24, 7], [-6, -31.6, 7], [15.4, -24, 7]];
  const TC_WAITERS = [[-11, 6, 11, 6, 9.5, 0], [-11, -22, 11, -22, 11, 5], [8.5, -5, 8.5, -19, 12.5, 8]];
  const TC_FOOD = ['cake', 'ham', 'cheese', 'jelly', 'drumstick', 'melon', 'cake', 'ham'];
  defs.trench_coat = {
    name: 'One Very Tall Gentleman', hint: 'Stand where you want to walk. Climb the stairs for snacks.', items: ['borrowed_face'], seconds: 120,
    stage(params, R) {
      return {
        name: 'The Banquet Hall', line: 'A perfectly ordinary gentleman, eleven feet tall, with several voices.',
        theme: { sky: ['#1c1020', '#6a3a40'], fog: [34, 90], sun: '#ffe0b0', light: [.78, .62, .52], air: ['#ffe0b0'], abyss: { type: 'dark', colors: ['#100810', '#24121c', '#ffcf6a'] } },
        floorY: -18, start: [0, 0, 0], exit: [0, 0, 0], checkpoints: [[0, 0, 0]],
        palette: { top: '#4a3048', side: '#2c1c34', under: '#1c1024', trim: '#d8b060', pattern: 'cloth' },
        pieces: [{ k: 'disc', x: 0, y: 0, z: 0, r: 4.3, thick: .5, hold: 'none' }],
        marks: {},
        art(a) {
          // a ring of tiny painted arrows: stand that way to walk that way
          for (let i = 0; i < 4; i++) {
            const t = i * PI / 2, s = Math.sin(t), c = Math.cos(t);
            for (const e of [-1, 1]) a.box(s * 3.05 + c * e * .28, .014 + (e > 0 ? .002 : 0), c * 3.05 - s * e * .28, .2, .02, .85, '#ffd66a', 'metal', 0, t - e * PI / 4, 0);
            a.box(s * 2.25, .012, c * 2.25, .22, .02, .7, '#c8a050', 'metal', 0, t, 0);
          }
          for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; a.box(Math.sin(t) * 1.15, .016, Math.cos(t) * 1.15, .27, .02, .12, '#9affd8', 'plain', 0, t, 0); }
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), face = has('borrowed_face');
      const order = TC_STANDS.map((p, i) => [p, R(), i]).sort((a, b) => a[1] - b[1]).map(q => q[2]);
      let hall, giant, coat, boots, gloves, head, stands = [], waiters = [], maitre, pips = [], needle, broom, exitDoors = [], spot, ringRed;
      let greetSeen = 0, saidSeen = -1, wobble = 0, grab = null, seenMask = 0, seenBump = 0, seenSus = 0, lookLast = 0, hx = 0, hz = 17, step = 0, full = false;
      const limit = () => face ? 5 : 3;
      // now and then a guest says good evening from one side, and the whole gentleman must bow that way
      const greeting = (tau, J) => {
        const P = J.ease() ? 13 : 8.5, len = face ? 4.2 : 3.2, q = (tau + 3) % P, n = Math.floor((tau + 3) / P);
        return q > P - len && n > 0 ? { n, side: (n * 7 + 3) % 5 < 2 ? -1 : 1, left: P - q } : null;
      };
      const waiterAt = (i, tau) => { const [x0, z0, x1, z1, per, ph] = TC_WAITERS[i], u = shuttle(tau, per, .8, ph), u2 = shuttle(tau + .2, per, .8, ph); return { x: lerp(x0, x1, u), z: lerp(z0, z1, u), y: tcFloor(lerp(x0, x1, u), lerp(z0, z1, u)) ?? 0, dx: lerp(x0, x1, u2) - lerp(x0, x1, u), dz: lerp(z0, z1, u2) - lerp(z0, z1, u) }; };
      const want = J => J.S[11];
      return job(defs.trench_coat, K, {
        // [4] hall x [5] hall z [6] snacks taken (bits) [7] suspicion [8] vx [9] vz [10] times unmasked [11] snacks needed [12] bumps
        // [13] greeting already answered [14] how long we have leaned its way
        state: [0, 17, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        line: 'Walk to the edge to steer. When a guest greets us, all run to that side to bow!',
        go: 'ACT NATURAL', easeLine: 'The waiters are on a tea break and the guests are less chatty.', won: 'What a gentleman!',
        finale: 4.5, color: '#ffd66a',
        setup(J) {
          if (ctx.isHost() && !J.S[11]) J.S[11] = ctx.party().length > 1 ? 7 : 6;
          hall = K.group(K.root, 0, HALL, 0);
          K.model((b, l) => {                              // the whole banqueting house, in hall coordinates
            for (let i = 0; i < 9; i++) for (let j = 0; j < 15; j++) b.box(-16 + i * 4, -.5, -30 + j * 4, 4, 1, 4, (i + j) % 2 ? '#c8a888' : '#6a3c48', 'stone');
            for (let j = 0; j < 13; j++) b.box(0, .02, -3 + j * 2, 4.4, .06, 2, j % 2 ? '#a82844' : '#98243e', 'cloth');
            // the two stairs, with red runners and gilt newel posts
            for (const x of [-8.5, 8.5]) {
              for (let k = 0; k < 14; k++) { const z = -6 - (k + .5) * 12 / 14, y = (k + 1) * .5; b.box(x, y / 2 - .25, z, 7, y + .1, .9, k % 2 ? '#d8c0a0' : '#c8ac8c', 'stone'); b.box(x, y - .2, z, 3, .06, .9, '#a82844', 'cloth'); }
              for (const s of [-1, 1]) for (let k = 0; k <= 6; k++) { const z = -6 - k * 2, y = k * 7 / 6; b.box(x + s * 3.7, y + .6, z, .3, 1.4, .3, '#e8c478', 'metal'); if (k < 6) b.box(x + s * 3.7, y + 1.86, z - 1, .16, .16, 2.35, '#e8c478', 'metal', Math.atan2(7 / 6, 2)); }
            }
            // the gallery on its columns
            for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) b.box(-16 + i * 4, 6.5, -28 + j * 4 + (j ? 0 : 0), 4, 1, 4, (i + j) % 2 ? '#8a5a6a' : '#6a3c58', 'wood');
            for (let x = -16; x <= 16; x += 8) b.box(x, 3, -18.6, 1.1, 6, 1.1, '#d8c8b0', 'stone');
            for (let x = -4.4; x <= 4.4; x += 1.1) b.box(x, 7.55, -17.9, .2, 1.1, .2, '#e8c478', 'metal');
            b.box(0, 8.15, -17.9, 9.6, .2, .3, '#e8c478', 'metal'); l.box(0, 5.4, -20, 2.4, .5, 2.4, '#ffcf6a'); b.box(0, 5.8, -20, 3, .3, 3, '#c8a050', 'metal');   // the chandelier under it
            for (const s of [-1, 1]) for (let j = 0; j < 8; j++) {
              const z = -28 + j * 8;
              b.box(s * 18.5, 6.2, z, 1, 14.4, 8, '#5a2c44', 'brick'); b.box(s * 17.9, 13.6, z, .8, .3, 8, '#a8844c', 'metal'); b.box(s * 17.9, .4, z, .5, .8, 8, '#3a1c30', 'wood');
              l.box(s * 17.95, 4.6, z, .1, 4.4, 2.6, '#38468a'); l.box(s * 17.9, 6.2, z + .5, .08, .8, .8, '#f4f0d0');
              for (const dz of [-1.5, 0, 1.5]) b.box(s * 17.85, 4.6, z + dz, .18, 4.6, .18, '#e8c478', 'metal');
              b.box(s * 17.6, 4.8, z - 2.1, .5, 5, 1, '#b02c48', 'cloth'); b.box(s * 17.6, 4.8, z + 2.1, .5, 5, 1, '#b02c48', 'cloth');
              l.box(s * 17.7, 10.4, z + 4, .3, .5, .3, '#ffcf6a');
            }
            for (const s of [-1, 1]) { b.box(s * 11.5, .6, 32.5, 13, 3.2, 1, '#4a2438', 'brick'); b.box(s * 12, 10, -33, 12, 8, 1, '#5a2c44', 'brick'); b.box(s * 12, 2.5, -33, 12, 7, 1, '#4a2438', 'brick'); }
            b.box(0, 3, -33, 12, 8, 1, '#4a2438', 'brick'); b.box(0, 15.4, -33, 12, 1.6, 1, '#5a2c44', 'brick');
            b.box(0, -3, 0, 35.8, 4, 62, '#241020', 'stone');
            // long dining tables along the walls, well clear of the carpet
            for (const s of [-1, 1]) for (const z of [-3, 20]) {
              b.box(s * 16, 1.1, z, 2, .2, 4.6, '#f4ecd8', 'cloth'); b.box(s * 16, .55, z, 1.6, 1, 4.2, '#e0d4c0', 'cloth');
              for (let k = -1; k <= 1; k++) { b.box(s * 16, 1.36, z + k * 1.4, .9, .12, .9, '#c8d8e8', 'metal'); b.box(s * 16, 1.6, z + k * 1.4, .55, .36, .55, ['#d87848', '#e8c84a', '#78b848'][k + 1], 'fur'); l.box(s * 16, 1.85, z + k * 1.4 + .7, .1, .3, .1, '#ffcf6a'); }
            }
          }, { parent: hall, shadow: false });
          exitDoors = [-1, 1].map(s => K.model((b, l) => {
            b.box(0, 3.4, 0, 6.9, 7.6, .7, '#7a4830', 'wood'); for (const y of [.8, 3.4, 6]) b.box(0, y, .4, 6.9, .34, .14, '#e8c478', 'metal'); for (const x of [-2, 0, 2]) b.box(x, 3.4, .42, .2, 7.6, .1, '#c8a050', 'metal'); l.box(-s * 2.7, 3.2, .52, .5, .5, .12, '#ffd66a');
          }, { parent: hall, at: [s * 3.5, 7, -32.6] }));
          spot = K.pool(3, '#9affd8', .2, hall); spot.position.set(0, 7.1, -26);
          K.model((b, l) => {
            for (const [x, z, y] of TC_STANDS) { b.box(x, .3, z, 2, .6, 2, '#5a3428', 'wood'); b.box(x, (y + 8.3) / 2, z, .5, y + 8.3, .5, '#c8a050', 'metal'); for (let k = 2.4; k < y + 7; k += 2.6) b.box(x, k, z, 1, .3, 1, '#e8c478', 'metal'); b.box(x, y + 8.3, z, 2.4, .26, 2.4, '#e8c478', 'metal'); b.box(x, y + 8.45, z, 1.9, .04, 1.9, '#c8a050', 'metal'); }
          }, { parent: hall });
          stands = order.slice(0, 8).map((k, n) => {
            const [x, z, y] = TC_STANDS[n], food = TC_FOOD[k], g = K.group(hall, x, y, z);
            g.snack = K.model((b, l) => {
              if (food === 'cake') { b.box(0, .3, 0, 1.3, .6, 1.3, '#f4d8b0', 'cloth'); b.box(0, .66, 0, 1.4, .14, 1.4, '#ff8ab0'); b.box(0, 1.0, 0, .9, .5, .9, '#f4d8b0', 'cloth'); b.box(0, 1.3, 0, 1, .12, 1, '#ff8ab0'); l.box(0, 1.62, 0, .14, .4, .14, '#ffcf6a'); b.box(.45, .82, .45, .22, .22, .22, '#d8283c'); }
              else if (food === 'ham') { b.box(0, .5, 0, 1.4, .9, 1, '#d8606a', 'fur'); b.box(.2, .55, 0, 1.1, 1, 1.06, '#a8483a', 'scale'); b.box(-.9, .5, 0, .5, .3, .3, '#f4ecd8', 'bone'); b.box(-1.2, .5, 0, .2, .46, .46, '#f4ecd8', 'bone'); }
              else if (food === 'cheese') { b.box(0, .45, 0, 1.5, .8, 1.1, '#ffd23d'); b.box(0, .9, 0, 1.5, .12, 1.1, '#e8a828'); for (const [x, y] of [[-.4, .4], [.2, .6], [.45, .25]]) b.box(x, y, .56, .24, .22, .04, '#c88418'); }
              else if (food === 'jelly') { b.box(0, .3, 0, 1.4, .6, 1.4, '#c82888'); b.box(0, .76, 0, 1.1, .36, 1.1, '#e848a8'); b.box(0, 1.06, 0, .7, .26, .7, '#ff78c8'); l.box(-.4, .9, .57, .2, .2, .04, '#ffe0f4'); }
              else if (food === 'drumstick') { b.box(.2, .6, 0, 1.1, 1, .9, '#a85c28', 'fur'); b.box(.3, .65, 0, .8, .8, 1, '#c87838'); b.box(-.7, .45, 0, .8, .26, .26, '#f4ecd8', 'bone'); b.box(-1.15, .45, 0, .22, .44, .44, '#f4ecd8', 'bone'); }
              else { b.box(0, .55, 0, 1.4, 1.1, 1.2, '#3a9a48', 'leaf'); b.box(0, .7, 0, 1.2, 1, 1.3, '#48b858', 'leaf'); for (const x of [-.4, .1, .55]) b.box(x, .65, .66, .16, .9, .04, '#1c6a30'); }
            }, { parent: g, at: [0, 8.5, 0] });
            g.halo = K.mesh(K.flatRing(1.5, 1.8), K.mat('#ffd66a', .8), g); g.halo.position.y = 8.55;
            return g;
          });
          waiters = TC_WAITERS.map((p, i) => K.model((b, l) => {
            for (const s of [-1, 1]) b.box(s * .34, .6, 0, .42, 1.2, .5, '#1c1824', 'cloth');
            b.box(0, 2, 0, 1.3, 1.7, .8, '#242030', 'cloth'); b.box(0, 2.2, .42, .6, 1.2, .06, '#f4f4f8', 'cloth'); b.box(0, 2.75, .46, .5, .2, .08, '#d8283c');
            b.box(0, 3.4, 0, .9, .9, .8, '#e8b890'); b.box(0, 3.9, -.05, 1, .3, .9, '#2a1c14', 'fur'); b.box(0, 3.2, .42, .6, .16, .08, '#2a1c14', 'fur');
            for (const s of [-1, 1]) b.box(s * .18, 3.5, .41, .12, .12, .04, '#1c1024');
            b.box(.95, 2.7, .3, .3, .3, 1, '#242030', 'cloth'); b.box(.95, 3, .9, 1.7, .14, 1.7, '#e8eaf4', 'metal'); b.box(.95, 3.3, .9, .7, .5, .7, ['#e8c84a', '#ff8ab0', '#78b848'][i], 'fur'); b.box(.6, 3.2, 1.3, .16, .4, .16, '#a82844');
          }, { parent: hall }));
          // whoever is greeting us pops up beside the deck on that side, on a very long pair of stilts
          maitre = K.group(K.root, 6.8, -2.6, 0);
          K.model(b => { for (const s of [-1, 1]) b.box(s * .35, -3.2, 0, .18, 6.4, .18, '#8a5c34', 'wood'); }, { parent: maitre });
          maitre.man = K.model((b, l) => {
            b.box(0, 1, 0, 1.1, 2, .7, '#2a2038', 'cloth'); b.box(0, 1.3, .37, .4, 1.2, .06, '#f4f4f8'); b.box(0, 2.6, 0, .9, 1, .8, '#d8a890'); b.box(0, 3.2, 0, .7, .24, .7, '#c8c8d8', 'fur');
            b.box(0, 2.35, .44, .9, .16, .1, '#c8c8d8', 'fur'); b.box(.22, 2.8, .46, .46, .46, .08, '#ffd66a', 'metal'); l.box(.22, 2.8, .51, .3, .3, .04, '#c8f0ff'); b.box(-.22, 2.8, .41, .14, .1, .04, '#1c1024');
          }, { parent: maitre });
          maitre.mark = K.model((b, l) => { for (let k = 0; k < 2; k++) for (const e of [-1, 1]) l.box(e * .34, 4.9 - k * .6 - Math.abs(e) * .1, 0, .84, .22, .14, '#ffd23d', 'plain', 0, 0, e * .68); }, { parent: maitre });
          /* the giant: hat brim round the deck, a coat that falls to the floor, a head that leads the way */
          giant = K.group();
          coat = K.group(giant);
          K.model((b, l) => {
            for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; b.box(Math.sin(t) * 4.55, -.42 - (i % 2) * .012, Math.cos(t) * 4.55, 1.22, .24, .7, '#2a1c3c', 'cloth', 0, t, 0); }
          }, { parent: coat });
          K.model((b, l) => {
            const rings = [[3.7, -1.3], [3.9, -2.6], [4.0, -3.9], [4.2, -5.2], [4.45, -6.5]];
            rings.forEach(([r, y], k) => {
              for (let i = 0; i < 16; i++) { const t = (i + (k % 2) * .06) / 16 * TAU; b.box(Math.sin(t) * (r - .25), y, Math.cos(t) * (r - .25), r * .42, 1.34, .6, (i + k) % 2 ? '#2f6a7a' : '#296070', 'cloth', 0, t, 0); }
            });
            b.box(0, -3.4, 0, 5.6, 5.4, 5.6, '#173a44', 'cloth', 0, .39, 0);
            // shirt front, lapels and a bow tie on the side that faces the way we walk
            b.box(0, -2.6, -4.05, 2.2, 3.6, .3, '#f4f0e8', 'cloth'); for (const s of [-1, 1]) { b.box(s * 1.45, -2.4, -4.15, .9, 3.9, .34, '#3f8494', 'cloth', 0, 0, s * .22); b.box(s * .55, -.95, -4.35, .8, .6, .3, '#c8303c', 'cloth', 0, 0, s * .3); } b.box(0, -.95, -4.45, .4, .4, .3, '#a82030', 'cloth'); for (const y of [-2, -2.9, -3.7]) b.box(0, y, -4.28, .26, .26, .1, '#2a2030');
            for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; b.box(Math.sin(t) * 4.12, -4, Math.cos(t) * 4.12, 1.34, .55, .2, '#3a2418', 'wood', 0, t, 0); }
            b.box(0, -4, 4.3, 1.1, .8, .2, '#e8c478', 'metal'); b.box(0, -4, -4.3, 1.1, .8, .2, '#e8c478', 'metal');
            for (const y of [-2.2, -5.6, -6.8]) for (const s of [-1, 1]) { b.box(s * .8, y, s > 0 ? 4.18 : 4.18, .5, .5, .24, '#e8c478', 'metal'); }
            b.box(0, -4.4, 4.05, .12, 5.6, .2, '#123038', 'cloth');
            for (const s of [-1, 1]) { b.box(s * 1.8, -2, 3.55, 1.1, 2.6, .5, '#3f8494', 'cloth', 0, s * .45, s * .42); }
          }, { parent: coat });
          head = K.model((b, l) => {                        // wig, bowler hat and the ends of a tremendous moustache
            b.box(0, 0, 0, 2.6, 2.4, 2.2, '#e8b890'); b.box(0, .3, .55, 2.8, 1.9, 1.3, '#8a4a20', 'fur');
            b.box(0, 1.35, 0, 3.6, .24, 3.2, '#1c1828', 'cloth'); b.box(0, 1.9, 0, 2.5, .9, 2.2, '#242032', 'cloth'); b.box(0, 1.6, 0, 2.62, .3, 2.32, '#a82844', 'cloth');
            for (const s of [-1, 1]) { b.box(s * 1.75, -.55, -.7, 1.3, .36, .4, '#6a3414', 'fur', 0, 0, s * .25); b.box(s * 2.4, -.25, -.7, .34, .7, .36, '#6a3414', 'fur', 0, 0, s * -.3); b.box(s * 1.42, .1, .1, .34, .7, .6, '#d8a078'); l.box(s * .55, .25, -1.13, .4, .3, .06, '#ffffff'); l.box(s * .55, .22, -1.18, .18, .2, .04, '#1c1024'); b.box(s * .55, .62, -1.14, .7, .18, .1, '#6a3414', 'fur'); }
            b.box(0, -.25, -1.4, .6, .7, .6, '#e0a078'); b.box(0, -.7, -1.2, 1.9, .42, .34, '#6a3414', 'fur');
            if (face) { b.box(0, .25, -1.24, 2.3, .66, .08, '#ffd23d', 'metal'); l.box(-.55, .25, -1.3, .34, .22, .04, '#2a1040'); l.box(.55, .25, -1.3, .34, .22, .04, '#2a1040'); }
          }, { parent: giant, at: [0, -2.5, -5.9] });
          gloves = [-1, 1].map(s => {
            const arm = K.group(giant);
            arm.sleeve = K.model(b => { b.box(0, 0, 0, 1.5, 1.5, 1, '#2f6a7a', 'cloth'); }, { parent: arm });
            arm.hand = K.model((b, l) => { b.box(0, 0, 0, 1.2, 1, 1.2, '#f4f4f8', 'cloth'); for (let k = -1; k <= 1; k++) b.box(k * .4, -.05, -.85, .32, .4, .7, '#f4f4f8', 'cloth'); b.box(-s * .72, -.1, -.2, .4, .4, .6, '#f4f4f8', 'cloth'); b.box(0, 0, .7, 1.3, 1.1, .3, '#e8c478', 'metal'); }, { parent: arm });
            arm.s = s;
            return arm;
          });
          boots = [-1, 1].map(s => K.model((b, l) => { b.box(0, .55, -.5, 2.1, 1.1, 3.2, '#2a1810', 'wood'); b.box(0, 1.25, .1, 1.8, .5, 1.9, '#3a2418', 'wood'); b.box(0, .12, -.5, 2.3, .24, 3.4, '#140c08'); b.box(0, 1.15, -1.3, 1, .14, .6, '#e8c478', 'metal'); b.box(0, 1.8, .2, 1.5, .8, 1.5, '#c8384a', 'cloth'); }, { parent: giant, at: [s * 2.4, HALL, 0] }));
          needle = K.group(giant, 0, .08, 0);
          K.model((b, l) => { l.box(0, 0, 1.3, .18, .06, 1.4, '#ffffff'); l.box(-.25, 0, 1.86, .18, .06, .7, '#ffffff', 'plain', 0, PI / 4); l.box(.25, 0, 1.86, .18, .06, .7, '#ffffff', 'plain', 0, -PI / 4); }, { parent: needle, shadow: false });
          broom = K.model((b, l) => { b.box(0, .5, 0, .14, .14, 2.6, '#8a5c34', 'wood'); b.box(0, .5, 1.6, .7, .5, .8, '#d8b050', 'fur'); b.box(0, .5, 1.2, .46, .3, .2, '#a82844', 'cloth'); }, { parent: K.root });
          ringRed = K.mesh(K.flatRing(3.9, 4.25), K.mat('#ff4a4a', .8)); ringRed.position.y = .06;
          pips = Array.from({ length: limit() }, (_, i) => {
            const t = (i - (limit() - 1) / 2) * .26, g = K.model(b => b.box(0, .12, 0, .46, .24, .46, '#2a2038', 'metal'), { at: [Math.sin(t) * 3.75, 0, Math.cos(t) * 3.75] });
            g.on = K.model((b, l) => { l.box(0, .42, 0, .3, .36, .3, '#ff4a4a'); l.box(0, .72, 0, .14, .14, .14, '#ffd23d'); }, { parent: g });
            return g;
          });
          hx = J.S[4]; hz = J.S[5];
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive);
          if (!up.length) return;
          // goblins resting in the middle do not steer, so one idle player never stalls the rest
          const steering = up.filter(q => hyp(q.x, q.z) > 1.45);
          let ax = 0, az = 0;
          for (const q of steering) { ax += q.x / 3.3; az += q.z / 3.3; }
          ax /= steering.length || 1; az /= steering.length || 1;
          const lean = hyp(ax, az), dead = .2, k = lean > dead ? Math.min(1, (lean - dead) / .55) / lean : 0;
          let vx = ax * k * 4.1, vz = az * k * 4.1;
          if (up.length === 1) { vx += Math.sin(tau * 2.3) * .35 * (lean > dead ? 1 : 0); vz += Math.cos(tau * 1.7) * .2 * (lean > dead ? 1 : 0); }
          S[8] = lerp(S[8], vx, Math.min(1, dt * 3)); S[9] = lerp(S[9], vz, Math.min(1, dt * 3));
          // a greeting stops him in his tracks: run to that side of the hat and he bows
          const hello = greeting(tau, J);
          if (hello && S[13] !== hello.n) {
            const mean = up.reduce((n, q) => n + q.x, 0) / up.length;
            S[14] = mean * hello.side > 1.3 ? S[14] + dt : 0;
            if (S[14] > .5) { S[13] = hello.n; S[14] = 0; }
            else if (hello.left < dt * 1.5) { S[13] = hello.n; S[14] = 0; S[7]++; }
            S[8] = S[9] = 0;
          }
          // move across whichever floor he is on; he cannot step off an edge or jump between heights
          const y = tcFloor(S[4], S[5]) ?? 0, ok = (x, z) => { const h = tcFloor(x, z); return h !== null && Math.abs(h - y) < .8; };
          const nx = S[4] + S[8] * dt, nz = S[5] + S[9] * dt;
          if (ok(nx, nz)) { S[4] = nx; S[5] = nz; } else if (ok(nx, S[5])) S[4] = nx; else if (ok(S[4], nz)) S[5] = nz;
          // bumping a waiter
          TC_WAITERS.forEach((p, i) => {
            if (J.ease() && i === 2) return;
            const w = waiterAt(i, tau);
            if (J.caught('w' + i, hyp(w.x - S[4], w.z - S[5]) < 4.2 && Math.abs(w.y - y) < 2, dt, .08, 2.4)) { S[7]++; S[12]++; }
          });
          // grabbing
          for (const s of ctx.swings()) {
            let best = -1, near = 7.8;
            TC_STANDS.forEach(([x, z, sy], i) => { const d = hyp(x - S[4], z - S[5]); if (!(S[6] >> i & 1) && d < near && Math.abs(sy - y) < 2.6) { near = d; best = i; } });
            if (best >= 0) S[6] |= 1 << best;
          }
          if (S[7] >= limit()) {                          // unmasked: two cakes go back, start again at the door
            S[10]++; S[7] = 0; J.fail();
            for (let n = 0; n < 2; n++) for (let i = 7; i >= 0; i--) if (S[6] >> i & 1) { S[6] &= ~(1 << i); break; }
            S[4] = 0; S[5] = 17; S[8] = S[9] = 0;
          }
          if (bits(S[6]) >= want(J) && S[5] < -25 && Math.abs(S[4]) < 4) J.finish();
        },
        setback(J) {
          const S = J.S;
          for (let n = 0; n < 2; n++) for (let i = 7; i >= 0; i--) if (S[6] >> i & 1) { S[6] &= ~(1 << i); break; }
          S[4] = 0; S[5] = 17; S[7] = 0; S[8] = S[9] = 0; J.fail();
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0];
          if (ctx.isHost()) { hx = S[4]; hz = S[5]; }
          else if (hyp(hx - S[4], hz - S[5]) > 5) { hx = S[4]; hz = S[5]; }
          else { hx = lerp(hx + S[8] * dt, S[4], Math.min(1, dt * 4)); hz = lerp(hz + S[9] * dt, S[5], Math.min(1, dt * 4)); }
          const out = S[0] === 2 ? smooth((ctx.time() - S[3]) / 3) * 9 : 0;
          const hy = tcFloor(hx, hz) ?? 0;
          hall.position.set(-hx, HALL - hy, -(hz - out));
          const sp = hyp(S[8], S[9]);
          step += dt * (S[0] === 2 ? 5 : sp * 1.6);
          boots.forEach((b, i) => { const p = step + i * PI; b.position.set((i ? 1 : -1) * 2.4, HALL + Math.max(0, Math.sin(p)) * 1.1 * Math.min(1, sp), -Math.cos(p) * 1.4 * Math.min(1, sp) * -Math.sign(S[9] || -1)); });
          if (sp > .5 && Math.floor(step / PI) !== Math.floor((step - dt * sp * 1.6) / PI)) { tone(70, 40, .18, 'triangle', .13); ctx.shake?.(.06); }
          wobble = Math.max(0, wobble - dt);
          if (S[12] !== seenBump) { if (me.alive) ctx.strike?.(8, 0, 0, 0); seenBump = S[12]; wobble = .9; ctx.callout?.('OOF! A WAITER!'); tone(300, 90, .3, 'sawtooth', .13); ctx.shake?.(.35); }
          if (S[7] > seenSus) { tone(600, 300, .4, 'square', .09); ctx.floatText?.(0, 2.6, 0, 'Hmm...?', '#ff8a8a'); }
          seenSus = S[7];
          if (S[10] !== seenMask) { if (me.alive) ctx.strike?.(24, 0, 0, 0); seenMask = S[10]; ctx.callout?.('"THAT IS NOT ONE MAN!"'); ctx.flash?.('#ff3b4f'); tune([500, 400, 300, 200], 'sawtooth', .12); hx = S[4]; hz = S[5]; }
          if (wobble > 0 && me.alive) ctx.push(Math.sin(wobble * 22) * wobble * 1.6, Math.cos(wobble * 17) * wobble);
          giant.rotation.z = Math.sin(step) * .012 * Math.min(1, sp) + Math.sin(wobble * 20) * wobble * .02;
          coat.position.y = Math.abs(Math.sin(step)) * .05 * Math.min(1, sp);
          head.position.x = Math.sin(step * .5) * .12 * Math.min(1, sp); head.rotation.y = Math.sin(tau * .7) * .12;
          needle.visible = sp > .3 && S[0] === 1; needle.rotation.y = Math.atan2(S[8], S[9]);
          broom.visible = crew.filter(q => q.alive).length === 1; if (broom.visible) { broom.position.set(me.x, me.y, me.z); broom.rotation.y = me.face + PI; broom.rotation.z = Math.sin(tau * 6) * .06; }
          // snacks, and the glove that swipes them
          let taken = bits(S[6]);
          stands.forEach((g, i) => {
            const got = S[6] >> i & 1, [x, z, sy] = TC_STANDS[i], close = hyp(x - hx, z - hz) < 7.8 && Math.abs(sy - hy) < 2.6;
            if (got && g.snack.visible) { grab = { t: 0, x, z, y: sy - hy, i }; tune([520, 700, 900], 'triangle', .13, .08); }
            g.snack.visible = !got; g.halo.visible = !got && S[0] === 1;
            g.snack.rotation.y = tau * .9 + i; g.snack.position.y = 8.5 + (close ? Math.abs(Math.sin(tau * 6)) * .25 : 0);
            g.halo.material.color.set(close ? '#9affd8' : '#ffd66a'); g.halo.scale.setScalar(close ? 1.15 + Math.sin(tau * 8) * .08 : 1);
          });
          gloves.forEach(arm => {
            let hand = [arm.s * 6.5, -.55 + Math.sin(step + arm.s) * .3, -1.2 + Math.sin(step * 1 + (arm.s > 0 ? PI : 0)) * Math.min(1, sp)];
            if (grab && (grab.x - hx >= 0 ? 1 : -1) === arm.s) {
              const k = Math.sin(clamp(grab.t / .7, 0, 1) * PI);
              hand = [lerp(hand[0], grab.x - hx, k), lerp(hand[1], grab.y - .2, k), lerp(hand[2], grab.z - hz, k)];
            }
            if (S[0] === 2) hand = [arm.s * 4.4, -3.4, -1];
            const sh = [arm.s * 3.6, -2.2, 0];
            arm.hand.position.set(...hand); arm.hand.rotation.y = Math.atan2(sh[0] - hand[0], sh[2] - hand[2]);
            const dx = hand[0] - sh[0], dy = hand[1] - sh[1], dz = hand[2] - sh[2], len = hyp(dx, dy, dz);
            arm.sleeve.position.set((hand[0] + sh[0]) / 2, (hand[1] + sh[1]) / 2, (hand[2] + sh[2]) / 2); arm.sleeve.scale.z = len; arm.sleeve.lookAt(giant.localToWorld(new THREE.Vector3(...hand)));
          });
          if (grab) { grab.t += dt; if (grab.t > .7) grab = null; }
          waiters.forEach((g, i) => {
            const w = waiterAt(i, tau);
            g.visible = !(J.ease() && i === 2);
            g.position.set(w.x, w.y + Math.abs(Math.sin(tau * 7 + i)) * .12, w.z); if (hyp(w.dx, w.dz) > .01) g.rotation.y = Math.atan2(w.dx, w.dz);
          });
          const hello = S[0] === 1 ? greeting(tau, J) : null, open = hello && S[13] !== hello.n ? hello : null;
          maitre.visible = !!hello; ringRed.visible = !!open;
          if (hello) {
            maitre.position.set(hello.side * 6.6, -2.4 + (open ? Math.abs(Math.sin(tau * 5)) * .25 : -.6), 0); maitre.man.rotation.y = -hello.side * PI / 2; maitre.man.rotation.x = open ? 0 : .5;
            maitre.mark.visible = !!open; maitre.mark.rotation.z = hello.side > 0 ? PI / 2 : -PI / 2; maitre.mark.position.set(hello.side * 3.6, 0, 0);
          }
          ringRed.material.color.set('#ffd23d'); ringRed.position.x = open ? open.side * .25 : 0;
          if (open && greetSeen !== open.n) { greetSeen = open.n; ctx.callout?.(open.side < 0 ? '"GOOD EVENING!" BOW LEFT' : '"GOOD EVENING!" BOW RIGHT'); tune([523, 659], 'triangle', .14, .12); }
          if (S[13] !== saidSeen) { if (saidSeen >= 0 && S[7] <= seenSus && S[13] > 0) { ctx.floatText?.(0, 2.8, 0, 'Charmed!', '#9affd8'); tune([659, 784, 988], 'triangle', .1, .08); } saidSeen = S[13]; }
          pips.forEach((p, i) => p.on.visible = i < S[7]);
          const ready = taken >= want(J);
          if (ready && !full) { full = true; ctx.callout?.('FULL POCKETS! OUT THE BIG DOORS!'); tune([392, 494, 587, 784], 'square', .09); }
          spot.visible = ready; spot.userData.color('#9affd8', .2 + Math.sin(tau * 5) * .1);
          const swing = ready && hz < -20 ? smooth((-20 - hz) / 5) : S[0] === 2 ? 1 : 0;
          exitDoors.forEach((d, i) => d.position.x = (i ? 1 : -1) * (3.5 + swing * 6.2));
        },
        where: () => [0, 0, -6],
        hud: J => bits(J.S[6]) < J.S[11] ? `Snacks ${bits(J.S[6])} of ${J.S[11]} - steer and swing` : 'Walk out the north doors',
        target: J => {
          let best = null, near = 1e9;
          const at = tcFloor(J.S[4], J.S[5]) ?? 0;
          if (bits(J.S[6]) >= J.S[11]) best = [0, -27, 7];
          else TC_STANDS.forEach(([x, z, y], i) => { const d = hyp(x - J.S[4], z - J.S[5]) + Math.abs(y - at) * 3; if (!(J.S[6] >> i & 1) && d < near) { near = d; best = [x, z, y]; } });
          if (!best) return null;
          // other floors are reached by the stairs
          const [bx, , want_] = best, sx = (at < 1 && Math.abs(bx) > 4 ? bx : J.S[4]) < 0 ? -8.5 : 8.5;
          if (at > 1 && at < 6 && Math.abs(want_ - at) <= 2 && Math.abs(bx) > 4 && (bx < 0) !== (J.S[4] < 0)) best = [sx, -3];      // the other stair: down and across
          else if (want_ > at + 2) best = J.S[5] > -5 && Math.abs(J.S[4] - sx) > 2.5 ? [sx, -4] : [sx, Math.max(-20, J.S[5] - 5)];
          else if (want_ < at - 2) best = J.S[5] < -19 && Math.abs(J.S[4] - sx) > 2.5 ? [sx, -20] : [sx, Math.min(-3, J.S[5] + 5)];
          const dx = best[0] - J.S[4], dz = best[1] - J.S[5], d = hyp(dx, dz) || 1;
          return { x: dx / d * 3.6, y: 0, z: dz / d * 3.6 };
        },
        camera: J => J.S[0] === 0 ? { dist: 23, pitch: .55, yaw: PI * .82, focus: { x: 0, y: -3, z: -1 } } : J.S[0] === 2 ? { dist: 24, pitch: .5, yaw: PI * .78, focus: { x: 0, y: -3, z: -2 } } : { dist: 16.5, pitch: .92, yaw: 0, focus: { x: 0, y: -1.5, z: -1 } },
        peek: J => ({ greeting: tau => greeting(tau, J), waiterAt, stands: TC_STANDS, floor: tcFloor })
      });
    }
  };

  /* =================================================== 4. crate_sneak ================================================ */
  // Night docks: up the gangways to the loading dock, then up the plank aboard the ship.
  const CS_STACKS = [[-3, 18, 3, 2, 0], [4.2, 14.5, 2.4, 2.4, 0], [-1, 10.5, 4, 2, 0], [-2.8, -3.6, 3, 1.8, 4], [3.6, -8, 3, 3, 4], [-4.6, -8.6, 2.2, 2.2, 4], [-3, -24, 2.4, 2.4, 7], [3.4, -27.5, 2, 3, 7]];   // x z w d floor
  const CS_MEN = [[11.4, 15, -PI / 2, 0, 0], [-12.4, -6.5, PI / 2, 3.1, 4], [10.4, -25.5, -PI / 2, 5.7, 7]];          // x z facing phase floor
  const CS_CP = [[0, 0, 22], [0, 4, -2], [0, 7, -21]];
  const CS_GOAL = [0, 7, -31];
  const CS_LABELS = [[7.4, 0, 9.6], [-8.4, 4, -2.6], [8.4, 4, -11.4], [-6.4, 7, -32]];
  defs.crate_sneak = {
    name: 'Special Delivery', hint: 'You are a crate. Climb aboard, and freeze when watched.', items: ['moth_cloak'], seconds: 90,
    stage(params, R) {
      return {
        name: 'Pier Thirteen', line: 'Three watchmen, three lanterns, and a great many identical boxes.',
        theme: { sky: ['#081428', '#27506a'], fog: [30, 90], sun: '#bfe0ff', light: [.42, .56, .72], air: ['#8ac0d8'], abyss: { type: 'water', colors: ['#0c2438', '#164058', '#8ad0e0'] } },
        floorY: -6, start: [0, 0, 22], exit: CS_GOAL, checkpoints: CS_CP,
        palette: { top: '#6a5448', side: '#4a382e', under: '#2c201c', trim: '#a88a68', pattern: 'wood' },
        skins: { dock: { top: '#5c6878', side: '#3a4860', under: '#22283a', trim: '#8aa0b8', pattern: 'brick' }, ship: { top: '#8a5c3c', side: '#5a2c30', under: '#2c1820', trim: '#e0b060', pattern: 'wood' } },
        pieces: [
          { k: 'deck', x: 0, y: 0, z: 16, w: 18, d: 16, thick: .8, look: 'plank', hold: 'pillar' },
          { k: 'ramp', a: [-6, 0, 8], b: [-6, 4, -1], w: 4, look: 'plank', hold: 'pillar' },
          { k: 'ramp', a: [6, 0, 8], b: [6, 4, -1], w: 3.4, look: 'stairs', hold: 'pillar' },
          { k: 'block', x: 0, z: -7, w: 20, d: 12, y0: -6, y1: 4, top: true, skin: 'dock' },
          { k: 'ramp', a: [0, 4, -13], b: [0, 7, -20], w: 4, look: 'plank' },
          { k: 'deck', x: 0, y: 7, z: -27, w: 16, d: 14, thick: 1.4, skin: 'ship', hold: 'none' },
          ...CS_STACKS.map(([x, z, w, d, y]) => ({ k: 'block', x, z, w, d, y0: y - .5, y1: y + 1.7, hide: true }))
        ],
        marks: { goal: CS_GOAL },
        art(a) {
          // the cover stacks: real crates with bands, straps and stencils
          for (const [x, z, w, d, base] of CS_STACKS) {
            const nx = Math.max(1, Math.round(w / 1.3)), nz = Math.max(1, Math.round(d / 1.3)), cw = w / nx, cd = d / nz;
            for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
              const px = x - w / 2 + cw * (i + .5), pz = z - d / 2 + cd * (j + .5), h = 1.7 - ((i + j) % 2) * .18, c = ['#96704a', '#a87c50', '#84603e'][(i * 2 + j) % 3];
              a.box(px, base + h / 2, pz, cw - .06, h, cd - .06, c, 'wood');
              for (const y of [.14, h - .12]) a.box(px, base + y, pz, cw, .18, cd, '#5a3e28', 'wood');
              for (const s of [-1, 1]) a.box(px + s * (cw / 2 - .08), base + h / 2, pz + cd / 2 - .02, .16, h, .08, '#5a3e28', 'wood');
              a.box(px, base + h / 2, pz + cd / 2, cw * .8, .14, .05, '#5a3e28', 'wood', 0, 0, .7);
              if ((i + j) % 2 === 0) a.box(px, base + h + .02, pz, cw * .4, .04, cd * .4, '#c84838', 'cloth');
            }
          }
          // the watchmen's perches (the men themselves move, so the mission draws them)
          for (const [x, z, , , y] of CS_MEN) {
            for (const [ox, oz] of [[-.9, -.9], [.9, .9], [-.9, .9], [.9, -.9]]) a.box(x + ox, (y - 6) / 2 + .8, z + oz, .34, y + 7.6, .34, '#3a2a22', 'bark');
            a.box(x, y + 1.55, z, 2.4, .3, 2.4, '#7a5a40', 'wood');
          }
          // bollards and nets on the pier, doors and hoists on the dock wall
          for (let z = 9; z <= 24; z += 5) for (const s of [-1, 1]) { a.box(s * 9.45, .1, z, .55, 1.3, .55, '#22282e', 'metal'); a.box(s * 9.45, .8, z, .75, .2, .75, '#3a4450', 'metal'); }
          for (const x of [-2.6, 0, 2.6]) { a.box(x, 1.6, -.96, 2, 3, .1, '#2a1c14', 'wood'); a.glow(x, 2.6, -.9, .4, .3, .04, '#9affd8'); }
          // the ship: bulwarks, two masts with furled sails, stern cabin, bowsprit, hull sides
          for (const s of [-1, 1]) { a.box(s * 8.35, 7.5, -27, .5, 1.1, 14.6, '#5a2c30', 'wood'); a.box(s * 8.35, 8.14, -27, .7, .2, 14.8, '#e0b060', 'wood'); a.box(s * 8.1, 3.6, -27, 1, 5.6, 13, '#4a2430', 'wood'); a.box(s * 7.4, -.6, -27, 1.2, 3.2, 11, '#3a1c28', 'wood'); for (let z = -32; z <= -22; z += 3.4) a.glow(s * 8.64, 4.4, z, .06, .8, .8, '#ffd27a'); }
          a.box(0, 2.6, -34.4, 16.4, 9.6, .8, '#4a2430', 'wood'); a.box(0, 8.2, -34.4, 17, 2.2, .9, '#5a2c30', 'wood'); for (let x = -6; x <= 6; x += 3) a.glow(x, 8.3, -33.9, 1.1, 1, .06, '#ffd27a');
          for (const x of [-6.6, 6.6]) { a.box(x, 14, -31, .5, 14, .5, '#6a4428', 'wood'); for (const y of [13, 18]) { a.box(x, y, -31, 5.4, .3, .3, '#6a4428', 'wood'); a.box(x, y - .45, -31, 4.8, .7, .6, '#e8dcc0', 'cloth'); } a.box(x * .96, 21.4, -31, 1.4, .8, .1, '#c83848', 'cloth'); }
          // cranes over the dock, and a fat moon
          for (const s of [-1, 1]) { a.box(s * 13.6, 6, -13, .6, 24, .6, '#c8a030', 'metal'); a.box(s * 10.6, 17.8, -13, 6.6, .4, .5, '#c8a030', 'metal'); a.box(s * 7.6, 15.6, -13, .1, 4.4, .1, '#8a90a0', 'metal'); a.box(s * 7.6, 13.2, -13, 1.6, 1.4, 1.4, '#96704a', 'wood'); }
          for (const s of [-1, 1]) { lampPost(a, s * 9.6, 24, 3, '#9affd8'); }
          for (const [x, y, z] of [[0, 0, 22], [0, 4, -2], [0, 7, -21]]) { inlay(a, x, z, 4.6, 1.8, '#2a6a68', y + .012, 'cloth'); for (const e of [-1, 1]) inlay(a, x, z + e, 4.9, .14, '#9affd8', y + .016); }
          for (let x = -2.4; x <= 2.4; x += .8) inlay(a, x, CS_GOAL[2], .4, 2.6, '#ffd66a', CS_GOAL[1] + .014);
          a.far(18, 34, -90, 6, 6, 1, '#d8ecf8');
          a.sparkle(0, 2, 8, 12, ['#8ac0d8', '#c8f0ff'], 2, .1);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), cloak = has('moth_cloak');
      const blocks = CS_STACKS.map(([x, z, w, d, y]) => ({ x, z, w, d, y }));
      const men = CS_MEN.map(([x, z, face, ph, y]) => ({ x, z, y, face, ph, a: face, mode: 0, range: 14 }));
      let crates = [], wings = [], stamp, stampMark, parade = [], labels = [], labelSeen = 0, stamped = false, lastMode = [];
      function sweep(m, tau, J) {
        const P = J.ease() ? 11 : 8.4, on = J.ease() ? 2.8 : 3.6, warn = 1.1, q = (tau + m.ph) % P, start = P - on;
        m.range = J.ease() ? 12 : 14.5;
        if (q < start - warn) { m.mode = 0; m.a = m.face - .85; }
        else if (q < start) { m.mode = 1; m.a = m.face - .85; }
        else { m.mode = 2; m.a = m.face - .85 + 1.7 * smooth((q - start) / on); }
      }
      const lit = (q, m) => {
        const dx = q.x - m.x, dz = q.z - m.z, d = hyp(dx, dz);
        return level(q, m.y) && d < m.range && Math.abs(wrap(Math.atan2(dx, dz) - m.a)) < .34 && !hidden(m.x, m.z, q.x, q.z, blocks.filter(b => b.y === m.y));
      };
      const spotter = q => men.find(m => m.mode === 2 && lit(q, m));
      return job(defs.crate_sneak, K, {
        state: [0, 0, 0, -1],                              // [4] furthest bay [5] labels stuck (bits) [6] sticking [7] which
        line: 'Sit still on a label until it sticks. When a lantern finds you, do not move!',
        go: 'CREEP ABOARD', easeLine: 'The watchmen are yawning: slower, shorter sweeps.', won: 'Delivered!',
        finale: 4.5, color: '#ffb04a',
        setup(J) {
          for (let i = 0; i < 4; i++) {
            const g = K.group();
            g.body = K.group(g);
            K.model((b, l) => {
              const c = ['#e0a860', '#d0945a', '#ecbc78', '#c48c5c'][i];
              for (const s of [-1, 1]) {
                b.box(s * .62, .82, 0, .1, 1.56, 1.34, c, 'wood'); b.box(0, .48, s * .62, 1.14, .88, .1, c, 'wood'); b.box(0, 1.46, s * .62, 1.14, .28, .1, c, 'wood');
                for (const t of [-1, 1]) b.box(s * .63, .82, t * .63, .16, 1.6, .16, '#6a4628', 'wood');
              }
              b.box(0, 1.66, 0, 1.4, .14, 1.4, '#d8a868', 'wood'); for (const s of [-1, 1]) b.box(s * .5, 1.745, 0, .14, .03, 1.42, '#6a4628', 'wood');
              b.box(0, 1.19, 0, 1.12, .3, 1.12, '#120c10'); b.box(0, .5, .682, .7, .1, .02, '#b83830'); b.box(0, .34, .682, .46, .08, .02, '#b83830'); b.box(.2, 1.76, .2, .44, .02, .34, '#f4ecd8', 'cloth');
              for (const s of [-1, 1]) for (const f of [1, -1]) { l.box(s * .23, 1.19, f * .66, .3, .24, .05, '#ffffff'); l.box(s * .23, 1.17, f * .695, .13, .15, .02, '#1c1024'); }
            }, { parent: g.body });
            g.feet = [-1, 1].map(s => K.model(b => { b.box(0, .14, .06, .3, .28, .48, '#5ac84a'); b.box(0, .06, .26, .34, .12, .18, '#48a83a'); }, { parent: g, at: [s * .3, 0, 0] }));
            g.seen = K.model((b, l) => { l.box(0, .26, 0, .16, .42, .1, '#ff4a4a'); l.box(0, -.1, 0, .16, .16, .1, '#ff4a4a'); }, { parent: g, at: [0, 2.3, 0] });
            g.visible = false;
            crates.push(g);
          }
          men.forEach((m, i) => {
            m.g = K.group(K.root, m.x, m.y + 1.7, m.z);
            K.model((b, l) => {
              for (const s of [-1, 1]) b.box(s * .3, .5, 0, .42, 1, .5, '#1c2030', 'cloth');
              b.box(0, 1.6, 0, 1.5, 1.4, .9, ['#3a5a8a', '#5a3a6a', '#3a6a5a'][i], 'cloth'); b.box(0, 1.6, .47, .16, 1.3, .06, '#e8c478', 'metal'); b.box(0, 1, 0, 1.6, .24, 1, '#22202c', 'wood');
              b.box(0, 2.66, 0, .8, .76, .72, '#d8a880'); b.box(0, 2.42, .34, .86, .34, .2, '#8a8a98', 'fur'); b.box(0, 3.14, 0, 1, .26, .94, '#22202c', 'cloth'); b.box(0, 3.36, -.05, .66, .26, .6, '#22202c', 'cloth'); b.box(0, 3.16, .5, .9, .1, .2, '#e8c478', 'metal');
              for (const s of [-1, 1]) { l.box(s * .18, 2.74, .375, .12, .09, .02, '#ffffff'); b.box(s * .9, 1.7, .3, .34, .34, 1, ['#3a5a8a', '#5a3a6a', '#3a6a5a'][i], 'cloth'); }
              b.box(.55, 1.6, .98, .56, .1, .56, '#2c2a38', 'metal'); b.box(.55, 1.04, .98, .56, .1, .56, '#2c2a38', 'metal'); l.box(.55, 1.32, .98, .42, .46, .42, '#ffb84a');
            }, { parent: m.g });
            m.cone = K.wedge(14.5, .34, '#ffb04a', .2);
            m.cone.position.set(m.x, m.y + .05 + i * .006, m.z);
            m.beam = K.beam(2.4, '#ffb04a', .07);
          });
          labels = CS_LABELS.map(([x, y, z]) => {
            const g = K.group(K.root, x, y, z);
            g.tag = K.model((b, l) => { l.box(0, 0, 0, .9, .62, .06, '#fff6d8'); l.box(-.12, .12, .045, .5, .08, .01, '#3a2a20'); l.box(-.06, -.04, .045, .62, .06, .01, '#8a6a50'); l.box(-.12, -.18, .045, .5, .06, .01, '#8a6a50'); l.box(.28, .12, .05, .18, .18, .01, '#e83a3a'); b.box(-.34, .42, 0, .1, .3, .06, '#c8a860', 'metal'); }, { parent: g });
            g.ring = K.mesh(K.flatRing(.75, .95), K.mat('#ffd66a', .8), g); g.ring.position.y = .05;
            return g;
          });
          stamp = K.model((b, l) => { b.box(0, 1.6, 0, .5, 2, .5, '#8a5c34', 'wood'); b.box(0, 2.8, 0, 1.2, .5, 1.2, '#6a4628', 'wood'); b.box(0, .4, 0, 3.4, .5, 2.4, '#8a5c34', 'wood'); b.box(0, .08, 0, 3.2, .16, 2.2, '#c83830', 'cloth'); }, { at: [0, CS_GOAL[1] + 9, CS_GOAL[2]] });
          stampMark = K.model((b, l) => {
            for (const s of [-1, 1]) { l.box(0, .02, s * 1.1, 3.6, .03, .18, '#ff4a3a'); l.box(s * 1.8, .02, 0, .18, .03, 2.4, '#ff4a3a'); }
            const G = ['1110 0110 0100 1100', '1001 1001 0100 1010', '1110 1111 0100 1010', '1000 1001 0100 1010', '1000 1001 0111 1100'];
            G.forEach((row, r) => [...row.replace(/ /g, '')].forEach((c, k) => { if (c === '1') l.box(-1.5 + (k + Math.floor(k / 4) * .5) * .17, .03, -.4 + r * .2, .16, .03, .19, '#ff4a3a'); }));
          }, { at: [0, CS_GOAL[1] + .02, CS_GOAL[2]] });
          stampMark.visible = false;
          if (cloak) for (let i = 0; i < 4; i++) wings.push(K.model((b, l) => { for (const s of [-1, 1]) { l.box(s * .95, 1.15, 0, .5, .56, .06, '#b8a0ff', 'plain', 0, s * .5, s * .35); l.box(s * .85, .72, 0, .36, .34, .06, '#8a78d8', 'plain', 0, s * .5, -s * .35); } }));
          for (let i = 0; i < 8; i++) parade.push(K.model((b, l) => { b.box(0, .55, 0, .9, .9, .9, ['#c89058', '#b87c4c', '#d8a468'][i % 3], 'wood'); b.box(0, 1.04, 0, 1, .1, 1, '#6a4628', 'wood'); for (const s of [-1, 1]) { l.box(s * .16, .66, .47, .16, .14, .02, '#fff'); l.box(s * .16, .65, .485, .07, .08, .01, '#1c1024'); b.box(s * .22, .06, .08, .2, .14, .3, '#5ac84a'); } }));
          parade.forEach(p => p.visible = false);
          ctx.hideMe(true);
        },
        host(dt, tau, crew, J) {
          for (const m of men) sweep(m, tau, J);
          // a label sticks once a crate has sat quietly on it for a moment
          const sitting = CS_LABELS.findIndex(([x, y, z], i) => !(J.S[5] >> i & 1) && crew.some(q => q.alive && q.sp < .6 && hyp(q.x - x, q.z - z) < 1.1 && level(q, y, 1)));
          J.S[6] = sitting < 0 ? 0 : J.S[7] === sitting ? J.S[6] + dt : dt; J.S[7] = sitting;
          if (sitting >= 0 && J.S[6] > 1.8) { J.S[5] |= 1 << sitting; J.S[6] = 0; J.S[7] = -1; }
          for (const q of crew) {
            if (!q.alive) continue;
            const reach = q.y > 6.5 ? 2 : q.y > 3.5 ? 1 : 0;
            if (reach > J.S[4]) J.S[4] = reach;
            if (J.caught('h' + q.h, q.z < 20.5 && q.sp > .7 && !!spotter(q), dt, cloak ? 1.3 : .3)) J.fail();
            if (J.S[5] === 15 && level(q, CS_GOAL[1], 1) && Math.abs(q.z - CS_GOAL[2]) < 1.5 && Math.abs(q.x) < 3) J.finish();
          }
        },
        step(dt, tau, crew, J) {
          const me = crew[0];
          for (const m of men) sweep(m, tau, J);
          ctx.hideMe(J.S[0] !== 2);
          men.forEach((m, i) => {
            const on = J.S[0] !== 2;
            m.g.rotation.y = m.mode === 0 ? m.face + Math.sin(tau * .8 + i) * .2 : m.a;
            m.g.position.y = m.y + 1.7 + Math.sin(tau * 2 + i * 2) * .03;
            m.cone.visible = on && m.mode > 0; m.cone.rotation.y = m.a; m.cone.scale.setScalar(m.range / 14.5);
            const warn = m.mode === 1;
            m.cone.userData.color(warn ? '#ffd23d' : '#ffb04a', warn ? (Math.sin(tau * 18) > 0 ? .14 : .05) : .24);
            const d = m.mode ? m.range * .7 : 2.5, ang = m.mode ? m.a : m.g.rotation.y;
            m.beam.visible = on; m.beam.userData.m.opacity = m.mode === 2 ? .12 : .045;
            m.beam.userData.aim(m.x + Math.sin(ang) * 1.1, m.y + 3, m.z + Math.cos(ang) * 1.1, m.x + Math.sin(ang) * d, m.y + .1, m.z + Math.cos(ang) * d);
            if (m.mode !== lastMode[i]) { lastMode[i] = m.mode; if (on && hyp(me.x - m.x, me.z - m.z) < 18) { if (m.mode === 1) tone(300, 520, .5, 'sine', .11); if (m.mode === 2) tone(180, 160, .3, 'square', .07); } }
          });
          crates.forEach((g, i) => {
            const q = crew[i];
            g.visible = !!q && q.alive && J.S[0] !== 2;
            if (!g.visible) return;
            const walk = q.sp > .7, watched = !!spotter(q);
            g.position.set(q.x, q.y, q.z); g.rotation.y = q.face;
            // lifted on two little feet while walking, sat flat on the planks when still
            g.body.position.y = lerp(g.body.position.y, walk ? .16 + Math.abs(Math.sin(tau * 13 + i)) * .07 : -.02, Math.min(1, dt * 18));
            g.body.rotation.z = walk ? Math.sin(tau * 13 + i) * .045 : 0;
            g.feet.forEach((f, k) => { f.visible = walk; f.position.z = Math.sin(tau * 13 + k * PI) * .26; f.position.y = Math.max(0, Math.cos(tau * 13 + k * PI)) * .1; });
            g.seen.visible = watched && walk;
          });
          wings.forEach((w, i) => { const q = crew[i]; w.visible = !!q && q.alive && J.S[0] === 1; if (w.visible) { w.position.set(q.x, q.y, q.z); w.rotation.y = q.face; w.scale.x = 1 + Math.sin(tau * 8 + i) * .08; } });
          if (me.alive && J.S[0] === 1 && me.sp > .7 && me.sp < 8) ctx.push(-me.vx * .3, -me.vz * .3);      // a crate is a slow walker
          labels.forEach((g, i) => { g.visible = !(J.S[5] >> i & 1); g.tag.position.y = 2.1 + Math.sin(tau * 3 + i) * .15; g.tag.rotation.y = tau * 1.4; g.ring.scale.setScalar(J.S[7] === i ? Math.max(.2, 1.3 - J.S[6] * .6) : 1 + Math.sin(tau * 6) * .1); });
          if (J.S[5] !== labelSeen) {
            const i = [0, 1, 2, 3].find(i => (J.S[5] & ~labelSeen) >> i & 1) ?? 0; labelSeen = J.S[5];
            emit(CS_LABELS[i][0], CS_LABELS[i][1] + 2, CS_LABELS[i][2], ['#fff6d8', '#ffd66a'], { n: 24, speed: 4, up: 3, life: .8, size: .14 }); tune([660, 880, 1100], 'triangle', .13, .07);
            ctx.callout?.(J.S[5] === 15 ? 'ALL LABELS! SHIP YOURSELF' : `LABEL ${bits(J.S[5])} OF 4`);
          }
          if (J.running() && me.alive) {
            const m = me.z < 20.5 && me.sp > .7 && spotter(me);
            if (m && J.heat('me') === 0) { ctx.floatText?.(me.x, me.y + 2.4, me.z, 'FREEZE!', '#ffd23d'); tone(700, 1000, .14, 'square', .1); }
            if (J.caught('me', !!m, dt, cloak ? 1.3 : .3)) { J.back(CS_CP[J.S[4]], '"THAT CRATE HAS FEET!"'); tune([990, 990, 990], 'square', .09, .12, .09); }
          }
          if (J.S[0] === 2) {
            const t = ctx.time() - J.S[3], y = t < .7 ? 9 - smooth(t / .7) * 8.9 : t < 1.2 ? .1 : .1 + smooth((t - 1.2) / .8) * 7;
            stamp.position.y = CS_GOAL[1] + y;
            if (t >= .7 && !stamped) { stamped = true; ctx.shake?.(.7); tone(90, 40, .5, 'sawtooth', .2); emit(0, CS_GOAL[1] + .3, CS_GOAL[2], ['#ff4a3a', '#d8c0a0', '#ffffff'], { n: 60, speed: 8, up: 2, life: .9, size: .24 }); ctx.ring?.(0, CS_GOAL[1] + .1, CS_GOAL[2], '#ff4a3a', 7, .7); }
            stampMark.visible = t >= .7;
            parade.forEach((p, i) => { const k = t * 2.6 - i * .5; p.visible = k > 0; if (!p.visible) return; const ang = k * 1.1; p.position.set(Math.sin(ang) * 3.6, CS_GOAL[1] + Math.abs(Math.sin(t * 8 + i)) * .5, CS_GOAL[2] + 4 + Math.cos(ang) * 2.6); p.rotation.y = ang + PI / 2; });
          }
        },
        where: () => [0, CS_GOAL[1] + 1, CS_GOAL[2]],
        hud: J => J.S[5] === 15 ? 'Ship yourself: up to the hatch!' : J.S[6] > 0 ? 'Hold still... it is sticking' : `Labels ${bits(J.S[5])} of 4 - freeze in the light`,
        target: J => { const i = [0, 1, 2, 3].find(i => !(J.S[5] >> i & 1)); const [x, y, z] = i === undefined ? CS_GOAL : CS_LABELS[i]; return { x, y, z }; },
        camera: J => J.S[0] === 2 ? { dist: 17, pitch: .6, yaw: 0, focus: { x: 0, y: CS_GOAL[1] + 1, z: CS_GOAL[2] + 2 } } : { dist: 13, pitch: 1.02, yaw: 0 },
        peek: J => ({ men, spotter, lit, blocks, LABELS: CS_LABELS, GOAL: CS_GOAL })
      });
    }
  };

  /* =================================================== 5. snore_vault ================================================ */
  // The counting loft at night: the keeper sleeps in a pit in the middle of it, with balconies and a narrow
  // bridge above him, squeaky copper on every floor and a high loft up a second stair.
  const SV_IDOLS = [[-4.5, 0, -5], [-13.5, 4, -13], [13.5, 4, -5], [13.5, 7.5, 14.5], [4.5, 0, 3], [-13.5, 4, -2]];   // x y z
  const SV_SPRING = [13.5, 4, -14.5];
  const SV_DOOR = [0, 0, 14.6];
  defs.snore_vault = {
    name: 'The Sleeping Bursar', hint: 'Copper tiles squeak. Roll over them, or wait for a snore.', items: ['moth_cloak', 'skeleton_spoon'], seconds: 100,
    stage(params, R) {
      return {
        name: 'The Counting Loft', line: 'Bursar Grumwold sleeps with one ear open. It is a very large ear.',
        theme: { sky: ['#0c0a24', '#2c2458'], fog: [32, 90], sun: '#ffd8a0', light: [.55, .5, .72], air: ['#ffd8a0'], abyss: { type: 'dark', colors: ['#0a0814', '#181430', '#ffd27a'] } },
        floorY: -10, start: SV_DOOR, exit: SV_DOOR, checkpoints: [SV_DOOR],
        palette: { top: '#565072', side: '#3c3856', under: '#24223a', trim: '#c8a860', pattern: 'stone' },
        skins: { loft: { top: '#7a5440', side: '#523428', under: '#301e18', trim: '#c8a860', pattern: 'wood' } },
        pieces: [
          { k: 'deck', x: -3, y: 0, z: 14.5, w: 22, d: 5, thick: 1, hold: 'none' },
          { k: 'deck', x: 0, y: 0, z: 1, w: 16, d: 22, thick: 1.2, hold: 'none' },
          { k: 'ramp', a: [-11, 0, 12], b: [-11, 4, 2], w: 4, skin: 'loft', look: 'stairs', hold: 'pillar' },
          { k: 'block', x: -12, z: -8, w: 8, d: 20, y0: -10, y1: 4, top: true, skin: 'loft' },
          { k: 'ramp', a: [-8, 4, -15], b: [8, 4, -15], w: 3, skin: 'loft', look: 'plank', hold: 'chain' },
          { k: 'block', x: 12, z: -8, w: 8, d: 20, y0: -10, y1: 4, top: true, skin: 'loft' },
          { k: 'ramp', a: [12, 4, 2], b: [12, 7.5, 11], w: 4, skin: 'loft', look: 'stairs', hold: 'pillar' },
          { k: 'deck', x: 12.25, y: 7.5, z: 14, w: 7.5, d: 6, skin: 'loft', hold: 'pillar' }
        ],
        marks: { spring: SV_SPRING },
        art(a) {
          // the pit walls below the bridge and the great bed at the bottom of it
          a.box(0, -5, -20.6, 17, 9, 1.2, '#2c2848', 'brick'); a.box(0, -6, -10.6, 16, 8, .5, '#322e50', 'brick'); a.box(0, -9.4, -15.6, 17, .5, 10, '#2a2444', 'stone');
          a.box(0, -3.9, -16, 12, 1.1, 6.4, '#6a3a28', 'wood'); a.box(0, -3.15, -15.9, 11.4, .5, 6, '#e8e0f4', 'cloth'); for (const x of [-4.4, 4.4]) for (const z of [-18.4, -13.6]) a.box(x, -6.8, z, .7, 5, .7, '#8a4c30', 'wood');
          a.box(-4.6, -2.6, -17, 2.4, .9, 3, '#f8f4ff', 'cloth', 0, .15, 0);
          // the walls: shelves of ledgers, a giant abacus and candle brackets
          a.box(0, 3, -23, 36, 24, 1.2, '#2c2848', 'brick'); a.box(0, 14.8, -22.6, 36, .5, 2, '#c8a860', 'metal');
          for (let row = 0; row < 4; row++) { const y = 6.4 + row * 1.7; a.box(0, y, -22.2, 13, .14, .14, '#c8a860', 'metal'); for (let i = 0; i < 9; i++) a.box(-5.6 + i * 1.1 + (i > 3 + row ? 1.6 : 0), y, -22.2, .8, 1, .8, ['#c83858', '#3a8a8a', '#d8a030', '#6a58b0'][row], 'wood', 0, 0, .785); }
          for (const s of [-1, 1]) for (let j = 0; j < 7; j++) {
            const z = -18 + j * 5.6;
            a.box(s * 18.2, 2, z, 1.6, 18, 5.6, j % 2 ? '#38345a' : '#322e50', 'brick');
            for (let y = 5; y < 10; y += 1.5) { a.box(s * 17.2, y, z, .6, .16, 4.6, '#7a5440', 'wood'); for (let k = 0; k < 7; k++) a.box(s * 17.2, y + .5 + (k % 3) * .06, z - 1.8 + k * .6, .5, .8 + (k % 3) * .12, .44, ['#8a2a44', '#2a7a5a', '#3a5a9a', '#c89030'][(j + k) % 4], 'cloth'); }
            if (j % 2 === 0) { a.box(s * 17, 11.6, z, .4, .16, 1.2, '#c8a860', 'metal'); a.glow(s * 16.9, 12, z, .16, .34, .16, '#ffcf6a'); }
          }
          // coin sacks and heaps out of reach
          for (const [cx, cz] of [[-15.6, 12], [-15.6, 6], [4, 18.5], [-6, 18.5]]) for (let i = 0; i < 18; i++) { const t = i * 2.4, r = Math.sqrt(i) * .36; a.box(cx + Math.sin(t) * r, -.2 - r * .5 + (i % 3) * .08, cz + Math.cos(t) * r, .6, .2, .6, i % 4 ? '#ffcf3a' : '#ffe27a', 'metal', 0, t, (i % 5 - 2) * .12); }
          a.box(0, -2.6, 17.4, 36, 5.2, .6, '#322e50', 'brick'); a.box(0, 1.6, 17.2, 4.4, 3.4, .4, '#3a2a22', 'wood');
          inlay(a, SV_DOOR[0], SV_DOOR[2], 5, 2.6, '#7a2844', .014, 'cloth');
          a.sparkle(0, -1, -15, 9, ['#ffd66a', '#fff2a8'], 3, -.2);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), cloak = has('moth_cloak'), spoon = has('skeleton_spoon');
      // which tiles squeak: seeded, on every floor, never by the door, the idols or the spring
      const tiles = [];
      for (const [x0, x1, z0, z1, y] of [[-6, 6, -8, 10, 0], [-14, -10, -16, 0, 4], [10, 14, -16, 0, 4]]) for (let x = x0; x <= x1; x += 2) for (let z = z0, j = 0; z <= z1; z += 2, j++) {
        const roll = R();
        if (SV_IDOLS.some(([a, b, c]) => b === y && hyp(x - a, z - c) < 1.7) || (y === SV_SPRING[1] && hyp(x - SV_SPRING[0], z - SV_SPRING[2]) < 2) || (spoon && (x === x0 || x === x1) && !y)) continue;
        if (roll < (j % 4 === 2 ? .7 : .3)) tiles.push([x, z, y]);                       // a band of copper every few rows
      }
      for (const x of [-4, 3]) tiles.push([x, -15, 4]);                                  // and two on the bridge
      const tileAt = q => tiles.findIndex(([x, z, y]) => Math.abs(q.x - x) < 1 && Math.abs(q.z - z) < 1 && level(q, y, .9));
      const snoreAt = tau => { const q = tau % 6; return q > 3.4 && q < 5.8 ? Math.sin((q - 3.4) / 2.4 * PI) : 0; };
      const under = new Map();
      let ears, idols = [], flashes = [], body, chest, head, lids = [], mouth, zs = [], spring, coil, plank, lamps, carried = [], woke = 0, wakeSeen = 0, got = 0, springHold = 0, meterShown = 0, rock = 0, loudT = 0, snoring = false;
      return job(defs.snore_vault, K, {
        // [4] idols taken (bits) [5] how awake he is 0..1 [6] idols needed [7] spring still bouncing
        state: [0, 0, 0, 0],
        line: 'Copper tiles SQUEAK. Roll across them, or step while he snores. Grab the idols!',
        go: 'TIPTOE', easeLine: 'He has had warm milk: much sleepier now.', won: 'He never knew.',
        finale: 4.5, color: '#b8a0ff',
        setup(J) {
          if (ctx.isHost() && !J.S[6]) J.S[6] = ctx.party().length > 1 ? 6 : 5;
          K.model((b, l) => {                              // copper tiles with rivets and a squeak mark
            for (const [x, z, y] of tiles) {
              b.box(x, y + .012, z, 1.84, .03, 1.84, '#c87840', 'metal'); b.box(x, y + .03, z, 1.4, .03, 1.4, '#e89a58', 'metal');
              for (const sx of [-.74, .74]) for (const sz of [-.74, .74]) b.box(x + sx, y + .05, z + sz, .16, .06, .16, '#ffd8a0', 'metal');
              for (const s of [-1, 1]) l.box(x + s * .26, y + .05, z, .3, .02, .09, '#fff2c8', 'plain', 0, s * .7); l.box(x, y + .05, z - .3, .09, .02, .26, '#fff2c8');
            }
            if (spoon) for (const x of [-6, 6]) { b.box(x, .016, 1, 1.9, .03, 21, '#98243e', 'cloth'); for (const e of [-.86, .86]) b.box(x + e, .034, 1, .1, .02, 21, '#e8c478', 'metal'); }
          }, { shadow: false });
          if (spoon) K.model((b, l) => { b.box(0, 1.2, 0, .24, 2.4, .2, '#f4ecd8', 'bone'); l.box(0, 2.7, 0, .7, .9, .14, '#f4ecd8'); l.box(0, 2.72, .08, .42, .6, .06, '#9affd8'); }, { at: [-7.6, 0, 9] });
          ears = K.meter(l => { for (let i = 0; i < 8; i++) { const t = (i - 3.5) * .27; l.box(Math.sin(t) * 1.05, Math.cos(t) * .65, 0, .17, .26, .1, i < 4 ? '#8affb0' : i < 6 ? '#ffd23d' : '#ff4a4a', 'plain', 0, 0, -t); } });
          flashes = Array.from({ length: 6 }, () => { const f = K.mesh(new THREE.PlaneGeometry(1.86, 1.86), K.mat('#fff2a8', 0)); f.rotation.x = -PI / 2; f.position.y = .07; f.userData.t = 0; return f; });
          idols = SV_IDOLS.map(([x, y, z]) => {
            const g = K.group(K.root, x, y, z);
            K.model((b, l) => { b.box(0, .06, 0, 1.3, .12, 1.3, '#7a2844', 'cloth'); for (const s of [-1, 1]) for (const t of [-1, 1]) l.box(s * .66, .08, t * .66, .14, .1, .14, '#ffd66a'); }, { parent: g });
            g.gold = K.model((b, l) => {
              b.box(0, .2, 0, .7, .24, .5, '#ffcf3a', 'metal'); b.box(0, .58, 0, .5, .56, .36, '#ffdf5a', 'metal'); b.box(0, 1.08, 0, .7, .52, .5, '#ffcf3a', 'metal');
              for (const s of [-1, 1]) { b.box(s * .52, 1.16, 0, .4, .18, .1, '#ffdf5a', 'metal', 0, 0, s * .4); l.box(s * .17, 1.12, .27, .14, .12, .04, '#9affd8'); } l.box(0, .92, .27, .34, .08, .03, '#a86a10');
            }, { parent: g, at: [0, .15, 0] });
            g.glow = K.mesh(K.flatRing(.8, 1.05), K.mat('#ffd66a', .7), g); g.glow.position.y = .14;
            return g;
          });
          for (let i = 0; i < 6; i++) { const c = K.model(b => { b.box(0, .12, 0, .34, .14, .26, '#ffcf3a', 'metal'); b.box(0, .36, 0, .24, .34, .18, '#ffdf5a', 'metal'); b.box(0, .66, 0, .36, .28, .26, '#ffcf3a', 'metal'); }); c.visible = false; carried.push(c); }
          // Bursar Grumwold, asleep
          body = K.group(K.root, 0, -2.4, -15.8); body.scale.setScalar(1.15);
          chest = K.group(body);
          K.model((b, l) => {
            b.box(.6, .7, 0, 6.6, 1.8, 4, '#5a4a9a', 'cloth'); b.box(.9, 1.85, -.1, 5, 1.1, 3.4, '#6a58b0', 'cloth'); b.box(1.2, 2.6, -.2, 3, .6, 2.6, '#6a58b0', 'cloth');
            for (let x = -2; x <= 4; x += 1.2) b.box(x, 1.62, 1.86, .5, .5, .3, '#e8c478', 'metal', 0, 0, PI / 4);
            b.box(1, .3, 2.05, 5.4, .5, .2, '#f4f0ff', 'cloth'); b.box(4.6, .6, .8, 1.4, 1, 2, '#e8c478', 'cloth');
          }, { parent: chest });
          head = K.model((b, l) => {
            b.box(0, 0, 0, 3, 2.6, 2.8, '#d89878', 'fur'); b.box(0, -.35, 1.5, 2.3, 1.2, .6, '#e8b098'); b.box(0, .2, 1.85, .9, .7, .5, '#c87868');
            for (const s of [-1, 1]) { b.box(s * .95, -.5, 1.95, 1.3, .46, .4, '#e8e4f0', 'fur', 0, 0, s * -.25); b.box(s * 1.75, -.85, 1.8, .5, .66, .34, '#e8e4f0', 'fur', 0, 0, s * .5); b.box(s * .5, -1.35, 1.75, .26, .9, .26, '#f4ecd8', 'bone'); b.box(s * 1.75, .2, 0, .5, 1.5, 1.2, '#c87868'); b.box(s * .72, .95, 1.42, 1, .26, .2, '#e8e4f0', 'fur', 0, 0, s * .16); }
            b.box(-.1, 1.55, -.1, 3.2, .6, 3, '#c83858', 'cloth'); b.box(-.8, 2.1, -.2, 2, .7, 2, '#c83858', 'cloth', 0, 0, .3); b.box(-2, 2.2, -.2, 1.5, .5, 1.2, '#c83858', 'cloth', 0, 0, .7); b.box(-2.7, 1.5, -.2, .7, .7, .7, '#f4f0ff', 'fur'); b.box(0, 1.3, 0, 3.3, .3, 3.1, '#f4f0ff', 'fur');
          }, { parent: body, at: [-3.4, 1.5, .6] });
          lids = [-1, 1].map(s => {
            const g = K.group(head, s * .72, .45, 1.44);
            g.eye = K.model((b, l) => { l.box(0, 0, 0, .76, .5, .06, '#fff8d8'); l.box(0, 0, .05, .26, .34, .04, '#c82838'); l.box(0, 0, .08, .1, .16, .02, '#1c1024'); }, { parent: g, shadow: false });
            g.lid = K.model(b => { b.box(0, -.25, .1, .84, .5, .1, '#c88868', 'fur'); b.box(0, -.52, .12, .86, .09, .1, '#3a2030'); }, { parent: g, at: [0, .25, 0] });
            return g;
          });
          mouth = K.model((b, l) => { b.box(0, 0, 0, .9, .5, .3, '#4a1828'); }, { parent: head, at: [0, -1.05, 1.62] });
          zs = Array.from({ length: 3 }, () => K.model((b, l) => { l.box(0, .36, 0, .8, .16, .12, '#c8b8ff'); l.box(0, 0, 0, .16, .9, .12, '#c8b8ff', 'plain', 0, 0, -.72); l.box(0, -.36, 0, .8, .16, .12, '#c8b8ff'); }));
          // the bed spring that rocks him, on the floor beside the bed
          spring = K.group(K.root, SV_SPRING[0], SV_SPRING[1], SV_SPRING[2]);
          K.model((b, l) => { b.box(0, .05, 0, 2.6, .1, 2.6, '#2c4a48', 'metal'); for (const s of [-1, 1]) { l.box(s * 1.28, .1, 0, .12, .08, 2.6, '#9affd8'); l.box(0, .1, s * 1.28, 2.6, .08, .12, '#9affd8'); } }, { parent: spring });
          coil = K.group(spring, 0, .1, 0);
          K.model(b => { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU * 3; b.box(Math.sin(t) * .5, i * .05, Math.cos(t) * .5, .34, .08, .14, '#c8d0e0', 'metal', 0, t + PI / 2, 0); } }, { parent: coil });
          plank = K.model((b, l) => { b.box(0, 0, 0, 1.7, .16, 1.7, '#a82844', 'cloth'); l.box(0, .09, 0, .6, .02, .6, '#ffd66a', 'plain', 0, PI / 4); }, { parent: spring, at: [0, .95, 0] });
          K.model((b, l) => { b.box(0, 0, 0, 8, .12, .12, '#c8a878', 'cloth'); }, { at: [9.4, .9, -15.4] }).rotation.z = .55;
          // how awake he is: ten lamps along the foot of the bed
          K.model(b => { for (let i = 0; i < 10; i++) b.box(-4.05 + i * .9, .2, -10.4, .62, .4, .5, '#2c2444', 'metal'); });
          lamps = K.meter(l => { for (let i = 0; i < 10; i++) l.box(-4.05 + i * .9, .58, -10.4, .5, .4, .4, i < 5 ? '#8affb0' : i < 8 ? '#ffd23d' : '#ff4a4a'); });
        },
        setback(J) {                                        // two idols roll back to their cushions
          for (let n = 0; n < 2; n++) for (let i = SV_IDOLS.length - 1; i >= 0; i--) if (J.S[4] >> i & 1) { J.S[4] &= ~(1 << i); break; }
          J.S[5] = .3; J.fail();
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive), hush = 1 - snoreAt(tau) * .65;
          let noise = 0, rocking = false;
          for (const q of up) {
            if (tileAt(q) >= 0 && q.sp > .6 && !q.dodge) noise += cloak ? .3 : .6;
            if (hyp(q.x - SV_SPRING[0], q.z - SV_SPRING[2]) < 1.5 && level(q, SV_SPRING[1], 1)) rocking = true;
          }
          if (rocking) S[7] = up.length === 1 ? 4 : 1.2; else S[7] = Math.max(0, S[7] - dt);
          const calm = S[7] > 0 ? .3 : .035;
          S[5] = clamp(S[5] + (noise ? noise * hush * (J.ease() ? .6 : 1) : -calm * (J.ease() ? 2 : 1)) * dt, 0, 1);
          for (const q of up) {
            SV_IDOLS.forEach(([x, y, z], i) => { if (i < S[6] && !(S[4] >> i & 1) && hyp(q.x - x, q.z - z) < 1.05 && level(q, y, 1)) S[4] |= 1 << i; });
            if (bits(S[4]) >= S[6] && hyp(q.x - SV_DOOR[0], q.z - SV_DOOR[2]) < 2 && level(q, 0, 1)) J.finish();
          }
          if (S[5] >= 1) {                                    // awake: an idol goes back under his pillow
            S[5] = 0; J.fail();
            for (let i = SV_IDOLS.length - 1; i >= 0; i--) if (S[4] >> i & 1) { S[4] &= ~(1 << i); break; }
          }
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0], wake = S[5], snore = S[0] === 2 ? Math.max(0, Math.sin(tau * 2)) : snoreAt(tau);
          if (S[2] !== wakeSeen) {
            wakeSeen = S[2]; woke = 2.6;
            if (J.running()) { ctx.shake?.(.9); tune([110, 98, 82], 'sawtooth', .2, .16, .5); ctx.say?.('Bursar Grumwold', 'WHO SQUEAKS?! ...oh, five more minutes.', '#ffb0c8'); if (me.alive) J.back(SV_DOOR, 'HE\'S AWAKE!', 28); ctx.ring?.(0, .1, -6, '#ff5a6a', 26, .9); }
          }
          woke = Math.max(0, woke - dt);
          const up = Math.min(1, woke);
          chest.scale.y = 1 + snore * .14 + Math.sin(tau * 2.1) * .025; chest.scale.x = 1 + snore * .03;
          head.position.y = 1.5 + snore * .25 + up * 3; head.rotation.x = -snore * .12 + up * .2; head.rotation.z = Math.sin(rock) * .07;
          rock += dt * (S[7] > 0 ? 4.5 : 0); body.rotation.z = Math.sin(rock) * (S[7] > 0 ? .035 : 0);
          meterShown = lerp(meterShown, wake, Math.min(1, dt * 8));
          const open = up > 0 ? 1 : clamp((meterShown - .45) / .55, 0, 1);
          lids.forEach(g => { g.lid.scale.y = 1 - open * .9; g.eye.visible = open > .05; });
          mouth.scale.set(1 + up * .8, .3 + snore * 1.2 + up * 2.2, 1);
          zs.forEach((z, i) => { const k = ((tau * .45 + i / 3) % 1); z.visible = snore > .05 && !up; z.position.set(-2.4 + k * 3.4 + i * .3, 1.2 + k * 5, -15); z.scale.setScalar(.5 + k * .9); });
          const loud = snoreAt(tau) > .2;
          if (loud !== snoring) { snoring = loud; if (loud && S[0] === 1) { tone(90, 55, 1.6, 'sawtooth', .11); ctx.floatText?.(-3, 3, -14, 'SNNNORE', '#c8b8ff'); } }
          lamps.set(Math.round(meterShown * 10));
          ears.set(S[0] === 1 && me.alive && meterShown > .04 ? Math.ceil(meterShown * 8) : 0); ears.position.set(me.x, me.y + 1.55, me.z);
          if (wake > .72) { loudT -= dt; if (loudT <= 0) { loudT = .6; tone(500, 700, .12, 'square', .07); } }
          // squeaks: every device hears every goblin
          for (const q of crew) {
            const t = tileAt(q), was = under.get(q.peer);
            if (t !== was) {
              under.set(q.peer, t);
              if (t >= 0 && !q.dodge && S[0] === 1) {
                const f = flashes.find(f => f.userData.t <= 0) ?? flashes[0];
                f.userData.t = .55; f.position.set(tiles[t][0], tiles[t][2] + .07, tiles[t][1]);
                tone(1100 + (t % 7) * 90, 1700, .14, 'square', .07); ctx.floatText?.(q.x, q.y + 2.2, q.z, 'squeak', '#ffb870');
              }
            }
          }
          flashes.forEach(f => { f.userData.t = Math.max(0, f.userData.t - dt); f.material.opacity = f.userData.t; });
          const have = bits(S[4]);
          idols.forEach((g, i) => {
            const taken = S[4] >> i & 1; g.visible = i < S[6]; g.gold.visible = !taken; g.glow.visible = !taken;
            g.gold.position.y = .2 + Math.sin(tau * 3 + i) * .1; g.gold.rotation.y = tau + i; g.glow.scale.setScalar(1 + Math.sin(tau * 5 + i) * .1);
          });
          if (have > got) { tune([660, 880, 1320], 'triangle', .13, .08); const i = SV_IDOLS.map((p, k) => k).filter(k => S[4] >> k & 1).pop(); emit(SV_IDOLS[i][0], SV_IDOLS[i][1] + 1, SV_IDOLS[i][2], ['#ffd23d', '#fff2a8'], { n: 26, speed: 3, up: 4, life: .8, size: .13 }); if (have >= S[6]) { ctx.callout?.('ALL IDOLS! BACK TO THE DOOR'); tune([392, 494, 587], 'square', .09); } }
          got = have;
          carried.forEach((c, i) => { c.visible = i < have && S[0] !== 2; if (c.visible) c.position.set(me.x + Math.sin(i * PI / 3 + tau) * .8, me.y + 1.9 + Math.sin(tau * 4 + i) * .08, me.z + Math.cos(i * PI / 3 + tau) * .8); });
          const sprung = S[7] > 0;
          coil.scale.y = lerp(coil.scale.y, sprung ? .45 + Math.abs(Math.sin(tau * 7)) * .55 : 1, Math.min(1, dt * 14)); plank.position.y = .1 + coil.scale.y * .85;
          if (S[0] === 2 && Math.random() < dt * 12) emit((Math.random() - .5) * 16, 9, -6 + (Math.random() - .5) * 16, ['#ffd23d', '#ffe27a'], { n: 4, speed: 1, up: 0, g: 8, life: 1.2, size: .2 });
        },
        where: () => [0, 1, 10],
        hud: J => bits(J.S[4]) < J.S[6] ? `Idols ${bits(J.S[4])} of ${J.S[6]} - ${J.S[5] > .65 ? 'HE STIRS!' : 'hush'}` : 'Back to the door!',
        target: J => { const at = ([x, y, z]) => ({ x, y, z }); if (J.S[5] > .7 && J.S[7] <= 0) return at(SV_SPRING); const i = SV_IDOLS.findIndex((p, i) => i < J.S[6] && !(J.S[4] >> i & 1)); return at(i < 0 ? SV_DOOR : SV_IDOLS[i]); },
        camera: J => J.S[0] === 0 ? { dist: 24, pitch: .72, yaw: 0, focus: { x: 0, y: 0, z: -6 } } : J.S[0] === 2 ? { dist: 22, pitch: .75, yaw: 0, focus: { x: 0, y: 2, z: -5 } } : { dist: 11.5, pitch: 1.02, yaw: 0 },
        peek: J => ({ tiles, tileAt, snoreAt, IDOLS: SV_IDOLS, SPRING: SV_SPRING, DOOR: SV_DOOR })
      });
    }
  };

  /* =================================================== 6. coin_heist ================================================= */
  // One enormous coin, pushed UP a dragon's tower: two long ramps it would love to roll back down, to a window
  // at the very top.
  const COIN_R = 1.7;
  const CH_FLOORS = [                                       // [x0, x1, z0, z1, y at z1, y at z0]
    [-10, 12, 2, 16, 0, 0], [3, 11, -7, 2, 0, 3], [-12, 11, -17, -7, 3, 3], [-11, -3, -26, -17, 3, 6], [-11, 10, -36, -26, 6, 6]
  ];
  const chFloor = (x, z, near = 0) => {
    let best = null;
    for (const [x0, x1, z0, z1, a, b] of CH_FLOORS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) { const y = lerp(a, b, (z1 - z) / (z1 - z0)); if (best === null || Math.abs(y - near) < Math.abs(best - near)) best = y; }
    return best;
  };
  const CH_WALLS = [[-4, 9, 8, 1.2], [1, -28.6, 4, 1.2]];   // x z w d: furniture to get round
  const CH_DOOR = [8.4, 9, 5, 1.2];
  const CH_SAVE = [[0, 13], [-2, -10], [-7, -30]];
  const CH_GOAL = [6, -33];
  defs.coin_heist = {
    name: 'The Big Coin', hint: 'Heave the coin up to the window. Bumps wake the dragon.', items: ['skeleton_spoon'], seconds: 120,
    stage(params, R) {
      return {
        name: 'A Dragon\'s Bedroom', line: 'Her Heatness sleeps on her savings. You only want one.',
        theme: { sky: ['#1c0c24', '#8a3a3c'], fog: [34, 95], sun: '#ffc080', light: [.8, .55, .45], air: ['#ffb060'], abyss: { type: 'cloud', colors: ['#3a1c3c', '#7a3a4c', '#e89060'] } },
        floorY: -14, start: [0, 0, 14.5], exit: [CH_GOAL[0], 6, CH_GOAL[1]], checkpoints: [[0, 0, 14.5]],
        palette: { top: '#7a4a3c', side: '#54302c', under: '#341c1e', trim: '#d8a860', pattern: 'wood' },
        skins: { gold: { top: '#b8862c', side: '#7a5420', under: '#4a3018', trim: '#ffe27a', pattern: 'metal' }, stone: { top: '#6a4a5c', side: '#4a2a44', under: '#2e1a2c', trim: '#c8985c', pattern: 'brick' } },
        pieces: [
          { k: 'deck', x: 1, y: 0, z: 9, w: 22, d: 14, thick: 1.4, look: 'plank', hold: 'pillar' },
          { k: 'ramp', a: [7, 0, 2], b: [7, 3, -7], w: 8, skin: 'gold', hold: 'pillar' },
          { k: 'block', x: -.5, z: -12, w: 23, d: 10, y0: -14, y1: 3, top: true, skin: 'stone' },
          { k: 'ramp', a: [-7, 3, -17], b: [-7, 6, -26], w: 8, skin: 'gold', hold: 'pillar' },
          { k: 'block', x: -.5, z: -31, w: 21, d: 10, y0: -14, y1: 6, top: true, skin: 'stone' },
          ...CH_WALLS.map(([x, z, w, d]) => { const y = chFloor(x, z); return { k: 'block', x, z, w, d, y0: y - .5, y1: y + 1.05, hide: true }; }),
          { k: 'block', id: 'maid', x: CH_DOOR[0], z: CH_DOOR[1], w: CH_DOOR[2], d: CH_DOOR[3], y0: -.5, y1: 1.05, hide: true }
        ],
        marks: { coin: [0, 0, 13], goal: [CH_GOAL[0], 6, CH_GOAL[1]] },
        art(a) {
          // the furniture in the way: chests of drawers, book stacks and coin banks
          CH_WALLS.forEach(([x, z, w, d], k) => {
            const along = w >= d, len = along ? w : d, n = Math.max(1, Math.round(len / 2.3)), cw = len / n, y = chFloor(x, z);
            for (let i = 0; i < n; i++) {
              const u = -len / 2 + cw * (i + .5), px = along ? x + u : x, pz = along ? z : z + u, bw = along ? cw : w, bd = along ? d : cw;
              if ((i + k) % 2 === 0) { a.box(px, y + .5, pz, bw - .1, 1, bd - .1, '#8a4a30', 'wood'); a.box(px, y + 1.08, pz, bw, .14, bd + .1, '#d8a860', 'metal'); for (const h of [.3, .72]) a.box(px, y + h, pz + bd / 2 - .02, bw * .6, .2, .06, '#ffd66a', 'metal'); }
              else for (let j = 0; j < 4; j++) a.box(px + (j % 2 - .5) * .14, y + .14 + j * .28, pz, bw - .24 - (j % 3) * .12, .26, bd - .16, ['#3a5a9a', '#8a2a44', '#2a7a5a', '#c89030'][(i + j) % 4], 'cloth', 0, (j % 3 - 1) * .03, 0);
            }
          });
          // chevrons up the ramps
          for (const [x, z0, y0] of [[7, 2, 0], [-7, -17, 3]]) for (let k = 1; k < 9; k += 2) for (const s of [-1, 1]) a.box(x + s * .55, y0 + k / 3 + .03, z0 - k, 1.4, .02, .24, '#ffe27a', 'metal', .32, s * .6, 0);
          // the walls of her tower: they rise with the floors, with window slits
          for (let j = 0; j < 12; j++) {
            const z = 14 - j * 4.6, up = clamp((2 - z) / 8, 0, 6);
            a.box(-15.4, up - 4, z, 1.8, 16, 4.7, j % 2 ? '#54304a' : '#4a2a44', 'brick'); a.box(-14.6, up + 4.2, z, .8, .3, 4.7, '#94683c', 'stone');
            a.box(-14.4, up + 1.4, z, .2, 3.6, 2.2, '#2a1428'); a.glow(-14.3, up + 1.4, z, .06, 3.2, 1.8, '#c86048');
          }
          // the window at the top
          for (const s of [-1, 1]) { a.box(CH_GOAL[0] + s * 3.4, 6, -37.4, 1, 10, 1.6, '#7a4860', 'stone'); a.box(CH_GOAL[0] + s * 4.6, 8.6, -36.8, 1.6, 5, .4, '#a83048', 'cloth', 0, 0, s * -.06); a.box(CH_GOAL[0] + s * 10.4, -1, -37.6, 12, 16, 1.6, '#4a2a44', 'brick'); }
          a.box(CH_GOAL[0], 11.6, -37.4, 7.8, 1.4, 1.8, '#4a2a44', 'brick'); a.box(CH_GOAL[0], 5.6, -36.6, 5.8, .8, 1.6, '#d8a860', 'stone'); a.box(CH_GOAL[0], -2, -37.4, 6.8, 14.4, 1.4, '#3a2038', 'brick');
          a.box(1, -1.6, 17, 24, 4, .8, '#4a2a44', 'brick');
          // her hoard, heaped in the well below the east side
          for (let j = 0; j < 12; j++) {
            const z = -32 + j * 3.4;
            a.box(18, -5.6, z, 7, 2.6, 3.6, j % 2 ? '#c88a20' : '#b87c18', 'metal'); a.box(17.4, -4.1, z + 1, 4.6, .7, 2.2, '#e8a828', 'metal', 0, (j % 3) * .3, 0);
            for (let i = 0; i < 6; i++) a.box(14.6 + ((i * 7 + j * 3) % 10) * .5, -3.9 + ((i + j) % 4) * .12, z + ((i * 5 + j) % 7) * .4 - 1.2, .7, .14, .7, i % 3 ? '#ffcf3a' : '#ffe27a', 'metal', .2 * (i % 3 - 1), i, .2 * (j % 3 - 1));
          }
          a.box(18, -10, -13, 7.4, 6.4, 46, '#3a2038', 'brick');
          for (const [x, z] of CH_SAVE) for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(x + Math.sin(t) * 2.1, chFloor(x, z) + .015, z + Math.cos(t) * 2.1, .42, .02, .12, '#9affd8', 'plain', 0, t, 0); }
          a.box(CH_GOAL[0], 6.02, CH_GOAL[1], 4.6, .03, 3.6, '#a83048', 'cloth');
          a.far(-22, 24, -80, 6, 6, 1, '#ffd8a0');
          a.sparkle(16, -2.6, -4, 3, ['#ffe27a', '#fff2a8'], 4, .1); a.sparkle(16, -2.6, -20, 3, ['#ffe27a', '#fff2a8'], 3, .1);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), spoon = has('skeleton_spoon');
      const walls = [...CH_WALLS, ...(spoon ? [] : [CH_DOOR])];
      let coin, shadow, ringM, chute, dragon = {}, lamps = [], door, cx = 0, cz = 13, cy = 0, spin = 0, bangSeen = 0, failSeen = 0, anger = 0, awake = 0, fell = false, saveSeen = 0, maidGone = false;
      const max = J => J.ease() ? 5 : 3;
      // may the coin's middle be at (x, z), coming from height y? It keeps back from every edge far enough that
      // a goblin can always get behind it, so it can never be trapped against one.
      const coinFits = (x, z, y) => {
        const h = chFloor(x, z, y);
        if (h === null || Math.abs(h - y) > .8) return null;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = chFloor(x + dx * (COIN_R + .75), z + dz * (COIN_R + .75), h); if (o === null || Math.abs(o - h) > 1.6) return null; }
        return h;
      };
      // the way up, from wherever the coin is now
      const route = (x, z, y) => y < .3 ? (z > 10.6 ? (x < 2.2 || x > 3.8 ? [3, 11.6] : [3, 6.6]) : z > 7.2 ? [3, 6.4] : z > 4 ? [7, 2] : [7, -10])
        : y < 2.9 ? [7, -10] : y < 3.3 ? (x > -5.6 ? (z > -9 && x > 1 ? [clamp(x, 5.6, 8.4), -10] : [-7, -10.5]) : [-7, -29]) : y < 5.9 ? [-7, -29] : x < 4 && z > -31.6 ? [-5, -33] : CH_GOAL;
      return job(defs.coin_heist, K, {
        // [4] coin x [5] coin z [6] vx [7] vz [8] bangs [9] how stirred [10] furthest ring reached [11] total bumps
        state: [0, 13, 0, 0, 0, 0, 0, 0],
        line: 'Walk into the coin to push it, all the way UP. Do not let it roll back and clang.',
        go: 'HEAVE!', easeLine: 'She is in deep sleep: bumps barely matter, and the ramps feel gentler.', won: 'Out the window it goes!',
        finale: 5, color: '#ffcf3a',
        setup(J) {
          coin = K.group();
          const wheel = coin.wheel = K.group(coin);
          K.model((b, l) => {
            for (let i = 0; i < 4; i++) b.box(0, .36 + i * .0015, 0, COIN_R * 1.83, .5, COIN_R * .76, '#c88408', 'metal', 0, i * PI / 4, 0);
            for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; b.box(Math.sin(t) * (COIN_R - .14), .66, Math.cos(t) * (COIN_R - .14), .4, .14, .22, i % 2 ? '#ffe27a' : '#ffcf3a', 'metal', 0, t, 0); }
            // a grinning goblin queen stamped in the middle
            const G = '#fff0a0', D = '#7a4600';
            b.box(0, .65, .14, 1.2, .12, 1.04, G);
            for (const s of [-1, 1]) {
              b.box(s * .78, .648, -.04, .42, .11, .38, G); b.box(s * 1.08, .646, -.2, .3, .1, .24, G);
              b.box(s * .28, .735, 0, .32, .05, .26, D); l.box(s * .22, .77, -.05, .09, .02, .09, '#ffffff');
              b.box(s * .2, .76, .42, .12, .03, .13, G);
            }
            b.box(0, .73, .24, .16, .06, .14, D); b.box(0, .73, .46, .7, .05, .2, D);
            b.box(0, .66, -.56, 1.14, .13, .2, G); for (const x of [-.45, 0, .45]) { b.box(x, .66, -.8, .22, .13, .32, G); b.box(x, .662, -1.02, .12, .12, .14, G); }
          }, { parent: wheel });
          shadow = K.mesh(K.flatDisc(COIN_R + .12), K.mat('#000000', .35, false)); shadow.position.y = .02;
          ringM = K.mesh(K.flatRing(COIN_R + .35, COIN_R + .55), K.mat('#9affd8', .7)); ringM.position.y = .05;
          chute = K.pool(2.2, '#9affd8', .18); chute.position.set(CH_GOAL[0], 6.06, CH_GOAL[1]);
          door = K.model((b, l) => {
            b.box(0, .55, 0, CH_DOOR[2], 1.1, CH_DOOR[3] - .1, '#d8c8b0', 'wood'); for (const x of [-1.4, 0, 1.4]) b.box(x, .55, .58, .18, 1.1, .08, '#8a7a60', 'metal'); l.box(.9, .55, .66, .34, .34, .08, '#ffd66a'); b.box(.9, .5, .72, .1, .18, .04, '#2a1820');
          }, { at: [CH_DOOR[0], 0, CH_DOOR[1]], world: true });
          if (spoon) K.model((b, l) => { l.box(0, 2.3, 0, .62, .72, .14, '#9affd8'); l.box(0, 1.5, 0, .2, 1, .14, '#9affd8'); }, { at: [CH_DOOR[0] - 1.6, 0, CH_DOOR[1] + .9] });
          // Her Heatness, coiled on the gold
          const d = dragon;
          d.root = K.group(K.root, 2.4, -4.2, -6);
          d.chest = K.group(d.root, 16.4, .2, -1);
          K.model((b, l) => {
            // a long coil along the hoard: overlapping rings that swell at the ribs and taper to the tail
            const spine = k => [Math.sin(k * PI * 1.7 + .2) * 1.9 - (k > .78 ? (k - .78) * 17 : 0), -8.5 + k * 20 - (k > .85 ? (k - .85) * 6 : 0)];
            for (let i = 0; i < 30; i++) {
              const k = i / 29, [x, z] = spine(k), [x2, z2] = spine(k + .02), yaw = Math.atan2(x2 - x, z2 - z), s = .6 + Math.sin(clamp(k * 1.25 + .2, 0, 1) * PI) * 2.7;
              const red = i % 2 ? '#c4303e' : '#b32836', up = s * .5;
              b.box(x, up, z, s, s * .86, 1.15, red, 'scale', 0, yaw, 0); b.box(x, up + s * .3, z, s * .66, s * .5, 1.17, red, 'scale', 0, yaw, 0);
              b.box(x - Math.cos(yaw) * s * .44, up - s * .2, z + Math.sin(yaw) * s * .44, s * .22, s * .4, 1, i % 2 ? '#f0bc74' : '#dca460', 'scale', 0, yaw, 0);
              if (i % 2 === 0) b.box(x, up + s * .62, z, .2, .44 + s * .14, .44 + s * .1, '#ffd070', 'bone', PI / 4, yaw, 0);
            }
            const [tx, tz] = spine(1.03); b.box(tx, .5, tz, .24, 1.1, 1.1, '#ffd070', 'bone', PI / 4, -1.2, 0);
            // two wings half raised like sails: finger bones with skin between
            for (const [wx, wz, lean] of [[.6, -4.4, -.14], [1.6, 2.4, .1]]) {
              b.box(wx, 3.6, wz - 1.2, .42, 3.6, .42, '#8a1a2e', 'scale', -.3);
              for (let f = 0; f < 4; f++) {
                const a = .25 + f * .42, len = 4.2 - f * .5, sy = Math.cos(a), sz = Math.sin(a);
                b.box(wx + lean * f, 5.3 + sy * len / 2 - .2, wz - 1.75 + sz * len / 2, .24, len, .24, '#8a1a2e', 'scale', a);
                if (f < 3) for (let m = 1; m <= 3; m++) { const a2 = a + .21, r = len * m / 3.5; b.box(wx + lean * f + .04, 5.1 + Math.cos(a2) * r, wz - 1.75 + Math.sin(a2) * r, .1, len * .3, .36 + r * .36, m % 2 ? '#e86a72' : '#d8565f', 'cloth', a2); }
                l.box(wx + lean * f, 5.1 + sy * len + .04, wz - 1.75 + sz * len, .2, .34, .2, '#ffe0a0', 'plain', a);
              }
            }
          }, { parent: d.chest });
          for (const [x, z] of [[14.4, -5], [14.4, 2.5]]) K.model(b => { b.box(0, .75, 0, 1.9, 1.5, 1.7, '#c4303e', 'scale'); b.box(-1.1, .32, 0, 1.3, .64, 2, '#b32836', 'scale'); for (const o of [-.66, 0, .66]) { b.box(-1.9, .26, o, .42, .34, .34, '#c4303e', 'scale'); b.box(-2.24, .18, o, .36, .2, .2, '#f4ecd8', 'bone'); } b.box(-.4, 1.7, 0, 1.4, .5, 1.3, '#ffd23d', 'cloth'); }, { parent: d.root, at: [x, 0, z] });
          d.neck = K.group(d.root, 16.5, 1.7, -12.4);
          K.model(b => {
            for (const [x, y, z, s] of [[1, .2, 1.2, 2.6], [.2, .7, .2, 2.3], [-.8, .7, -.5, 2.1], [-1.7, .3, -.8, 2]]) { b.box(x, y, z, s, s * .9, s, '#c4303e', 'scale', 0, .5, 0); b.box(x - .1, y + s * .55, z + .1, .24, .7, .7, '#ffd070', 'bone', PI / 4, .5, 0); b.box(x - s * .36, y - s * .28, z - s * .1, s * .4, s * .42, s * .9, '#dca460', 'scale', 0, .5, 0); }
          }, { parent: d.neck });
          d.head = K.group(d.neck, -3, -.1, -.4);
          d.head.scale.setScalar(1.45);
          K.model((b, l) => {
            b.box(0, .1, 0, 2.6, 1.7, 2.4, '#e8525a', 'scale'); b.box(0, -.25, 1.9, 1.8, .95, 1.8, '#e8525a', 'scale'); b.box(0, .34, 1.5, .8, .4, 1.4, '#ffd070', 'scale');
            b.box(0, -.86, 1.7, 1.7, .3, 2, '#f0bc74', 'scale'); b.box(0, -.68, 2.1, 1.6, .1, 1.3, '#5a1018');
            for (const s of [-1, 1]) {
              b.box(s * 1.06, 1.02, .5, .6, .34, 1.3, '#ffd070', 'scale', 0, 0, s * -.22); b.box(s * 1.32, -.35, 1.1, .1, .3, 1.5, '#f0bc74', 'scale');
              b.box(s * .86, 1.3, -.9, .42, 1.2, .42, '#ffe6b0', 'bone', -.75, 0, s * .26); b.box(s * 1.06, 1.95, -1.65, .28, .9, .28, '#ffe6b0', 'bone', -1.2, 0, s * .26);
              b.box(s * .5, .28, 2.72, .34, .3, .24, '#7a1420', 'scale');
              for (const z of [1.5, 2.1, 2.66]) b.box(s * .84, -.68, z, .14, .3, .16, '#ffffff', 'bone');
              b.box(s * 1.5, .1, -.8, .26, 1.1, 1.2, '#e86a72', 'cloth', 0, s * -.5, 0);
            }
            // her nightcap, flopped over to one side
            b.box(0, 1.08, -.8, 1.3, .24, 1.1, '#fff2e0', 'fur'); b.box(.1, 1.4, -.9, 1, .46, .9, '#7a5ad8', 'cloth', 0, 0, -.16); b.box(.6, 1.66, -1, .74, .36, .66, '#7a5ad8', 'cloth', 0, 0, -.6); b.box(1.1, 1.52, -1.05, .56, .26, .46, '#7a5ad8', 'cloth', 0, 0, -1.2); b.box(1.36, 1.18, -1.05, .4, .4, .4, '#fff2e0', 'fur');
          }, { parent: d.head });
          d.eyes = [-1, 1].map(s => {
            const e = K.group(d.head, s * 1.33, .42, .45);
            e.open = K.model((b, l) => { l.box(0, 0, 0, .1, .7, .95, '#ffe24a'); l.box(s * .06, 0, 0, .06, .62, .2, '#2a0c10'); }, { parent: e, shadow: false });
            e.lid = K.model(b => { b.box(s * .07, -.4, 0, .16, .8, 1.05, '#c43844', 'scale'); b.box(s * .14, -.72, 0, .2, .2, 1.24, '#2a0810'); for (const z of [-.45, 0, .45]) b.box(s * .14, -.9, z, .14, .2, .12, '#2a0810'); }, { parent: e, at: [0, .4, 0] });
            return e;
          });
          d.head.rotation.y = -1.05;
          lamps = Array.from({ length: 5 }, (_, i) => { const g = K.model(b => b.box(0, .2, 0, .9, .4, .6, '#341c28', 'metal'), { at: [-8.6 + i * 1.7, 6, -35.4] }); g.on = K.model((b, l) => { l.box(0, .75, 0, .36, .7, .3, '#ff6a2a'); l.box(0, 1.2, 0, .2, .34, .18, '#ffd23d'); }, { parent: g }); return g; });
          cx = J.S[4]; cz = J.S[5];
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive);
          let x = S[4], z = S[5], vx = S[6], vz = S[7], push = 0;
          for (const q of up) {
            const dx = x - q.x, dz = z - q.z, d = hyp(dx, dz);
            const strength = up.length === 1 ? 8.5 : 5.5;
            if (d < COIN_R + .66 && d > .05 && level(q, cy, 1.7)) { const k = 1 + (COIN_R + .66 - d); vx += dx / d * strength * k * dt; vz += dz / d * strength * k * dt; push++; }
          }
          // on a ramp the coin wants to go back down
          const y0 = chFloor(x, z, cy) ?? cy, slope = ((chFloor(x, z - .5, y0) ?? y0) - (chFloor(x, z + .5, y0) ?? y0));
          if (slope > .05 && slope < 1) vz += slope * (J.ease() ? 3 : 4.4) * dt;
          const sp = hyp(vx, vz), cap = J.ease() ? 1.9 : Math.min(3.2, 2.7 + push * .25);
          if (sp > 0) { const slow = Math.max(0, sp - (push ? .5 : 1.7) * dt), k = Math.min(slow, cap) / sp; vx *= k; vz *= k; }
          // move in small steps and bounce off walls and furniture
          let hit = 0, h = y0;
          for (let n = 0; n < 4; n++) {
            const nx = x + vx * dt / 4, nz = z + vz * dt / 4;
            let at = coinFits(nx, nz, h);
            if (at !== null) { x = nx; z = nz; }
            else if ((at = coinFits(nx, z, h)) !== null) { x = nx; hit = Math.max(hit, Math.abs(vz)); vz *= -.35; }
            else if ((at = coinFits(x, nz, h)) !== null) { z = nz; hit = Math.max(hit, Math.abs(vx)); vx *= -.35; }
            else { hit = Math.max(hit, hyp(vx, vz)); vx *= -.35; vz *= -.35; }
            h = at ?? h;
            for (const [wx, wz, w, d] of walls) {
              const px = clamp(x, wx - w / 2, wx + w / 2), pz = clamp(z, wz - d / 2, wz + d / 2), dx = x - px, dz = z - pz, far = hyp(dx, dz);
              if (far >= COIN_R || far < 1e-4) continue;
              const nx = dx / far, nz = dz / far, into = -(vx * nx + vz * nz);
              x = px + nx * COIN_R; z = pz + nz * COIN_R;
              if (into > 0) { hit = Math.max(hit, into); vx += nx * into * 1.35; vz += nz * into * 1.35; }
            }
          }
          if (hit > 1.85) { S[11]++; S[8]++; S[9] = S[8] / max(J); }
          S[4] = x; S[5] = z; S[6] = vx; S[7] = vz; cy = h;
          if (h > 2.95 && S[10] < 1) S[10] = 1;               // made it to the landing
          if (h > 5.95 && S[10] < 2) S[10] = 2;
          if (S[8] >= max(J)) { S[8] = 0; S[9] = 0; J.fail(); const [sx, sz] = CH_SAVE[S[10]]; S[4] = sx; S[5] = sz; S[6] = S[7] = 0; cy = chFloor(sx, sz, S[10] * 3); }
          if (h > 5.9 && hyp(x - CH_GOAL[0], z - CH_GOAL[1]) < 1.9) J.finish();
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0];
          if (ctx.isHost() || hyp(cx - S[4], cz - S[5]) > 3) { cx = S[4]; cz = S[5]; }
          else { cx = lerp(cx + S[6] * dt, S[4], Math.min(1, dt * 7)); cz = lerp(cz + S[7] * dt, S[5], Math.min(1, dt * 7)); }
          const sp = hyp(S[6], S[7]);
          if (!ctx.isHost()) cy = chFloor(cx, cz, cy) ?? chFloor(cx, cz, S[10] * 3) ?? cy;
          // the coin is solid: every device keeps its own goblin out of it
          const dx = me.x - cx, dz = me.z - cz, d = hyp(dx, dz);
          if (S[0] !== 2 && me.alive && d < COIN_R + .42 && d > .02 && level(me, cy, 1.7)) { const k = (COIN_R + .42 - d) * 9; ctx.push(dx / d * k, dz / d * k); }
          if (spoon && !maidGone) { maidGone = true; ctx.layers.set('maid', { on: false }); }
          door.visible = true; door.position.y = spoon ? lerp(door.position.y, -1.6, Math.min(1, dt * 1.4)) : 0;
          spin += dt * sp * .22 * (S[6] >= 0 ? 1 : -1);
          const t = S[0] === 2 ? ctx.time() - S[3] : -1;
          let y = 0;
          if (t >= 0) {                                  // over the sill and away
            const k = smooth(t / .9), k2 = Math.max(0, t - .9);
            coin.position.set(lerp(cx, CH_GOAL[0], k), 6 + Math.sin(k * PI) * 1.4 - k2 * k2 * 7, lerp(cz, -39, k) - k2 * 4);
            coin.wheel.rotation.x = -k * 1.3 - k2 * 6; coin.wheel.rotation.y = spin + t * 3;
            if (t > .9 && !fell) { fell = true; tune([1568, 1318, 1046, 784, 523], 'triangle', .13, .12, .2); ctx.say?.('Her Heatness', 'Mmm... keep the change, darling.', '#ffb070'); }
            if (t < 2.2 && Math.random() < dt * 30) emit(coin.position.x, coin.position.y + 1, coin.position.z, ['#ffe27a', '#ffffff', '#ffd23d'], { n: 5, speed: 2, up: 3, life: 1, size: .18 });
          } else {
            y = sp > .1 ? Math.abs(Math.sin(tau * 9)) * .03 * Math.min(1, sp) : 0;
            coin.position.set(cx, cy + y, cz); const tilt = ((chFloor(cx, cz - .5, cy) ?? cy) - (chFloor(cx, cz + .5, cy) ?? cy)); coin.wheel.rotation.y = spin; coin.wheel.rotation.x = S[7] * .012 + (Math.abs(tilt) < 1 ? tilt * .9 : 0); coin.wheel.rotation.z = -S[6] * .012;
          }
          shadow.visible = ringM.visible = t < 0; shadow.position.set(cx, cy + .02, cz); ringM.position.set(cx, cy + .06, cz);
          // the ring round the coin tells you if it is going fast enough to clang
          const danger = sp > 1.85;
          ringM.material.color.set(danger ? '#ff5a3a' : sp > 1.3 ? '#ffd23d' : '#9affd8'); ringM.material.opacity = danger ? .9 : .55;
          if (sp > .5 && Math.random() < dt * sp * 6) emit(cx - S[6] / sp * COIN_R, cy + .2, cz - S[7] / sp * COIN_R, ['#ffe27a', '#d8a860'], { n: 1, speed: .5, up: 1, life: .5, size: .1 });
          if (S[11] !== bangSeen) {
            bangSeen = S[11]; anger = 1.6; ctx.shake?.(.6); ctx.callout?.('CLANG!'); tune([1200, 620, 300], 'square', .15, .06, .22);
            emit(cx, cy + .7, cz, ['#fff2a8', '#ffd23d', '#ffffff'], { n: 34, speed: 7, up: 3, life: .6, size: .16 });
          }
          if (S[2] !== failSeen) { failSeen = S[2]; awake = 2.8; cx = S[4]; cz = S[5]; if (J.running()) { ctx.say?.('Her Heatness', 'WHO is clanking my pocket money?', '#ff8a5a'); ctx.flash?.('#ff7a2a'); tune([98, 82, 65], 'sawtooth', .22, .2, .6); if (me.alive) J.back([[0, 0, 14.5], [-2, 3, -9], [-7, 6, -28]][S[10]], 'DRAGON AWAKE!'); } }
          anger = Math.max(0, anger - dt); awake = Math.max(0, awake - dt);
          const stir = awake > 0 ? 1 : clamp(S[9] + anger * .4, 0, 1), breath = Math.sin(tau * 1.5);
          dragon.chest.scale.set(1 + breath * .025, 1 + breath * .05, 1);
          const up = Math.min(1, awake);
          dragon.neck.position.y = 1.6 + breath * .09 + up * 2.6; dragon.head.rotation.y = -1.05 - up * .5; dragon.head.rotation.x = up * .25 - anger * .06;
          dragon.eyes.forEach(e => { e.lid.scale.y = 1 - clamp(stir * 1.1, 0, .93); e.open.visible = stir > .08; });
          if (awake > .4 && Math.random() < dt * 40) emit(9 - Math.random() * 14, 1 + Math.random() * 2, -16 + Math.random() * 16, ['#ff6a1f', '#ffd23d', '#ff3a2a'], { n: 6, speed: 4, up: 3, g: -2, life: .7, size: .32 });
          if (Math.random() < dt * (1.6 + stir * 6)) emit(9.4, 1.9 + up * 2.6, -11.4, ['#9a8a9a', '#d8c8d0'], { n: 2, speed: .5, up: 1.2, g: -.4, life: 1.6, size: .3 });
          lamps.forEach((g, i) => { g.visible = i < max(J); g.on.visible = i < S[8]; });
          chute.userData.color('#9affd8', .16 + Math.sin(tau * 5) * .08);
          if (S[10] > saveSeen) { saveSeen = S[10]; ctx.callout?.('GOOD SPOT SAVED'); tune([523, 784], 'triangle', .12); ctx.ring?.(CH_SAVE[saveSeen][0], saveSeen * 3 + .1, CH_SAVE[saveSeen][1], '#9affd8', 4, .7); }
        },
        where: () => [CH_GOAL[0], 7, CH_GOAL[1]],
        hud: J => `Bumps ${J.S[8]} of ${max(J)} - ${hyp(J.S[6], J.S[7]) > 1.85 ? 'TOO FAST!' : 'heave it up!'}`,
        target: J => { const [x, z] = route(J.S[4], J.S[5], cy); return { x, y: chFloor(x, z, cy) ?? cy, z }; },
        camera: J => J.S[0] === 0 ? { dist: 26, pitch: .68, yaw: -.35, focus: { x: 2, y: 2, z: -10 } } : J.S[0] === 2 ? { dist: 17, pitch: .45, yaw: 0, focus: { x: CH_GOAL[0], y: 7, z: -35 } } : { dist: 13.5, pitch: 1.02, yaw: 0 },
        peek: J => ({ walls, CH_GOAL, route: () => route(J.S[4], J.S[5], cy), coinY: () => cy, floor: chFloor, fits: coinFits })
      });
    }
  };

  /* =================================================== 7. museum_night =============================================== */
  // A painting climbs home, up two flights of a gallery, past statues that open their eyes on a steady cycle.
  const MN_STATUES = [[-4.4, 15, 1, 0], [4.4, 10, 3, 0], [-7.6, -5.5, 1, 4], [1.5, -11.5, 3, 4], [-4, -13, 0, 4], [8.8, -9, 3, 4], [-6, -28, 1, 8], [6, -31, 3, 8]];   // x z facing floor
  const MN_EASELS = [[0, 20, 0], [-2, -6, 4], [3, -26, 8]];
  const MN_GOAL = [-1, 8, -30.6];
  const MN_RANGE = 8.2, MN_HALF = .4;
  defs.museum_night = {
    name: 'Night at the Gallery', hint: 'Carry the painting upstairs. Bonk statues to turn them.', items: ['moth_cloak'], seconds: 110,
    stage(params, R) {
      return {
        name: 'The Magistrate\'s Gallery', line: 'Eight stone critics, and not one of them is on your side.',
        theme: { sky: ['#0a1228', '#34487a'], fog: [32, 90], sun: '#cfe0ff', light: [.55, .62, .82], air: ['#b8c8ff'], abyss: { type: 'dark', colors: ['#080c1c', '#141c38', '#cfe0ff'] } },
        floorY: -8, start: [0, 0, 22], exit: MN_GOAL, checkpoints: [[0, 0, 21.5]],
        palette: { top: '#8a90ac', side: '#565c7a', under: '#343a54', trim: '#d8dcee', pattern: 'stone' },
        skins: { rug: { top: '#4a4a86', side: '#38386a', under: '#222244', trim: '#c8a860', pattern: 'cloth' }, high: { top: '#a8967c', side: '#6a5c48', under: '#423828', trim: '#e8d8a8', pattern: 'stone' } },
        pieces: [
          { k: 'deck', x: 0, y: 0, z: 14.5, w: 16, d: 17, thick: 1.2, hold: 'none' },
          { k: 'ramp', a: [-5.5, 0, 6], b: [-5.5, 4, -3], w: 3.6, skin: 'rug', look: 'stairs', hold: 'pillar' },
          { k: 'ramp', a: [5.5, 0, 6], b: [5.5, 4, -3], w: 3.6, skin: 'rug', look: 'stairs', hold: 'pillar' },
          { k: 'block', x: 0, z: -9, w: 22, d: 12, y0: -8, y1: 4, top: true },
          { k: 'ramp', a: [7, 4, -15], b: [7, 8, -24], w: 4, skin: 'rug', look: 'stairs', hold: 'pillar' },
          { k: 'deck', x: 0, y: 8, z: -28.5, w: 22, d: 9, skin: 'high', thick: 1.2, hold: 'pillar' },
          ...MN_STATUES.map(([x, z, , y]) => ({ k: 'block', x, z, w: 1.6, d: 1.6, y0: y - .5, y1: y + .9, hide: true }))
        ],
        marks: { hook: MN_GOAL },
        art(a) {
          for (const [x, z, , y] of MN_STATUES) { a.box(x, y + .42, z, 1.56, .84, 1.56, '#5a6080', 'stone'); a.box(x, y + .06, z, 1.84, .12, 1.84, '#3c425c', 'stone'); a.box(x, y + .9, z, 1.84, .14, 1.84, '#d8dcee', 'stone'); a.box(x, y + .45, z + .8, .9, .28, .04, '#c8a860', 'metal'); }
          // the gallery walls: they step up with the floors, hung with gilt pictures and tall moonlit windows
          for (const s of [-1, 1]) for (let j = 0; j < 10; j++) {
            const z = 20 - j * 5.8, up = z > 2 ? 0 : z > -16 ? 4 : 8;
            a.box(s * 13, up - 1, z, 1.4, 14, 5.8, j % 2 ? '#42344e' : '#3a2e48', 'brick'); a.box(s * 12.45, up + 6.2, z, .8, .3, 5.9, '#8a7448', 'metal');
            a.box(s * 12.1, up + 3.6, z + 2.9, .7, 6, .8, '#b8bccc', 'stone');
            if (j % 2 === 0) {
              a.box(s * 12.2, up + 3.2, z, .24, 2.6, 3, '#d8b860', 'metal'); a.box(s * 12.06, up + 3.2, z, .1, 2.2, 2.6, ['#2a5a6a', '#6a2a3a', '#3a4a2a', '#4a2a5a', '#2a3a6a'][(j / 2) % 5], 'cloth');
              a.box(s * 12, up + 2.85, z - .4, .06, .9, .9, '#c89868'); a.box(s * 11.98, up + 3.5, z - .4, .06, .5, .6, '#3a2418', 'fur'); a.box(s * 11.99, up + 2.4, z + .5, .06, .6, 1.2, '#e8d8a0', 'cloth');
            } else { a.glow(s * 12.28, up + 3.5, z, .06, 3.6, 1.9, '#5a78b8'); for (const o of [-.66, 0, .66]) a.box(s * 12.2, up + 3.5, z + o, .12, 3.8, .1, '#d8dcee', 'stone'); }
          }
          a.box(0, 7, -34.4, 27, 18, 1.2, '#3a2e48', 'brick'); a.box(-1, 11.4, -33.6, 5, 7, .4, '#54283a', 'cloth'); a.box(0, 16.2, -34, 27, .5, 1.8, '#c8a860', 'metal');
          for (const s of [-1, 1]) a.box(s * 8, -1.6, 23.6, 10, 4, .8, '#3a2e48', 'brick'); a.box(0, -2.4, 23.6, 6, 3.4, .6, '#2c2440', 'brick');
          // runners and velvet ropes along the edges of each floor
          inlay(a, 0, 14.5, 3, 16.6, '#2c3a72', .012, 'cloth'); inlay(a, 0, -9, 3, 11.6, '#2c3a72', 4.012, 'cloth'); inlay(a, -1, -28.5, 3, 8.6, '#a82844', 8.012, 'cloth');
          for (const [y, z0, z1] of [[0, 8, 22], [4, -14, -4], [8, -32, -26]]) for (const s of [-1, 1]) for (let z = z0; z <= z1; z += 4) { a.box(s * 10.8, y + .2, z, .12, 1.7, .12, '#c8a860', 'metal'); a.box(s * 10.8, y + 1.1, z, .24, .16, .24, '#e8c878', 'metal'); }
          for (let x = -9; x <= 9; x += 1.4) if (Math.abs(Math.abs(x) - 5.5) > 2.2) { a.box(x, 4.6, -3.2, .18, 1.2, .18, '#e8c878', 'metal'); a.box(x, 5.24, -3.2, 1.4, .12, .2, '#c8a860', 'metal'); }
          for (const [x, z, y] of MN_EASELS) { inlay(a, x, z, 2.6, 2.6, '#2a6a68', y + .022, 'cloth'); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(x + Math.sin(t) * 1.7, y + .03, z + Math.cos(t) * 1.7, .44, .02, .12, '#9affd8', 'plain', 0, t, 0); } }
          a.sparkle(0, 6, -10, 10, ['#b8c8ff', '#ffffff'], 2, -.15);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), cloak = has('moth_cloak');
      const blocks = MN_STATUES.map(([x, z, , y]) => ({ x, z, y, r: .75 }));
      const floorAt = (x, z) => ctx.layers.ground(x, z, 60)?.y ?? 0;
      let statues = [], easels = [], painting, hung, hungSeen = 0, hook, halo, wings = [], lights = [], saveSeen = 0, failSeen = 0, holderSeen = 0, turnsSeen = null;
      const face = (i, S) => Math.floor(S[5] / Math.pow(4, i)) % 4;
      const turn = (i, S) => { const f = face(i, S); S[5] += (((f + 1) % 4) - f) * Math.pow(4, i); };
      function cycle(i, tau, J) {                          // 0 shut, 1 about to open, 2 watching
        const on = J.ease() ? 1.8 : 2.4, off = J.ease() ? 4 : 2.8, q = (tau + i * 1.37) % (on + off);
        return q < on ? 2 : q > on + off - .9 ? 1 : 0;
      }
      const sees = (i, q, S) => {
        const [x, z, , y] = MN_STATUES[i], a = face(i, S) * PI / 2, dx = q.x - x, dz = q.z - z, d = hyp(dx, dz);
        return level(q, y) && d > .5 && d < MN_RANGE && Math.abs(wrap(Math.atan2(dx, dz) - a)) < MN_HALF + .03 && !hidden(x, z, q.x, q.z, blocks.filter((b, k) => k !== i && b.y === y));
      };
      const watched = (q, tau, J) => MN_STATUES.findIndex((p, i) => cycle(i, tau, J) === 2 && sees(i, q, J.S));
      return job(defs.museum_night, K, {
        // [4] who holds it [5] which way the statues face [6] last easel [7] painting x [8] painting z
        state: [0, MN_STATUES.reduce((n, p, i) => n + p[2] * Math.pow(4, i), 0), 0, MN_EASELS[0][0], MN_EASELS[0][1], 0],      // [9] portraits hung
        line: 'Carry Auntie up, then Uncle. Stay out of the statues\' stare, or bonk them round.',
        go: 'CARRY HER HOME', easeLine: 'The statues are getting tired: shorter looks, longer naps.', won: 'Hung. Perfectly level.',
        finale: 4.5, color: '#9ab8ff',
        setup(J) {
          statues = MN_STATUES.map(([x, z, , y], i) => {
            const g = K.group(K.root, x, y + .96, z), stone = ['#b8c0d8', '#a8b0cc', '#c4c8dc'][i % 3];
            g.turn = K.group(g);
            K.model((b, l) => {
              b.box(0, .32, 0, 1, .64, .8, stone, 'stone'); b.box(0, 1.05, 0, .84, .9, .56, stone, 'stone'); b.box(0, 1.5, 0, 1.3, .24, .66, stone, 'stone');
              for (const s of [-1, 1]) { b.box(s * .6, 1.05, .1, .24, .8, .34, stone, 'stone'); b.box(s * .36, .84, .36, .5, .22, .28, stone, 'stone', 0, s * .5, 0); b.box(s * .46, 2.62, -.05, .2, .42, .2, '#8a90ac', 'stone', 0, 0, s * -.5); }
              b.box(0, 2.05, 0, .84, .8, .76, stone, 'stone'); b.box(0, 2.5, 0, .7, .16, .66, '#8a90ac', 'stone'); b.box(0, 1.9, .42, .2, .34, .18, '#8a90ac', 'stone'); b.box(0, 1.72, .39, .44, .1, .06, '#5a6080'); b.box(0, 2.34, .39, .72, .12, .08, '#8a90ac', 'stone');
              b.box(0, 1.1, .3, .3, .66, .06, '#c8a860', 'metal');
            }, { parent: g.turn, world: true });
            g.eyes = K.model((b, l) => { for (const s of [-1, 1]) l.box(s * .2, 2.17, .4, .22, .17, .06, '#ff5a4a'); }, { parent: g.turn });
            g.shut = K.model(b => { for (const s of [-1, 1]) b.box(s * .2, 2.15, .4, .24, .06, .05, '#5a6080'); }, { parent: g.turn });
            g.cone = K.wedge(MN_RANGE, MN_HALF, '#ff6a4a', .2);
            g.cone.position.set(x, y + .04 + i * .003, z);
            g.last = 0; g.spin = MN_STATUES[i][2] * PI / 2;
            return g;
          });
          const easel = (b, l) => { for (const s of [-1, 1]) b.box(s * .62, .9, 0, .12, 1.9, .12, '#8a5c34', 'wood', 0, 0, s * .16); b.box(0, .85, -.45, .12, 1.8, .12, '#8a5c34', 'wood', .4); b.box(0, .62, .08, 1.5, .12, .18, '#a87444', 'wood'); };
          easels = MN_EASELS.map(([x, z, y]) => K.model(easel, { at: [x, y, z] }));
          painting = K.group();
          painting.inner = K.group(painting);
          K.model((b, l) => {                              // great aunt Mildew, in oils
            b.box(0, 0, 0, 1.9, 1.5, .1, '#3a2418', 'wood');
            for (const s of [-1, 1]) { b.box(0, s * .72, .05, 2.1, .2, .18, '#e8c048', 'metal'); b.box(s * .96, 0, .05, .2, 1.62, .18, '#e8c048', 'metal'); l.box(s * .96, .72, .17, .14, .14, .04, '#fff2a8'); l.box(s * .96, -.72, .17, .14, .14, .04, '#fff2a8'); }
            b.box(0, 0, .065, 1.72, 1.3, .02, '#2a6a78', 'cloth'); b.box(0, -.4, .09, 1.1, .5, .03, '#8a2a5a', 'cloth'); b.box(0, .06, .11, .62, .6, .04, '#6ac84a'); for (const s of [-1, 1]) { b.box(s * .46, .14, .1, .34, .14, .03, '#6ac84a', 'plain', 0, 0, s * .3); l.box(s * .15, .12, .14, .15, .12, .02, '#ffffff'); l.box(s * .15, .11, .155, .06, .07, .01, '#1c1024'); }
            b.box(0, .46, .12, .76, .2, .05, '#d8d8e8', 'fur'); b.box(.2, .6, .12, .3, .18, .05, '#d8d8e8', 'fur'); b.box(0, -.12, .14, .34, .06, .02, '#2a3a1c'); b.box(0, -.34, .12, .2, .2, .03, '#ffd66a', 'metal', 0, 0, PI / 4);
          }, { parent: painting.inner });
          hung = K.model((b, l) => {                      // Auntie, once she is up
            b.box(0, 0, 0, 1.9, 1.5, .1, '#3a2418', 'wood'); for (const s of [-1, 1]) { b.box(0, s * .72, .05, 2.1, .2, .18, '#e8c048', 'metal'); b.box(s * .96, 0, .05, .2, 1.62, .18, '#e8c048', 'metal'); }
            b.box(0, 0, .065, 1.72, 1.3, .02, '#2a6a78', 'cloth'); b.box(0, .06, .11, .62, .6, .04, '#6ac84a'); b.box(0, .46, .12, .76, .2, .05, '#d8d8e8', 'fur'); for (const s of [-1, 1]) l.box(s * .15, .12, .14, .15, .12, .02, '#ffffff');
          }, { at: [MN_GOAL[0] - 2.8, 11, -33.6] });
          hung.visible = false;
          hook = K.model((b, l) => { b.box(0, 3.3, -.3, .24, .24, .5, '#c8a860', 'metal'); b.box(0, 2.4, -.6, 2.6, 2.2, .14, '#2c2440', 'stone'); }, { at: [MN_GOAL[0], 8, -33.6] });
          halo = K.pool(1.5, '#ffd66a', .22);
          K.model((b, l) => {                              // the steps up to her hook
            b.box(0, .03, 0, 4.6, .06, 2.4, '#c8a860', 'metal'); b.box(0, .07, 0, 4, .03, 1.9, '#a82844', 'cloth');
          }, { at: [MN_GOAL[0], 8, MN_GOAL[2] - .6] });
          lights = Array.from({ length: 16 }, (_, i) => { const g = K.model((b, l) => l.box(0, 0, 0, .12, .7, 1, '#fff2c8'), { at: [(i % 2 ? 1 : -1) * 12.1, 6 + (i < 4 ? 4 : i > 9 ? -2 : 2), -24 + Math.floor(i / 2) * 6] }); g.visible = false; return g; });
          if (cloak) for (let i = 0; i < 4; i++) wings.push(K.model((b, l) => { for (const s of [-1, 1]) { l.box(s * .6, 1.05, -.1, .5, .44, .06, '#b8a0ff', 'plain', 0, s * .5, s * .35); l.box(s * .52, .68, -.1, .34, .3, .06, '#8a78d8', 'plain', 0, s * .5, -s * .35); } }));
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive);
          let holder = up.find(q => q.h === S[4]);
          if (S[4] && !holder) S[4] = 0;                  // left or knocked out: it stays where it fell
          if (!holder) {
            holder = up.find(q => hyp(q.x - S[7], q.z - S[8]) < 1.15 && level(q, floorAt(S[7], S[8]), 1.2));
            if (holder) S[4] = holder.h;
          }
          if (holder) {
            S[7] = holder.x; S[8] = holder.z;
            const still = cloak && holder.sp < .5;
            if (J.caught('art', !still && watched(holder, tau, J) >= 0, dt, .25)) {
              J.fail(); S[4] = 0; [S[7], S[8]] = MN_EASELS[S[6]];
            } else {
              for (let k = 2; k > S[6]; k--) if (hyp(holder.x - MN_EASELS[k][0], holder.z - MN_EASELS[k][1]) < 2.4 && level(holder, MN_EASELS[k][2], 1)) S[6] = k;
              if (level(holder, 8, 1) && holder.z < MN_GOAL[2] + .9 && Math.abs(holder.x - MN_GOAL[0]) < 2.4) {
                if (S[9]) { S[7] = MN_GOAL[0]; S[8] = MN_GOAL[2]; J.finish(); }
                else { S[9] = 1; S[4] = 0; S[6] = 0; [S[7], S[8]] = MN_EASELS[0]; }
              }
            }
          }
          for (const s of ctx.swings()) {
            let best = -1, near = 2.7;
            MN_STATUES.forEach(([x, z, , y], i) => { const d = hyp(s.x - x, s.z - z); if (level(s, y, 1) && d < near && Math.abs(wrap(Math.atan2(x - s.x, z - s.z) - s.face)) < 1.3) { near = d; best = i; } });
            if (best >= 0) turn(best, S);
          }
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0], done = S[0] === 2;
          if (!ctx.isHost()) ctx.swings();
          statues.forEach((g, i) => {
            const st = done ? 0 : S[0] === 1 ? cycle(i, tau, J) : 0, want = face(i, S) * PI / 2;
            if (Math.abs(wrap(want - g.spin)) > .05) g.spin += wrap(want - g.spin) * Math.min(1, dt * 12); else g.spin = want;
            g.turn.rotation.y = g.spin;
            if (turnsSeen && turnsSeen[i] !== face(i, S)) { tone(220, 110, .25, 'sawtooth', .13); emit(g.position.x, g.position.y + .2, g.position.z, ['#d8dcee', '#8a90ac'], { n: 14, speed: 3, up: 2, life: .6, size: .14 }); }
            g.eyes.visible = st === 2 || (st === 1 && Math.sin(tau * 22) > 0); g.shut.visible = !g.eyes.visible;
            g.cone.visible = st > 0; g.cone.rotation.y = g.spin;
            g.cone.userData.color(st === 2 ? '#ff6a4a' : '#ffd23d', st === 2 ? .22 : .06);
            if (st === 2 && g.last !== 2 && hyp(me.x - g.position.x, me.z - g.position.z) < 9) tone(820, 620, .16, 'triangle', .07);
            g.last = st;
            // a last bow when she is home
            g.turn.rotation.x = done ? smooth((ctx.time() - S[3] - i * .12) / .5) * .35 : 0;
            if (done) g.turn.rotation.y = Math.atan2(MN_GOAL[0] - g.position.x, MN_GOAL[2] - g.position.z);
          });
          turnsSeen = MN_STATUES.map((p, i) => face(i, S));
          const holder = crew.find(q => q.alive && q.h === S[4]);
          // she is heavy: whoever holds her walks slower
          if (!done && holder && holder.h === me.h && me.sp > .4 && me.sp < 8) ctx.push(-me.vx * .32, -me.vz * .32);
          halo.visible = !done;
          hung.visible = !!S[9];
          if (S[9] !== hungSeen) { hungSeen = S[9]; if (S[9] && !done) { ctx.callout?.('ONE HUNG! NOW FETCH UNCLE'); tune([523, 659, 784, 1046], 'triangle', .14, .1); emit(MN_GOAL[0], 11, -32, ['#ffd66a', '#ffffff'], { n: 40, speed: 5, up: 3, life: 1, size: .15 }); saveSeen = 0; } }
          if (done) {
            const k = smooth((ctx.time() - S[3]) / 1.1);
            painting.position.set(MN_GOAL[0], 8 + lerp(2.4, 3.1, k), lerp(MN_GOAL[2], -33.7, k)); painting.rotation.set(0, (1 - k) * TAU, 0); painting.scale.setScalar(1 + k * .6);
          } else if (holder) {
            painting.position.set(holder.x, holder.y + 2.45 + Math.sin(tau * 7) * .06 * Math.min(1, holder.sp), holder.z); painting.rotation.set(-.25, 0, Math.sin(tau * 9) * .06 * Math.min(1, holder.sp)); painting.scale.setScalar(.95);
            halo.position.set(MN_GOAL[0], 8.06, MN_GOAL[2]); halo.userData.color('#9affd8', .2 + Math.sin(tau * 5) * .1);
          } else {
            const onEasel = MN_EASELS.some(([x, z]) => hyp(S[7] - x, S[8] - z) < .5), fy = floorAt(S[7], S[8]);
            painting.position.set(S[7], fy + (onEasel ? 1.45 : .8), S[8] + (onEasel ? .12 : 0)); painting.rotation.set(-.22, 0, 0); painting.scale.setScalar(1);
            halo.position.set(S[7], fy + .06, S[8]); halo.userData.color('#ffd66a', .2 + Math.sin(tau * 5) * .1);
          }
          if (S[4] !== holderSeen) { holderSeen = S[4]; if (S[4] && !done) { tune([660, 990], 'triangle', .12, .08); if (S[4] === me.h) ctx.callout?.('YOU HAVE HER. UPSTAIRS!'); } }
          if (S[6] > saveSeen) { saveSeen = S[6]; ctx.callout?.('EASEL SAVED'); tune([523, 659, 784], 'triangle', .1); ctx.ring?.(MN_EASELS[saveSeen][0], MN_EASELS[saveSeen][2] + .1, MN_EASELS[saveSeen][1], '#9affd8', 4, .7); }
          if (S[2] !== failSeen) {
            failSeen = S[2];
            if (J.running()) { ctx.flash?.('#ff3b4f'); ctx.callout?.('CAUGHT! SHE GOES BACK'); tune([880, 660, 880, 660, 880], 'square', .09, .11, .1); ctx.shake?.(.35); emit(S[7], floorAt(S[7], S[8]) + 2, S[8], ['#ff5a6a', '#ffd66a'], { n: 30, speed: 5, up: 3, life: .8, size: .16 }); ctx.say?.('Stone Critic', 'Thieves! Philistines! Put that BACK.', '#c8d0ff'); }
          }
          lights.forEach((g, i) => g.visible = done && ctx.time() - S[3] > (15 - i) * .09);
          wings.forEach((w, i) => { const q = crew[i]; w.visible = !!q && q.alive && q.sp < .5 && q.h === S[4]; if (w.visible) { w.position.set(q.x, q.y, q.z); w.scale.x = 1 + Math.sin(tau * 9 + i) * .14; } });
        },
        where: () => [MN_GOAL[0], 9, MN_GOAL[2] + 3],
        hud: J => `${J.S[4] ? 'Carry it upstairs - mind the eyes' : 'Pick up the portrait'} (${J.S[9] + 1} of 2)`,
        target: J => J.S[4] ? { x: MN_GOAL[0], y: 8, z: MN_GOAL[2] } : { x: J.S[7], y: floorAt(J.S[7], J.S[8]), z: J.S[8] },
        camera: J => J.S[0] === 2 ? { dist: 15, pitch: .45, yaw: 0, focus: { x: MN_GOAL[0], y: 10, z: -31 } } : { dist: 12.5, pitch: .98, yaw: 0 },
        peek: J => ({ cycle: (i, tau) => cycle(i, tau, J), sees: (i, q) => sees(i, q, J.S), face: i => face(i, J.S), watched, STATUES: MN_STATUES, EASELS: MN_EASELS, GOAL: MN_GOAL })
      });
    }
  };

  /* =================================================== 8. reverse_heist ============================================== */
  // Put the crown BACK. Climb the winding stair round the crown tower, undo the mess you made on the way out,
  // set the case right and leave before the guard downstairs finishes a very long sandwich.
  const RH = { R: 9.2, W: 4, TOP: 9, SWEEP: PI * 4, START: [-3, 0, 9.4], PED: [0, 9, 0] };
  const stairY = a => RH.TOP * clamp((a - .25) / (RH.SWEEP - .5), 0, 1);       // height of the stair after turning a radians
  const stairAt = a => [Math.sin(a) * RH.R, stairY(a), Math.cos(a) * RH.R];
  const RH_MESS = [                                           // [how far round, what]
    { a: 2, kind: 'armour', hits: 3, say: 'UP YOU GET, SIR KNIGHT' }, { a: 4.8, kind: 'banner', hits: 2, say: 'BANNER RE-HUNG' },
    { a: 7.9, kind: 'window', hits: 2, say: 'WINDOW SHUT' }, { a: 10.9, kind: 'candle', hits: 1, say: 'CANDLE LIT' }
  ];
  const RH_LOCKS = [[-3.4, 9, -1.2], [0, 9, -2.8], [3.4, 9, -1.2]];
  const RH_GEMS = ['#ff4a5a', '#4aa8ff', '#ffd23d'];
  defs.reverse_heist = {
    name: 'Put It Back!', hint: 'Climb the tower, tidy up, return the crown, slip out.', items: ['skeleton_spoon', 'borrowed_face'], seconds: 100,
    stage(params, R) {
      return {
        name: 'The Crown Tower', line: 'It was only borrowed. Nobody needs to know it was borrowed.',
        theme: { sky: ['#140c2c', '#46306a'], fog: [34, 100], sun: '#ffe0b0', light: [.66, .56, .72], air: ['#ffd8a0'], abyss: { type: 'cloud', colors: ['#241c48', '#3c2c6a', '#8a78c8'] } },
        floorY: -16, start: RH.START, exit: RH.PED, checkpoints: [RH.START],
        palette: { top: '#6c6488', side: '#4a4468', under: '#2e2a48', trim: '#e0c070', pattern: 'stone' },
        skins: { crown: { top: '#7a3454', side: '#4a2038', under: '#2a1020', trim: '#ffd66a', pattern: 'cloth' } },
        pieces: [
          { k: 'disc', x: 0, y: 0, z: 0, r: 7.15, thick: 1.4, hold: 'pillar' },                                // the guard room
          { k: 'deck', x: -3, y: 0, z: 9, w: 6.4, d: 4.8, thick: 1.4, hold: 'pillar' },                        // the doorstep
          { k: 'helix', x: 0, z: 0, r: RH.R, w: RH.W, y0: 0, y1: RH.TOP, a0: 0, sweep: RH.SWEEP, look: 'stone', hold: 'pillar' },
          { k: 'disc', x: 0, y: RH.TOP, z: 0, r: 7.15, thick: 1, skin: 'crown', hold: 'none' },                 // the crown room
          { k: 'deck', x: 0, y: RH.TOP, z: 7.2, w: 5.6, d: 3, skin: 'crown' },                                // where the stair arrives
          { k: 'pad', x: -5.6, y: RH.TOP, z: -1, to: [-4.4, 0, 9.4], h: 2, kind: 'gust' }                     // the laundry chute out
        ],
        marks: { pedestal: RH.PED },
        art(a) {
          // the central drum of the tower between the two rooms, and the crown room's arches
          for (let i = 0; i < 16; i++) { const t = (i + .5) / 16 * TAU; a.box(Math.sin(t) * 7.05, -5.5, Math.cos(t) * 7.05, 2.8, 8.4, .5, i % 2 ? '#3c3460' : '#362e56', 'brick', 0, t, 0); }
          for (let i = 0; i < 8; i++) {
            const t = i / 8 * TAU + PI / 8, s = Math.sin(t), c = Math.cos(t);
            a.box(s * 6.6, c > .5 ? 9.5 : 11.4, c * 6.6, .6, c > .5 ? 1 : 4.8, .6, '#b0a8c8', 'stone', 0, t, 0);
            if (c <= .5) { a.box(s * 6.6, 14, c * 6.6, 1.1, .5, 1.1, '#e0c070', 'metal', 0, t, 0); a.glow(s * 6.6, 14.5, c * 6.6, .4, .5, .4, '#ffd27a'); }
          }
          for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; a.box(Math.sin(t) * 2.4, RH.TOP + .02, Math.cos(t) * 2.4, .6, .03, .2, '#e8c478', 'metal', 0, t, 0); }
          // the guard room: a low ring of stones and barrels, out of the stair's way
          for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; if (Math.cos(t) > .6 && Math.sin(t) < .2) continue; a.box(Math.sin(t) * 7.1, .35, Math.cos(t) * 7.1, 1.5, .9, .4, '#5a5478', 'brick', 0, t, 0); }
          inlay(a, RH.START[0], RH.START[2], 3.6, 2.6, '#2a6a68', .022, 'cloth');
          // lamps up the outside of the stair
          for (let q = .9; q < RH.SWEEP - .3; q += 1.15) { const y = stairY(q), r = RH.R + RH.W / 2 + .3; a.box(Math.sin(q) * r, y + .7, Math.cos(q) * r, .16, 1.5, .16, '#2c2a38', 'metal'); a.glow(Math.sin(q) * r, y + 1.65, Math.cos(q) * r, .3, .36, .3, '#ffd27a'); }
          a.far(-26, 30, -80, 7, 7, 1, '#f4f0d0');
          a.sparkle(0, RH.TOP + 2.4, 0, 1.6, ['#ffd66a', '#ffffff'], 4, .3);
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), spoon = has('skeleton_spoon'), face = has('borrowed_face');
      const combo = [0, 1, 2].map(i => [i, R()]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
      let crown, guard = {}, sandwich = [], locks = [], glass, mess = [], way, homeSeen = 0, bites = 0, failSeen = 0, wrongSeen = 0, openSeen = 0, holderSeen = 0, fixSeen = 0, sentAt = -1;
      const limit = J => (J.S[2] >= 2 ? 190 : J.S[2] === 1 ? 150 : 110) + (face ? 30 : 0);
      const fixes = (S, i) => Math.floor(S[10] / 4 ** i) % 4;                    // how often mess i has been bonked
      const fixed = (S, i) => fixes(S, i) >= RH_MESS[i].hits;
      const tidy = S => RH_MESS.every((m, i) => fixed(S, i));
      // where the crown is bound, step by step: round the stair rather than through the tower
      const toward_ = (me, goal) => {
        const r = hyp(me.x, me.z), a = Math.atan2(me.x, me.z);
        if (goal.a === undefined) return goal;
        if (r < 7.2 && me.y < 1) return { x: -2, y: 0, z: 8 };
        const turns = [a - TAU, a, a + TAU, a + 2 * TAU].reduce((best, t) => t >= -.1 && Math.abs(stairY(t) - me.y) < Math.abs(stairY(best) - me.y) ? t : best, a < -.1 ? a + TAU : a);
        const next = turns + clamp(goal.a - turns, -.8, .8), [x, y, z] = stairAt(next);
        return Math.abs(goal.a - turns) < .5 ? goal : { x, y, z };
      };
      return job(defs.reverse_heist, K, {
        // [4] who holds the crown [5] crown x [6] crown z [7] locks opened [8] sandwich seconds [9] wrong tries
        // [10] mess tidied (base 4) [11] crown height [12] crown is home
        state: [0, RH.START[0] + 1.6, RH.START[2], 0, 0, 0, 0, 0, 0],
        line: 'Take the crown up the stair. Bonk every mess we left right again on the way!',
        go: 'BEFORE HE FINISHES!', easeLine: 'He has made it a triple-decker. Plenty of time now.', won: 'Nothing was ever missing.',
        finale: 4.8, color: '#ffd23d',
        setup(J) {
          crown = K.group();
          K.model((b, l) => {
            for (const s of [-1, 1]) { b.box(0, .14, s * .48, 1.1, .28, .14, '#ffcf3a', 'metal'); b.box(s * .48, .14, 0, .14, .28, .82, '#ffcf3a', 'metal'); }
            for (const x of [-.46, 0, .46]) for (const z of [-.48, .48]) { b.box(x, .46, z, .18, .4, .12, '#ffdf5a', 'metal'); l.box(x, .72, z, .17, .17, .17, x ? '#ffffff' : '#ff4a5a', 'plain', 0, PI / 4); }
            for (const x of [-.48, .48]) { b.box(x, .46, 0, .12, .4, .18, '#ffdf5a', 'metal'); l.box(x, .72, 0, .16, .16, .16, '#ffffff'); }
            b.box(0, .2, 0, .82, .24, .82, '#a82844', 'cloth');
            for (let i = -1; i <= 1; i++) l.box(i * .32, .14, .57, .14, .14, .04, RH_GEMS[i + 1]);
          }, { parent: crown });
          crown.halo = K.mesh(K.flatRing(.95, 1.2), K.mat('#ffd23d', .75)); crown.halo.position.y = .06;
          // Sergeant Pumbleton and his supper
          const g = guard;
          g.root = K.group();
          K.model((b, l) => {
            b.box(.3, .7, 0, 1.4, .18, 1.6, '#6a4428', 'wood'); b.box(.9, 1.7, 0, .24, 2.2, 1.6, '#6a4428', 'wood');
            for (const s of [-1, 1]) { b.box(-.5, .55, s * .5, .5, 1.1, .5, '#3a3a58', 'cloth'); b.box(-.85, .16, s * .5, .9, .32, .54, '#2a2018', 'wood'); }
            b.box(.2, 1.7, 0, 1.2, 1.8, 1.7, '#8a2438', 'cloth'); b.box(-.42, 1.7, 0, .08, 1.7, .3, '#e8c478', 'metal'); b.box(.1, 1, 0, 1.3, .24, 1.8, '#2a2030', 'wood');
          }, { parent: g.root });
          g.head = K.group(g.root, .05, 3.05, 0);
          K.model((b, l) => {
            b.box(0, 0, 0, 1.15, 1.05, 1.15, '#e0a888'); b.box(-.6, -.24, 0, .2, .24, .95, '#8a5028', 'fur'); b.box(-.62, .02, 0, .22, .28, .28, '#c87868');
            b.box(.02, .66, 0, 1.3, .34, 1.3, '#b8c0d0', 'metal'); b.box(.02, .96, 0, .9, .3, .9, '#c8d0e0', 'metal'); b.box(0, 1.24, 0, .14, .34, .14, '#e8c478', 'metal'); b.box(.1, 1.5, 0, .5, .24, .14, '#c83848', 'leaf');
            for (const s of [-1, 1]) { l.box(-.585, .2, s * .26, .04, .16, .2, '#ffffff'); l.box(-.61, .19, s * .26, .02, .09, .09, '#1c1024'); b.box(-.6, .36, s * .26, .06, .09, .34, '#8a5028', 'fur'); }
          }, { parent: g.head });
          g.mouth = K.model(b => b.box(0, 0, 0, .08, .2, .46, '#4a1420'), { parent: g.head, at: [-.59, -.42, 0] });
          g.arm = K.model(b => { b.box(-.45, 0, 0, 1.1, .4, .42, '#8a2438', 'cloth'); b.box(-1.06, 0, 0, .34, .4, .46, '#e0a888'); }, { parent: g.root, at: [-.1, 2.2, .9] });

          // the table and the sandwich timer, ten slices long, facing the room
          g.table = K.group();
          K.model((b, l) => { b.box(0, 1.1, 0, 1.6, .18, 5, '#f4ecd8', 'cloth'); for (const z of [-2.2, 2.2]) b.box(0, .55, z, .24, 1.1, .24, '#6a4428', 'wood'); b.box(0, 1.24, 0, 1.4, .08, 4.8, '#d8dcee', 'metal'); }, { parent: g.table });
          sandwich = Array.from({ length: 10 }, (_, i) => K.model((b, l) => {
            b.box(0, .14, 0, 1.2, .26, .42, '#d8a058', 'sand'); b.box(0, .32, 0, 1.3, .1, .43, '#58b848', 'leaf'); b.box(0, .47, 0, 1.16, .2, .42, i % 2 ? '#e8606a' : '#c84858', 'fur'); b.box(0, .64, 0, 1.26, .14, .43, '#ffd23d'); b.box(0, .78, 0, 1.18, .16, .42, '#d8383c', 'cloth'); b.box(0, .99, 0, 1.2, .26, .42, '#e8b468', 'sand'); b.box(0, 1.15, 0, 1.06, .1, .34, '#c88838', 'sand');
            if (i === 5) { b.box(0, 1.5, 0, .08, .7, .08, '#e8dcb8', 'wood'); l.box(0, 1.92, 0, .34, .34, .34, '#8ac848'); }
          }, { parent: g.table, at: [0, 1.28, -2 + i * .44] }));
          g.root.position.set(1.8, 0, -2.6); g.table.position.set(-.8, 0, -2.2);
          // the mess on the stair
          mess = RH_MESS.map((m, i) => {
            const [x, y, z] = stairAt(m.a), q = K.group(K.root, x, y, z); q.rotation.y = m.a + PI / 2;
            const broken = K.model((b, l) => {
              if (m.kind === 'armour') { b.box(0, .3, 0, 2, .5, .6, '#a8b0c8', 'metal', 0, .5, .12); b.box(1.2, .25, .5, .6, .5, .6, '#c0c8dc', 'metal', .6, .3, .4); b.box(-1, .2, -.5, .3, .3, 1.4, '#98a0b8', 'metal', 0, .9, 0); b.box(-.4, .1, .8, 2.4, .1, .1, '#8a5c34', 'wood', 0, -.6, 0); }
              else if (m.kind === 'banner') { b.box(0, .12, 0, 1.8, .08, 2.2, '#a82844', 'cloth', 0, .5, 0); b.box(.2, .18, .1, .8, .08, .9, '#e8c478', 'metal', 0, .9, 0); b.box(-1.1, .2, -.2, .16, .16, 2.4, '#e0c070', 'metal', 0, -.3, 0); }
              else if (m.kind === 'window') { for (const s of [-1, 1]) { b.box(s * 1.1, 1.5, -1.6, .2, 2.4, 1, '#8a5c34', 'wood', 0, s * .9, 0); l.box(s * 1.05, 1.5, -1.55, .12, 1.8, .7, '#7ac8ff', 'plain', 0, s * .9, 0); } l.box(0, 1.5, -1.9, 1.4, 2.2, .06, '#141c40'); b.box(.3, .6, -.7, 1.6, .1, .5, '#d8dcee', 'cloth', .2, .3, .2); }
              else { b.box(0, .5, -1.2, .24, 1, .24, '#c8a050', 'metal', 0, 0, .7); b.box(.55, .12, -1.2, .7, .14, .14, '#f4ecd8', 'cloth', 0, .4, 0); b.box(-.1, .03, -.6, 1, .03, .8, '#e8e0c8'); }
            }, { parent: q });
            const good = K.model((b, l) => {
              if (m.kind === 'armour') { for (const s of [-1, 1]) b.box(s * .26, .5, -1.5, .34, .9, .4, '#a8b0c8', 'metal'); b.box(0, 1.35, -1.5, 1, .9, .6, '#c0c8dc', 'metal'); b.box(0, 2.1, -1.5, .66, .6, .62, '#c0c8dc', 'metal'); l.box(0, 2.12, -1.17, .46, .08, .03, '#1c1830'); b.box(0, 2.55, -1.55, .14, .4, .5, '#c83848', 'leaf'); }
              else if (m.kind === 'banner') { b.box(0, 3.1, -1.8, 2, .16, .16, '#e0c070', 'metal'); b.box(0, 2, -1.8, 1.6, 2.1, .08, '#a82844', 'cloth'); b.box(0, 2.1, -1.74, .7, .7, .04, '#e8c478', 'metal', 0, 0, PI / 4); }
              else if (m.kind === 'window') { b.box(0, 1.5, -1.85, 2.4, 2.6, .2, '#8a5c34', 'wood'); for (const s of [-1, 1]) l.box(s * .5, 1.5, -1.72, .85, 2.1, .04, '#ffd27a'); }
              else { b.box(0, .7, -1.5, .2, 1.4, .2, '#c8a050', 'metal'); b.box(0, 1.55, -1.5, .24, .4, .24, '#f4ecd8'); l.box(0, 1.92, -1.5, .2, .34, .2, '#ffcf6a'); }
            }, { parent: q });
            const ring = K.mesh(K.flatRing(1.1, 1.35), K.mat('#ffd23d', .8), q); ring.position.y = .06;
            return { broken, good, ring };
          });
          // the glass case, its three locks and the order written on top
          glass = K.group(K.root, ...RH.PED);
          K.model((b, l) => { b.box(0, .3, 0, 2.2, .6, 2.2, '#d8d0e8', 'stone'); b.box(0, .66, 0, 1.8, .14, 1.8, '#e8c478', 'metal'); b.box(0, .8, 0, 1.3, .16, 1.3, '#8a1c38', 'cloth'); }, { parent: glass });
          glass.case = K.model((b, l) => { for (const x of [-1, 1]) for (const z of [-1, 1]) l.box(x * .95, 1.6, z * .95, .08, 1.7, .08, '#bfe8ff'); for (const s of [-1, 1]) { l.box(0, 2.45, s * .95, 1.98, .08, .08, '#bfe8ff'); l.box(s * .95, 2.45, 0, .08, .08, 1.98, '#bfe8ff'); } }, { parent: glass });
          glass.pane = K.mesh(new THREE.BoxGeometry(1.86, 1.66, 1.86), K.mat('#6ac8ff', .14), glass); glass.pane.position.y = 1.6;
          glass.order = combo.map((c, i) => K.model((b, l) => { b.box(0, 0, 0, .66, .66, .16, '#2a2048', 'metal'); l.box(0, 0, .1, .42, .42, .06, RH_GEMS[c], 'plain', 0, 0, PI / 4); for (let k = 0; k <= i; k++) l.box((k - i / 2) * .16, -.46, .08, .1, .1, .04, '#ffffff'); }, { parent: glass, at: [(i - 1) * .85, 3.5, .2] }));
          locks = RH_LOCKS.map(([x, y, z], i) => {
            const q = K.group(K.root, x, y, z);
            K.model((b, l) => { b.box(0, .08, 0, 1, .16, 1, '#c8a050', 'metal'); b.box(0, .6, 0, .3, .9, .3, '#e8c478', 'metal'); b.box(0, 1.14, 0, .7, .24, .7, '#c8a050', 'metal'); }, { parent: q });
            q.gem = K.model((b, l) => l.box(0, 0, 0, .46, .46, .46, RH_GEMS[i], 'plain', .6, PI / 4, 0), { parent: q, at: [0, 1.6, 0] });
            q.ring = K.mesh(K.flatRing(.8, 1), K.mat(RH_GEMS[i], .75), q); q.ring.position.y = .05;
            return q;
          });
          way = K.pool(1.3, '#9affd8', .2); way.position.set(-5.6, RH.TOP + .06, -1); way.visible = false;
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive);
          let holder = up.find(q => q.h === S[4]);
          if (S[4] && !holder) S[4] = 0;
          if (!holder && !S[12]) { holder = up.find(q => hyp(q.x - S[5], q.z - S[6]) < 1.1 && level(q, S[11], 1.2)); if (holder) S[4] = holder.h; }
          if (holder) { S[5] = holder.x; S[6] = holder.z; S[11] = holder.y; }
          S[8] += dt;
          for (const s of ctx.swings()) {
            RH_MESS.forEach((m, i) => { const [x, y, z] = stairAt(m.a); if (!fixed(S, i) && hyp(s.x - x, s.z - z) < 2.4 && level(s, y, 1.4)) S[10] += 4 ** i; });
            if (S[7] >= 3) continue;
            const i = RH_LOCKS.findIndex(([x, y, z]) => hyp(s.x - x, s.z - z) < 1.9 && level(s, y, 1) && Math.abs(wrap(Math.atan2(x - s.x, z - s.z) - s.face)) < 1.4);
            if (i < 0) continue;
            if (!tidy(S)) continue;                                   // he would notice the mess
            if (spoon) S[7] = 3;
            else if (combo[S[7]] === i) S[7]++;
            else if (combo.indexOf(i) >= S[7]) { S[7] = 0; S[9]++; S[8] += 8; }   // wrong gem: the locks reset and he eats faster
          }
          if (!S[12] && holder && S[7] >= 3 && hyp(holder.x - RH.PED[0], holder.z - RH.PED[2]) < 1.9 && level(holder, RH.TOP, 1)) { S[5] = RH.PED[0]; S[6] = RH.PED[2]; S[11] = RH.TOP; S[4] = 0; S[12] = 1; }
          if (S[12] && up.some(q => q.y < 1 && q.z > 7.4 && hyp(q.x - RH.START[0], q.z - RH.START[2]) < 3.4)) J.finish();
          // supper over: what is tidied stays tidied, but the crown goes back to the doorstep
          if (S[8] >= limit(J) && S[0] === 1) { J.fail(); S[8] = 0; if (!S[12]) { S[4] = 0; S[5] = RH.START[0] + 1.6; S[6] = RH.START[2]; S[11] = 0; S[7] = 0; } }
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0], done = S[0] === 2, g = guard;
          if (!ctx.isHost()) ctx.swings();
          const holder = crew.find(q => q.alive && q.h === S[4]);
          if (!done && holder && holder.h === me.h && me.sp > .4 && me.sp < 8) ctx.push(-me.vx * .2, -me.vz * .2);      // crowns are heavy
          const eaten = done ? (ctx.time() - S[3] > 1 ? 10 : Math.floor(S[8] / limit(J) * 10)) : Math.floor(S[8] / limit(J) * 10);
          sandwich.forEach((s, i) => { s.visible = i >= eaten; s.position.y = 1.28 + (i === eaten && !done ? Math.abs(Math.sin(tau * 6)) * .1 : 0); });
          if (eaten > bites && S[0] === 1) { tune([220, 160], 'sawtooth', .1, .07, .06); ctx.floatText?.(me.x, me.y + 2.8, me.z, eaten >= 8 ? 'CHOMP! almost gone' : 'CHOMP', eaten >= 8 ? '#ff6a5a' : '#ffd23d'); }
          bites = eaten;
          const chew = Math.abs(Math.sin(tau * 7));
          g.mouth.scale.y = done ? 1 : .3 + chew * 1.3;
          g.head.rotation.y = .25; g.head.rotation.z = done ? 0 : -chew * .05;
          g.arm.rotation.z = done ? (Math.sin((ctx.time() - S[3]) * 6) * .2 - 1.2) : -.1 + chew * .7;
          // the mess
          let tidied = 0;
          mess.forEach((v, i) => {
            const ok = fixed(S, i); v.good.visible = ok; v.broken.visible = !ok; v.ring.visible = !ok && !done; v.ring.scale.setScalar(1 + Math.sin(tau * 6 + i) * .08);
            v.broken.rotation.z = !ok && fixes(S, i) ? .25 : 0; tidied += ok;
          });
          if (S[10] !== fixSeen) {
            const i = RH_MESS.findIndex((m, k) => Math.floor(S[10] / 4 ** k) % 4 !== Math.floor(fixSeen / 4 ** k) % 4); fixSeen = S[10];
            if (i >= 0) { const [x, y, z] = stairAt(RH_MESS[i].a); emit(x, y + 1.4, z, ['#ffd23d', '#fff2a8'], { n: 20, speed: 4, up: 3, life: .7, size: .13 }); tune(fixed(S, i) ? [523, 784, 1046] : [330], 'triangle', .12, .08); if (fixed(S, i)) ctx.callout?.(RH_MESS[i].say); }
          }
          // the locks
          locks.forEach((q, i) => {
            const lit = combo.indexOf(i) < S[7];
            q.gem.position.y = lit ? 1.42 : 1.65 + Math.sin(tau * 3 + i) * .07; q.gem.rotation.y = tau * (lit ? 4 : 1); q.gem.scale.setScalar(lit ? 1.35 : 1);
            q.ring.material.opacity = lit ? .9 : .3 + Math.sin(tau * 5 + i) * .15; q.visible = !done;
          });
          glass.order.forEach((m, i) => { m.visible = !done && !spoon && S[7] < 3; m.scale.setScalar(i === S[7] ? 1.3 + Math.sin(tau * 8) * .08 : 1); m.position.y = i < S[7] ? 3.1 : 3.5; });
          if (S[9] !== wrongSeen) { wrongSeen = S[9]; ctx.callout?.('WRONG GEM!'); tune([200, 150], 'sawtooth', .16, .12); ctx.shake?.(.25); }
          const open = S[7] >= 3;
          if (open && openSeen !== 3) { ctx.callout?.('CASE OPEN! CROWN ON THE CUSHION'); tune([523, 659, 784, 1046], 'triangle', .12, .09); emit(RH.PED[0], RH.TOP + 2, RH.PED[2], ['#bfe8ff', '#ffffff'], { n: 36, speed: 4, up: 3, life: .8, size: .13 }); }
          openSeen = S[7];
          glass.case.position.y = lerp(glass.case.position.y, open ? 2.6 : 0, Math.min(1, dt * 3)); glass.case.visible = glass.case.position.y < 2.3; glass.pane.visible = !open;
          // the crown
          crown.halo.visible = !done && !holder && !S[12];
          if (done) {
            const k = smooth((ctx.time() - S[3]) / .7);
            crown.position.set(RH.PED[0], RH.TOP + lerp(2.6, .9, k), RH.PED[2]); crown.rotation.y = (1 - k) * 9 + tau * .5; crown.scale.setScalar(1.35);
            if (ctx.time() - S[3] > .7 && sentAt !== S[3]) { sentAt = S[3]; tone(1500, 1500, .5, 'triangle', .2); ctx.say?.('Sergeant Pumbleton', 'Crown? Right where I left it. Lovely sandwich.', '#ffd8a0'); }
            if (Math.random() < dt * 8) emit((Math.random() - .5) * 14, RH.TOP + 4 + Math.random() * 2, (Math.random() - .5) * 14, ['#ff5ab0', '#ffd23d', '#5ad8ff'], { n: 22, speed: 5, up: 1, g: 3, life: 1.1, size: .16 });
          } else if (S[12]) { crown.position.set(RH.PED[0], RH.TOP + .9, RH.PED[2]); crown.rotation.y = tau * .5; crown.scale.setScalar(1.35); }
          else if (holder) { crown.position.set(holder.x, holder.y + 1.78 + Math.sin(tau * 6) * .04 * Math.min(1, holder.sp), holder.z); crown.rotation.y = holder.face; crown.scale.setScalar(.85); }
          else { crown.position.set(S[5], S[11] + .5 + Math.sin(tau * 3) * .12, S[6]); crown.rotation.y = tau; crown.scale.setScalar(1); crown.halo.position.set(S[5], S[11] + .06, S[6]); }
          if (S[4] !== holderSeen) { holderSeen = S[4]; if (S[4] && !done) { tune([784, 1046], 'triangle', .12, .08); if (S[4] === me.h) ctx.callout?.('YOU HAVE THE CROWN. UP!'); } }
          if (S[12] && !homeSeen) { ctx.callout?.('CROWN IS HOME! DOWN THE CHUTE'); tune([659, 784, 988, 1318], 'triangle', .14, .09); emit(RH.PED[0], RH.TOP + 2, RH.PED[2], ['#ffd23d', '#ffffff'], { n: 40, speed: 4, up: 4, life: 1, size: .14 }); }
          homeSeen = S[12]; way.visible = !!S[12] && !done; way.userData.color('#9affd8', .2 + Math.sin(tau * 5) * .1);
          if (S[2] !== failSeen) { failSeen = S[2]; bites = 0; if (J.running()) { ctx.say?.('Sergeant Pumbleton', 'Supper done. CROWN CHECK! ...time for seconds.', '#ffd8a0'); if (me.alive && !S[12]) J.back(RH.START, 'CROWN CHECK!'); } }
        },
        where: () => [0, RH.TOP + 1, 0],
        hud: J => { const S = J.S, left = Math.max(0, Math.ceil(limit(J) - S[8])), n = RH_MESS.filter((m, i) => fixed(S, i)).length; return `${S[12] ? 'Ride the chute out' : n < 4 ? `Tidy the stair ${n} of 4` : S[7] < 3 ? `Locks ${S[7]} of 3` : 'Place the crown'} - sandwich ${left}s`; },
        target: J => {
          const S = J.S, me = ctx.me, P = ([x, y, z], a) => ({ x, y, z, a });
          let goal;
          if (S[12]) return me.y > RH.TOP - .04 ? { x: -5.6, y: RH.TOP, z: -1 } : { x: RH.START[0], y: 0, z: RH.START[2] };
          const m = RH_MESS.findIndex((v, i) => !fixed(S, i));
          if (!S[4] && S[11] < 1) goal = { x: S[5], y: S[11], z: S[6] };
          else if (m >= 0) goal = P(stairAt(RH_MESS[m].a), RH_MESS[m].a);
          else if (!S[4]) goal = { x: S[5], y: S[11], z: S[6] };
          else if (me.y < RH.TOP - .04) goal = P(stairAt(RH.SWEEP), RH.SWEEP);
          else if (S[7] < 3) { const [x, y, z] = RH_LOCKS[spoon ? 1 : combo[S[7]]]; goal = { x, y, z: z + 1.2 }; }
          else goal = { x: RH.PED[0], y: RH.TOP, z: RH.PED[2] };
          return toward_(me, goal);
        },
        camera: J => {
          const me = ctx.me, r = me ? hyp(me.x, me.z) : 0, a = me && r > 7.3 ? Math.atan2(me.x, me.z) : 0;
          return J.S[0] === 0 ? { dist: 30, pitch: .5, yaw: -.5, focus: { x: 0, y: 4, z: 0 } } : J.S[0] === 2 ? { dist: 17, pitch: .65, yaw: 0, focus: { x: 0, y: RH.TOP + 1, z: 0 } } : { dist: 13, pitch: .95, yaw: a };
        },
        peek: J => ({ combo, LOCKS: RH_LOCKS, PED: RH.PED, START: RH.START, MESS: RH_MESS, stairAt, stairY, fixed: i => fixed(J.S, i), toward: (me, goal) => toward_(me, goal), SWEEP: RH.SWEEP })
      });
    }
  };

  /* =================================================== 9. jail_break ================================================= */
  // Sock the keys off the jailer's belt, spring your friends, and leave by the drain. Two cells are up on the
  // gallery, one is down in a nook under its bridge, and his rounds go up one stair and down the other.
  const JB_CELLS = [[-7, 4, -12], [7, 4, -12], [0, 0, -12.4]];              // where each friend sits
  const JB_MATS = [[-7, 4, -10], [7, 4, -10], [0, 0, -9]];                  // where to stand to open
  const JB_PATH = [[-7, 0, 7], [-13.5, 0, 6.5], [-13.5, 0, 4], [-13.5, 4, -6], [-12, 4, -7.6], [12, 4, -7.6], [13.5, 4, -4], [13.5, 4, 2], [13.5, 0, 12], [13, 0, 14], [6, 0, 9], [7, 0, 7]];
  const JB_WAITS = [0, 4, 5, 11];                                           // corners where he stops to look round
  const JB_EXIT = [8, 0, 13.6];
  const JB_START = [-9, 0, 13.6];
  const JB_PILLARS = [[0, 2, 5, 4]];
  // the way for a friend from their cell to the drain
  const JB_OUT = [[[-7, 4, -13], [-7, 4, -8], [12, 4, -8], [13.5, 4, -4], [13.5, 4, 2], [13.5, 0, 12], JB_EXIT], [[7, 4, -13], [7, 4, -8], [13.5, 4, -4], [13.5, 4, 2], [13.5, 0, 12], JB_EXIT], [[0, 0, -12.4], [0, 0, -5], [6, 0, 0], JB_EXIT]];
  defs.jail_break = {
    name: 'Sock and Key', hint: 'Sock (attack) the keys on the jailer\'s back, then climb.', items: ['skeleton_spoon'], seconds: 110,
    stage(params, R) {
      return {
        name: 'The Shadow Lockup', line: 'Your friends are in the cells. The keys are on the back of a very large man.',
        theme: { sky: ['#080c18', '#22343c'], fog: [28, 80], sun: '#c8e8ff', light: [.5, .62, .62], air: ['#9ac8b8'], abyss: { type: 'water', colors: ['#08181a', '#0e2424', '#2c6254'] } },
        floorY: -8, start: JB_START, exit: JB_EXIT, checkpoints: [JB_START],
        palette: { top: '#5a6c6c', side: '#3c4c50', under: '#243034', trim: '#8aa89c', pattern: 'stone' },
        skins: { wood: { top: '#6a5a48', side: '#40342a', under: '#2a201a', trim: '#8aa89c', pattern: 'wood' } },
        pieces: [
          { k: 'deck', x: 0, y: 0, z: 5, w: 22, d: 22, thick: 1.2, hold: 'none' },                           // the yard
          { k: 'deck', x: 0, y: 0, z: -10, w: 6, d: 8, thick: 1.2, hold: 'none' },                           // the nook under the bridge
          { k: 'deck', x: -13.35, y: 0, z: 7, w: 4.7, d: 6, thick: 1.2, hold: 'none' },
          { k: 'ramp', a: [-13.6, 0, 4], b: [-13.6, 4, -6], w: 3.8, skin: 'wood', look: 'stairs', hold: 'pillar' },
          { k: 'block', x: -9.3, z: -11, w: 12.6, d: 10, y0: -8, y1: 4, top: true },
          { k: 'block', x: 9.3, z: -11, w: 12.6, d: 10, y0: -8, y1: 4, top: true },
          { k: 'deck', x: 0, y: 4, z: -7.6, w: 6, d: 3.2, thick: .4, skin: 'wood', hold: 'chain' },            // the bridge
          { k: 'deck', x: 13.3, y: 4, z: -2, w: 4.6, d: 8, thick: .8, hold: 'pillar' },
          { k: 'ramp', a: [13.6, 4, 2], b: [13.6, 0, 12], w: 3.8, skin: 'wood', look: 'stairs', hold: 'pillar' },
          { k: 'deck', x: 13.35, y: 0, z: 14, w: 4.7, d: 4, thick: 1.2, hold: 'none' },
          ...JB_PILLARS.map(([x, z, w, d]) => ({ k: 'block', x, z, w, d, y0: -.5, y1: 2.2, hide: true }))
        ],
        marks: { drain: JB_EXIT },
        art(a) {
          // the guard room in the middle of the yard, a stone island to hide behind
          for (const [x, z, w, d] of JB_PILLARS) {
            a.box(x, 1.05, z, w - .1, 2.1, d - .1, '#4a5c60', 'brick'); a.box(x, 2.2, z, w + .1, .22, d + .1, '#8aa89c', 'stone'); a.box(x, .15, z, w, .3, d, '#2c3c40', 'stone');
            for (const s of [-1, 1]) { a.box(x + s * 1.4, 1.1, z + d / 2 - .04, .9, 1, .08, '#141c20'); for (const o of [-.28, 0, .28]) a.box(x + s * 1.4 + o, 1.1, z + d / 2 + .02, .09, 1.04, .08, '#788890', 'metal'); }
            a.box(x, 2.55, z, .9, .5, .9, '#2c3c40', 'metal'); a.fire(x, 2.85, z, ['#8affc8', '#3ad8a0'], false);
          }
          // the cells: numbered doorways in the back wall of the gallery, and one deep in the nook
          a.box(0, 3, -17, 34, 22, 1.4, '#2a363a', 'brick'); a.box(0, 14, -16.6, 34, .5, 2, '#8aa89c', 'stone');
          JB_CELLS.forEach(([x, y, z], i) => {
            const face = y ? -13.9 : -14.4;
            a.box(x, y + 1.6, face - .9, 5.4, 3.2, .4, '#182024', 'brick');
            for (const s of [-1, 1]) a.box(x + s * 2.95, y + 1.7, -13 + (y ? 0 : -.4), .5, 3.4, 2.8, '#3c4c50', 'brick');
            a.box(x, y + 3.55, -12.6, 6.4, .5, 3.6, '#3c4c50', 'brick'); a.box(x + 1.8, y + .3, face, 1.6, .5, .9, '#6a5a3a', 'cloth'); a.box(x, y + 3.95, -10.7, 1.4, .7, .14, '#c8a860', 'metal');
            for (let k = 0; k <= i; k++) a.box(x + (k - i / 2) * .3, y + 3.95, -10.58, .14, .4, .06, '#1c2428');
          });
          // side walls with chains and green lanterns, rising with the stairs
          for (const s of [-1, 1]) for (let j = 0; j < 6; j++) {
            const z = -11.6 + j * 5.8;
            a.box(s * 17, -.5, z, 1.6, z < 0 ? 17 : 13, 5.8, j % 2 ? '#384a4e' : '#324246', 'brick'); a.box(s * 16.3, z < 0 ? 8.1 : 6.1, z, .7, .3, 5.9, '#607c74', 'stone');
            if (j % 2) { a.box(s * 16.1, z < 0 ? 6.6 : 4.6, z, .3, .3, .5, '#8a98a0', 'metal'); for (let k = 0; k < 6; k++) a.box(s * 16.05, (z < 0 ? 6.3 : 4.3) - k * .24, z, .12, .26, k % 2 ? .12 : .24, '#8a98a0', 'metal'); }
            else { const y = z < 0 ? 7 : 3.4; a.box(s * 16.05, y - .3, z, .4, .14, .5, '#2c3438', 'metal'); a.glow(s * 16, y, z, .3, .44, .3, '#8affc8'); a.box(s * 16.05, y + .3, z, .5, .14, .6, '#2c3438', 'metal'); }
          }
          for (const s of [-1, 1]) a.box(s * 6, -2.4, 16.6, 10.8, 4.8, .8, '#324246', 'brick');
          // the jailer's beat, scuffed into the floors, and the drain out
          for (let i = 0; i < JB_PATH.length; i++) { const u = JB_PATH[i], v = JB_PATH[(i + 1) % JB_PATH.length]; if (u[1] !== v[1]) continue; const n = Math.round(hyp(v[0] - u[0], v[2] - u[2]) / 1.3); for (let k = 1; k < n; k++) a.box(lerp(u[0], v[0], k / n), u[1] + .012, lerp(u[2], v[2], k / n), .34, .02, .34, '#7a9088', 'stone', 0, PI / 4, 0); }
          for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(JB_EXIT[0] + Math.sin(t) * 1.55, .05, JB_EXIT[2] + Math.cos(t) * 1.55, .66, .12, .34, '#8a98a0', 'metal', 0, t, 0); }
          a.box(JB_EXIT[0], .014, JB_EXIT[2], 2.2, .02, 2.2, '#0a1418'); a.box(JB_EXIT[0], .016, JB_EXIT[2], 2.2, .02, 2.2, '#0a1418', 'plain', 0, PI / 4, 0);
          inlay(a, JB_START[0], JB_START[2], 4, 2.6, '#2a6a58', .02, 'cloth');
          a.drip(-6, 8, -10, '#8ac8e8'); a.drip(5, 8.5, -11, '#8ac8e8');
        }
      };
    },
    make(params, stage, R) {
      const K = stagehand(), spoon = has('skeleton_spoon');
      let jailer = {}, keys, doors = [], friends = [], socks = [], drain, sockSeen = 0, keySeen = 0, openSeen = 0, failSeen = 0, alertSeen = 0, flying = [], freed = [0, 0, 0], clk = 0;
      // where he is after walking `s` units of his rounds: the corner waits are built into the beat
      const N = JB_PATH.length, LEN = JB_PATH.map((u, i) => { const v = JB_PATH[(i + 1) % N]; return hyp(v[0] - u[0], v[2] - u[2]); });
      const bearing = i => Math.atan2(JB_PATH[(i + 1) % N][0] - JB_PATH[i % N][0], JB_PATH[(i + 1) % N][2] - JB_PATH[i % N][2]);
      const waitAt = i => JB_WAITS.includes((i + 1) % N) ? 2.6 : 0;
      const LAP = LEN.reduce((a, b, i) => a + b + waitAt(i), 0);
      function walk(s) {
        let q = ((s % LAP) + LAP) % LAP;
        for (let i = 0; i < N; i++) {
          const u = JB_PATH[i], v = JB_PATH[(i + 1) % N];
          if (q < LEN[i]) { const k = q / LEN[i]; return { x: lerp(u[0], v[0], k), y: lerp(u[1], v[1], k), z: lerp(u[2], v[2], k), face: bearing(i), walking: true }; }
          q -= LEN[i];
          if (q < waitAt(i)) { const face = bearing(i), next = bearing(i + 1); return { x: v[0], y: v[1], z: v[2], face: face + wrap(next - face) * smooth((q - 1) / 1.4), walking: false }; }
          q -= waitAt(i);
        }
        return { x: JB_PATH[0][0], y: 0, z: JB_PATH[0][2], face: bearing(0), walking: false };
      }
      // the jailer now: while distracted he faces whoever socked him
      const jail = S => { const p = walk(S[9]); if (S[10] > 0) { p.face = S[11]; p.walking = false; } return p; };
      const keyAt = p => ({ x: p.x - Math.sin(p.face) * 1, y: p.y, z: p.z - Math.cos(p.face) * 1 });
      const reach = J => J.ease() ? 5 : 6.4;
      const spots = (q, J) => {
        const p = jail(J.S), dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
        if (q.z > 11.5 && Math.abs(q.x) < 11 || !level(q, p.y, 1.6)) return false;
        if (d < 1.15) return true;
        return d < reach(J) && Math.abs(wrap(Math.atan2(dx, dz) - p.face)) < .55 && !(p.y < 1 && hidden(p.x, p.z, q.x, q.z, JB_PILLARS.map(([x, z, w, d]) => ({ x, z, w, d }))));
      };
      return job(defs.jail_break, K, {
        // [4] who has the keys [5] cells open (bits) [6] cells that count [7] friends out (bits) [8] door being picked
        // [9] how far he has walked [10] distracted for [11] looking at [12] picking progress
        state: [0, 0, 0, 0, -1, 0, 0, 0, 0],
        line: 'Sneak up BEHIND him and throw a sock at the keys. Then open the cells.',
        go: 'SOCKS READY', easeLine: 'He has been up all night: slower steps and a dimmer lamp.', won: 'Everybody out!',
        finale: 4.5, color: '#8affc8',
        setup(J) {
          if (ctx.isHost() && !J.S[6]) J.S[6] = ctx.party().length > 1 ? 7 : 5;      // alone: the near gallery cell and the nook
          const j = jailer;
          j.root = K.group();
          j.body = K.group(j.root);
          K.model((b, l) => {
            b.box(0, 1.9, 0, 2, 1.9, 1.4, '#5a4a6a', 'cloth'); b.box(0, 2.7, -.2, 1.7, .9, 1.2, '#4a3c5a', 'cloth'); b.box(0, 1.05, 0, 2.15, .34, 1.55, '#2a2028', 'wood'); b.box(0, 1.05, .8, .5, .42, .1, '#e8c478', 'metal');
            b.box(0, 3.15, .45, .95, .85, .85, '#c89880'); b.box(0, 2.9, .9, .9, .3, .16, '#2a2430', 'fur'); b.box(0, 3.66, .4, 1.1, .34, 1, '#22202c', 'metal'); b.box(0, 3.55, .95, .9, .14, .24, '#e8c478', 'metal');
            for (const s of [-1, 1]) { l.box(s * .2, 3.25, .885, .16, .1, .02, '#fff2a8'); b.box(s * 1.2, 2.1, .2, .5, 1.5, .6, '#5a4a6a', 'cloth'); b.box(s * 1.22, 1.25, .35, .46, .44, .56, '#c89880'); }
            b.box(1.22, .86, .5, .5, .12, .5, '#2c2a38', 'metal'); b.box(1.22, .3, .5, .5, .12, .5, '#2c2a38', 'metal'); l.box(1.22, .58, .5, .36, .44, .36, '#ffd86a');
          }, { parent: j.body });
          j.feet = [-1, 1].map(s => K.model(b => { b.box(0, .5, -.05, .66, 1, .72, '#32283e', 'cloth'); b.box(0, .2, .2, .76, .4, 1.15, '#1c1418', 'wood'); }, { parent: j.root, at: [s * .5, 0, 0] }));
          j.cone = K.wedge(6.4, .55, '#ffd86a', .2);
          j.mark = K.model((b, l) => { l.box(0, .56, 0, .3, .8, .3, '#ff4a4a'); l.box(0, -.18, 0, .3, .3, .3, '#ff4a4a'); }, { parent: j.root, at: [0, 4.6, 0] });
          keys = K.group();
          K.model((b, l) => {
            for (const s of [-1, 1]) { l.box(0, s * .26, 0, .6, .1, .1, '#ffd23d'); l.box(s * .26, 0, 0, .1, .6, .1, '#ffd23d'); }
            for (const [x, a] of [[-.2, -.35], [.05, 0], [.3, .35]]) { l.box(x, -.62, 0, .1, .6, .1, '#ffe27a', 'plain', 0, 0, a); l.box(x + Math.sin(a) * .34 + .1, -.86, 0, .18, .1, .1, '#ffe27a'); }
          }, { parent: keys });
          keys.mark = K.pool(.85, '#ffd23d', .2);
          doors = JB_CELLS.map(([c, y, cz], n) => {
            const g = K.group(K.root, c - 2.8, y, cz + .8 + (n === 2 ? 1.2 : 0));
            g.leaf = K.model((b, l) => {
              for (let x = 0; x <= 5.6; x += .7) b.box(x, 1.5, 0, .14, 3, .14, '#98a8b0', 'metal'); for (const y of [.15, 1.6, 2.95]) b.box(2.8, y, 0, 5.75, .16, .2, '#788890', 'metal');
              b.box(5.1, 1.35, .14, .6, .7, .16, '#e8c478', 'metal'); l.box(5.1, 1.35, .24, .14, .24, .04, '#1c1024');
            }, { parent: g });
            const [mx, my, mz] = JB_MATS[n];
            g.pad = K.pool(1.25, '#9affd8', .16); g.pad.position.set(mx, my + .055, mz);
            g.dots = K.dial(1.3, 1.58, '#ffffff'); g.dots.position.set(mx, my + .1, mz);
            return g;
          });
          friends = JB_CELLS.map(([c, cy, cz], i) => {
            const g = K.group(K.root, c, cy, cz);
            K.model((b, l) => {
              const coat = ['#c8485a', '#3a8ac8', '#d8a030'][i];
              for (const s of [-1, 1]) { b.box(s * .18, .2, .04, .24, .4, .32, '#2a3a24'); b.box(s * .55, 1.14, 0, .4, .14, .1, '#5ac84a', 'plain', 0, 0, s * .3); l.box(s * .15, 1.1, .33, .15, .13, .02, '#ffffff'); l.box(s * .15, 1.09, .345, .07, .08, .01, '#1c1024'); b.box(s * .42, .66, .04, .16, .46, .2, '#5ac84a', 'plain', 0, 0, s * .4); }
              b.box(0, .62, 0, .66, .52, .48, coat, 'cloth'); b.box(0, 1.1, 0, .72, .6, .62, '#5ac84a'); b.box(0, .93, .33, .36, .07, .02, '#24381c'); b.box(0, 1.5, 0, .5, .24, .46, coat, 'cloth'); b.box(.18, 1.7, 0, .16, .26, .16, '#f4ecd8', 'fur');
            }, { parent: g });
            g.go = 0;
            return g;
          });
          socks = Array.from({ length: 6 }, () => { const s = K.model((b, l) => { b.box(0, .14, 0, .24, .5, .24, '#f4ecd8', 'cloth'); b.box(0, -.16, .14, .24, .22, .5, '#f4ecd8', 'cloth'); b.box(0, .36, 0, .28, .1, .28, '#d8383c', 'cloth'); b.box(0, .12, 0, .26, .09, .26, '#4a8ad8', 'cloth'); }); s.visible = false; return s; });
          drain = K.pool(1.45, '#8affc8', .16); drain.position.set(JB_EXIT[0], .07, JB_EXIT[2]);
        },
        host(dt, tau, crew, J) {
          const S = J.S, up = crew.filter(q => q.alive);
          S[10] = Math.max(0, S[10] - dt);
          const need = S[6], out = (S[5] & need) === need;
          if (S[10] <= 0) S[9] += dt * (J.ease() ? 1.7 : out ? 2.8 : 2.3);
          if (S[4] && !up.some(q => q.h === S[4])) S[4] = 0;
          const p = jail(S), k = keyAt(p);
          // socks in the air
          for (const s of ctx.swings()) if (flying.length < 8) flying.push({ ...s, h: hashPeer(s.peer), t: 0 });
          for (let i = flying.length - 1; i >= 0; i--) {
            const f = flying[i];
            f.t += dt;
            const d = Math.min(8, f.t * 16), x = f.x + Math.sin(f.face) * d, z = f.z + Math.cos(f.face) * d;
            const rel = wrap(Math.atan2(f.x - p.x, f.z - p.z) - p.face), behind = Math.abs(rel) > 1.35;
            const near = Math.abs(f.y - p.y) < 1.6;
            if (!S[4] && !out && near && behind && hyp(x - k.x, z - k.z) < 1.15) { S[4] = f.h; flying.splice(i, 1); continue; }
            if (near && hyp(x - p.x, z - p.z) < 1.3) { if (!behind) { S[10] = 2; S[11] = Math.atan2(f.x - p.x, f.z - p.z); } flying.splice(i, 1); continue; }
            if (f.t > .5 || f.y < 1 && Math.abs(x) < 2.5 && Math.abs(z - 2) < 2) flying.splice(i, 1);
          }
          // opening doors: stand on the mark with the keys (or with the skeleton spoon)
          let picking = -1;
          JB_MATS.forEach(([x, y, z], i) => {
            if (!(need >> i & 1) || S[5] >> i & 1 || picking >= 0) return;
            if (up.some(q => (spoon || q.h === S[4]) && hyp(q.x - x, q.z - z) < 1.3 && level(q, y, 1))) picking = i;
          });
          if (picking >= 0) { S[12] = S[8] === picking ? S[12] + dt : dt; S[8] = picking; if (S[12] > .8) { S[5] |= 1 << picking; S[12] = 0; S[8] = -1; if ((S[5] & need) === need) S[4] = 0; } }
          else { S[8] = -1; S[12] = 0; }
          for (const q of up) {
            if (J.caught('h' + q.h, spots(q, J), dt, .35, 2.4)) { J.fail(); if (S[4] === q.h) S[4] = 0; }
            if ((S[5] & need) === need && hyp(q.x - JB_EXIT[0], q.z - JB_EXIT[2]) < 1.6 && level(q, 0, 1)) J.finish();
          }
        },
        step(dt, tau, crew, J) {
          const S = J.S, me = crew[0], done = S[0] === 2, j = jailer, need = S[6], out = need && (S[5] & need) === need;
          // socks fly on every screen
          if (!ctx.isHost()) for (const s of ctx.swings()) flying.push({ ...s, h: hashPeer(s.peer), t: 0 });
          if (!ctx.isHost()) for (let i = flying.length - 1; i >= 0; i--) { flying[i].t += dt; if (flying[i].t > .5) flying.splice(i, 1); }
          socks.forEach((s, i) => {
            const f = flying[i];
            s.visible = !!f && !done;
            if (!s.visible) return;
            const d = Math.min(8, f.t * 16);
            s.position.set(f.x + Math.sin(f.face) * d, f.y + 1 + Math.sin(Math.min(1, f.t / .5) * PI) * .9, f.z + Math.cos(f.face) * d); s.rotation.set(f.t * 18, f.face, f.t * 7); s.scale.setScalar(1.3);
          });
          if (done) {                                     // one sock lands on his hat
            const q = jail(S), k = smooth((ctx.time() - S[3]) / .9), s = socks[0];
            s.visible = true; s.scale.setScalar(2); s.rotation.set(0, q.face, (1 - k) * 12); s.position.set(q.x - Math.sin(q.face) * k * .9, q.y + 4.2 + (1 - k) * 5, q.z - Math.cos(q.face) * k * .9);
          }
          if (flying.length > sockSeen) tone(300, 900, .18, 'sine', .09);
          sockSeen = flying.length;
          if (!ctx.isHost()) clk = Math.abs(clk - S[9]) > 1.5 || S[10] > 0 ? S[9] : lerp(clk + dt * (J.ease() ? 1.7 : out ? 2.8 : 2.3), S[9], .08); else clk = S[9];
          const p = walk(clk); if (S[10] > 0) { p.face = S[11]; p.walking = false; }
          j.root.position.set(p.x, p.y, p.z); j.root.rotation.y = p.face;
          const gait = clk * 3.2;
          j.body.position.y = p.walking ? Math.abs(Math.sin(gait)) * .14 : Math.sin(tau * 2) * .03; j.body.rotation.z = p.walking ? Math.sin(gait) * .05 : 0;
          j.feet.forEach((f, i) => { const q = gait + i * PI; f.position.z = p.walking ? Math.sin(q) * .5 : 0; f.position.y = p.walking ? Math.max(0, Math.cos(q)) * .3 : 0; });
          if (p.walking && Math.floor(gait / PI) !== Math.floor((gait - dt * 7) / PI) && hyp(me.x - p.x, me.z - p.z) < 9) tone(80, 50, .1, 'triangle', .1);
          j.body.rotation.x = done ? smooth((ctx.time() - S[3]) / .8) * -.5 : 0;
          j.cone.visible = !done; j.cone.position.set(p.x, p.y + .045, p.z); j.cone.rotation.y = p.face; j.cone.scale.setScalar(reach(J) / 6.4);
          const alert = S[10] > 0;
          j.cone.userData.color(alert ? '#ff6a4a' : '#ffd86a', alert ? .28 : .17);
          j.mark.visible = alert;
          if (alert && !alertSeen) { ctx.floatText?.(p.x, p.y + 4.6, p.z, 'OI! A SOCK?', '#ffb0a0'); tune([300, 420], 'square', .1, .1); }
          alertSeen = alert;
          // the keys: on his belt, or bobbing over whoever has them
          const holder = crew.find(q => q.alive && q.h === S[4]), k = keyAt(p);
          keys.visible = !out && !spoon && !done; keys.mark.visible = keys.visible && !holder;
          if (holder) keys.position.set(holder.x + .1, holder.y + 2.4 + Math.sin(tau * 5) * .08, holder.z);
          else keys.position.set(k.x, k.y + 1.5 + Math.sin(tau * 3 + clk * 3) * .1, k.z);
          keys.rotation.y = tau * 2.2; keys.rotation.z = Math.sin(clk * 6.4) * .25; keys.scale.setScalar(holder ? .9 : 1.1);
          keys.mark.position.set(k.x, k.y + .06, k.z); keys.mark.userData.color('#ffd23d', .16 + Math.sin(tau * 7) * .08);
          if (S[4] !== keySeen) { keySeen = S[4]; if (S[4]) { ctx.callout?.(S[4] === me.h ? 'YOU HOOKED THE KEYS!' : 'KEYS HOOKED!'); tune([880, 1108, 1320, 1760], 'triangle', .13, .07); emit(k.x, k.y + 1.5, k.z, ['#ffd23d', '#fff2a8'], { n: 26, speed: 5, up: 3, life: .7, size: .14 }); } }
          doors.forEach((d, i) => {
            const open = S[5] >> i & 1, counts = need >> i & 1, mine = open || !counts;
            d.leaf.rotation.y = lerp(d.leaf.rotation.y, open ? -1.9 : 0, Math.min(1, dt * 5));
            d.pad.visible = !mine && !done && (spoon || S[4] !== 0);
            d.pad.userData.color('#9affd8', .16 + Math.sin(tau * 5) * .08);
            d.dots.userData.set(!open && S[8] === i ? S[12] / .8 : 0);
          });
          if (S[5] > openSeen) { ctx.callout?.(out ? 'ALL FREE! TO THE DRAIN' : 'ONE FREE!'); tune([392, 523, 659, 784], 'square', .1, .09); ctx.shake?.(.2); tone(120, 60, .5, 'sawtooth', .14); }
          openSeen = S[5];
          friends.forEach((g, i) => {
            const counts = need >> i & 1, open = S[5] >> i & 1;
            g.visible = !!counts;
            if (open) g.go = Math.min(1, g.go + dt / 10);
            // out of the cell and down to the drain
            const path = JB_OUT[i], len = path.slice(1).map((q, n) => hyp(q[0] - path[n][0], q[2] - path[n][2])), total = len.reduce((a, b) => a + b, 0);
            let d = g.go * total, [x, y, z] = path[0], yaw = 0;
            for (let n = 0; n < len.length; n++) {
              const u = path[n], v = path[n + 1];
              if (d <= len[n] || n === len.length - 1) { const k2 = clamp(d / len[n], 0, 1); x = lerp(u[0], v[0], k2); y = lerp(u[1], v[1], k2); z = lerp(u[2], v[2], k2); yaw = Math.atan2(v[0] - u[0], v[2] - u[2]); break; }
              d -= len[n];
            }
            const jump = g.go > .93 ? (g.go - .93) / .07 : 0;
            const hop = open ? Math.abs(Math.sin(tau * (g.go < 1 ? 9 : 0) + i)) * .18 : Math.max(0, Math.sin(tau * 3 + i * 2)) * .14;
            g.position.set(x, y + hop + Math.sin(jump * PI) * 1.6 - (g.go >= 1 ? 3 : 0), z); g.rotation.y = open ? yaw : Math.sin(tau + i) * .3; g.scale.setScalar(1 - jump * .5);
          });
          drain.visible = out && !done; drain.userData.color('#8affc8', .2 + Math.sin(tau * 5) * .1);
          if (drain.visible && Math.random() < dt * 8) emit(JB_EXIT[0], .2, JB_EXIT[2], ['#8affc8', '#ffffff'], { n: 1, speed: .5, up: 2.4, g: 1, life: .9, size: .12 });
          if (S[2] !== failSeen) failSeen = S[2];
          if (J.running() && me.alive) {
            const bad = spots(me, J);
            if (bad && J.heat('me') === 0) { ctx.floatText?.(me.x, me.y + 2.4, me.z, '!', '#ff6a5a'); tone(700, 1000, .14, 'square', .1); }
            if (J.caught('me', bad, dt, .35, 2.4)) J.back(JB_START, '"BACK TO YOUR CELL!"');
          }
          if (done && Math.random() < dt * 16) emit(JB_EXIT[0], .3, JB_EXIT[2], ['#8affc8', '#bfe8ff', '#ffffff'], { n: 6, speed: 2.5, up: 6, life: .9, size: .18 });
        },
        where: () => [JB_EXIT[0] - 2, 1, JB_EXIT[2] - 2],
        hud: J => { const S = J.S, n = bits(S[5] & S[6]), t = bits(S[6]) || 1; if (n >= t) return 'Everyone to the drain!'; return spoon ? `Cells ${n} of ${t} - pick them with the spoon` : S[4] ? `Keys! Open cells ${n} of ${t}` : 'Sock the keys from behind'; },
        target: J => {
          const S = J.S, need = S[6];
          if ((S[5] & need) === need) return { x: JB_EXIT[0], y: 0, z: JB_EXIT[2] };
          if (S[4] || spoon) { const [x, y, z] = JB_MATS[[0, 1, 2].find(i => need >> i & 1 && !(S[5] >> i & 1)) ?? 0]; return { x, y, z }; }
          return keyAt(jail(S));
        },
        camera: J => J.S[0] === 2 ? { dist: 24, pitch: .72, yaw: 0, focus: { x: 2, y: 2, z: 0 } } : { dist: 13, pitch: 1.0, yaw: 0 },
        peek: J => ({ jail: () => jail(J.S), walk, keyAt, spots: q => spots(q, J), CELLS: JB_CELLS, MATS: JB_MATS, EXIT: JB_EXIT, START: JB_START })
      });
    }
  };

  return defs;
}
