// Monster rooms on the three-area floors: a gate you can see, waves of the floor's own creatures once you walk in,
// and in many rooms one lively twist that happens while you fight. The host decides; guests draw from state() alone.
//
// What crawl.js calls (nothing else):
//   for (const [key, e] of Object.entries(createFightTypes(THREE, kit))) register(key, e);   // before TYPE_KEYS is made
//   const rooms = createFightRooms(ctx)        // once, after crawl's mission ctx exists
//   rooms.start(floorKey, layout, { seed, roster, cleared })
//                                              // every device, after world.build and after the gate cells are made solid.
//                                              // seed: the same on every device. roster: run.roster. It opens the gates
//                                              // that have no room. cleared: true when reloading a floor already fought.
//   rooms.update(dt)                           // every device, each frame, AFTER the mobs have been stepped
//   rooms.state() / rooms.apply(array)         // the host's packet field (6 to 14 small numbers) / guests
//   rooms.hud() -> string  ('' when there is nothing to say)     rooms.target() -> {x, y, z} | null
//   rooms.busy() -> bool (a fight is on)       rooms.sway() -> camera roll in radians (optional: camera.rotateZ)
//   rooms.dispose()                            // on leaving the floor, before the mobs are removed
//
// ctx = crawl's mission ctx: THREE, kit, fx, me, stage (the real scene), emit, ring, boom, floatText, toast, flash, tone,
//   shake, callout, banner, toWorld, toCell, solid, heightAt, isHost, floor, party, spawn(type, i, j, {elite, tag}),
//   mobs(), warn(o), strike(dmg, dx, dz, knock), drop(x, z, kinds), openWay(k, instant), and three more:
//     hit(id, dmg, dx, dz, knock, stun)        // host: applyHit
//     remove(mob)                              // host: take it out of run.mobs with no loot and no death show
//     setSpawn([i, j])                         // api.setSpawn
// On a 3D floor layout is { deep: true, rooms: [places3d plan] }: each room is one of the map's own areas, the barriers
// are the map's, and ctx also gives: ground(x, z, y) -> height or null, won(site, instant).
//
// Mobs the rooms spawn are tagged 'fr' (monsters) and 'frp' (props). Tag a sleeping den 'den' so it is not counted.
// Nothing else may sweep away tagged mobs, and run.calm must not hold monsters inside a room.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const GRACE = 3.5;                      // seconds of plain fighting before a room's twist begins

/* ================= the plan: what every floor holds ================= */
// (the road maps of Act II keep their rooms in roads.js)
// area: 0 = first arena (its gate is gate 0), 1 = second (gate 1). No twist = a plain good fight. [] = a calm walk.
const P = (area, twist, look, title, how) => ({ area, twist, look, title, how });
const F = area => P(area);
export const PLAN = {
  birthday: [F(1)],
  sleeper: [P(1, 'sweep', 'hand', 'HE IS ROLLING OVER', 'The giant’s hand sweeps. Get out of its lane')],
  kitchen: [P(1, 'belt', 'oven', 'THE COOKING LINE', 'Belts carry everyone. Shove monsters into the choppers')],
  choco: [F(0), P(1, 'flood', 'choco', 'HOT FUDGE RISING', 'Stand on the cookies. Fudge is slow and hot')],
  toybox: [P(1, 'roller', 'marble', 'LOOSE MARBLE', 'It flattens anyone. Whack it to aim it at them')],
  shrine: [],
  rave: [F(0), P(1, 'gong', 'drum', 'THE BIG BASS DRUM', 'Hit the drum to flatten them. Roll its own booms')],
  hive: [F(1)],
  carnival: [F(0), P(1, 'spin', 'carousel', 'THE RIDE IS RUNNING', 'The floor spins. Roll over the sweeping pole')],

  leviathan: [P(1, 'tilt', 'gut', 'HER TUMMY HEAVES', 'The floor tips. Keep off the sharp side, shove them into it')],
  cathedral: [P(1, 'gong', 'bell', 'THE SUNKEN BELL', 'Ring it to flatten them. Roll over its tolls')],
  clock: [P(1, 'spin', 'clock', 'THE GEAR TURNS', 'The floor turns. Roll over the hour hand')],
  chess: [F(0), P(1, 'perch', 'throne', 'THE KING’S TOWER', 'Chop the tower down to reach him. It hops')],
  library: [],
  lighthouse: [P(1, 'dark', 'lighthouse', 'THE LAMP GOES OUT', 'Watch for eyes. Whack a lamp to blaze it')],
  moon: [P(1, 'float', 'moon', 'NO GRAVITY', 'Hit them and they fly. They land on their friends')],
  blades: [F(0), P(1, 'sweep', 'blade', 'THE OLD SWORD SWINGS', 'A great blade sweeps. Get out of its lane')],
  titanwalk: [F(1)],
  charge: [F(0), P(1, 'riders', 'sled', 'SLED CHARGE', 'Hit a sled to throw its rider. Then kick the sled')],
  hoard: [P(1, 'roller', 'coin', 'THE ROLLING COIN', 'Do not get squashed. Whack it into the guards')],
  hourglass: [F(1)],
  eyes: [P(1, 'dark', 'eyes', 'EVERY EYE SHUTS', 'Watch for eyes. Whack a lantern to blaze it')],
  boneyard: [F(0), P(1, 'riders', 'hound', 'BONE RIDERS', 'Hit a beast to throw its rider. Then kick the skull')],
  jelly: [F(1)],
  railway: [P(1, 'sweep', 'train', 'THE GHOST TRAIN', 'Off the track when it whistles. Lure them onto it')],

  kites: [],
  anvil: [F(0), P(1, 'belt', 'forge', 'THE FORGE LINE', 'Belts carry everyone. Shove monsters under the hammers')],
  origami: [],
  mirror: [],
  wedding: [],
  pinball: [P(1, 'bumpers', 'pinball', 'MULTIBALL', 'Bumpers fling anything. Knock monsters into them')],
  mammoth: [F(1)],
  stairs: [],
  seed: [],
  volcano: [F(0), P(1, 'perch', 'chairs', 'THE CHAIR STACK', 'Chop the stack down to reach the captain. It hops')]
};

/* ================= hittable things the twists use (registered as still "monsters") ================= */
const PROPS = { fr_stack: { hp: 100, r: 1.1 }, fr_lamp: { hp: 100000, r: .55 }, fr_roller: { hp: 100000, r: 1.15 }, fr_mount: { hp: 100000, r: .8 }, fr_bell: { hp: 100000, r: 1.2 } };
export function createFightTypes(THREE, kit) {
  const out = {};
  for (const [key, p] of Object.entries(PROPS)) out[key] = {
    name: '',
    stats: { hp: p.hp, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: p.r, colors: ['#8a8496'], xp: key === 'fr_stack' ? 24 : 0, still: true },
    rig: () => { const R = kit.rig(); R.joint(); R.done(); return { ...R, pose() {} }; }
  };
  return out;
}

export function createFightRooms(ctx) {
  const { THREE, kit, fx, me } = ctx;
  const stage = ctx.stage ?? ctx.scene;
  let L = null, rooms = [], seed = 1, roster = [];
  let S = blank(), fresh = true;
  let cur = null;                       // the live room's local things: { r, twist, queue, ... }
  let clock = 0;
  const mine = new Map(), theirs = new Map();     // cooldowns: what has hit me, and what the room has hit
  function blank() { return { done: 0, room: -1, phase: 0, wave: 0, t: 0, born: 0, x: [] }; }

  /* ---------- small tools ---------- */
  const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + (seed % 9973) * 74.7) * 43758.5453; return v - Math.floor(v); };
  const flat = (color, opacity = 1, add = false) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : {}) });
  const mesh = (parent, geo, mat, x = 0, y = 0, z = 0, lay = false) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (lay) m.rotation.x = -Math.PI / 2; parent.add(m); return m; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // blocks: [x, y, z, w, h, d, colour, pattern, rx, ry, rz]
  const blocks = (parent, list, mat = kit.MATS.body) => { const b = kit.builder(1.4); for (const q of list) b.box(...q); return b.mesh(parent, mat); };
  const shared = new Set(Object.values(kit.MATS));
  function trash(node) {
    if (!node) return;
    node.parent?.remove(node);
    node.traverse(o => { o.geometry?.dispose(); if (o.material && !shared.has(o.material)) { o.material.map?.dispose(); o.material.dispose(); } });
  }
  const cellOk = (x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  const party = () => ctx.party().filter(q => q.alive);
  const extra = () => Math.max(0, ctx.party().length - 1);
  const isProp = m => m.type?.startsWith('fr_');
  const byId = id => id ? ctx.mobs().find(m => m.id === id) : undefined;
  const enemies = () => cur ? ctx.mobs().filter(m => m.tag && m.tag !== 'den' && !isProp(m) && near3(m) && Math.hypot(m.x - cur.r.cx, m.z - cur.r.cz) < cur.r.R + 14) : [];
  const nearestGoblin = (x, z) => party().reduce((best, q) => !best || Math.hypot(q.x - x, q.z - z) < Math.hypot(best.x - x, best.z - z) ? q : best, null);

  // on a 3D floor a room's things only reach goblins and monsters on its own level
  const near3 = p => !cur?.r.deep || Math.abs((p.y ?? cur.r.y) - cur.r.y) < 2.6;
  function moveMe(dx, dz) {             // push my own goblin, never through a wall
    if (me.dead > 0 || me.ghost > 0 || !near3(me)) return;
    if (cellOk(me.x + dx + Math.sign(dx) * .35, me.z)) me.x += dx;
    if (cellOk(me.x, me.z + dz + Math.sign(dz) * .35)) me.z += dz;
  }
  function moveMob(m, dx, dz) {
    if (m.d?.still) return;
    if (cellOk(m.x + dx + Math.sign(dx) * .3, m.z)) m.x += dx;
    if (cellOk(m.x, m.z + dz + Math.sign(dz) * .3)) m.z += dz;
  }
  const ready = (map, k, gap) => { if ((map.get(k) ?? -9) > clock - gap) return false; map.set(k, clock); return true; };
  // a room's own things hurting my goblin (every device judges its own; a roll slips through)
  function meHit(tag, gap, dmg, dx, dz, knock) {
    if (me.dead > 0 || me.dodgeT > 0 || !near3(me) || !ready(mine, tag, gap)) return false;
    ctx.strike(dmg, dx, dz, knock); return true;
  }
  // and hurting a monster (host): a share of its health, so it matters on every floor
  function mobHit(m, tag, gap, share, dx = 0, dz = 0, knock = 0, stun = 0) {
    if (!ctx.isHost() || m.dead || isProp(m) || !ready(theirs, tag + m.id, gap)) return false;
    ctx.hit(m.id, Math.max(1, Math.round(m.max * share * (m.elite ? .5 : 1))), 0, 0, 0, 0);
    m.kx += dx * knock; m.kz += dz * knock; if (stun) m.stun = Math.max(m.stun, m.elite ? stun * .4 : stun);
    if (stun > .5) m.wind = m.charging = m.leap = 0;
    return true;
  }
  const prop = (type, x, z) => { const m = ctx.spawn(type, ctx.toCell(x), ctx.toCell(z), { tag: 'frp' }); if (m) { m.x = x; m.z = z; } return m; };
  // hang blocks on a prop's (empty) body, once per device; they flash when struck like any creature
  function dress(m, make) {
    if (!m || m.data.dressed) return m?.data.dressed;
    const g = group(m.rig.root), hold = {};
    make(g, list => { const mm = blocks(g, list, kit.MATS.prop); if (mm) { mm.userData.base = kit.MATS.prop; m.rig.meshes.push(mm); } return mm; }, hold);
    m.data.dressed = hold; hold.g = g;
    return hold;
  }
  const lift = (m, h) => {             // raise a body (and its health bar) without moving where it stands
    m.rig.root.position.set(m.x, m.y + h, m.z);
    if (m.target) m.target.height = (m.data.tall ??= m.target.height) + h;
  };

  /* ---------- where a room is ---------- */
  function placeRoom(layout, spec, index) {
    const a = layout.areas[spec.area], k = spec.area, gate = layout.gates[k];
    const cx = ctx.toWorld(a.middle[0]), cz = k === 0 ? ctx.toWorld(45) : ctx.toWorld(29.5), R = k === 0 ? 7.2 : 9.4;      // the first ring lies well clear of where the goblins arrive
    const r = { ...spec, index, k, cx, cz, R, gate, trig: cz + R - (k === 0 ? 2 : 1), y: ctx.heightAt(cx, cz), waves: spec.twist || ctx.floor() < 5 ? 2 : 3 };      // short while the goblins are new
    r.door = makeDoor(r);
    r.mark = makeThreshold(r);
    return r;
  }

  // a room on a 3D map: one of its areas, ringed on the ground; the barriers it opens are the map's own
  function placeDeep(p, index) {
    const r = { ...p.spec, index, k: index, cx: p.x, cz: p.z, R: p.R, y: p.y, trig: p.z, gate: { i: ctx.toCell(p.x), j: ctx.toCell(p.z), x: p.x, z: p.z }, deep: p, waves: p.spec.twist ? 2 : 3 };
    r.door = { x: p.x, y: p.y, z: p.z, lamps: [], open: false, write: () => {}, root: null };
    const g = group(stage);
    const ring = mesh(g, new THREE.RingGeometry(r.R - .35, r.R, 72), flat('#ffd23d', .42), r.cx, r.y + .08, r.cz, true);
    // a lantern at each corner of the arena, so the doorstep reads from any side
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = r.cx + a * r.R * .707, z = r.cz + b * r.R * .707, y = ctx.ground(x, z, r.y);
      if (y === null) continue;
      blocks(g, [[x, y + .55, z, .26, 1.1, .26, '#4a4456', 'metal']], kit.MATS.prop);
      blocks(g, [[x, y + 1.28, z, .36, .36, .36, '#ffb02e', 'plain', 0, .785]], kit.MATS.propGlow);
    }
    const line = { visible: true };
    r.mark = { g, ring, line };
    return r;
  }

  /* ---------- the gate: a door you can see, with a sign, a padlock and a lamp for every wave ---------- */
  function sign(parent, w, h, x, y, z) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
    const mat = kit.seeThrough(new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 1.02, .6);
    const plane = mesh(parent, new THREE.PlaneGeometry(w, h), mat, x, y, z);
    plane.rotation.x = -.45;                // leaned back to face the high camera
    let was = '';
    const write = (text, color = '#ffd23d') => {
      if (!g || was === text + color) return;
      was = text + color;
      g.fillStyle = '#140c1e'; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(8, 8, c.width - 16, c.height - 16);
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 62; g.font = `900 ${size}px system-ui, sans-serif`;
      while (size > 20 && g.measureText?.(text)?.width > c.width - 50) g.font = `900 ${size -= 3}px system-ui, sans-serif`;
      g.fillText(text, c.width / 2, c.height / 2 + 3);
      tex.needsUpdate = true;
    };
    write.plane = plane;
    return write;
  }
  function makeDoor(r) {
    const z = r.gate.z + 1.15, x = r.gate.x, y = ctx.heightAt(x, z) - .05, root = group(stage, x, y, z);
    const W = 3.75, H = 3.1, wood = '#8a5a34', iron = '#3c3850', gold = '#e8b83a', stone = '#6e6684';
    blocks(root, [-1, 1].flatMap(s => [
      [s * (W + .35), H / 2 + .1, 0, .75, H + .5, .9, stone, 'brick'], [s * (W + .35), H + .5, 0, 1, .3, 1.15, gold, 'stone']
    ]), kit.MATS.prop);
    const leaves = [-1, 1].map(s => {
      const hinge = group(root, s * W, 0, 0), list = [];
      for (let q = 0; q < 5; q++) list.push([-s * (q * .75 + .38), H / 2, 0, .72, H - (q === 4 ? 0 : (4 - q) * .06), .28, q % 2 ? wood : '#7a4c2c', 'wood']);
      for (const h of [.45, H - .55]) list.push([-s * W / 2, h, .17, W - .1, .24, .1, iron, 'metal']);
      for (let q = 0; q < 5; q++) list.push([-s * (q * .75 + .38), H + .12 - (4 - q) * .06, 0, .22, .3, .22, iron, 'metal', 0, .785, .785]);
      blocks(hinge, list, kit.MATS.prop);
      return hinge;
    });
    const lock = group(root, 0, 1.55, .4);
    lock.scale.setScalar(1.3);
    blocks(lock, [[0, -.12, 0, 1, .82, .3, gold, 'metal'], [-.32, .45, 0, .18, .6, .18, '#c8ccd8', 'metal'], [.32, .45, 0, .18, .6, .18, '#c8ccd8', 'metal'], [0, .72, 0, .82, .18, .18, '#c8ccd8', 'metal'], [0, -.1, .17, .2, .34, .04, '#3a2410']], kit.MATS.propGlow);
    const write = sign(root, 6.6, 1.25, 0, H + 1.3, .25);
    const lamps = [...Array(r.waves)].map((_, i) => mesh(root, new THREE.OctahedronGeometry(.34), kit.seeThrough(new THREE.MeshBasicMaterial({ color: '#ff3b5c' }), 1.02, .6), (i - (r.waves - 1) / 2), H + .36, .5));
    write('BEAT THE ROOM TO OPEN');
    return { root, leaves, lock, write, lamps, y, z, x, k: 0, open: false };
  }
  function openDoor(d, instant) {
    d.open = true; d.k = instant ? 9 : 0;
    if (instant) { d.lock.visible = false; }
    d.write('THE WAY IS OPEN', '#7dff9a');
    for (const l of d.lamps) l.material.color.set('#6aff8a');
  }
  function stepDoor(d, dt) {
    // once my goblin is through, the sign would hang in front of the camera: put it away
    const past = d.open && me.z < d.z + 1.5;
    d.write.plane.visible = !past;
    for (const l of d.lamps) { l.rotation.y = clock * 2; l.visible = !past; }
    if (!d.open) { d.lock.scale.setScalar(1.3 + Math.max(0, Math.sin(clock * 3)) * .12); return; }
    const was = d.k; d.k += dt;
    if (d.k < .7) d.lock.rotation.z = Math.sin(d.k * 50) * .3 * d.k;
    else if (d.lock.visible) {
      d.lock.visible = false;
      if (was < 9) {
        fx.sparks(d.x, d.y + 1.4, d.z + .3, ['#ffd23d', '#ffffff', '#ff8a96'], 60, 10, 8, .9); fx.shock(d.x, d.y + 1.4, d.z + .4, '#ffe08a', 3, .4);
        fx.pillar(d.x, d.y, d.z - 1, '#ffe08a', 2.6, 15, 1.4); ctx.shake(.45); ctx.tone(1400, 500, .18, 'square', .12); ctx.tone(70, 40, 1.4, 'sawtooth', .14, .1);
        [392, 523, 659, 784].forEach((f, i) => ctx.tone(f, f, .5, 'triangle', .11, .25 + i * .13));
      }
    }
    const open = smooth((d.k - .8) / 1.1);
    d.leaves[0].rotation.y = open * 1.45; d.leaves[1].rotation.y = -open * 1.45;
    if (open > 0 && open < 1 && Math.random() < dt * 40) ctx.emit(d.x + (Math.random() - .5) * 7, d.y + .1, d.z - .3, ['#c8b8a0', '#ffe08a'], { n: 1, speed: 1.4, up: 1.6, life: .7, size: .24 });
  }
  // the room's doorstep: two lantern posts and a painted ring, so it is plain where the fight begins
  function makeThreshold(r) {
    const g = group(stage), y = r.y + .07;
    const ring = mesh(g, new THREE.RingGeometry(r.R - .3, r.R, 72), flat('#ffd23d', .32), r.cx, y, r.cz, true);
    const tz = r.trig + .2, ty = ctx.heightAt(r.cx, tz);
    for (const s of [-1, 1]) {
      blocks(g, [[r.cx + s * 4.2, ty + .7, tz, .36, 1.4, .36, '#4a4456', 'metal'], [r.cx + s * 4.2, ty + .08, tz, .7, .16, .7, '#6e6684', 'stone']], kit.MATS.prop);
      blocks(g, [[r.cx + s * 4.2, ty + 1.58, tz, .42, .42, .42, '#ffb02e', 'plain', 0, .785]], kit.MATS.propGlow);
    }
    const line = mesh(g, new THREE.PlaneGeometry(8, .28), flat('#ffd23d', .55), r.cx, ty + .07, tz, true);
    return { g, ring, line };
  }

  /* ================= the twists =================
     each: make(r) -> { host(dt, t), tick(dt, t), save() -> numbers, load(numbers), end() }
     t counts from the end of the grace period and is the same on every device (negative: not begun). */
  const TWISTS = {};

  /* the floor tips: everything slides to the low side, where the sharp things are */
  TWISTS.tilt = r => {
    const g = group(stage), y = r.y + .09;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort((a, b) => hash(a[0] + 2, a[1] + 5) - hash(b[0] + 2, b[1] + 5));
    const chevs = group(g), mat = flat('#fff27a', 0);
    const list = [];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const c = group(chevs);
      for (const s of [-1, 1]) { const q = mesh(c, new THREE.PlaneGeometry(.3, 1.3), mat, s * .4, 0, 0, true); q.rotation.z = s * .7; }
      list.push({ c, a, b });
    }
    const spikes = group(g);
    blocks(spikes, [...Array(15)].flatMap((_, i) => { const x = (i - 7) * .9; return [[x, .12, 0, .7, .24, .7, '#4a3a48', 'metal'], [x, .6, 0, .34, .9, .34, '#e8e4f0', 'metal'], [x, 1.1, 0, .16, .34, .16, '#ffffff', 'metal', 0, .785]]; }));
    spikes.visible = false;
    let phase = -1;
    const at = t => { const u = t % 8, n = Math.floor(t / 8); return { u, n, dir: dirs[n % 4], lean: t < 0 ? 0 : smooth((u - 2) / .7) * (1 - smooth((u - 5.6) / .7)) }; };
    return {
      sway: t => { const a = at(Math.max(0, t)); return t < 0 ? 0 : a.lean * .07 * (a.dir[0] || a.dir[1] * .4); },
      tick(dt, t) {
        if (t < 0) return;
        const { u, n, dir, lean } = at(t), [dx, dz] = dir;
        const step = n * 3 + (u < 2 ? 0 : u < 5.8 ? 1 : 2);
        if (step !== phase) {
          phase = step;
          if (u < 2) { ctx.toast('The floor is tipping!'); ctx.tone(90, 60, 1.6, 'sawtooth', .13); }
          else if (u < 5.8) { ctx.shake(.35); ctx.tone(60, 140, .9, 'sawtooth', .15); }
        }
        const show = u < 6.2;
        mat.opacity = show ? (u < 2 ? .35 + .4 * Math.abs(Math.sin(u * 8)) : .55 * (1 - smooth((u - 5.6) / .6))) : 0;
        const turn = Math.atan2(dx, dz);
        for (const { c, a, b } of list) {
          const flow = (u * (u < 2 ? 1.2 : 4) + b * 3.2 + 99) % 16 - 8;
          c.position.set(r.cx + dx * flow + dz * a * 3, y, r.cz + dz * flow - dx * a * 3); c.rotation.y = turn + Math.PI;
          c.visible = Math.abs(flow) < r.R - 1.5 && Math.abs(a * 3) < r.R - 1.5;
        }
        spikes.visible = show;
        spikes.position.set(r.cx + dx * (r.R - .4), r.y - 1.3 * (1 - smooth(u / 1.2) * (1 - smooth((u - 5.7) / .5))), r.cz + dz * (r.R - .4));
        spikes.rotation.y = turn;
        if (lean <= .01) return;
        const v = 4.6 * lean * dt, inRoom = (x, z) => Math.abs(x - r.cx) < r.R + .5 && Math.abs(z - r.cz) < r.R + .5;
        const past = (x, z) => (x - r.cx) * dx + (z - r.cz) * dz, across = (x, z) => Math.abs((x - r.cx) * dz - (z - r.cz) * dx);
        const sharp = (x, z) => past(x, z) > r.R - 1.1 && past(x, z) < r.R + .8 && across(x, z) < 6.6;
        if (inRoom(me.x, me.z)) {
          if (past(me.x, me.z) < r.R - .5) moveMe(dx * v * (me.dodgeT > 0 ? .2 : 1), dz * v * (me.dodgeT > 0 ? .2 : 1));
          if (sharp(me.x, me.z)) meHit('spike', 1, 10, -dx, -dz, 16);
        }
        if (ctx.isHost()) for (const m of enemies()) {
          if (!inRoom(m.x, m.z)) continue;
          if (past(m.x, m.z) < r.R - .5) moveMob(m, dx * v * 1.15, dz * v * 1.15);
          if (sharp(m.x, m.z)) mobHit(m, 'spike', 4, .25, -dx, -dz, 13, 1.2);
        }
      },
      end: () => trash(g)
    };
  };

  /* a turntable carries everyone round, and one long arm comes the other way */
  TWISTS.spin = r => {
    const g = group(stage, r.cx, r.y + .09, r.cz), disc = group(g), look = r.look, rad = r.R - .6;
    const c = look === 'clock' ? ['#4a2a12', '#e8bc6a', '#ffe08a'] : ['#c8345a', '#fff0d8', '#ffd23d'];
    for (let q = 0; q < 16; q++) mesh(disc, new THREE.CircleGeometry(rad, 4, q / 16 * TAU, TAU / 16), flat(c[q % 2], .8), 0, q % 2 * .004, 0, true);
    const teeth = [];
    for (let q = 0; q < 24; q++) { const a = q / 24 * TAU; teeth.push([Math.sin(a) * rad, .1, Math.cos(a) * rad, .7, .2, .5, q % 3 ? c[1] : c[2], look === 'clock' ? 'metal' : 'wood', 0, a]); }
    blocks(disc, teeth);
    blocks(g, [[0, .4, 0, 1.3, .8, 1.3, c[2], 'metal', 0, .785], [0, 1, 0, .7, .5, .7, c[0], 'metal']]);
    const arm = group(g), armList = [];
    for (let q = 1.2; q < rad - .2; q += .62) armList.push([0, .62, q, .46 - q * .012, .42, .66, Math.floor(q * 1.6) % 2 ? c[2] : look === 'clock' ? '#3a2c1c' : '#ffffff', 'metal']);
    if (look === 'clock') armList.push([0, .62, rad - .1, .9, .46, .9, c[2], 'metal', 0, .785]);
    else armList.push([0, .75, rad - .5, .6, .7, 1.2, '#ffffff'], [0, 1.3, rad, .4, .7, .5, '#ffffff'], [0, 1.55, rad + .3, .34, .34, .5, '#c8445a']);
    blocks(arm, armList, kit.MATS.glow);
    mesh(arm, new THREE.PlaneGeometry(1.2, rad - 1), flat('#140a08', .4), 0, .03, (rad - 1) / 2 + 1, true);
    arm.visible = false;
    const omega = t => { if (t < 0) return 0; const u = t % 9, s = Math.floor(t / 9) % 2 ? -1 : 1; return s * .55 * smooth(u / 2) * (1 - smooth((u - 7.6) / 1.4)); };
    let angle = 0, turn = -1;
    return {
      tick(dt, t) {
        const w = omega(t), th = w * dt;
        angle += th; disc.rotation.y = angle;
        if (t < 0) return;
        if (Math.floor(t / 9) !== turn) { turn = Math.floor(t / 9); ctx.toast(turn ? 'Now the other way!' : 'The floor is turning!'); ctx.tone(200, 500, .5, 'square', .09); }
        const carry = (p, move) => {
          const x = p.x - r.cx, z = p.z - r.cz, d = Math.hypot(x, z);
          if (d > rad + .2 || d < .5) return;
          move(x * Math.cos(th) + z * Math.sin(th) - x + x / d * Math.abs(th) * 1.1, -x * Math.sin(th) + z * Math.cos(th) - z + z / d * Math.abs(th) * 1.1);
        };
        carry(me, moveMe);
        const aa = t * -1.15;
        arm.visible = true; arm.rotation.y = aa; arm.scale.z = smooth(t / 1.2);
        const under = p => {
          const x = p.x - r.cx, z = p.z - r.cz, d = Math.hypot(x, z);
          if (d < 1.2 || d > rad + .5 || t < 1.4) return false;
          return Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - aa), Math.cos(Math.atan2(x, z) - aa))) * d < .7;
        };
        const fling = [-Math.cos(aa), Math.sin(aa)];
        if (under(me)) meHit('arm', 1, 10, fling[0], fling[1], 14);
        if (ctx.isHost()) for (const m of enemies()) { carry(m, (x, z) => moveMob(m, x, z)); if (under(m)) mobHit(m, 'arm', 1.2, .25, fling[0], fling[1], 14, .8); }
      },
      end: () => trash(g)
    };
  };

  /* something enormous sweeps one lane: a giant's hand, a great sword, the ghost train */
  TWISTS.sweep = r => {
    const g = group(stage), body = group(g), look = r.look, half = look === 'train' ? 2.2 : 1.9;
    if (look === 'hand') {
      // the giant's hand, fingers down, brushing the floor from side to side with its palm to the camera
      const skin = '#ffd0ac', tip = '#ffe6d4', crease = '#b87050';
      const fingers = [1.5, 1.9, 1.95, 1.55].flatMap((len, q) => { const x = -1.7 + q * 1.02; return [[x, 1.95 - len / 2, 0, .76, len, 1.25, skin], [x, 1.95 - len * .55, .64, .8, .13, .08, crease], [x, 1.8 - len, .05, .7, .42, 1.15, tip], [x, 1.8 - len, .66, .46, .3, .08, '#ff9ab0']]; });
      blocks(body, [...fingers, [-.2, 3, 0, 3.9, 2.2, 1.7, skin], [-.2, 3.2, .88, 2.6, .14, .08, crease], [.1, 2.55, .88, .14, 1.2, .08, crease],
        [2.15, 2.45, .1, .95, 1.7, 1.2, skin, 'plain', 0, 0, .75], [2.85, 1.5, .1, .75, 1.1, 1.05, tip, 'plain', 0, 0, .55],                                    // thumb
        [-.5, 4.35, 0, 3.3, .7, 2.1, '#ffffff', 'cloth', 0, 0, .12], [-1, 5.8, -.1, 3, 2.5, 1.9, '#4a7ae0', 'cloth', 0, 0, .35], [-2.2, 8, -.2, 2.9, 2.6, 1.8, '#4a7ae0', 'cloth', 0, 0, .55]], kit.MATS.prop);      // cuff and sleeve
    } else if (look === 'train') {
      blocks(body, [[-.4, 1.4, 0, 3.4, 2, 2.6, '#38c8a0', 'metal'], [-2.9, 1.7, 0, 1.6, 2.7, 2.8, '#2a9a80', 'metal'], [.8, 2.8, 0, .7, 1, .7, '#d8fff0', 'metal'], [1.5, .9, 0, .5, 1.3, 3, '#ffd23d', 'metal'], [-6, 1.3, 0, 3.6, 1.9, 2.4, '#5ab0c8', 'wood']], kit.MATS.glow);
      blocks(body, [[-2.9, 2.1, 1.43, 1, .9, .06, '#fff2a8'], [-5.2, 1.7, 1.23, .7, .7, .06, '#fff2a8'], [-6.2, 1.7, 1.23, .7, .7, .06, '#fff2a8'], [-7.2, 1.7, 1.23, .7, .7, .06, '#fff2a8'], [1.82, 1.8, 0, .12, .8, .8, '#ffffff']], kit.MATS.propGlow);
      for (let q = 0; q < 5; q++) for (const s of [-1, 1]) blocks(body, [[1.2 - q * 1.7, .5, s * 1.3, 1, 1, .3, '#0c3a34', 'metal', 0, 0, .785]], kit.MATS.prop);
    } else {
      // a sword taller than a house, point to the floor and leaning into its swing, its flat to the camera
      const lean = -.3, at = (h, dx = 0) => [dx - Math.sin(lean) * h, Math.cos(lean) * h + .1];
      const piece = (h, w, tall, d, c, kind = 'metal', dx = 0, z = 0) => { const [x, y] = at(h, dx); return [x, y, z, w, tall, d, c, kind, 0, 0, lean]; };
      blocks(body, [piece(.35, .5, .7, .9, '#e8ecf8'), piece(2.6, 1.5, 4, .9, '#c8ccd8'), piece(2.6, .34, 3.8, .96, '#6a6e88'), piece(4.85, 3.4, .55, 1.2, '#e8b83a'), piece(5.9, .7, 1.6, .8, '#5a2a2a', 'cloth'), piece(7, 1.15, .75, 1.15, '#e8b83a')], kit.MATS.prop);
      blocks(body, [piece(2.6, .16, 3.8, .06, '#8ad8ff', 'plain', .55, .48), piece(2.6, .16, 3.8, .06, '#8ad8ff', 'plain', -.55, .48), piece(4.85, .5, .5, .08, '#ff5a6e', 'plain', 0, .62)], kit.MATS.propGlow);
    }
    const lane = mesh(g, new THREE.PlaneGeometry(r.R * 2, half * 2), flat('#ff3b4f', 0, true), r.cx, r.y + .1, r.cz, true);
    const tips = group(g), tipMat = flat('#ffd86a', 0, true);
    for (let q = -2; q <= 2; q++) { const c = group(tips, q * 3.2, 0, 0); for (const s of [-1, 1]) { const b = mesh(c, new THREE.PlaneGeometry(1.4, .3), tipMat, 0, 0, s * .4, true); b.rotation.z = s * .7; } }
    body.visible = false;
    let was = -1;
    const at = t => {
      const n = Math.floor(t / 5.5), u = t - n * 5.5, side = n % 2 ? -1 : 1;                 // side: which way it travels along x
      const z = r.cz + [-.52, .05, .55][Math.floor(hash(n, 31) * 3) % 3] * r.R;
      return { n, u, side, z, front: u < 1.9 ? -r.R - 1 : -r.R - 1 + (u - 1.9) / 1.15 * (r.R * 2 + 6) };
    };
    return {
      tick(dt, t) {
        if (t < 0) return;
        const a = at(t), { u, side, z, front, n } = a;
        const step = n * 2 + (u < 1.9 ? 0 : 1);
        if (step !== was) { was = step; if (u < 1.9) ctx.tone(look === 'train' ? 620 : 180, look === 'train' ? 600 : 120, look === 'train' ? 1.1 : .7, 'square', .12); else { ctx.tone(120, 60, .9, 'sawtooth', .16); ctx.shake(.3); } }
        const live = u > 1.9 && u < 3.1;
        lane.position.z = tips.position.z = z; lane.material.opacity = u < 1.9 ? .14 + .22 * Math.abs(Math.sin(u * 7)) : live ? .2 : 0;
        tips.position.set(r.cx, r.y + .14, z); tips.scale.x = side; tipMat.opacity = u < 1.9 ? .8 : 0;
        body.visible = u > .1 && u < 3.3;
        const wait = smooth(u / .8);
        body.position.set(r.cx + side * Math.min(front, r.R + 5), r.y + (u < 1.9 ? (1 - wait) * 5 + .25 * Math.sin(u * 9) : 0), z);
        // hand and sword are mirrored (never turned round), so their flat always faces the camera
        if (look === 'train') body.rotation.y = side > 0 ? 0 : Math.PI; else body.scale.x = side;
        if (!live) return;
        if (Math.random() < dt * 60) ctx.emit(r.cx + side * front, r.y + .2, z + (Math.random() - .5) * half * 2, ['#c8b8a0', '#ffffff'], { n: 2, speed: 3, up: 3, life: .5 });
        const struck = p => Math.abs(p.z - z) < half && Math.abs((p.x - r.cx) * side - front) < 1.6 && Math.abs(p.x - r.cx) < r.R + 2;
        if (struck(me)) meHit('sweep', 2, 14, side, 0, 20);
        if (ctx.isHost()) for (const m of enemies()) if (struck(m)) mobHit(m, 'sweep', 2, .45, side, 0, 18, 1.6);
      },
      end: () => trash(g)
    };
  };

  /* lights out: a shroud with a pool of light round each goblin and lamp. Eyes glow. Whack a lamp to blaze. */
  TWISTS.dark = r => {
    const g = group(stage), look = r.look, HOLES = 8;
    const holes = [...Array(HOLES)].map(() => new THREE.Vector3(0, 0, 0));
    const veil = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false,
      uniforms: { level: { value: 0 }, ground: { value: r.y + .6 }, holes: { value: holes }, tint: { value: new THREE.Color(look === 'lighthouse' ? '#02040e' : '#020208') } },
      vertexShader: 'varying vec3 at; void main() { vec4 w = inverse(projectionMatrix * viewMatrix) * vec4(position.xy, 0.5, 1.0); at = w.xyz / w.w; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float level; uniform float ground; uniform vec3 holes[${HOLES}]; uniform vec3 tint; varying vec3 at;
        void main() {
          vec3 d = normalize(at - cameraPosition); float dark = 1.0;
          if (d.y < -0.02) { vec3 p = cameraPosition + d * ((ground - cameraPosition.y) / d.y);
            for (int k = 0; k < ${HOLES}; k++) if (holes[k].z > 0.0) dark = min(dark, smoothstep(holes[k].z * 0.45, holes[k].z, distance(p.xz, holes[k].xy))); }
          gl_FragColor = vec4(tint, level * dark * 0.95);
        }`
    });
    const shroud = mesh(g, new THREE.PlaneGeometry(2, 2), veil);
    shroud.frustumCulled = false; shroud.renderOrder = -1;            // before the glows, so warnings on the floor stay bright
    const eyeGeo = new THREE.BufferGeometry(); eyeGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(48 * 3), 3));
    const eyes = new THREE.Points(eyeGeo, new THREE.PointsMaterial({ color: '#ff3a4a', size: .26, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
    eyes.frustumCulled = false; eyes.renderOrder = 2; g.add(eyes);
    const lampAt = [[-.55, .35], [.55, -.35]].map(([a, b]) => [r.cx + a * r.R, r.cz + b * r.R]);
    let ids = [0, 0], flare = -99, made = false, flashed = -99, lunge = 0;
    const lampColor = look === 'lighthouse' ? '#fff2a8' : '#ffb02e';
    const lamps = () => ids.map(byId);
    const level = t => { if (t < 0) return 0; const u = t % 12; const on = smooth((u - 1.2) / .7) * (1 - smooth((u - 10.6) / .9)); return on * (t - flare < 4.5 ? 1 - smooth((t - flare) / .3) * (1 - smooth((t - flare - 3.5) / 1)) : 1); };
    let was = -1;
    return {
      host(dt, t) {
        if (t < 0) return;
        if (!made) { made = true; ids = lampAt.map(([x, z]) => prop('fr_lamp', x, z)?.id ?? 0); }
        if (level(t) > .6 && t - flare > 4.5 && (lunge -= dt) <= 0) {          // something out of the dark goes for one of you: move
          const crew = party().filter(near3);
          if (crew.length) { const q = crew[Math.floor(hash(Math.floor(t * 3), 41) * crew.length) % crew.length]; ctx.warn({ x: q.x, z: q.z, y: r.y, r: 1.5, time: 1.05, dmg: 11, knock: 9, color: '#ff3a4a', fx: 'ring' }); }
          lunge = 2.6 / (1 + extra() * .25);
        }
        for (const m of lamps()) {
          if (!m) continue;
          if (m.hp < m.max && t - flare > 6) {
            flare = t;
            for (const q of enemies()) if (Math.hypot(q.x - r.cx, q.z - r.cz) < r.R + 3) mobHit(q, 'flare', 3, .15, 0, 0, 0, 2);
          }
          m.hp = m.max;
        }
      },
      tick(dt, t) {
        const k = level(t);
        veil.uniforms.level.value = k; shroud.visible = k > .01;
        if (t >= 0 && Math.floor(t / 12) * 2 + (t % 12 > 1.2) !== was) { was = Math.floor(t / 12) * 2 + (t % 12 > 1.2); if (was % 2) { ctx.tone(400, 60, .9, 'sine', .14); ctx.toast('Lights out! Whack a lamp'); } else ctx.toast('Something is putting the lights out'); }
        if (flare > flashed && t - flare < .6) { flashed = flare; ctx.flash?.('#fff2c8'); ctx.tone(300, 1200, .3, 'square', .1); }
        let n = 0;
        for (const q of party()) if (n < 4) holes[n++].set(q.x, q.z, 4.6);
        lamps().forEach((m, i) => {
          if (!m) return;
          dress(m, (lg, add, hold) => {
            add([[0, .12, 0, .9, .24, .9, '#4a4456', 'metal'], [0, .8, 0, .22, 1.3, .22, '#6a5a3a', 'metal'], [0, 1.95, 0, .9, .14, .9, '#4a4456', 'metal']]);
            hold.flame = group(lg, 0, 1.65, 0); blocks(hold.flame, [[0, 0, 0, .55, .55, .55, lampColor, 'plain', 0, .785]], kit.MATS.propGlow);
          });
          m.data.dressed.flame.scale.setScalar(t - flare > 6 ? 1 + .15 * Math.sin(clock * 6) : .55);
          m.target.visible = t >= 0 && t - flare > 6;        // a spent lamp does not draw anyone's swing
          if (n < HOLES) holes[n++].set(m.x, m.z, t - flare < 4.5 ? 9 : t - flare > 6 ? 2.6 : 1.4);
          if (t - flare > 6 && Math.random() < dt * 6) ctx.emit(m.x, m.y + 1.8, m.z, [lampColor, '#fff'], { n: 1, speed: .3, up: 1.4, g: -.6, life: .8 });
        });
        for (; n < HOLES; n++) holes[n].set(0, 0, 0);
        const p = eyeGeo.attributes.position; let e = 0;
        for (const m of enemies().slice(0, 24)) {
          const h = m.y + (m.target?.height ?? 1.6) * .68, s = Math.sin(m.face), c = Math.cos(m.face), out = (m.target?.r ?? .4) * .9 + .1;
          for (const side of [-.17, .17]) p.setXYZ(e++, m.x + s * out + c * side, h, m.z + c * out - s * side);
        }
        eyeGeo.setDrawRange(0, e); p.needsUpdate = true; eyes.visible = k > .25;
      },
      save: () => [made ? 1 : 0, ids[0], ids[1], Math.round(flare * 10)],
      load: a => { made = !!a[0]; ids = [a[1] | 0, a[2] | 0]; flare = a[3] / 10; },
      end() { if (ctx.isHost()) for (const m of lamps()) if (m) ctx.remove(m); trash(g); }
    };
  };

  /* a huge rolling thing both sides must dodge; a goblin's whack sends it where they like */
  TWISTS.roller = r => {
    const look = r.look, rad = 1.15;
    let ids = [], vel = [], made = false;
    const spin = new THREE.Quaternion(), axis = new THREE.Vector3();
    function clothe(m) {
      return dress(m, (g, add, hold) => {
        hold.ball = group(g, 0, rad, 0); hold.last = [m.x, m.z]; hold.v = [0, 0];
        const b = (list, mat = kit.MATS.prop) => { const q = blocks(hold.ball, list, mat); q.userData.base = mat; m.rig.meshes.push(q); };
        if (look === 'coin') { b([[0, 0, 0, 2.3, 2.3, .55, '#e8b83a', 'metal'], [0, 0, 0, 2.3, 2.3, .5, '#d8a02a', 'metal', 0, 0, .785], [0, 0, .3, 1.1, 1.1, .08, '#fff0a0', 'rune'], [0, 0, -.3, 1.1, 1.1, .08, '#fff0a0', 'rune']]); }
        else {
          const col = ['#5ad8ff', '#b88aff', '#ffffff'];       // the toybox marble
          // round enough: a ball of thin slices, each a little narrower than the last, with a bright band to show it roll
          const ball = [];
          for (let j = -4; j <= 4; j++) {
            const y = j * .25, w = 2 * Math.sqrt(Math.max(.12, rad * rad - y * y)) * .93, c = Math.abs(j) === 1 ? col[2] : j < -1 ? col[1] : col[0];
            ball.push([0, y, 0, w, .26, w * .5, c], [0, y, 0, w * .5, .26, w, c], [0, y, 0, w * .78, .255, w * .78, c]);
          }
          b(ball);
          b([[.45, .55, .75, .42, .42, .3, '#ffffff'], [-.6, -.35, -.8, .3, .3, .3, col[2]]], kit.MATS.propGlow);
        }
      });
    }
    const balls = () => ids.map(byId);
    return {
      host(dt, t) {
        if (t < 0) return;
        if (!made) {
          if (t < .2) return;
          if (t < 1.4) { if (!this.warned) { this.warned = true; ctx.warn({ x: r.cx, z: r.cz, r: 2.2, time: 1.2, color: '#ffd23d' }); } return; }
          made = true;
          const n = extra() >= 2 ? 2 : 1;
          for (let i = 0; i < n; i++) { const m = prop('fr_roller', r.cx + i * 3, r.cz), a = hash(i, 7) * TAU; if (m) { ids.push(m.id); vel.push([Math.sin(a) * 6.5, Math.cos(a) * 6.5]); } }
        }
        balls().forEach((m, i) => {
          if (!m) return;
          const v = vel[i] ?? (vel[i] = [4, 4]);
          if (m.hp < m.max) {
            const q = nearestGoblin(m.x, m.z);
            if (q) { const d = Math.hypot(m.x - q.x, m.z - q.z) || 1; v[0] = (m.x - q.x) / d * 14; v[1] = (m.z - q.z) / d * 14; ctx.tone(300, 700, .15, 'square', .1); }
            m.hp = m.max;
          }
          let sp = Math.hypot(v[0], v[1]) || .01; const want = sp + (6.5 - sp) * Math.min(1, dt * .5); v[0] *= want / sp; v[1] *= want / sp; sp = want;
          let nx = m.x + v[0] * dt, nz = m.z + v[1] * dt;
          const ox = nx - r.cx, oz = nz - r.cz, d = Math.hypot(ox, oz), wall = r.R - rad * .5;
          if (d > wall || !cellOk(nx, nz)) {
            const ux = ox / (d || 1), uz = oz / (d || 1), out = v[0] * ux + v[1] * uz;
            if (out > 0) { v[0] -= 2 * out * ux; v[1] -= 2 * out * uz; const turn = (hash(Math.floor(clock * 3), i) - .5) * .7, c = Math.cos(turn), s = Math.sin(turn); [v[0], v[1]] = [v[0] * c + v[1] * s, v[1] * c - v[0] * s]; ctx.tone(150, 90, .12, 'sine', .07); }
            nx = r.cx + ux * Math.min(d, wall); nz = r.cz + uz * Math.min(d, wall);
          }
          m.x = nx; m.z = nz; m.y = ctx.heightAt(nx, nz);
          for (const q of enemies()) if (Math.hypot(q.x - m.x, q.z - m.z) < rad + (q.target?.r ?? .4)) mobHit(q, 'roll', 1.1, sp > 9 ? .65 : .4, v[0] / sp, v[1] / sp, 16, 1.5);
        });
      },
      tick(dt) {
        for (const m of balls()) {
          if (!m) continue;
          const h = clothe(m), dx = m.x - h.last[0], dz = m.z - h.last[1], d = Math.hypot(dx, dz);
          h.last = [m.x, m.z];
          if (d > .002 && d < 3) {
            h.v = [dx / d, dz / d];
            if (look === 'coin') { h.ball.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; h.ball.rotation.order = 'YXZ'; h.ball.rotation.z -= d / rad; }
            else { axis.set(dz / d, 0, -dx / d); h.ball.quaternion.premultiply(spin.setFromAxisAngle(axis, d / rad)); }
          }
          lift(m, 0); m.rig.root.rotation.set(0, 0, 0);
          if (Math.random() < dt * 14 && d > .02) ctx.emit(m.x, m.y + .1, m.z, ['#c8b8a0', '#ffffff'], { n: 1, speed: 1, up: 1, life: .4 });
          if (Math.hypot(me.x - m.x, me.z - m.z) < rad + .4 && d > .03 && (h.v[0] * (me.x - m.x) + h.v[1] * (me.z - m.z)) > 0) meHit('roll', 1.2, 12, h.v[0], h.v[1], 18);
        }
      },
      save: () => [made ? 1 : 0, ...ids.flatMap((id, i) => [id, Math.round((vel[i]?.[0] ?? 0) * 10), Math.round((vel[i]?.[1] ?? 0) * 10)])],
      load: a => { made = !!a[0]; ids = []; vel = []; for (let i = 1; i + 2 < a.length; i += 3) { ids.push(a[i]); vel.push([a[i + 1] / 10, a[i + 2] / 10]); } },
      end() { if (ctx.isHost()) for (const m of balls()) if (m) ctx.remove(m); }
    };
  };

  /* monsters ride things that charge in straight lines; throw the rider and the mount is yours to kick */
  TWISTS.riders = r => {
    const look = r.look, seat = look === 'hound' ? 1.15 : .7;
    // per mount: id, rider id, mode (0 aiming, 1 charging, 2 riderless), dir, timer, damage taken, slide speed
    let list = [], made = false;
    function clothe(m) {
      return dress(m, (g, add, hold) => {
        if (look === 'hound') {
          add([[0, .75, 0, .8, .6, 1.7, '#e0d8c4', 'bone'], [0, 1.1, 1.05, .75, .65, .75, '#f4ecd8', 'bone'], [-.22, 1.2, 1.44, .18, .18, .06, '#ff3a5a'], [.22, 1.2, 1.44, .18, .18, .06, '#ff3a5a'], [0, .85, 1.45, .55, .18, .2, '#c8b8a0', 'bone'], [0, 1.0, -1.05, .2, .2, .7, '#e0d8c4', 'bone', .6],
            ...[-.34, .34].flatMap(x => [-.6, .6].map(z => [x, .25, z, .24, .55, .26, '#c8b8a0', 'bone']))]);
        } else {
          add([[0, .45, 0, 1.3, .3, 1.9, '#8a5a2a', 'wood'], [0, .8, -.85, 1.3, .55, .22, '#a87a4a', 'wood'], [0, .72, 1.05, 1.3, .4, .25, '#c8445a', 'wood', -.5],
            ...[-.6, .6].flatMap(x => [[x, .12, .1, .16, .14, 2.3, '#c8ccd8', 'metal'], [x, .35, 1.25, .16, .5, .16, '#c8ccd8', 'metal', -.5], [x, .28, -.5, .12, .3, .12, '#c8ccd8', 'metal'], [x, .28, .5, .12, .3, .12, '#c8ccd8', 'metal']])]);
        }
        hold.last = [m.x, m.z];
      });
    }
    const release = (e, stun) => {
      const rider = byId(e.rider);
      if (rider && !rider.dead) { rider.stun = 2.6 * stun; const a = hash(e.id, 3) * TAU; rider.kx += Math.sin(a) * 12; rider.kz += Math.cos(a) * 12; ctx.floatText(rider.x, rider.y + 2.2, rider.z, 'THROWN!', '#ffd23d'); ctx.tone(900, 200, .3, 'square', .1); }
      e.rider = 0; e.mode = 2; e.speed = 0;
    };
    return {
      host(dt, t) {
        if (t < 0) return;
        if (!made) {
          made = true;
          const n = 2 + (extra() >= 2 ? 1 : 0), R = roster.length ? roster : ['slime'];
          for (let i = 0; i < n; i++) {
            const a = (i + .5) / n * TAU, x = r.cx + Math.sin(a) * r.R * .7, z = r.cz + Math.cos(a) * r.R * .7;
            const m = prop('fr_mount', x, z), q = ctx.spawn(R[(i * 2) % R.length], ctx.toCell(x), ctx.toCell(z), { tag: 'fr' });
            if (m && q) { q.x = x; q.z = z; list.push({ id: m.id, rider: q.id, mode: 0, dir: a + Math.PI, t: -i * .8, taken: 0, speed: 0 }); }
          }
        }
        for (const e of list) {
          const m = byId(e.id); if (!m) continue;
          let rider = e.rider ? byId(e.rider) : null;
          if (e.rider && (!rider || rider.dead)) { e.rider = 0; e.mode = 2; e.speed = 0; rider = null; }
          const lost = m.max - m.hp; m.hp = m.max; e.t += dt;
          if (e.mode < 2) {
            e.taken += lost;
            if (e.taken > 26 * (1 + (ctx.floor() - 1) * .12)) { release(e, 1); continue; }
            if (e.mode === 0) {
              if (e.t < 0) continue;
              if (!e.aimed) {
                const q = nearestGoblin(m.x, m.z); e.dir = q ? Math.atan2(q.x - m.x, q.z - m.z) : e.dir;
                // the run ends at the rim of the room
                let len = 3; while (len < r.R * 2 && Math.hypot(m.x + Math.sin(e.dir) * (len + 1) - r.cx, m.z + Math.cos(e.dir) * (len + 1) - r.cz) < r.R) len++;
                e.len = len; e.aimed = true; e.t = 0;
                ctx.warn({ x: m.x, z: m.z, dir: e.dir, len: len + 1, width: 1.8, time: 1, color: '#ffb02e' });
              }
              m.face = e.dir;
              if (e.t > 1) { e.mode = 1; e.t = 0; ctx.tone(130, 70, .35, 'sawtooth', .11); }
            } else {
              const nx = m.x + Math.sin(e.dir) * 12 * dt, nz = m.z + Math.cos(e.dir) * 12 * dt;
              if (e.t * 12 > (e.len ?? 8) || !cellOk(nx, nz)) { e.mode = 0; e.aimed = false; e.t = -.7; }
              else { m.x = nx; m.z = nz; }
            }
          } else {                     // loose: each whack sends it skidding away from the whacker
            if (lost > 0) { const q = nearestGoblin(m.x, m.z); if (q) { e.dir = Math.atan2(m.x - q.x, m.z - q.z); e.speed = 17; ctx.tone(300, 800, .2, 'square', .1); } }
            if (e.speed > .3) {
              let nx = m.x + Math.sin(e.dir) * e.speed * dt, nz = m.z + Math.cos(e.dir) * e.speed * dt;
              if (Math.hypot(nx - r.cx, nz - r.cz) > r.R || !cellOk(nx, nz)) { e.dir = Math.atan2(r.cx - m.x, r.cz - m.z); nx = m.x; nz = m.z; e.speed *= .7; }
              m.x = nx; m.z = nz; m.face = e.dir; e.speed *= Math.exp(-1.6 * dt);
              if (e.speed > 4) for (const q of enemies()) if (Math.hypot(q.x - m.x, q.z - m.z) < 1.1 + (q.target?.r ?? .4)) mobHit(q, 'sled' + e.id, 1, .6, Math.sin(e.dir), Math.cos(e.dir), 16, 1.5);
            }
          }
          m.y = ctx.heightAt(m.x, m.z);
          if (rider) { rider.x = m.x; rider.z = m.z; rider.face = m.face; rider.rest = 1.2; rider.wind = rider.charging = rider.leap = rider.stun = 0; rider.kx = rider.kz = 0; rider.born = 1; rider.seatedAt = ctx.time?.(); }
        }
      },
      tick(dt) {
        for (const e of list) {
          const m = byId(e.id); if (!m) continue;
          const h = clothe(m), dx = m.x - h.last[0], dz = m.z - h.last[1], moved = Math.hypot(dx, dz) / Math.max(dt, .001);
          h.last = [m.x, m.z];
          lift(m, e.mode === 2 ? 0 : Math.abs(Math.sin(clock * 14)) * (e.mode === 1 ? .12 : .03));
          const rider = e.rider ? byId(e.rider) : null;
          if (rider && !rider.dead) { rider.x = m.x; rider.z = m.z; lift(rider, seat); rider.rig.root.rotation.y = m.face; h.rider = rider; }
          else if (h.rider) { h.rider.target.height = h.rider.data.tall ?? h.rider.target.height; h.rider = null; }
          if (moved > 6 && Math.random() < dt * 30) ctx.emit(m.x, m.y + .15, m.z, ['#ffffff', '#c8b8a0'], { n: 2, speed: 2, up: 1.5, life: .4 });
          if (e.mode === 2 && Math.random() < dt * 6) ctx.emit(m.x, m.y + 1.2, m.z, ['#ffd23d', '#fff'], { n: 1, speed: .3, up: 1, life: .6 });      // "kick me"
          if (e.mode === 1 && Math.hypot(me.x - m.x, me.z - m.z) < 1.25) meHit('mount' + e.id, 1.2, 12, Math.sin(m.face), Math.cos(m.face), 16);
        }
      },
      save: () => [made ? 1 : 0, ...list.flatMap(e => [e.id, e.rider, e.mode])],
      load: a => { made = !!a[0]; const old = new Map(list.map(e => [e.id, e])); list = []; for (let i = 1; i + 2 < a.length; i += 3) list.push({ dir: 0, t: -.5, taken: 0, speed: 0, ...old.get(a[i]), id: a[i], rider: a[i + 1], mode: a[i + 2] }); },
      end() { if (ctx.isHost()) for (const e of list) { const m = byId(e.id); if (m) ctx.remove(m); } }
    };
  };

  /* a ringleader up a wobbly stack, whistling for help. Chop the stack; it hops about and lands hard */
  TWISTS.perch = r => {
    const look = r.look, TALL = 2.7;
    let stack = 0, boss = 0, made = 0, from = [r.cx, r.cz - 3], to = from, hopAt = -9, landed = true, horn = 5, seen = 3, lastHp = 1;
    const spots = [[0, -.4], [.5, .1], [-.5, .1], [.3, -.55], [-.3, .45], [0, .05]];
    const hop = t => clamp((t - hopAt - 1.1) / .9, 0, 1);
    function clothe(m) {
      return dress(m, (g, add, hold) => {
        hold.tiers = [0, 1, 2].map(i => {
          const tg = group(g, 0, i * .9, 0), w = 2.1 - i * .3;
          const part = look === 'throne'
            ? [[0, .45, 0, w, .86, w, i % 2 ? '#3a3440' : '#e8e0d0', 'brick'], [0, .9, 0, w + .25, .14, w + .25, '#c8a85a', 'metal']]
            : [[0, .12, 0, w, .18, w, '#8a5a2a', 'wood'], [-w / 2 + .15, .5, -w / 2 + .15, .18, .8, .18, '#c87a3a', 'wood'], [w / 2 - .15, .5, -w / 2 + .15, .18, .8, .18, '#c87a3a', 'wood'], [-w / 2 + .15, .5, w / 2 - .15, .18, .8, .18, '#c87a3a', 'wood'], [w / 2 - .15, .5, w / 2 - .15, .18, .8, .18, '#c87a3a', 'wood'], [0, .72, -w / 2 + .15, w, .5, .14, '#a85a2a', 'wood'], [0, .84, 0, w, .12, w, '#d8a05a', 'wood']];
          const q = blocks(tg, part, kit.MATS.prop); q.userData.base = kit.MATS.prop; m.rig.meshes.push(q);
          tg.rotation.y = (i - 1) * .12;
          return tg;
        });
      });
    }
    return {
      host(dt, t) {
        if (t < -1.5 || made === 2) return;                  // the stack is up before the grace ends, so it can be looked at
        if (!made) {
          made = 1;
          const m = prop('fr_stack', from[0], from[1]), R = roster.length ? roster : ['slime'];
          const q = ctx.spawn(R[0], ctx.toCell(from[0]), ctx.toCell(from[1]), { elite: true, tag: 'fr' });
          stack = m?.id ?? 0; boss = q?.id ?? 0;
        }
        const m = byId(stack), q = byId(boss);
        if (!m || m.dead) {                                  // down he comes
          made = 2;
          if (q) { q.x = to[0]; q.z = to[1]; q.stun = 3; q.kz += 7; ctx.floatText(q.x, q.y + 3, q.z, 'WHOA!', '#ffd23d'); }
          for (const o of enemies()) if (o !== q) mobHit(o, 'fall', 9, .15, 0, 0, 0, 2);
          ctx.shake(.6); ctx.boom(to[0], ctx.heightAt(to[0], to[1]), to[1]); ctx.tone(200, 50, .7, 'sawtooth', .18);
          return;
        }
        if (q) { q.x = m.x; q.z = m.z; q.rest = 1.5; q.wind = q.charging = q.leap = q.stun = 0; q.kx = q.kz = 0; q.born = 1; q.hp = q.max; q.seatedAt = ctx.time?.(); }
        if (t < 0) return;
        if (t - hopAt > 9) {
          hopAt = t; landed = false; from = [m.x, m.z];
          const others = spots.map(([a, b]) => [r.cx + a * r.R, r.cz + b * r.R]).filter(s => Math.hypot(s[0] - m.x, s[1] - m.z) > 4);
          to = others[Math.floor(hash(Math.floor(t), 11) * others.length) % others.length];
          ctx.warn({ x: to[0], z: to[1], r: 2.8, time: 2, color: '#ffb02e' });
        }
        const k = hop(t);
        m.x = from[0] + (to[0] - from[0]) * k; m.z = from[1] + (to[1] - from[1]) * k; m.y = ctx.heightAt(m.x, m.z);
        if (!landed && k >= 1) { landed = true; for (const o of enemies()) if (o.id !== boss && Math.hypot(o.x - to[0], o.z - to[1]) < 2.8) mobHit(o, 'squash', 2, .6, (o.x - to[0]) / 2, (o.z - to[1]) / 2, 12, 1.5); }
        if (t - horn > 7.5) {
          horn = t;
          const R = roster.length ? roster : ['slime'], room = Math.min(2 + extra(), 6 + extra() * 2 - enemies().length);
          for (let i = 0; i < room; i++) { const p = freeSpot(i * 7 + Math.floor(t)); cur.queue.push({ at: cur.time + 1, type: R[(i + 1) % R.length], x: p[0], z: p[1] }); ctx.warn({ x: p[0], z: p[1], r: .8, time: 1, color: '#d07aff' }); }
          if (room > 0) { ctx.floatText(m.x, m.y + TALL + 2, m.z, 'TOOT!', '#d07aff'); ctx.tone(400, 620, .5, 'square', .1); }
        }
      },
      tick(dt, t) {
        const m = byId(stack), q = byId(boss);
        if (!m) { if (made === 2 && seen > 0) { seen = 0; fx.sparks(to[0], r.y + 1.5, to[1], ['#d8a05a', '#fff', '#8a5a2a'], 60, 10, 9, 1); } if (made === 2 && q) { q.target.visible = true; q.target.height = q.data.tall ?? q.target.height; } return; }
        const h = clothe(m), share = m.hp / m.max, left = Math.max(1, Math.ceil(share * 3));
        if (share < lastHp - .001) h.shakeAt = clock; lastHp = share;
        if (left < seen) { seen = left; ctx.shake(.3); ctx.tone(220, 80, .3, 'sawtooth', .14); fx.sparks(m.x, m.y + left * .9, m.z, ['#d8a05a', '#fff'], 40, 9, 6, .8); }
        h.tiers.forEach((tg, i) => tg.visible = i < left);
        const k = hop(t), air = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 3 : 0, wob = clock - (h.shakeAt ?? -9) < .25 ? Math.sin(clock * 60) * .09 : Math.sin(clock * 2) * .02;
        const crouch = t - hopAt < 1.1 && t >= hopAt ? Math.sin((t - hopAt) * 30) * .06 : 0;
        lift(m, air); m.rig.root.rotation.set(0, 0, wob + crouch);
        if (q && !q.dead) { q.x = m.x; q.z = m.z; lift(q, air + left * .9); q.target.visible = false; }
        if (air > .01 && k > .93) h.thud = true;
        if (h.thud && air === 0) { h.thud = false; ctx.shake(.4); ctx.ring(m.x, m.y, m.z, '#ffb02e', 3.4, .4); ctx.tone(80, 40, .35, 'sawtooth', .18); if (Math.hypot(me.x - m.x, me.z - m.z) < 2.8) meHit('hop', 1, 12, (me.x - m.x) / 2.8, (me.z - m.z) / 2.8, 15); }
      },
      holds: () => made !== 2,                               // the room is not won while he is still up there
      goal: () => made === 1 ? (look === 'throne' ? 'Chop the TOWER down!' : 'Chop the CHAIR STACK down!') : '',
      save: () => [made, stack, boss, Math.round(from[0] * 10), Math.round(from[1] * 10), Math.round(to[0] * 10), Math.round(to[1] * 10), Math.round(hopAt * 10)],
      load: a => { [made, stack, boss] = a; from = [a[3] / 10, a[4] / 10]; to = [a[5] / 10, a[6] / 10]; hopAt = a[7] / 10; },
      end() { if (ctx.isHost()) { const m = byId(stack); if (m) ctx.remove(m); } }
    };
  };

  /* hot fudge floods the room; cookie islands stay dry */
  TWISTS.flood = r => {
    const g = group(stage), col = '#5a2c14', ISLES = 4;
    const isles = [...Array(ISLES)].map(() => new THREE.Vector3(0, 0, 2.1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { isle: { value: isles }, tint: { value: new THREE.Color(col) }, lite: { value: new THREE.Color('#a8643a') }, time: { value: 0 }, alpha: { value: 0 } },
      vertexShader: 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 isle[${ISLES}]; uniform vec3 tint; uniform vec3 lite; uniform float time; uniform float alpha; varying vec3 at;
        void main() {
          for (int k = 0; k < ${ISLES}; k++) if (distance(at.xz, isle[k].xy) < isle[k].z) discard;
          float w = sin(at.x * 1.7 + time * 2.0 + sin(at.z * 1.1)) * sin(at.z * 1.5 - time * 1.4);
          gl_FragColor = vec4(mix(tint, lite, smoothstep(0.35, 0.95, w)), alpha);
        }`
    });
    const pool = mesh(g, new THREE.CircleGeometry(r.R, 48), mat, r.cx, r.y, r.cz, true);
    const cookies = [...Array(ISLES)].map(() => {
      const c = group(g), list = [];
      for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; list.push([Math.sin(a) * 2.15, .26, Math.cos(a) * 2.15, 1, .52, .42, '#d8a05a', 'sand', 0, a]); }
      for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; list.push([Math.sin(a) * 2.15, .55, Math.cos(a) * 2.15, .24, .1, .24, '#3a1c0c', 'plain', 0, a]); }
      blocks(c, list);
      mesh(c, new THREE.CircleGeometry(2.1, 24), flat('#fff0c0', .3), 0, .05, 0, true);
      return c;
    });
    const level = t => { if (t < 0) return 0; const u = t % 11; return u < 3 ? 0 : smooth((u - 3) / 1.6) * (1 - smooth((u - 9.6) / 1.2)); };
    let layout = -1, was = -1;
    const wading = (p, h) => h > .45 && near3(p) && Math.hypot(p.x - r.cx, p.z - r.cz) < r.R && !isles.some(i => Math.hypot(p.x - i.x, p.z - i.y) < 2.35);
    const last = new Map();             // id -> where it stood a frame ago, to make wading slow
    let meWas = null;
    return {
      tick(dt, t) {
        const h = level(t), n = Math.max(0, Math.floor(t / 11));
        if (n !== layout) {
          layout = n;
          for (let i = 0; i < ISLES; i++) { const a = (i + hash(n, i) * .5) / ISLES * TAU + n * .8, d = (.45 + hash(n, i + 9) * .25) * r.R; isles[i].set(r.cx + Math.sin(a) * d, r.cz + Math.cos(a) * d, 2.1); cookies[i].position.set(isles[i].x, r.y, isles[i].y); }
        }
        cookies.forEach(c => { c.visible = t >= 0; c.position.y = r.y - .6 * (1 - smooth((t % 11) / 1)) * (t < 11 ? 1 : 0); });
        pool.visible = h > .01; pool.position.y = r.y + .06 + h * .4; mat.uniforms.time.value = clock; mat.uniforms.alpha.value = .5 + h * .36;
        if (t < 0) return;
        const phase = n * 3 + (t % 11 < 2 ? 0 : t % 11 < 3 ? 1 : 2);
        if (phase !== was) { was = phase; if (t % 11 >= 2 && t % 11 < 3) { ctx.toast('Fudge is coming! Get on a cookie'); ctx.tone(70, 200, 1.4, 'sine', .16); } }
        if (meWas && me.dodgeT <= 0 && wading(me, h)) {
          const dx = me.x - meWas[0], dz = me.z - meWas[1];
          if (Math.hypot(dx, dz) < 1) { me.x -= dx * .45; me.z -= dz * .45; }
          if (Math.random() < dt * 14) ctx.emit(me.x, me.y + .4, me.z, [col, '#fff'], { n: 1, speed: 1.2, up: 1.6, life: .4 });
          meHit('fudge', 1.3, 4, 0, 0, 0);
        }
        meWas = [me.x, me.z];
        if (ctx.isHost()) for (const m of enemies()) {
          const b = last.get(m.id);
          if (b && wading(m, h) && !(m.charging > 0 || m.leap > 0)) { const dx = m.x - b[0], dz = m.z - b[1]; if (Math.hypot(dx, dz) < 1) { m.x -= dx * .5; m.z -= dz * .5; } mobHit(m, 'fudge', 1.3, .07); }
          last.set(m.id, [m.x, m.z]);
        }
      },
      end: () => trash(g)
    };
  };

  /* conveyor belts carry everyone toward whatever is chomping at the end */
  TWISTS.belt = r => {
    const g = group(stage), forge = r.look === 'forge', y = r.y + .03, W = 2.8;
    const rows = [-.52, 0, .52].map((f, i) => ({ z: r.cz + f * r.R, s: i % 2 ? -1 : 1, half: Math.sqrt(r.R * r.R - (f * r.R) ** 2) - .2 }));
    for (const b of rows) {
      blocks(g, [[r.cx, y, b.z, b.half * 2, .06, W, '#2a2430', 'metal'], [r.cx, y + .08, b.z - W / 2, b.half * 2, .14, .22, '#c8a85a', 'metal'], [r.cx, y + .08, b.z + W / 2, b.half * 2, .14, .22, '#c8a85a', 'metal']]);
      const count = Math.floor((b.half * 2 - 1.6) / 1.5);
      b.slats = group(g, r.cx, y + .06, b.z);
      blocks(b.slats, [...Array(count)].map((_, q) => [(q - (count - 1) / 2) * 1.5, 0, 0, .34, .06, W - .4, forge ? '#ff8c32' : '#e8d8c0', 'metal']));
      b.ends = [-1, 1].map(side => {
        const e = group(g, r.cx + side * (b.half - .5), r.y, b.z), head = group(e);
        blocks(e, [-1, 1].map(s => [0, 1.3, s * (W / 2 + .2), .34, 2.6, .34, '#4a4456', 'metal']).concat([[0, 2.7, 0, .5, .3, W + .8, '#4a4456', 'metal']]), kit.MATS.prop);
        blocks(head, forge ? [[0, .5, 0, 1.5, .9, W - .3, '#5a4a50', 'metal'], [0, 1.2, 0, .34, .9, .34, '#c8a85a', 'metal'], [0, .06, 0, 1.3, .14, W - .5, '#ff6a1f']] : [[0, .9, 0, 1.3, .3, W - .3, '#8a5a3a', 'wood'], [0, .4, 0, .16, .8, W - .4, '#e8ecf8', 'metal']], kit.MATS.prop);
        return { e, head, side };
      });
    }
    const arrows = flat('#ffd86a', 0);
    const marks = rows.map(b => [-3, 0, 3].map(x => { const c = group(g, r.cx + x, y + .12, b.z); for (const s of [-1, 1]) { const q = mesh(c, new THREE.PlaneGeometry(.26, 1), arrows, 0, 0, s * .34, true); q.rotation.z = -s * .75; } return c; }));
    const flip = t => (t < 0 ? 1 : Math.floor(t / 10) % 2 ? -1 : 1);
    const slam = t => { const u = t % 1.8; return u < 1.25 ? smooth(u / 1.25) * .25 + .0 : u < 1.4 ? .25 + .75 * (u - 1.25) / .15 : 1 - (u - 1.4) / .4; };   // 0 up, 1 down
    let off = 0, was = -1, beat = -1;
    return {
      tick(dt, t) {
        const f = flip(t), run = t >= 0 ? smooth(t / 1.5) : 0;
        off += dt * 3.6 * f * run;
        arrows.opacity = t >= 0 ? (t % 10 > 8 ? Math.abs(Math.sin(t * 9)) : .6) : 0;
        rows.forEach((b, i) => {
          const dir = b.s * f;
          b.slats.position.x = r.cx + ((off * b.s) % 1.5 + 1.5) % 1.5 - .75;
          for (const c of marks[i]) c.rotation.y = dir > 0 ? 0 : Math.PI;
          for (const e of b.ends) { const live = e.side === dir && run > .5; e.head.position.y = live ? 1.7 * (1 - clamp(slam(t + i * .6), 0, 1)) : 1.7; }
        });
        if (t < 0) return;
        if (Math.floor(t / 10) !== was) { was = Math.floor(t / 10); ctx.toast(was ? 'The belts reverse!' : 'The belts are moving!'); ctx.tone(120, 300, .6, 'sawtooth', .12); }
        const n = Math.floor((t + .45) / .6);
        if (n !== beat) { beat = n; ctx.tone(90, 50, .12, 'square', .07); }
        for (let i = 0; i < 3; i++) {
          const b = rows[i], dir = b.s * f, v = 3.6 * dir * run * dt, down = slam(t + i * .6) > .7 && run > .5;
          const on = p => Math.abs(p.z - b.z) < W / 2 && Math.abs(p.x - r.cx) < b.half + .3;
          const crush = p => down && on(p) && (p.x - r.cx) * dir > b.half - 1.5;
          const carry = (p, move) => { if (on(p) && (p.x - r.cx) * dir < b.half - .7) move(v, 0); };
          carry(me, me.dodgeT > 0 ? () => 0 : moveMe);
          if (crush(me)) meHit('crush', 1.4, 12, -dir, 0, 15);
          if (ctx.isHost()) for (const m of enemies()) { carry(m, (x, z) => moveMob(m, x, z)); if (crush(m)) mobHit(m, 'crush', 1.6, .65, -dir, 0, 12, 1.4); }
        }
      },
      end: () => trash(g)
    };
  };

  /* a huge drum or bell in the middle: ringing it flattens monsters; now and then it booms by itself */
  TWISTS.gong = r => {
    const g = group(stage), bell = r.look === 'bell';
    const wave = mesh(g, new THREE.RingGeometry(.88, 1, 56), flat(bell ? '#8affea' : '#ff5ad8', 0, true), r.cx, r.y + .25, r.cz, true);
    const boomWave = mesh(g, new THREE.RingGeometry(.86, 1, 56), flat('#ff3b4f', 0, true), r.cx, r.y + .3, r.cz, true);
    let id = 0, made = false, rang = -99, sounded = -99, tolled = -1, warned = -1;
    const PERIOD = 9, toll = t => { const n = Math.floor(t / PERIOD); return { n, u: t - n * PERIOD }; };      // boom at u = 6
    return {
      host(dt, t) {
        if (t < -1.5) return;
        if (!made) { made = true; id = prop('fr_bell', r.cx, r.cz)?.id ?? 0; }
        const m = byId(id); if (!m) return;
        if (m.hp < m.max && t >= 0 && t - rang > 5) rang = t;
        m.hp = m.max;
        if (t < 0) return;
        const { n, u } = toll(t);
        if (u > 4.8 && warned !== n) { warned = n; ctx.floatText(r.cx, m.y + 4, r.cz, 'ROLL!', '#ff5a6e'); }
        const a = (t - rang) * 20, b = (u - 6) * 13;
        for (const q of enemies()) {
          const d = Math.hypot(q.x - r.cx, q.z - r.cz) || 1, dx = (q.x - r.cx) / d, dz = (q.z - r.cz) / d;
          if (a >= 0 && a < r.R + 2 && Math.abs(d - a) < 1.2) mobHit(q, 'ring', 2, .3, dx, dz, 14, 2.2);
          if (b >= 0 && b < r.R && Math.abs(d - b) < .9) mobHit(q, 'toll', 2, .15, dx, dz, 9, 1);
        }
      },
      tick(dt, t) {
        const m = byId(id); if (!m) return;
        dress(m, (lg, add, hold) => {
          if (bell) {
            add([[-1.5, 1.6, 0, .3, 3.2, .3, '#6a4a2a', 'wood'], [1.5, 1.6, 0, .3, 3.2, .3, '#6a4a2a', 'wood'], [0, 3.3, 0, 3.5, .34, .5, '#6a4a2a', 'wood']]);
            hold.body = group(lg, 0, 3.1, 0);
            blocks(hold.body, [[0, -.55, 0, 1.1, .7, 1.1, '#c8a85a', 'metal'], [0, -1.3, 0, 1.5, .9, 1.5, '#b8984a', 'metal'], [0, -1.9, 0, 2, .36, 2, '#c8a85a', 'metal'], [0, -2.2, 0, .34, .34, .34, '#4a4456', 'metal']], kit.MATS.prop);
          } else {
            add([[0, .2, 0, 2.6, .4, 2.6, '#4a2a6a', 'metal']]);
            hold.body = group(lg, 0, .4, 0);
            blocks(hold.body, [[0, .65, 0, 2.3, 1.3, 2.3, '#ff5ad8', 'cloth'], [0, .65, 0, 2.3, 1.3, 2.3, '#5affea', 'cloth', 0, .785], [0, 1.37, 0, 2.1, .16, 2.1, '#fff0d8', 'cloth'], [0, 1.37, 0, 2.1, .15, 2.1, '#fff0d8', 'cloth', 0, .785]], kit.MATS.prop);
          }
        });
        const h = m.data.dressed, a = (t - rang) * 20, { n, u } = toll(Math.max(0, t)), b = t >= 0 ? (u - 6) * 13 : -1, isReady = t >= 0 && t - rang > 5;
        m.target.visible = isReady;
        if (rang > sounded && t - rang < .5) { sounded = rang; ctx.shake(.5); ctx.tone(bell ? 520 : 90, bell ? 500 : 45, 1.6, bell ? 'sine' : 'sawtooth', .2); ctx.tone(bell ? 782 : 60, bell ? 760 : 40, 1.2, 'triangle', .14); fx.shock(r.cx, r.y + 1.5, r.cz, bell ? '#8affea' : '#ff5ad8', 5, .4); }
        const swing = t - rang < 1.6 && t >= rang ? Math.sin((t - rang) * 14) * (1.6 - (t - rang)) : 0;
        const shiver = t >= 0 && u > 4.8 && u < 6 ? Math.sin(clock * 50) * .08 : 0;
        if (bell) h.body.rotation.z = swing * .3 + shiver; else h.body.scale.y = 1 - Math.abs(swing) * .18 + shiver;
        wave.visible = a >= 0 && a < r.R + 2; if (wave.visible) { wave.scale.setScalar(Math.max(.1, a)); wave.material.opacity = .9 * (1 - a / (r.R + 3)); }
        boomWave.visible = b >= 0 && b < r.R; if (boomWave.visible) { boomWave.scale.setScalar(Math.max(.1, b)); boomWave.material.opacity = .9; }
        if (b >= 0 && b < r.R && n !== tolled) { tolled = n; ctx.tone(bell ? 260 : 70, bell ? 250 : 35, 1.2, 'sawtooth', .2); ctx.shake(.3); }
        if (boomWave.visible) { const d = Math.hypot(me.x - r.cx, me.z - r.cz) || 1; if (Math.abs(d - b) < .8) meHit('toll', 2, 10, (me.x - r.cx) / d, (me.z - r.cz) / d, 12); }
        if (isReady && Math.random() < dt * 8) ctx.emit(r.cx + (Math.random() - .5) * 2.5, m.y + 1 + Math.random() * 2, r.cz + (Math.random() - .5) * 2.5, ['#ffe08a', '#ffffff'], { n: 1, speed: .2, up: 1, life: .7 });
      },
      save: () => [made ? 1 : 0, id, Math.round(rang * 10)],
      load: a => { made = !!a[0]; id = a[1]; rang = a[2] / 10; },
      end() { if (ctx.isHost()) { const m = byId(id); if (m) ctx.remove(m); } trash(g); }
    };
  };

  /* pinball bumpers that fling anything that touches them, and move about */
  TWISTS.bumpers = r => {
    const g = group(stage), N = 7;
    const list = [...Array(N)].map((_, i) => {
      const b = group(g), col = ['#ff3ad8', '#3affea', '#ffe83a'][i % 3];
      blocks(b, [[0, .35, 0, 1.2, .7, 1.2, '#2a2a6a', 'metal'], [0, .35, 0, 1.2, .68, 1.2, '#2a2a6a', 'metal', 0, .785]], kit.MATS.prop);
      const cap = group(b, 0, .85, 0);
      blocks(cap, [[0, 0, 0, 1.5, .28, 1.5, col], [0, 0, 0, 1.5, .26, 1.5, col, 'plain', 0, .785], [0, .22, 0, .6, .2, .6, '#ffffff', 'plain', 0, .4]], kit.MATS.propGlow);
      return { b, cap, x: 0, z: 0, hit: -9 };
    });
    let layout = -1;
    const place = n => list.forEach((q, i) => {
      const a = i === 0 ? 0 : (i - 1) / (N - 1) * TAU + hash(n, 3) * TAU, d = i === 0 ? 0 : r.R * (.55 + hash(n, i) * .3);
      q.x = r.cx + Math.sin(a) * d; q.z = r.cz + Math.cos(a) * d; q.b.position.set(q.x, r.y, q.z);
    });
    return {
      tick(dt, t) {
        g.visible = t >= -1;
        const n = Math.max(0, Math.floor(t / 10));
        if (n !== layout) { layout = n; place(n); if (n) { ctx.tone(500, 900, .25, 'square', .1); for (const q of list) fx.sparks(q.x, r.y + .5, q.z, ['#3affea', '#fff'], 8, 4, 3, .4); } }
        const u = t < 0 ? 1 : t % 10, rise = t < 0 ? smooth(1 + t) : Math.min(smooth(u / .5), 1 - smooth((u - 9.5) / .5) * .8);
        for (const q of list) {
          q.b.position.y = r.y - (1 - rise) * 1.1;
          q.cap.scale.setScalar(clock - q.hit < .18 ? 1.45 : 1 + .05 * Math.sin(clock * 5 + q.x));
          if (t < 0 || rise < .8) continue;
          const touch = (p, size, then) => { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < .85 + size) then(dx / (d || 1), dz / (d || 1)); };
          const zing = () => { q.hit = clock; ctx.tone(700, 1400, .1, 'square', .08); ctx.ring(q.x, r.y, q.z, '#3affea', 2, .25); };
          touch(me, .35, (dx, dz) => { if (me.dead > 0 || !near3(me) || !ready(mine, 'bump', .25)) return; me.kx = dx * 20; me.kz = dz * 20; meHit('zap', 1.1, 6, dx, dz, 0); zing(); });
          if (ctx.isHost()) for (const m of enemies()) touch(m, m.target?.r ?? .4, (dx, dz) => { if (mobHit(m, 'bump', .7, .22, dx, dz, 19, .9)) zing(); });
        }
      },
      end: () => trash(g)
    };
  };

  /* moon gravity: a struck monster sails up and crashes on its friends; now and then everyone floats */
  TWISTS.float = r => {
    const g = group(stage), hp = new Map(), air = new Map(), landed = new Map();
    const marks = mesh(g, new THREE.RingGeometry(r.R - 1.2, r.R - .9, 64), flat('#b8c8ff', .5, true), r.cx, r.y + .12, r.cz, true);
    let hop = -1, rock = 3;
    const launch = (m, high) => { if (!air.has(m.id)) air.set(m.id, { t: 0, len: .9 + high * .18, high }); };
    return {
      host(dt, t) {                                          // moon rocks drift down on whoever stands still
        if (t < 1 || (rock -= dt) > 0) return;
        rock = 2.8 / (1 + extra() * .25);
        const crew = party().filter(near3);
        if (crew.length) { const q = crew[Math.floor(hash(Math.floor(t * 3), 43) * crew.length) % crew.length]; ctx.warn({ x: q.x, z: q.z, y: r.y, r: 1.6, time: 1.35, dmg: 10, knock: 10, color: '#b8c8ff', fx: 'boom' }); }
      },
      tick(dt, t) {
        marks.visible = t >= 0; marks.position.y = r.y + .12 + (t >= 0 ? (clock % 2) * .9 : 0); marks.material.opacity = .5 * (1 - (clock % 2) / 2);
        if (t < 0) return;
        const n = Math.floor((t + 2) / 9), u = t + 2 - n * 9;
        if (n > 0 && u < .1 && hop !== -n) { hop = -n; ctx.toast('Gravity hiccup!'); ctx.tone(200, 900, .8, 'sine', .14); }
        if (n > 0 && u > 1.2 && hop !== n) {
          hop = n;
          if (me.dead <= 0 && Math.hypot(me.x - r.cx, me.z - r.cz) < r.R + 2) { me.vy = 10; me.y += .05; }
          for (const m of enemies()) launch(m, 3.2);
          ctx.tone(150, 700, .7, 'triangle', .14); fx.shock(r.cx, r.y + .2, r.cz, '#b8c8ff', r.R, .6);
        }
        for (const m of enemies()) {
          const before = hp.get(m.id);
          if (before !== undefined && m.hp < before && !air.has(m.id) && (landed.get(m.id) ?? -9) < clock - .6) { launch(m, 2.6); if (ctx.isHost()) { m.kx *= 2.2; m.kz *= 2.2; } }
          hp.set(m.id, m.hp);
          const a = air.get(m.id);
          if (!a) continue;
          a.t += dt;
          const k = a.t / a.len;
          if (k >= 1) {
            air.delete(m.id); landed.set(m.id, clock); lift(m, 0);
            const off = Math.hypot(me.x - m.x, me.z - m.z);
            if (off < 1.4) meHit('slam' + m.id, 1, 9, (me.x - m.x) / (off || 1), (me.z - m.z) / (off || 1), 11);
            ctx.ring(m.x, m.y, m.z, '#b8c8ff', 2.4, .3); ctx.emit(m.x, m.y + .2, m.z, ['#c8c6d8', '#fff'], { n: 14, speed: 4, up: 2 }); ctx.tone(110, 60, .15, 'sine', .08);
            if (ctx.isHost()) for (const q of enemies()) if (q !== m && !air.has(q.id) && Math.hypot(q.x - m.x, q.z - m.z) < 2.3) mobHit(q, 'slam', .8, .22, (q.x - m.x) / 2, (q.z - m.z) / 2, 9, .6);
            continue;
          }
          lift(m, Math.sin(k * Math.PI) * a.high); m.rig.root.rotation.x = k * TAU; if (ctx.isHost()) { m.stun = Math.max(m.stun, .12); m.wind = 0; }
        }
      },
      end: () => trash(g)
    };
  };

  /* ================= running a room ================= */
  function freeSpot(n) {                  // inside the ring, well away from every goblin
    const r = cur.r, crew = party();
    let best = [r.cx, r.cz], far = -1;
    for (let k = 0; k < 24; k++) {
      const a = hash(n + k, clock * 7) * TAU, d = 2 + hash(n * 3 + k, 17) * (r.R - 3), x = r.cx + Math.sin(a) * d, z = r.cz + Math.cos(a) * d - 1;
      if (!cellOk(x, z) || r.deep && ctx.ground(x, z, r.y) === null) continue;
      const near = crew.length ? Math.min(...crew.map(q => Math.hypot(q.x - x, q.z - z))) : 99;
      if (near > 6) return [x, z];
      if (near > far) { far = near; best = [x, z]; }
    }
    return best;
  }
  function queueWave(w, have = 0) {
    const r = cur.r, last = w === r.waves - 1, R = roster.length ? roster : ['slime'];
    const n = clamp(2 + Math.min(3, extra()) * 2 + w + (!r.twist && r.waves === 2 ? w : 0) + (ctx.floor() >= 4 ? 1 : 0) + (ctx.floor() >= 9 ? 1 : 0), 3, 9);
    // readable: the first wave is one kind of creature, later waves bring in another
    const a = R[(r.k * 2) % R.length], b = R[(r.k * 2 + 1) % R.length], c = R[(r.k * 2 + 3) % R.length];
    for (let i = have; i < n; i++) {
      const type = w === 0 ? a : w === 1 ? (i % 2 ? b : a) : [b, c, a][i % 3];
      const [x, z] = freeSpot(w * 31 + i);
      cur.called = true;
      cur.queue.push({ wave: true, at: cur.time + 1.1 + i * .12, type: last && i === 0 ? R[0] : type, x, z, elite: last && i === 0 && (ctx.elites?.() ?? 1) > 0 });      // the first floors hold no elites
      ctx.warn({ x, z, r: .8, time: 1.1 + i * .12, color: '#ff8ab0' });
    }
  }
  function runHost(dt) {
    const r = cur.r;
    // taking over from a host that left while a wave was still on its way: call the rest of that wave again
    if (!S.born && !cur.called && S.wave > 0) { S.wave--; queueWave(S.wave, enemies().length); S.wave++; }
    for (let i = cur.queue.length - 1; i >= 0; i--) {
      const q = cur.queue[i];
      if (cur.time < q.at) continue;
      cur.queue.splice(i, 1);
      const m = ctx.spawn(q.type, ctx.toCell(q.x), ctx.toCell(q.z), { elite: q.elite, tag: 'fr' });
      if (m) { m.x = q.x; m.z = q.z; m.rest = .9 + hash(i, clock); fx.pillar(q.x, ctx.heightAt(q.x, q.z), q.z, '#ff8ab0', .6, 4, .4); }
    }
    const alive = enemies(), crew = party();
    for (const m of alive) {
      if (crew.length) m.awake = true;
      const d = Math.hypot(m.x - r.cx, m.z - r.cz);
      if (d > (r.deep ? r.R * 1.45 : r.R + 1.5)) { const k = Math.min(d - r.R - 1.5, 7 * dt) / d; m.x += (r.cx - m.x) * k; m.z += (r.cz - m.z) * k; }
    }
    S.born = cur.queue.some(q => q.wave) ? 0 : 1;
    const holds = cur.twist?.holds?.() ?? false;
    if (cur.queue.length) return;
    if (S.wave < r.waves) {
      if (S.wave === 0 || (alive.length <= (S.wave === 1 ? 1 : 2) && (cur.calm += dt) > 1)) { cur.calm = 0; queueWave(S.wave); S.wave++; S.born = 0; }
      return;
    }
    if (alive.length === 0 && !holds) { S.phase = 2; S.t = 0; return; }
    if (alive.length <= 2 && (cur.stuck += dt) > 22) {            // a straggler hiding somewhere: bring it to the fight
      cur.stuck = 8;
      for (const m of alive) { const [x, z] = freeSpot(m.id); m.x = x; m.z = z; fx.pillar(x, ctx.heightAt(x, z), z, '#ffd23d', .7, 6, .6); }
    }
  }

  function enter(r) {
    cur = { r, time: S.t, queue: [], calm: 0, stuck: 0, twist: r.twist ? TWISTS[r.twist](r) : null, told: S.t > 1.5, cleared: false };
    if (!r.deep) ctx.setSpawn?.([ctx.toCell(r.cx), ctx.toCell(r.trig + 2.5)]);         // a fallen goblin comes back at the doorstep
    r.door.write('BEAT THEM ALL!', '#ff5a6e');
    r.mark.ring.material.color.set('#ff3b4f'); r.mark.line.visible = false;
    if (S.phase === 1 && S.t < 1.5) {
      ctx.banner(r.title ?? (r.deep ? 'A FIGHT' : 'FIGHT FOR THE GATE'), r.how ?? (r.deep ? `Beat ${r.waves} waves and the way opens` : `Beat ${r.waves} waves and the gate opens`), '#ff8ab0');
      ctx.tone(110, 70, .7, 'sawtooth', .16); ctx.tone(220, 220, .25, 'square', .1, .2); ctx.tone(330, 330, .35, 'square', .1, .42); ctx.shake(.3);
      fx.shock(r.cx, r.y + .3, r.cz, '#ff3b4f', r.R, .6);
    }
  }
  function won(r) {
    if (cur.cleared) return;
    cur.cleared = true;
    cur.twist?.end(); cur.twist = null;
    r.mark.ring.material.color.set('#6aff8a');
    ctx.callout('ROOM CLEARED!');
    if (ctx.isHost()) ctx.drop(r.door.x, r.deep ? r.door.z : r.door.z + 2.5, [43, 43, 43, 40], r.deep ? r.y : undefined);
  }
  function openGate(r, instant) {
    if (r.door.open) return;
    if (r.deep) { r.door.open = true; r.mark.ring.visible = false; ctx.won(r.deep.site, instant); return; }
    openDoor(r.door, instant); ctx.openWay(r.k, instant);
    r.mark.ring.visible = false; r.mark.line.visible = false;
  }
  // bring the local picture up to the state, whichever device changed it
  function sync() {
    for (const r of rooms) if (S.done & 1 << r.k && !r.door.open) openGate(r, fresh || !(cur && cur.r === r));
    if (S.room >= 0 && (!cur || cur.r.index !== S.room) && S.phase > 0) { leave(); const r = rooms[S.room]; if (r) enter(r); }
    if (cur && S.room < 0) leave();
    if (cur && S.phase === 2) won(cur.r);
    fresh = false;
  }
  function leave() { if (!cur) return; cur.twist?.end(); cur = null; mine.clear(); theirs.clear(); }

  /* ================= the public face ================= */
  return {
    start(floorKey, layout, o = {}) {
      this.dispose();
      L = layout; seed = o.seed || 1;
      roster = [...new Set(o.roster?.length ? o.roster : ctx.roster?.() ?? [])].filter(t => !['nest', 'cage', 'mole'].includes(t) && !t.startsWith('fr_'));
      S = blank(); fresh = true; clock = 0;
      if (layout?.deep) { rooms = layout.rooms.map(placeDeep); return; }
      const plan = !o.cleared && layout?.areas && layout?.gates ? PLAN[floorKey] ?? [F(1)] : [];
      rooms = plan.map((spec, i) => placeRoom(layout, spec, i));
      for (const k of [0, 1]) if (!rooms.some(r => r.k === k)) ctx.openWay(k, true);
      ctx.setSpawn?.(layout.start);
    },
    update(dt) {
      if (!L) return;
      clock += dt;
      const host = ctx.isHost();
      if (host) {
        if (S.room < 0) {
          for (const r of rooms) {
            if (S.done & 1 << r.k) continue;
            const hit = r.deep
              ? party().some(q => Math.abs(q.x - r.cx) < r.deep.w / 2 - .8 && Math.abs(q.z - r.cz) < r.deep.d / 2 - .8 && Math.abs(q.y - r.y) < 1.2)
              : party().some(q => q.z < r.trig && q.z > r.gate.z && Math.abs(q.x - r.cx) < 14);
            if (hit) { Object.assign(S, { room: r.index, phase: 1, wave: 0, t: 0, born: 1, x: [] }); break; }
            if (!r.deep) break;           // flat rooms are met in order, south to north
          }
        }
      }
      if (S.room >= 0) S.t += dt;
      sync();
      if (cur) {
        const r = cur.r;
        cur.time = S.t;
        if (S.phase === 1) {
          const t = S.t - GRACE;
          if (host) { runHost(dt); if (S.phase === 1) cur.twist?.host?.(dt, t); }
          if (S.phase === 1) { cur.twist?.tick?.(dt, t); if (cur.twist?.save) S.x = cur.twist.save(); }
          r.door.lamps.forEach((l, i) => l.material.color.set(i < S.wave - 1 ? '#6aff8a' : i === S.wave - 1 ? (Math.sin(clock * 8) > 0 ? '#ffd23d' : '#ff8c32') : '#ff3b5c'));
          r.mark.ring.material.opacity = .4 + .2 * Math.sin(clock * 4);
        } else if (S.phase === 2) {
          if (S.t > .1) openGate(r, false);
          if (S.t > 2.2 && host) { S.done |= 1 << r.k; S.room = -1; S.phase = 0; S.wave = 0; S.x = []; if (!r.deep) ctx.setSpawn?.([r.gate.i, r.gate.j - 2]); leave(); }
        }
      }
      for (const r of rooms) if (!r.deep) stepDoor(r.door, dt); else if (r.mark.ring.visible && !(cur && cur.r === r)) r.mark.ring.material.opacity = .34 + .14 * Math.sin(clock * 3);
    },
    state() { return [S.done, S.room, S.phase, S.wave, Math.round(S.t * 10), S.born, ...S.x]; },
    apply(a) {
      if (!L || !Array.isArray(a) || a.length < 6 || !a.every(Number.isFinite)) return;
      const [done, room, phase, wave, t10, born, ...x] = a;
      const t = t10 / 10;
      if (room !== S.room || Math.abs(t - S.t) > .3 || phase !== S.phase) S.t = t;
      Object.assign(S, { done, room, phase, wave, born, x });
      sync();
      if (cur && S.phase === 1 && x.length) cur.twist?.load?.(x);
    },
    busy: () => !!cur && S.phase === 1,
    hud() {
      if (cur) {
        if (S.phase === 2) return 'The gate is opening!';
        const left = enemies().length, goal = cur.twist?.goal?.();
        if (goal) return goal;
        return left ? `Wave ${Math.max(1, S.wave)} of ${cur.r.waves} · ${left} left` : `Wave ${Math.max(1, Math.min(cur.r.waves, S.born ? S.wave + 1 : S.wave))} of ${cur.r.waves} coming`;      // born 0: the counted wave is still on its way
      }
      const r = rooms.find(r => !(S.done & 1 << r.k));
      if (r?.deep) return Math.hypot(me.x - r.cx, me.z - r.cz) < r.R + 7 && Math.abs(me.y - r.y) < 4 ? 'Step into the ring to fight' : '';
      if (!r || me.z <= r.gate.z) return '';
      return S.done ? 'Onward! Step into the next ring' : 'Gate shut! Step into the ring and fight';
    },
    target() {
      if (cur) {
        if (S.phase !== 1 || S.wave < cur.r.waves) return null;
        const left = enemies();
        return left.length && left.length <= 2 ? { x: left[0].x, y: left[0].y, z: left[0].z } : null;
      }
      const r = rooms.find(r => !(S.done & 1 << r.k));
      if (r?.deep) return { x: r.cx, y: r.y, z: r.cz };
      return r && me.z > r.gate.z ? { x: r.cx, y: ctx.heightAt(r.cx, r.cz), z: Math.min(r.trig - 1, r.cz + 3) } : null;
    },
    sway: () => cur?.twist?.sway?.(S.t - GRACE) ?? 0,
    level: () => cur?.r.deep ? cur.r.y : null,     // the height the live room is played at (3D floors)
    rooms: () => rooms.map(r => ({ area: r.k, twist: r.twist ?? null, x: r.cx, y: r.y, z: r.cz, R: r.R, gate: r.gate, site: r.deep?.site ?? null, done: !!(S.done & 1 << r.k) })),
    dispose() {
      if (cur) { cur.twist?.end(); cur = null; }
      for (const r of rooms) { trash(r.door.root); trash(r.mark.g); }
      rooms = []; L = null; mine.clear(); theirs.clear(); S = blank();
    }
  };
}
