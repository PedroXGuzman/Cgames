// Dungeon crawl: procedural floors, monsters, relics and bosses. Uses the brawl engine through `api`.
export function createCrawl(api) {
  const { THREE, scene, me, blocks, emit, ring, boom, floatText, toast, flash, tone, hurt, shake, hitStop, $ } = api;
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), outBack = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
  const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  let N = 41;                               // open realms use a bigger grid
  const fx = api.fx, world = api.world, kit = api.kit;
  const seeded = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const shuffled = (list, R) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- biomes ---------- */
  const BIOMES = [                               // the underground floors
    { name: 'Forgotten Crypt', gen: 'rooms', dress: 0, theme: { sky: '#0b0810', brick: [138, 126, 148], floor: [120, 108, 118], flame: ['#ff8a1e', '#fff0a0'], light: [1, .66, .3], base: [.36, .33, .48], air: ['#ff8a1e', '#ffd24a'] } },
    { name: 'Magma Caverns', gen: 'cave', dress: 1, lava: true, theme: { sky: '#1c0703', brick: [112, 70, 62], floor: [96, 74, 70], flame: ['#ff3d0a', '#ffd23d'], light: [1, .5, .18], base: [.5, .3, .28], air: ['#ff5a1f', '#ffb02e'] } },
    { name: 'Glowshroom Hollow', gen: 'cave', dress: 'shroom', theme: { sky: '#0c0620', brick: [74, 58, 112], floor: [66, 78, 110], flame: ['#3dffd0', '#d0fff0'], light: [.3, .9, .8], base: [.42, .36, .66], air: ['#3dffd0', '#ff6adf'] } }
  ];
  const REALMS = world.REALMS;                     // the open-air journeys
  const TEMPLE = { name: 'The Hollow Temple', gen: 'temple', temple: true, dress: 0, theme: { wallH: 6.5, sky: '#05040c', brick: [96, 92, 108], floor: [88, 82, 98], flame: ['#3a8aff', '#bfe0ff'], light: [.55, .45, 1], base: [.42, .38, .56], air: ['#6a5cff', '#2a1c66'] } };

  /* ---------- procedural floor layouts ---------- */
  function generate(kind, biome, R) {
    if (kind === 'realm') return world.plan(biome, R, N);
    const pick = a => a[R() * a.length | 0];
    const g = Array.from({ length: N }, () => Array(N).fill(1));   // 1 wall, 0 floor
    const carve = (i0, j0, i1, j1) => { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (i > 0 && j > 0 && i < N - 1 && j < N - 1) g[i][j] = 0; };
    if (kind === 'temple') {
      carve(10, 7, 30, 39);
    } else if (kind === 'arena') {
      carve(8, 8, 32, 32);
      for (const [a, b] of [[12, 12], [28, 12], [12, 28], [28, 28]]) g[a][b] = g[a + 1][b] = g[a][b + 1] = g[a + 1][b + 1] = 1;
    } else if (kind === 'rooms') {
      const rooms = [];
      for (let k = 0; k < 60 && rooms.length < 10; k++) {
        const w = 5 + (R() * 5 | 0), h = 5 + (R() * 5 | 0), i = 1 + (R() * (N - w - 2) | 0), j = 1 + (R() * (N - h - 2) | 0);
        if (rooms.some(r => i < r.i + r.w + 1 && r.i < i + w + 1 && j < r.j + r.h + 1 && r.j < j + h + 1)) continue;
        rooms.push({ i, j, w, h, ci: i + (w >> 1), cj: j + (h >> 1) }); carve(i, j, i + w - 1, j + h - 1);
      }
      const join = (a, b) => { carve(Math.min(a.ci, b.ci), a.cj, Math.max(a.ci, b.ci), a.cj + 1); carve(b.ci, Math.min(a.cj, b.cj), b.ci + 1, Math.max(a.cj, b.cj)); };
      for (let k = 1; k < rooms.length; k++) join(rooms[k - 1], rooms[k]);
      for (let k = 0; k < 3; k++) join(pick(rooms), pick(rooms));
    } else if (kind === 'cave') {
      let c = g.map((col, i) => col.map((_, j) => (i < 2 || j < 2 || i > N - 3 || j > N - 3 || R() < 0.43) ? 1 : 0));
      for (let step = 0; step < 4; step++) c = c.map((col, i) => col.map((v, j) => {
        let n = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += c[i + a]?.[j + b] ?? 1;
        return n >= 5 ? 1 : 0;
      }));
      c.forEach((col, i) => col.forEach((v, j) => g[i][j] = v));
    }
    // keep only the largest connected area so everything can be reached
    const seen = new Set(); let best = [];
    for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
      if (g[i][j] || seen.has(i * N + j)) continue;
      const area = [[i, j]]; seen.add(i * N + j);
      for (let q = 0; q < area.length; q++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = area[q][0] + a, y = area[q][1] + b;
        if (!g[x][y] && !seen.has(x * N + y)) { seen.add(x * N + y); area.push([x, y]); }
      }
      if (area.length > best.length) best = area;
    }
    if (best.length < 350) return generate(kind, biome, R);
    const open = new Set(best.map(([i, j]) => i * N + j));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!open.has(i * N + j)) g[i][j] = 1;
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const start = kind === 'temple' ? [20, 31] : kind === 'arena' ? [20, 25] : best.reduce((a, b) => b[0] + b[1] < a[0] + a[1] ? b : a);
    const exit = kind === 'temple' ? [20, 10] : kind === 'arena' ? [20, 12] : best.reduce((a, b) => dist(b, start) > dist(a, start) ? b : a);
    const hazards = [];
    if ((biome.lava || biome.ice) && kind !== 'arena') for (let k = 0; k < (biome.ice ? 10 : 7); k++) {
      const [ci, cj] = pick(best), r = biome.ice ? 3 : 2;
      if (dist([ci, cj], start) < 8 || dist([ci, cj], exit) < 5) continue;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r && g[ci + a]?.[cj + b] === 0) hazards.push([ci + a, cj + b, biome.ice ? 2 : 1]);
    }
    const bad = new Set(hazards.filter(h => h[2] === 1).map(h => h[0] * N + h[1]));
    const spots = shuffled(best.filter(c => !bad.has(c[0] * N + c[1]) && dist(c, start) > 9), R);
    const layout = { g, start, exit, hazards, spots, land: { pits: new Set(), bridges: new Set(), props: new Map() }, terrain: null };
    if (kind === 'temple') {                                       // steps rise to the god's dais
      const foot = api.toWorld(17), top = api.toWorld(12);
      layout.terrain = (x, z) => 2.2 * clamp((foot - z) / (foot - top), 0, 1);
    }
    return layout;
  }
  function floorDef(layout, biome) {
    const chests = (layout.nooks ? [...layout.nooks.map(n => [n.i + n.side * 2, n.j - 1]), ...layout.areas.slice(1).map(a => a.cells[2])] : layout.spots).slice(0, 6);
    while (chests.length < 6) chests.push(layout.start);
    return {
      custom: true, dress: biome.dress, theme: biome.theme, spawns: [layout.start], chests, terrain: layout.terrain,
      build(m) {
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!layout.g[i][j]) m.floor(i, j, i, j);
        const L = layout.land, cell = k => [Math.floor(k / N), k % N];
        for (const k of L.pits) m.pit(...cell(k));
        for (const [k, h] of L.props) m.prop(...cell(k), h);
        for (const k of L.bridges) m.bridge(...cell(k));
        for (const [i, j, t] of layout.hazards) (t === 1 ? m.lava : m.ice)(i, j, i, j);
      }
    };
  }

  /* ---------- monster bodies ---------- */
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const part = (parent, list, x = 0, y = 0, z = 0) => { const g = blocks(list); g.position.set(x, y, z); parent.add(g); return g; };
  const eyes = (p, y, z, gap, c = '#ff2a3d', s = 0.1) => part(p, [[c, s, s, .04, -gap, y, z, 1], [c, s, s, .04, gap, y, z, 1]]);
  const RIGS = api.rigs;
  const TYPES = {
    brute: { hp: 420, speed: 2.1, reach: 3.2, wind: .95, rest: 1.2, dmg: 24, r: .8, colors: ['#8a3a3a', '#3a5a8a', '#5a3a7a'], xp: 90, slam: true },
    nest: { hp: 130, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: .8, colors: ['#7a3a8a', '#3a7a4a'], xp: 30, still: true, hatch: true },
    cage: { hp: 70, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: .8, colors: ['#8a8496'], xp: 14, still: true },
    knight: { hp: 110, speed: 2, reach: 1.9, wind: .7, rest: 1.4, dmg: 20, r: .42, colors: ['#b3263f', '#2f6fd6', '#2e7d4f'], xp: 22, guard: true },
    spider: { hp: 34, speed: 3.4, reach: 5, wind: .45, rest: 1.6, dmg: 13, r: .4, colors: ['#3a2456', '#1f3a2a'], xp: 11, leaper: true, weave: true },
    wisp: { hp: 22, speed: 3, reach: 2.2, wind: .95, rest: 1, dmg: 26, r: .25, colors: ['#4ad8ff', '#ff5ef0', '#ffb02e'], xp: 10, bomb: true },
    necro: { hp: 80, speed: 1.9, reach: 9, wind: 1.3, rest: 5, dmg: 0, r: .3, colors: ['#2e7d4f', '#7b2ff7'], xp: 28, summons: true, ranged: '#5cff9a' },
    slime: { hp: 30, speed: 2.1, reach: 1.1, wind: .45, rest: 1.1, dmg: 8, r: .35, colors: ['#5cd65c', '#4ab6ff', '#d86adf'], xp: 6 },
    skeleton: { hp: 46, speed: 2.7, reach: 1.7, wind: .5, rest: 1, dmg: 12, r: .25, colors: ['#7b2ff7', '#b3263f', '#2f6fd6'], xp: 10 },
    bat: { hp: 20, speed: 4, reach: 1.1, wind: .3, rest: .9, dmg: 6, r: .2, colors: ['#5a3a7a', '#3a2a2a'], xp: 7 },
    archer: { hp: 30, speed: 2.3, reach: 9, wind: .7, rest: 1.7, dmg: 10, r: .25, colors: ['#2e7d4f', '#8a5a2b'], xp: 12, ranged: '#e8e2cc' },
    boar: { hp: 70, speed: 2.4, reach: 7, wind: .8, rest: 2, dmg: 18, r: .45, colors: ['#8a5a3a', '#5a4a5a'], xp: 16, charge: true },
    mage: { hp: 42, speed: 1.8, reach: 10, wind: .9, rest: 2.3, dmg: 15, r: .3, colors: ['#3b2468', '#7a1f4a'], xp: 18, ranged: '#ff5ef0', blink: true }
  };
  const ROSTER = [['slime', 'bat', 'spider'], ['slime', 'skeleton', 'spider', 'wisp', 'bat'], ['skeleton', 'archer', 'knight', 'bat', 'spider'], ['knight', 'boar', 'archer', 'wisp', 'spider', 'mage'], ['knight', 'mage', 'necro', 'boar', 'archer', 'skeleton', 'wisp']];

  /* ---------- run state ---------- */
  const run = { allies: [], events: [], freed: [], pickups: [], area: 0, shards: 0, layout: null, stats: { might: 0, vit: 0, swift: 0, arc: 0 }, points: 0, host: true, age: 0, hits: [], hseq: 0, done: new Map(), seen: new Set(), blasts: [], shotsSent: [], killed: [], eseq: 0, tag: 'x', seed: 1, picked: 0, phase: 'play', on: false, floor: 1, lives: 3, level: 1, xp: 0, kills: 0, coins: 0, relics: [], mobs: [], tele: [], bolts: [], boss: null, portal: null, exit: [0, 0], biome: null, cine: 0, choosing: false, over: false, time: 0, combo: 0, comboT: 0, final: null, seq: 0, order: [] };
  const RELICS = [
    ['vamp', 'Vampire Spoon', 'Heal 4 HP for every monster you beat'], ['boom', 'Volatile Remains', 'Monsters explode and hurt their friends'],
    ['chain', 'Static Socks', 'Hits sometimes arc lightning to a second foe'], ['armor', 'Pot Lid Armor', 'Take 18% less damage'],
    ['power', 'Spicy Pepper', 'Deal 22% more damage'], ['ammo', 'Bottomless Sack', 'Weapons last 60% longer'],
    ['swift', 'Greased Boots', 'Move faster and roll more often'], ['life', 'Spare Goblin', 'One extra life'],
    ['regen', 'Cocoa Flask', 'Slowly regain health'], ['crit', 'Lucky Tooth', '18% chance to hit for triple']
  ];
  const has = id => run.relics.filter(r => r === id).length;
  const tier = () => Math.floor((run.floor - 1) / 2);      // loot gets this many "+" stars

  const stat = k => run.stats?.[k] ?? 0;
  function power(plus) { return (1 + (run.level - 1) * 0.07) * (1 + has('power') * 0.22) * (1 + plus * 0.18) * (1 + stat('might') * 0.09); }

  function spawnMob(type, i, j, elite) {
    const d = TYPES[type], scale = (elite ? 1.45 : 1), color = pick(d.colors), rig = RIGS[type](color);
    const x = api.toWorld(i), z = api.toWorld(j), y = api.heightAt(x, z);
    rig.root.scale.setScalar(scale); rig.root.position.set(x, y, z); scene.add(rig.root);
    const bar = document.createElement('div'); bar.className = 'hud tag mobbar';
    const fill = document.createElement('i'), track = document.createElement('div'); track.className = 'bar'; track.append(fill);
    const label = document.createElement('div'); label.textContent = type === 'brute' ? 'Champion' : type === 'nest' ? 'Nest' : type === 'cage' ? 'Cage' : elite ? 'Elite ' + type : ''; bar.append(label, track); $('tags').append(bar);
    const hp = Math.round(d.hp * (elite ? 3 : 1) * (1 + (run.floor - 1) * 0.24));
    const mob = { id: ++run.seq, type, d, rig, x, y, z, face: 0, hp, max: hp, elite, scale, color, gait: 0, moving: 0, wind: 0, strike: 0, rest: rand(.5, 1.5), stun: 0, kx: 0, kz: 0, path: [], think: 0, born: 0, dead: 0, charging: 0, bar, fill, awake: false };
    mob.target = { mob, bot: true, peer: 'm' + mob.id, x, y, z, r: d.r * scale, visible: true, flashT: 0, hurtX: 0, hurtZ: 0, color: 0, state: { flags: 0 }, height: 1.6 * scale };
    run.mobs.push(mob);
    return mob;
  }
  function removeMob(m) { scene.remove(m.rig.root); m.bar.remove(); }

  /* ---------- danger warnings on the floor, and monster shots ---------- */
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const discGeo = new THREE.CircleGeometry(1, 32), edgeGeo = new THREE.RingGeometry(.9, 1, 32), lineGeo = new THREE.PlaneGeometry(1, 1);
  function warn(o, remote) {               // a danger marked on the floor that goes off after o.time seconds
    const g = new THREE.Group(), color = o.color ?? '#ff3b4f', y = api.heightAt(o.x, o.z) + .09;
    const back = new THREE.Mesh(o.r ? edgeGeo : lineGeo, glow(color, o.r ? .9 : .2)), fill = new THREE.Mesh(o.r ? discGeo : lineGeo, glow(color, .38));
    back.rotation.x = fill.rotation.x = -Math.PI / 2;
    if (o.r) { back.scale.setScalar(o.r); g.position.set(o.x, y, o.z); }
    else { g.position.set(o.x, y, o.z); g.rotation.y = o.dir; back.scale.set(o.width, o.len, 1); back.position.z = o.len / 2; }
    g.add(back, fill); scene.add(g);
    const w = { ...o, id: o.id ?? nextEvent(), g, fill, t: o.t ?? 0 };
    run.tele.push(w);
    return w;
  }
  function goOff(w) {                       // every device judges its own goblin
    const gy = api.heightAt(w.x, w.z);
    if (w.fx === 'boom') { boom(w.x, gy, w.z); emit(w.x, gy + .5, w.z, [w.color ?? '#ff3b4f', '#fff'], { n: 30, speed: 8, up: 6, size: .28 }); }
    if (w.fx === 'ring') { ring(w.x, gy, w.z, w.color, w.r + 1, .4); shake(.35); }
    if (w.fx === 'leap') { boom(w.x, gy, w.z); ring(w.x, gy, w.z, w.color, 6, .5); emit(w.x, .4, w.z, [w.color, '#fff'], { n: 70, speed: 9, up: 5, size: .3 }); shake(.6); if (run.boss) run.boss.squash = .55; }
    if (w.dmg && inCircle(w)) strikePlayer(w.dmg, ...away(w.x, w.z), w.knock);
  }
  function stepWarnings(dt) {
    for (let k = run.tele.length - 1; k >= 0; k--) {
      const w = run.tele[k]; if (!w) continue; w.t += dt;
      const f = Math.min(1, w.t / w.time);
      if (w.r) w.fill.scale.setScalar(Math.max(.01, w.r * f)); else { w.fill.scale.set(w.width, Math.max(.01, w.len * f), 1); w.fill.position.z = w.len * f / 2; }
      w.fill.material.opacity = .25 + f * .35 + (f > .75 ? Math.sin(w.t * 40) * .15 : 0);
      if (w.t >= w.time) { dropWarning(w); run.tele.splice(k, 1); goOff(w); }
    }
  }
  function dropWarning(w) { scene.remove(w.g); w.g.children.forEach(c => c.material.dispose()); }
  // an instant hit around a point: circle, ring (inner > 0) or cone (arc > 0)
  function blast(o, remote) {
    const e = { inner: 0, arc: 0, dir: 0, knock: 8, ...o, id: o.id ?? nextEvent(), born: run.time };
    if (!remote) run.blasts.push(e);
    if (run.seen.has(e.id)) return;
    const d = Math.hypot(me.x - e.x, me.z - e.z);
    if (d >= e.r + .3 || d < e.inner) return;
    if (e.arc && Math.abs(Math.atan2(Math.sin(Math.atan2(me.x - e.x, me.z - e.z) - e.dir), Math.cos(Math.atan2(me.x - e.x, me.z - e.z) - e.dir))) > e.arc) return;
    run.seen.add(e.id); strikePlayer(e.dmg, ...away(e.x, e.z), e.knock);
  }
  const nextEvent = () => run.tag + (++run.eseq);
  const inCircle = (w, pad = .3) => Math.hypot(me.x - w.x, me.z - w.z) < w.r + pad;
  const inLane = w => { const dx = me.x - w.x, dz = me.z - w.z, u = dx * Math.sin(w.dir) + dz * Math.cos(w.dir), v = dx * Math.cos(w.dir) - dz * Math.sin(w.dir); return u > -.3 && u < w.len && Math.abs(v) < w.width / 2 + .35; };
  function strikePlayer(dmg, dx, dz, knock = 7) {
    const scaled = Math.max(1, Math.round(dmg * (1 + (run.floor - 1) * .09) * Math.pow(.82, has('armor')) * Math.pow(.92, stat('vit'))));
    hurt('mob', 'm' + (++run.seq), { damage: scaled, knock }, 0, dx, dz);
  }
  const away = (x, z) => { const d = Math.hypot(me.x - x, me.z - z) || 1; return [(me.x - x) / d, (me.z - z) / d]; };
  function bolt(x, y, z, dir, speed, color, dmg, size = .26, life = 2.6, id = null, age = 0) {
    const e = { id: id ?? nextEvent(), x, y, z, dir, speed, color, dmg, size, life, born: run.time };
    if (!id) run.shotsSent.push(e);
    x += Math.sin(dir) * speed * age; z += Math.cos(dir) * speed * age; life -= age;
    const mesh = blocks([[color, size, size, size * 1.6, 0, 0, 0, 1], ['#ffffff', size * .5, size * .5, size * 2, 0, 0, 0, 1]]);
    mesh.position.set(x, y, z); mesh.rotation.y = dir; scene.add(mesh);
    run.bolts.push({ mesh, x, y, z, dx: Math.sin(dir), dz: Math.cos(dir), speed, color, dmg, size, life });
  }
  function stepBolts(dt) {
    for (let k = run.bolts.length - 1; k >= 0; k--) {
      const b = run.bolts[k]; if (!b) continue; b.life -= dt; const was = api.heightAt(b.x, b.z); b.x += b.dx * b.speed * dt; b.z += b.dz * b.speed * dt; b.y += api.heightAt(b.x, b.z) - was;
      b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.z += dt * 9;
      if (Math.random() < dt * 30) emit(b.x, b.y, b.z, b.color, { n: 1, speed: .4, up: .3, g: 0, life: .3, size: b.size * .4 });
      let gone = b.life <= 0 || api.solid(api.toCell(b.x), api.toCell(b.z));
      if (!gone && Math.hypot(b.x - me.x, b.z - me.z) < .45 + b.size / 2 && Math.abs(b.y - me.y - .7) < 1.1 && me.dodgeT <= 0) { strikePlayer(b.dmg, b.dx, b.dz, 5); gone = true; }
      if (gone && run.bolts[k] === b) { emit(b.x, b.y, b.z, b.color, { n: 8, speed: 3 }); scene.remove(b.mesh); run.bolts.splice(k, 1); }
    }
  }

  /* ---------- monsters: thinking and moving ---------- */
  function walk(m, tx, tz, speed, dt, fly) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    if (d < .05) return false;
    const step = Math.min(d, speed * dt), nx = m.x + dx / d * step, nz = m.z + dz / d * step;
    const ok = (x, z) => !api.solid(api.toCell(x), api.toCell(z)) && (fly || api.hazardAt(x, z) !== 1);
    let moved = false;
    if (ok(nx + Math.sign(dx) * .3, m.z)) { m.x = nx; moved = true; }
    if (ok(m.x, nz + Math.sign(dz) * .3)) { m.z = nz; moved = true; }
    m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 10);
    return moved;
  }
  function stepMob(m, dt, t) {
    m.born = Math.min(1, m.born + dt * 2.4);
    const tg = m.target; tg.flashT -= dt;
    if (m.dead) {                                                   // fall apart
      m.dead += dt;
      m.rig.root.rotation.z = Math.min(1.5, m.dead * 6); m.rig.root.position.y = m.y + Math.sin(Math.min(1, m.dead * 3) * Math.PI) * .8;
      m.rig.root.position.x = m.x + tg.hurtX * m.dead * 2; m.rig.root.position.z = m.z + tg.hurtZ * m.dead * 2;
      m.rig.root.scale.setScalar(m.scale * Math.max(.01, 1 - Math.max(0, m.dead - .25) * 3));
      return m.dead < .6;
    }
    const prey = nearestPlayer(m.x, m.z), dx = prey.x - m.x, dz = prey.z - m.z, d = Math.hypot(dx, dz), seen = prey.alive;
    if (m.d.still) {                                                // nests and cages just sit there
      m.kx = m.kz = m.wind = 0; m.y = api.heightAt(m.x, m.z);
      if (m.d.hatch && seen && d < 15 && (m.rest -= dt) <= 0) {
        m.rest = 5.5; m.brood = (m.brood ?? []).filter(o => !o.dead);
        const a = rand(0, 6.28), i = api.toCell(m.x + Math.sin(a) * 2), j = api.toCell(m.z + Math.cos(a) * 2);
        if (m.brood.length < 2 && run.mobs.filter(o => !o.dead).length < 24 && !api.solid(i, j)) { const o = spawnMob(pick(['slime', 'spider', 'bat']), i, j, false); o.area = m.area; o.awake = true; o.born = 0; m.brood.push(o); m.pulse = 1; emit(m.x, m.y + 1.2, m.z, [m.color, '#fff'], { n: 24, speed: 4 }); tone(200, 90, .4, 'sawtooth', .1); }
      }
      m.pulse = Math.max(0, (m.pulse ?? 0) - dt * 2); m.wind = 0;
      animateMob(m, dt, t); return true;
    }
    if (!m.awake && d < 13 && seen) { m.awake = true; for (const o of run.mobs) if (!o.awake && Math.hypot(o.x - m.x, o.z - m.z) < 7) o.awake = true; emit(m.x, m.y + m.target.height, m.z, '#ffd23d', { n: 5, speed: 1, up: 2 }); }
    m.stun -= dt; m.strike = Math.max(0, m.strike - dt * 3.6); let moving = false;
    m.dodgeCd = (m.dodgeCd ?? 0) - dt; m.back = (m.back ?? 0) - dt; m.slot ??= (m.id * 2.39996) % 6.283;
    // nimble monsters hop aside when you start a swing at them
    if (m.awake && m.stun <= 0 && m.wind <= 0 && m.dodgeCd <= 0 && prey.peer === api.myPeer() && me.attackT >= 0 && me.attackT < .1 && d < 3.4 && ['skeleton', 'bat', 'spider', 'knight'].includes(m.type) && Math.random() < (m.elite ? .6 : .3)) {
      const side = Math.random() < .5 ? 1 : -1; m.kx += -dz / (d || 1) * 13 * side; m.kz += dx / (d || 1) * 13 * side; m.dodgeCd = 2.4; m.hop = .28; fx.sparks(m.x, m.y + .4, m.z, '#ffffff', 8, 5, 1, .25);
    }
    const D = m.d, speed = D.speed * (m.elite ? 1.1 : 1) * (1 + (run.floor - 1) * .02);
    if (m.awake && m.stun <= 0 && seen) {
      if (m.leap > 0) {                                             // spider pounce
        m.leap -= dt; const nx = m.x + m.lx * dt, nz = m.z + m.lz * dt;
        if (!api.solid(api.toCell(nx), api.toCell(nz))) { m.x = nx; m.z = nz; }
        if (m.leap <= 0) { blast({ x: m.x, z: m.z, r: 1, dmg: D.dmg, knock: 9 }); fx.shock(m.x, m.y + .3, m.z, m.color, 1.6, .25); m.back = .5; }
      } else if (m.charging > 0) {                                  // boar rush
        m.charging -= dt;
        const nx = m.x + Math.sin(m.face) * 11 * dt, nz = m.z + Math.cos(m.face) * 11 * dt;
        if (api.solid(api.toCell(nx + Math.sin(m.face) * .5), api.toCell(nz + Math.cos(m.face) * .5))) { m.charging = 0; m.stun = 1.4; shake(.2); emit(nx, m.y + .5, nz, '#c8b8a0', { n: 16, speed: 4 }); }
        else { m.x = nx; m.z = nz; emit(m.x, m.y + .1, m.z, '#c8b8a0', { n: 1, speed: 1 }); }
        blast({ id: m.chargeId, x: m.x, z: m.z, r: .75, dmg: D.dmg, knock: 16 });
      } else if (m.wind > 0) {
        m.wind += dt / D.wind;
        if (!D.charge) m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 5);
        if (m.wind >= 1) {
          m.wind = 0; m.strike = 1; m.rest = D.rest * rand(.8, 1.2);
          if (D.charge) { m.charging = .75; m.chargeId = nextEvent(); tone(130, 60, .4, 'sawtooth', .12); }
          else if (D.leaper) { const reach = Math.min(d, 5.5); m.leap = .45; m.lx = dx / (d || 1) * reach / .45; m.lz = dz / (d || 1) * reach / .45; tone(500, 900, .15, 'square', .06); }
          else if (D.bomb) { m.hp = 0; killMob(m, ''); }
          else if (D.summons) {
            if (run.mobs.filter(o => !o.dead).length < 24) for (const side of [-1, 1]) { const x = m.x + side * 1.6, z = m.z + .8; if (api.solid(api.toCell(x), api.toCell(z))) continue; const o = spawnMob('skeleton', api.toCell(x), api.toCell(z), false); o.awake = true; o.born = 0; fx.pillar(o.x, o.y, o.z, '#5cff9a', .7, 5, .6); }
            tone(90, 500, .8, 'sawtooth', .12);
          }
          else if (D.slam) {
            const sx = m.x + Math.sin(m.face) * 1.8, sz = m.z + Math.cos(m.face) * 1.8;
            blast({ x: sx, z: sz, r: 2.6, dmg: D.dmg, knock: 16 }); boom(sx, api.heightAt(sx, sz), sz); ring(sx, m.y, sz, '#ffd23d', 5, .5); shake(.45); tone(80, 30, .4, 'sawtooth', .2);
            if (m.hp < m.max * .5) for (let k = 0; k < 10; k++) bolt(sx, m.y + .5, sz, k / 10 * 6.283, 5.5, m.color, 10, .3);
          }
          else if (D.ranged) {
            const dir = Math.atan2(dx, dz);
            for (const off of m.elite ? [-.22, 0, .22] : [0]) bolt(m.x + Math.sin(dir) * .5, m.y + .9, m.z + Math.cos(dir) * .5, dir + off, D.blink ? 6.5 : 9.5, D.ranged, D.dmg, D.blink ? .36 : .18);
            tone(700, 300, .15, 'triangle', .07);
          } else {
            blast({ x: m.x, z: m.z, r: D.reach * m.scale + .1, dir: Math.atan2(dx, dz), arc: 1.3, dmg: D.dmg, knock: m.elite ? 10 : 6 });
            fx.slash(m.x, m.y + .8, m.z, m.face, m.elite ? '#ffb02e' : '#ff8a96', D.reach * m.scale + .25, { arc: 2.6, flip: m.id % 2 ? 1 : -1 });
            m.lunge = .14; m.back = m.type === 'bat' || Math.random() < .4 ? .55 : 0;
            emit(m.x + Math.sin(m.face) * D.reach * .7, m.y + .7, m.z + Math.cos(m.face) * D.reach * .7, '#ffffff', { n: 6, speed: 2, life: .25 });
          }
        }
      } else {
        m.rest -= dt; m.think -= dt;
        const clear = d < 11 && api.inSight(m.x, m.z, prey.x, prey.z);
        const turns = run.mobs.filter(o => o !== m && !o.dead && (o.wind > 0 || o.charging > 0 || o.leap > 0)).length < 2 + Math.floor(run.floor / 3);
        if (m.lunge > 0) { m.lunge -= dt; walk(m, m.x + Math.sin(m.face), m.z + Math.cos(m.face), 9, dt, true); }
        else if (m.back > 0 && !D.ranged) moving = walk(m, m.x - dx, m.z - dz, speed * .9, dt, m.type === 'bat');
        else if (turns && m.rest <= 0 && d < D.reach * (D.charge || D.ranged || D.leaper || D.bomb ? 1 : m.scale) && clear && (!D.charge || d > 2)) {
          m.wind = .001; m.face = Math.atan2(dx, dz);
          if (D.charge) warn({ x: m.x, z: m.z, dir: m.face, len: 8, width: 1.2, time: D.wind });
          if (D.slam) warn({ x: m.x + Math.sin(m.face) * 1.8, z: m.z + Math.cos(m.face) * 1.8, r: 2.7, time: D.wind });
          if (D.leaper) warn({ x: prey.x, z: prey.z, r: 1, time: D.wind + .45 });
          if (D.bomb) warn({ x: m.x, z: m.z, r: 2.4, time: D.wind, color: '#ffb02e', fx: 'boom', dmg: D.dmg, knock: 14 });
          if (D.blink && d < 4) { emit(m.x, m.y + .8, m.z, '#ff5ef0', { n: 20, speed: 3 }); for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, x = prey.x + Math.sin(a) * 7, z = prey.z + Math.cos(a) * 7; if (!api.solid(api.toCell(x), api.toCell(z)) && api.hazardAt(x, z) !== 1) { m.x = x; m.z = z; break; } } emit(m.x, m.y + .8, m.z, '#ff5ef0', { n: 20, speed: 3 }); }
        } else if (!(D.ranged && d < 6 && clear)) {
          if (D.ranged && d < 3) moving = walk(m, m.x - dx, m.z - dz, speed, dt, false);
          else if (!D.ranged && !D.charge && !D.leaper && !D.bomb && d < 6 && d > 1 && clear) {   // surround rather than queue up
            const wait = !turns || m.rest > .25, ring2 = wait ? D.reach + 1.3 : D.reach * .55, a = m.slot + (wait ? t * .7 * (m.id % 2 ? 1 : -1) : 0);
            moving = walk(m, prey.x + Math.sin(a) * ring2, prey.z + Math.cos(a) * ring2, speed * (wait ? .7 : 1.1), dt, m.type === 'bat'); m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 8);
          } else if (D.weave && clear && d > 2 && d < 8) {
            const zig = Math.sin(t * 5 + m.id) * .9; moving = walk(m, m.x + dx / d - dz / d * zig, m.z + dz / d + dx / d * zig, speed, dt, false);
          } else if (d > (D.charge ? 2 : D.reach * .75)) {
            if (m.think <= 0) { m.think = .5 + Math.random() * .3; m.path = clear ? [] : api.route(m, prey).slice(0, 8); }
            const c = m.path[0];
            if (c) { const px = api.toWorld(c[0]), pz = api.toWorld(c[1]); moving = walk(m, px, pz, speed, dt, m.type === 'bat'); if (Math.hypot(px - m.x, pz - m.z) < .4) m.path.shift(); }
            else moving = walk(m, prey.x, prey.z, speed, dt, m.type === 'bat');
          }
        } else { moving = walk(m, m.x - dz / (d || 1) * (m.id % 2 ? 1 : -1), m.z + dx / (d || 1) * (m.id % 2 ? 1 : -1), speed * .55, dt, false); m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 12); }   // archers strafe
      }
    }
    for (const o of run.mobs) if (o !== m && !o.dead) { const ex = m.x - o.x, ez = m.z - o.z, q = Math.hypot(ex, ez), min = m.target.r + o.target.r + .3; if (q > .001 && q < min) walk(m, m.x + ex, m.z + ez, (min - q) * 4, dt, false); }
    if (Math.hypot(m.kx, m.kz) > .05) { const nx = m.x + m.kx * dt, nz = m.z + m.kz * dt; if (!api.solid(api.toCell(nx), api.toCell(m.z))) m.x = nx; if (!api.solid(api.toCell(m.x), api.toCell(nz))) m.z = nz; const f = Math.exp(-9 * dt); m.kx *= f; m.kz *= f; }
    m.y = api.heightAt(m.x, m.z);
    m.moving += ((moving ? 1 : 0) - m.moving) * Math.min(1, dt * 10); m.gait += dt * speed * 1.6 * m.moving + (m.charging > 0 ? dt * 6 : 0);
    animateMob(m, dt, t);
    return true;
  }
  function animateMob(m, dt, t) {
    const tg = m.target;
    Object.assign(tg, { x: m.x, y: m.y, z: m.z });
    m.rig.root.position.set(m.x, m.y - (1 - m.born) * 1.2, m.z); m.rig.root.rotation.order = 'YXZ'; m.rig.root.rotation.y = m.face;
    const flinch = Math.max(0, tg.flashT) * 2.2, wind = ease(clamp(m.wind, 0, 1)), k = m.strike;
    m.hop = Math.max(0, (m.hop ?? 0) - dt);
    const breathe = Math.sin(t * 3.4 + m.id) * .025, pop = m.born < 1 ? outBack(m.born) : 1;
    const squash = wind * .16 - (k > .6 ? (k - .6) * .5 : 0) + flinch;
    m.rig.root.scale.set(m.scale * pop * (1 + squash * .8), m.scale * pop * (1 - squash + breathe) * (m.stun > 0 ? .92 : 1), m.scale * pop * (1 + squash * .8));
    m.rig.root.rotation.x = -wind * .28 + (k > 0 ? Math.sin(k * Math.PI) * .42 : 0) + m.moving * .09 - flinch * .9;
    m.rig.root.rotation.z = flinch * 1.4 * (m.id % 2 ? 1 : -1) + (m.stun > .3 ? Math.sin(t * 18) * .08 : 0);
    m.rig.root.position.y += Math.sin(m.hop / .28 * Math.PI) * .8 + (k > 0 ? Math.sin(k * Math.PI) * .22 : 0);
    m.rig.flash(tg.flashT > .05);
    if (m.d.still) { m.rig.root.rotation.set(flinch * .4, m.face, flinch * .6 * (m.id % 2 ? 1 : -1)); }
    if (m.charging > 0 && Math.random() < dt * 30) fx.sparks(m.x, m.y + .2, m.z, '#c8b8a0', 2, 3, 2, .3);
    m.rig.pose(m, t);
    if (m.stun > 0 && Math.random() < dt * 12) emit(m.x, m.y + tg.height, m.z, ['#cdefff', '#fff'], { n: 1, speed: .8, up: .6 });
    if (m.elite && Math.random() < dt * 9) emit(m.x + rand(-.5, .5), m.y + .2, m.z + rand(-.5, .5), ['#ffd23d', '#ff8c32'], { n: 1, speed: .2, up: 1.6, g: -1.5, life: .7 });
  }

  /* ---------- taking damage from the player ---------- */
  function damageNumber(x, y, z, n, crit) { floatText(x, y, z, (crit ? '★' : '') + n, crit ? '#ff8c32' : '#ffd23d'); }
  const stunFor = w => w?.freeze ?? (w?.bubble ? 2.5 : w?.flat ? 1.2 : 0);
  function hitMob(o, wid, damage, knock, dx, dz, w) {
    const boss = o.boss, m = boss ? run.boss : o.mob;
    if (!m || m.dead || (boss && (m.intro > 0 || m.invuln > 0))) return;
    const crit = Math.random() < .18 * has('crit') + .04 * stat('arc');
    const plus = me.slots[me.cur]?.plus ?? 0;
    const dmg = Math.max(1, Math.round(damage * power(plus) * (crit ? 3 : 1)));
    o.flashT = .12; o.hurtX = dx; o.hurtZ = dz;
    damageNumber(o.x + rand(-.3, .3), o.y + (o.height ?? 1.6), o.z, dmg, crit);
    emit(o.x, o.y + (boss ? 1.6 : .7), o.z, ['#fff', '#ffd23d', m.color], { n: boss ? 14 : 9, speed: 4, life: .35 });
    deal(boss ? 0 : m.id, dmg, dx, dz, knock, stunFor(w));
    if (has('chain') && Math.random() < .25 * has('chain')) {
      const other = targets().find(q => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < 4.5);
      if (other) { for (let k = 0; k <= 6; k++) emit(o.x + (other.x - o.x) * k / 6 + rand(-.2, .2), o.y + .9 + rand(-.2, .2), o.z + (other.z - o.z) * k / 6, ['#7ef9ff', '#fff36b'], { n: 2, speed: .3, up: 0, g: 0, life: .2 }); const share = Math.round(dmg * .4); damageNumber(other.x, other.y + 1.4, other.z, share); deal(other.boss ? 0 : other.mob.id, share, 0, 0, 0, 0); tone(1500, 100, .15, 'sawtooth', .08); }
    }
  }
  function deal(id, dmg, dx, dz, knock, stun) {      // id 0 is the boss
    if (run.host) return applyHit(id, dmg, dx, dz, knock, stun, api.myPeer());
    run.hits.push({ n: ++run.hseq, id, dmg, dx: Math.round(dx * 100) / 100, dz: Math.round(dz * 100) / 100, knock, stun, born: run.time });
    if (run.hits.length > 16) run.hits.shift();
  }
  function applyHit(id, dmg, dx, dz, knock, stun, by) {
    if (!id) {
      const b = run.boss;
      if (!b || b.dead || b.intro > 0 || b.invuln > 0) return;
      b.hp -= dmg; b.target.flashT = .12;
      if (b.hp <= 0) killBoss();
      return;
    }
    const m = run.mobs.find(m => m.id === id);
    if (!m || m.dead) return;
    if (m.d.guard && m.stun <= 0 && m.wind <= 0 && dx * Math.sin(m.face) + dz * Math.cos(m.face) < -.35) {   // shield up
      dmg = Math.max(1, Math.round(dmg * .3)); knock *= .2; fx.sparks(m.x + Math.sin(m.face) * .5, m.y + 1, m.z + Math.cos(m.face) * .5, ['#fff', '#ffd23d'], 18, 10, 3); floatText(m.x, m.y + 2, m.z, 'BLOCK', '#c8ccd8'); tone(1800, 900, .08, 'square', .1);
    }
    m.hp -= dmg; m.target.flashT = .12; m.target.hurtX = dx; m.target.hurtZ = dz; m.awake = true;
    const push = Math.sign(knock) * Math.abs(knock) * (m.d.still || m.type === 'brute' ? .08 : m.elite ? .35 : .7);
    m.kx += dx * push; m.kz += dz * push;
    if (m.d.still) { fx.sparks(m.x, m.y + 1, m.z, [m.color, '#fff'], 10, 6, 3); }
    else if (stun) m.stun = m.type === 'brute' ? stun * .35 : stun; else if (!m.elite && m.type !== 'brute' && m.wind < .6) { m.wind = 0; m.stun = .16; }
    if (m.hp <= 0) killMob(m, by);
  }
  function gainXp(n) {
    run.xp += n;
    while (run.xp >= run.level * 40) {
      run.xp -= run.level * 40; run.level++; me.hp = 100; run.points++; showPoints();
      ring(me.x, me.y, me.z, '#ffd23d', 4, .7); emit(me.x, me.y + .5, me.z, ['#ffd23d', '#fff'], { n: 50, up: 7, g: 2 }); api.callout('LEVEL ' + run.level); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .12, 'square', .08, i * .08));
    }
  }
  function killMob(m, by) {                 // host only
    run.killed.push({ id: m.id, by, born: run.time });
    killFx(m, by);
    if (m.type === 'slime' && m.scale >= 1 && Math.random() < (m.elite ? 1 : .45)) for (const side of [-1, 1]) {
      const x = m.x + side * .7; if (api.solid(api.toCell(x), api.toCell(m.z))) continue;
      const o = spawnMob('slime', api.toCell(x), api.toCell(m.z), false); o.x = x; o.z = m.z; o.scale = .65; o.max = o.hp = Math.round(o.max * .45); o.awake = true; o.kx = side * 9; o.rest = .9; o.target.r = o.d.r * .65;
    }
    if (m.type === 'cage') { api.drop(m.x, m.z, [43, 43, 43, Math.random() < .5 ? 40 : 43]); }
    if (m.type === 'brute') api.drop(m.x, m.z, [api.lootWeapon(run.floor + 4), 40, 44, 43, 43, 43, 43]);
    const booms = api.boomsOf(by);
    if (booms) { ring(m.x, m.y, m.z, '#ff8c32', 2.6); emit(m.x, m.y + .5, m.z, ['#ff8c32', '#ffd23d'], { n: 24, speed: 7 }); for (const q of run.mobs) if (!q.dead && Math.hypot(q.x - m.x, q.z - m.z) < 2.6) applyHit(q.id, Math.round(14 * booms * (1 + run.floor * .1)), 0, 0, 0, 0, by); }
    const drop = Math.random();
    if (m.elite) api.drop(m.x, m.z, [!run.forever || Math.random() < .25 ? api.lootWeapon(run.floor + 2) : 43, 40, 43, 43]);
    else if (drop < .1) api.drop(m.x, m.z, [40]);
    else if (drop < (run.forever ? .115 : .17)) api.drop(m.x, m.z, [api.lootWeapon(run.floor)]);
    else if (drop < .55) api.drop(m.x, m.z, [43]);
  }
  function killFx(m, by) {                  // what everyone sees, and shared experience
    m.dead = .001; m.bar.remove(); run.kills++;
    fx.shatter(m.rig.root, m.target.hurtX, m.target.hurtZ, m.elite ? 1.4 : 1); m.rig.root.visible = false; fx.shock(m.x, m.y + .8, m.z, m.color, m.elite ? 2.6 : 1.5, .28); fx.sparks(m.x, m.y + .8, m.z, [m.color, '#fff'], 24, 12, 6); fx.scorch(m.x, m.y, m.z, .8 * m.scale, m.color, 1.6);
    if (by === api.myPeer() && !m.d.still && m.type !== 'brute') raiseShadow(m);
    if (m.type === 'cage') { floatText(m.x, m.y + 2.2, m.z, 'Thank you!', '#8affea'); run.freed.push({ x: m.x, y: m.y, z: m.z, t: 0, rig: villager(m.x, m.y, m.z) }); }
    emit(m.x, m.y + .7, m.z, [m.color, '#fff', '#ffc83d'], { n: 26, speed: 5, up: 4, life: .8 }); ring(m.x, m.y, m.z, m.color, 1.8, .3); tone(320, 60, .22, 'square', .1);
    gainXp(m.d.xp * (m.elite ? 3 : 1));
    if (by !== api.myPeer()) return;
    hitStop(m.elite ? .12 : .035);
    run.combo = run.comboT > 0 ? run.combo + 1 : 1; run.comboT = 3;
    if (has('vamp')) { me.hp = Math.min(100, me.hp + 4 * has('vamp')); emit(me.x, me.y + 1, me.z, '#ff5d5d', { n: 6, up: 3, g: -1 }); }
    if (run.combo === 3 || run.combo === 5 || run.combo === 8) api.callout(run.combo === 3 ? 'TRIPLE!' : run.combo === 5 ? 'MASSACRE!' : 'GOBLIN GOD!');
  }

  /* ---------- bosses ---------- */
  const big = (parent, list, x, y, z) => part(parent, list, x, y, z);
  const BOSSES = {
    slimeking: {
      name: 'King Gloop', title: 'Ruler of the Ooze', color: '#4ade6a', hp: 620, radius: 1.3, speed: 1.6, height: 3.6, moves: ['leap', 'ringshot', 'summon', 'leap'],
      make() {
        const root = new THREE.Group(), body = group(root), crown = group(body, 0, 2.5), lids = group(body, 0, 1.55, 1.3), bits = [];
        big(body, [['#3fbf5c', 2.8, 1.5, 2.8, 0, .75, 0], ['#4ade6a', 2.4, .6, 2.4, 0, 1.8, 0], ['#6cf28a', 1.7, .4, 1.7, 0, 2.25, 0], ['#e8fff0', .5, .25, .06, -.6, 2.0, 1.22, 1]]);
        big(lids, [['#fff', .55, .55, .12, -.55, 0, .06, 1], ['#fff', .55, .55, .12, .55, 0, .06, 1], ['#111', .24, .3, .08, -.5, -.05, .14], ['#111', .24, .3, .08, .5, -.05, .14]]);
        big(body, [['#14522a', 1.3, .2, .08, 0, .85, 1.42], ['#fff', .2, .22, .1, -.4, .93, 1.44], ['#fff', .2, .22, .1, .4, .93, 1.44]]);
        big(crown, [['#ffd23d', 1.2, .3, 1.2, 0, 0, 0, 1], ['#ffd23d', .24, .55, .24, -.48, .38, .48, 1], ['#ffd23d', .24, .55, .24, .48, .38, .48, 1], ['#ffd23d', .24, .55, .24, -.48, .38, -.48, 1], ['#ffd23d', .24, .55, .24, .48, .38, -.48, 1], ['#ff2a6d', .26, .26, .08, 0, .02, .62, 1]]);
        for (let k = 0; k < 6; k++) bits.push(big(root, [['#6cf28a', .34, .34, .34, 0, 0, 0, 1]]));
        return { root, pose(b, t) {
          const breath = Math.sin(t * 3.2) * .05, sq = b.squash + breath;
          body.scale.set(1 + sq * .8, 1 - sq, 1 + sq * .8); body.rotation.z = Math.sin(t * 2.1) * .04;
          crown.position.y = 2.6 + Math.sin(t * 4) * .1 + Math.max(0, -b.squash) * 1.2; crown.rotation.y = t * .8; crown.rotation.z = Math.sin(t * 3) * .12 + b.squash * .5;
          lids.scale.y = Math.sin(t * 1.3) > .96 ? .1 : b.rage ? .6 : 1;
          bits.forEach((q, k) => { const a = t * 1.4 + k * 1.05; q.position.set(Math.sin(a) * (2 + breath * 6), .4 + Math.abs(Math.sin(t * 3 + k)) * 1.1, Math.cos(a) * 2); q.rotation.set(t * 3, t * 2 + k, 0); q.scale.setScalar(b.rage ? 1.4 : 1); });
        } };
      }
    },
    colossus: {
      name: 'The Bone Colossus', title: 'Warden of the Deep', color: '#d8d0b8', hp: 900, radius: 1.1, speed: 2, height: 4.4, moves: ['slam', 'sweep', 'ringshot', 'charge', 'slam'],
      make() {
        const bone = '#ded6bd', dark = '#8d8570';
        const root = new THREE.Group(), hips = group(root, 0, 1.5), chest = group(hips, 0, .3), head = group(chest, 0, 1.9), jaw = group(head, 0, -.2), legs = [-.55, .55].map(x => group(hips, x)), arms = [-1.15, 1.15].map(x => group(chest, x, 1.35)), elbows = arms.map(a => group(a, 0, -.85));
        const heart = big(chest, [['#ff3b4f', .42, .42, .42, 0, 0, 0, 1]], 0, .8, .1);
        for (const l of legs) big(l, [[bone, .34, .8, .34, 0, -.4, 0], [dark, .42, .26, .42, 0, -.8, 0], [bone, .28, .7, .28, 0, -1.1, 0], [bone, .5, .22, .72, 0, -1.4, .12]]);
        big(hips, [[dark, 1.3, .36, .7, 0, 0, 0], ['#7a1f2e', 1.1, .6, .5, 0, -.3, 0]]);
        big(chest, [[dark, .26, 1.5, .26, 0, .75, -.3], [bone, 1.7, .18, .8, 0, 1.35, 0], [bone, 1.55, .16, .76, 0, 1.0, 0], [bone, 1.3, .16, .7, 0, .66, 0], [bone, 1.0, .16, .6, 0, .32, 0], [bone, .7, .55, .7, -1.05, 1.55, 0], [bone, .7, .55, .7, 1.05, 1.55, 0], ['#8d8a99', .16, .5, .16, -1.25, 2.0, 0], ['#8d8a99', .16, .5, .16, 1.25, 2.0, 0]]);
        big(head, [[bone, 1.05, .85, .95, 0, .25, 0], ['#15101f', .28, .26, .05, -.26, .28, .49], ['#15101f', .28, .26, .05, .26, .28, .49], [dark, .2, .5, .2, -.6, .75, 0], [dark, .2, .5, .2, .6, .75, 0], [bone, .2, .3, .2, -.7, 1.05, 0], [bone, .2, .3, .2, .7, 1.05, 0]]);
        eyes(head, .28, .52, .26, '#ff3b4f', .14); big(jaw, [[bone, .8, .24, .7, 0, -.1, .1], ['#fff', .1, .14, .08, -.25, .06, .42], ['#fff', .1, .14, .08, 0, .06, .42], ['#fff', .1, .14, .08, .25, .06, .42]]);
        arms.forEach((a, k) => { big(a, [[bone, .34, .85, .34, 0, -.42, 0], [dark, .42, .3, .42, 0, -.85, 0]]); big(elbows[k], [[bone, .3, .8, .3, 0, -.4, 0], [bone, .48, .4, .48, 0, -.95, 0]]); });
        const club = group(elbows[1], 0, -.95);
        big(club, [['#5a3a1c', .24, .24, 1.6, 0, 0, .7], ['#8d8a99', .85, .85, .9, 0, 0, 1.7], ['#c8c4d0', .22, 1.25, .22, 0, 0, 1.7], ['#c8c4d0', 1.25, .22, .22, 0, 0, 1.7]]);
        return { root, pose(b, t) {
          const s = Math.sin(b.gait * 1.5) * .55 * b.moving, w = ease(b.wind), k = b.strike;
          legs[0].rotation.x = s; legs[1].rotation.x = -s; hips.position.y = 1.5 + Math.abs(Math.cos(b.gait * 1.5)) * .18 * b.moving + Math.sin(t * 2) * .05;
          let a0 = -s * .7 - .1, a1 = s * .7 - .3, e0 = -.35, e1 = -.6, bend = .12, twist = Math.sin(b.gait * 1.5) * .12 * b.moving;
          if (b.move === 'slam') { a0 = a1 = -2.9 * w; e0 = e1 = -.3 - w * .5; bend = -.4 * w; if (k > 0) { const p = outBack(Math.min(1, (1 - k) * 3)); a0 = a1 = -2.9 + p * 2.4; bend = -.4 + p * 1.15; hips.position.y -= p * .35; } }
          else if (b.move === 'sweep') { a1 = -1.5 * w; e1 = -.1; twist = -1.5 * w; if (k > 0) { const p = ease(Math.min(1, (1 - k) * 2.4)); a1 = -1.5; twist = -1.5 + p * 3.1; bend = .3; } }
          else if (b.move === 'charge') { bend = .7 * Math.max(w, b.charging > 0 ? 1 : 0); a0 = a1 = .6 * w; }
          else if (b.move === 'ringshot' || b.move === 'summon') { a0 = a1 = -1.2 * w; e0 = e1 = -1.4 * w; bend = -.35 * w + k * .6; }
          arms[0].rotation.set(a0, 0, -.18 - (b.move === 'ringshot' ? w * .9 : 0)); arms[1].rotation.set(a1, 0, .18 + (b.move === 'ringshot' ? w * .9 : 0)); elbows[0].rotation.x = e0; elbows[1].rotation.x = e1;
          chest.rotation.set(bend, twist, 0); head.rotation.set(-bend * .6 + Math.sin(t * 1.7) * .08, -twist * .7 + Math.sin(t * .9) * .15, 0);
          jaw.rotation.x = .12 + (b.wind > 0 || b.invuln > 0 ? .55 + Math.sin(t * 30) * .08 : Math.abs(Math.sin(t * 2)) * .08);
          heart.scale.setScalar(1 + Math.abs(Math.sin(t * (b.rage ? 11 : 4))) * .5); heart.rotation.y = t * 3;
        } };
      }
    },
    wyrm: {
      name: 'Skaldrith the Frost Wyrm', title: 'The Endless Winter', color: '#7ad8ff', hp: 1500, radius: 1.1, speed: 3.6, height: 3.6, final: true, moves: ['breath', 'meteors', 'charge', 'ringshot', 'breath', 'spiral'],
      make() {
        const root = new THREE.Group(), head = group(root, 0, 2), jaw = group(head, 0, -.3, .2), wings = [-1, 1].map(side => { const w = group(root), tip = group(w, side * 2, 0, 0); big(w, [['#2f6fb6', 2, .12, .25, side, 0, .3], ['#8fe4ff', 1.9, .05, 1.3, side, -.02, -.4, 1]]); big(tip, [['#2f6fb6', 1.8, .1, .18, side * .9, 0, .3], ['#bff2ff', 1.6, .04, .95, side * .8, -.02, -.2, 1], ['#ffffff', .2, .2, .2, side * 1.8, 0, .3]]); return { w, tip, side }; });
        big(head, [['#3f8fd6', 1.2, .85, 1.3, 0, 0, 0], ['#6cc4f0', .85, .45, .8, 0, -.1, .95], ['#e8fbff', .18, .7, .18, -.45, .65, -.35], ['#e8fbff', .18, .7, .18, .45, .65, -.35], ['#e8fbff', .16, .35, .3, -.55, 1.0, -.65, 1], ['#e8fbff', .16, .35, .3, .55, 1.0, -.65, 1], ['#fff', .1, .22, .1, -.3, -.42, 1.25], ['#fff', .1, .22, .1, .3, -.42, 1.25], ['#bff2ff', .3, .3, .2, 0, .5, .2, 1]]);
        eyes(head, .2, .68, .42, '#ffffff', .2); big(jaw, [['#2f6fb6', .8, .22, 1.3, 0, -.15, .55], ['#fff', .1, .18, .1, -.28, .02, 1.1], ['#fff', .1, .18, .1, .28, .02, 1.1]]);
        const segs = Array.from({ length: 14 }, (_, k) => { const s = 1 - k / 19; return big(root, [[k % 2 ? '#3f8fd6' : '#4aa6e6', .95 * s, .8 * s, .9 * s, 0, 0, 0], ['#d8f6ff', .6 * s, .2 * s, .7 * s, 0, -.42 * s, 0], ['#e8fbff', .14, .45 * s, .3 * s, 0, .55 * s, 0, 1]]); });
        const trail = [];
        return { root, world: true, pose(b, t) {
          const lift = b.move === 'breath' ? b.wind * .9 : b.move === 'charge' && b.charging > 0 ? -1.1 : 0;
          const hy = b.y + 2.1 + Math.sin(t * 2) * .35 + lift, sway = Math.sin(t * 2.6) * .45;
          const hx = b.x + Math.cos(b.face) * sway, hz = b.z - Math.sin(b.face) * sway;
          head.position.set(hx, hy, hz); head.rotation.set(b.move === 'breath' ? -b.wind * .45 + b.strike * .6 : Math.sin(t * 2) * .1, b.face, Math.sin(t * 2.6) * .12);
          jaw.rotation.x = b.breathing > 0 || b.invuln > 0 ? .75 + Math.sin(t * 40) * .06 : b.wind * .6 + .08;
          if (!trail.length || Math.hypot(trail[0].x - hx, trail[0].z - hz) > .08) { trail.unshift({ x: hx, y: hy, z: hz }); if (trail.length > 260) trail.pop(); }
          let at = 0, run_ = 0, prev = trail[0];
          segs.forEach((s, k) => {                                  // body follows the path the head took, with a travelling wave
            const want = .85 + k * .55;
            while (at < trail.length - 1 && run_ < want) { at++; run_ += Math.hypot(trail[at].x - trail[at - 1].x, trail[at].z - trail[at - 1].z); }
            const p = trail[at], short = Math.max(0, want - run_), px = p.x - Math.sin(b.face) * short, pz = p.z - Math.cos(b.face) * short;
            s.position.set(px, Math.max(b.y + .45, p.y - k * .09 + Math.sin(t * 4 - k * .65) * .32), pz);
            s.rotation.set(Math.cos(t * 4 - k * .65) * .25, Math.atan2(prev.x - px, prev.z - pz), Math.sin(t * 3 - k * .5) * .2); prev = { x: px, z: pz };
          });
          const flap = Math.sin(t * (b.rage ? 7 : 4.2));
          wings.forEach(({ w, tip, side }) => { w.position.copy(segs[2].position); w.rotation.set(0, segs[2].rotation.y, side * (flap * .65 - b.wind * .5)); tip.rotation.z = side * Math.sin(t * (b.rage ? 7 : 4.2) - 1) * .6; });
        } };
      }
    },
    titan: {
      name: 'Pyroklast', title: 'The Molten Titan', color: '#ff6a1f', hp: 1700, radius: 1.3, speed: 1.7, height: 5, final: true, moves: ['fists', 'meteors', 'slam', 'fists', 'ringshot', 'sweep'],
      make() {
        const rock = '#3a2a30', hot = '#ff6a1f';
        const root = new THREE.Group(), torso = group(root, 0, 1.6), head = group(torso, 0, 2.4), core = group(torso, 0, 1.2, .5), legs = [-.7, .7].map(x => group(root, x, 1.5)), shards = group(torso, 0, 2);
        for (const l of legs) big(l, [[rock, .8, 1.1, .8, 0, -.55, 0], [hot, .84, .12, .84, 0, -.7, 0, 1], [rock, 1, .45, 1.2, 0, -1.28, .12]]);
        big(torso, [[rock, 1.4, .8, 1, 0, .4, 0], [rock, 2.5, 1.4, 1.5, 0, 1.4, 0], [hot, 2.52, .1, 1.52, 0, 1.0, 0, 1], [hot, .14, 1.0, .1, -.6, 1.5, .76, 1], [hot, .14, .8, .1, .7, 1.3, .76, 1], [rock, .9, .7, 1, -1.5, 2.0, 0], [rock, .9, .7, 1, 1.5, 2.0, 0], ['#ffd23d', .3, .7, .3, -1.6, 2.6, 0, 1], ['#ffd23d', .3, .7, .3, 1.6, 2.6, 0, 1]]);
        big(head, [[rock, 1, .8, .9, 0, .2, 0], [hot, .75, .18, .1, 0, -.05, .46, 1], [rock, .25, .7, .25, -.45, .8, 0], [rock, .25, .7, .25, .45, .8, 0], ['#ffd23d', .18, .3, .18, -.45, 1.25, 0, 1], ['#ffd23d', .18, .3, .18, .45, 1.25, 0, 1]]); eyes(head, .28, .47, .24, '#fff36b', .18);
        big(core, [['#ffd23d', .7, .7, .5, 0, 0, 0, 1], ['#ffffff', .34, .34, .62, 0, 0, 0, 1]]);
        for (let k = 0; k < 8; k++) big(shards, [[k % 2 ? rock : hot, .34, .5, .34, Math.sin(k * .785) * 2.3, 0, Math.cos(k * .785) * 2.3, k % 2 ? 0 : 1]]);
        const fists = [-1, 1].map(side => { const f = group(root); big(f, [[rock, 1.1, 1, 1.1, 0, 0, 0], [hot, 1.14, .14, 1.14, 0, .1, 0, 1], ['#ffd23d', .2, .2, .2, 0, .55, .4, 1], [rock, .3, .6, .9, side * .62, 0, .1]]); return { f, side }; });
        return { root, fists, pose(b, t) {
          const s = Math.sin(b.gait * 1.3) * .5 * b.moving, w = ease(b.wind);
          legs[0].rotation.x = s; legs[1].rotation.x = -s; torso.position.y = 1.6 + Math.abs(Math.cos(b.gait * 1.3)) * .15 * b.moving + Math.sin(t * 1.8) * .08;
          torso.rotation.set(b.move === 'slam' ? -w * .45 + b.strike * .7 : b.invuln > 0 ? -.3 : .08, b.move === 'sweep' ? -w * 1.3 + (b.strike > 0 ? (1 - b.strike) * 3.6 : 0) : Math.sin(t * .8) * .08, 0);
          head.rotation.set(Math.sin(t * 1.4) * .1 - b.wind * .3, Math.sin(t * .7) * .2, 0);
          core.rotation.z = t * 2.5; core.scale.setScalar(1 + Math.abs(Math.sin(t * (b.rage ? 10 : 3))) * .25 + w * .4);
          shards.rotation.y = t * (b.rage ? 2.4 : .9); shards.position.y = 2 + Math.sin(t * 2.2) * .3; shards.scale.setScalar(b.invuln > 0 ? 1.6 : 1);
          fists.forEach(({ f, side }, k) => {
            let x = side * (2.3 + Math.sin(t * 1.7 + k * 3) * .15), y = 2 + Math.sin(t * 2.3 + k * 3.1) * .25, z = .4 + s * side;
            if (b.move === 'slam') { y += w * 3 - (b.strike > 0 ? 4.2 * Math.min(1, (1 - b.strike) * 4) : 0); x *= 1 - w * .45; z += w * .3 + (b.strike > 0 ? 1.4 : 0); }
            if (b.move === 'sweep') { x = side * 3; y = 1.2; z = 1; }
            if (b.move === 'fists' && b.fist?.side === side) { const q = b.fist; x = q.x; y = q.y; z = q.z; f.rotation.set(q.spin, 0, 0); } else f.rotation.set(-w * .8, Math.sin(t + k) * .2, side * .1);
            f.position.set(x, y, z);
          });
        } };
      }
    },
    voidking: {
      name: 'Mordax the Void King', title: 'Devourer of Loot', color: '#b06bff', hp: 1350, radius: 1, speed: 2.8, height: 4.6, final: true, moves: ['blink', 'spiral', 'meteors', 'blades', 'ringshot', 'summon', 'blink'],
      make() {
        const robe = '#1d1033', trim = '#b06bff';
        const root = new THREE.Group(), body = group(root, 0, 1.2), head = group(body, 0, 2.1), crown = group(head, 0, .9), halo = group(body, 0, 1.6, -.7), orbit = group(body, 0, 1.2), hands = [-1, 1].map(side => ({ h: group(body), side })), tails = [];
        big(body, [[robe, 1.3, 1.1, .9, 0, 1.1, 0], [robe, .95, .7, .7, 0, .35, 0], [trim, 1.34, .12, .94, 0, 1.55, 0, 1], [trim, .12, 1.4, .06, 0, .9, .47, 1], [robe, .6, .6, 1, -.95, 1.6, 0], [robe, .6, .6, 1, .95, 1.6, 0], ['#ff3bd4', .24, .24, .24, 0, 1.2, .52, 1]]);
        for (let k = 0; k < 7; k++) { const g = group(body, (k - 3) * .2, -.05, -.05 * (k % 2)); big(g, [[k % 2 ? robe : '#2c1850', .2, 1.2, .14, 0, -.6, 0]]); tails.push(g); }
        big(head, [['#6fe06a', .8, .65, .65, 0, .15, 0], ['#6fe06a', .5, .16, .12, -.6, .2, 0], ['#6fe06a', .5, .16, .12, .6, .2, 0], ['#15101f', .5, .12, .05, 0, -.1, .34], ['#fff', .1, .16, .06, -.16, -.06, .36], ['#fff', .1, .16, .06, .16, -.06, .36]]); eyes(head, .22, .36, .2, '#ff3bd4', .17);
        big(crown, [['#ffd23d', .9, .2, .8, 0, 0, 0, 1], ['#ffd23d', .14, .55, .14, -.36, .32, .3, 1], ['#ffd23d', .14, .75, .14, 0, .42, .3, 1], ['#ffd23d', .14, .55, .14, .36, .32, .3, 1], ['#ffd23d', .14, .55, .14, -.36, .32, -.3, 1], ['#ffd23d', .14, .55, .14, .36, .32, -.3, 1], ['#ff3bd4', .2, .2, .1, 0, .02, .42, 1]]);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; big(halo, [[k % 2 ? trim : '#ff3bd4', .16, .55, .1, 0, 0, 0, 1]], Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0).rotation.z = -a; }
        const blades = Array.from({ length: 6 }, (_, k) => big(orbit, [['#e8d8ff', .14, .07, 1.5, 0, 0, .55, 1], ['#b06bff', .2, .1, 1.3, 0, 0, .55, 1], ['#ffd23d', .5, .12, .12, 0, 0, -.22, 1], ['#3b2468', .14, .14, .45, 0, 0, -.45]]));
        for (const { h, side } of hands) big(h, [['#6fe06a', .42, .42, .42, 0, 0, 0], ['#6fe06a', .12, .12, .36, -.14 * side, -.08, .3], ['#6fe06a', .12, .12, .36, .1 * side, -.08, .3], ['#ff3bd4', .2, .2, .2, 0, .36, 0, 1]]);
        return { root, pose(b, t) {
          const w = ease(b.wind);
          body.position.y = 1.3 + Math.sin(t * 2.2) * .22 + (b.move === 'blink' ? -w * .5 : w * .5); body.rotation.x = .1 * b.moving + b.strike * .35; body.rotation.y = b.move === 'spiral' && (b.strike > 0 || b.casting > 0) ? t * 14 : 0;
          head.rotation.set(Math.sin(t * 1.3) * .1 - w * .3, Math.sin(t * .8) * .25, Math.sin(t * 1.1) * .08); crown.position.y = .92 + Math.sin(t * 3) * .1; crown.rotation.y = t * 1.6;
          halo.rotation.z = t * (b.rage ? 3 : 1.2); halo.scale.setScalar(1 + w * .5 + (b.invuln > 0 ? .8 : 0));
          tails.forEach((g, k) => { g.rotation.x = Math.sin(t * 3.4 - k * .7) * .25 + .2 * b.moving; g.rotation.z = Math.sin(t * 2.6 + k) * .14; });
          const reach = b.move === 'blades' ? 2 + w * 1 + (b.casting > 0 ? 1.6 + Math.sin(t * 6) * .6 : 0) : 1.9;
          blades.forEach((bl, k) => { const a = t * (b.move === 'blades' && b.casting > 0 ? 7 : b.rage ? 2.6 : 1.3) + k * 1.047; bl.position.set(Math.sin(a) * reach, Math.sin(t * 3 + k * 2) * .35 * (b.casting > 0 ? .1 : 1) - (b.casting > 0 ? .9 : 0), Math.cos(a) * reach); bl.rotation.set(b.casting > 0 ? 0 : -.9, a, 0); });
          for (const { h, side } of hands) h.position.set(side * (1.35 - (b.move === 'ringshot' ? w * .9 : 0)), 1 + Math.sin(t * 2.8 + side) * .15 + w * 1.1, .7 + b.strike * .8);
        } };
      }
    }
  };

  function startBoss(key) {
    const def = BOSSES[key], rig = def.make();
    const scale = run.floor >= 9 ? 1.1 : 1, hp = Math.round(def.hp * (1 + (run.floor - 3) * .16) * (1 + .7 * (party().length - 1)));
    const x = api.toWorld(20), z = api.toWorld(17);
    scene.add(rig.root);
    const b = run.boss = { key, def, rig, x, y: 0, z, face: 0, hp, max: hp, scale, color: def.color, intro: 3.4, invuln: 0, rage: false, move: null, wind: 0, strike: 0, cool: 1.5, gait: 0, moving: 0, squash: 0, charging: 0, casting: 0, breathing: 0, queue: [...def.moves], dead: 0, air: 0, fist: null };
    b.target = { boss: true, bot: true, peer: 'boss', x, y: 0, z, r: def.radius, visible: true, flashT: 0, hurtX: 0, hurtZ: 0, color: 0, state: { flags: 0 }, height: def.height };
    $('bossName').textContent = def.name; $('bossBar').hidden = false;
    api.banner(def.name, def.title, def.color); api.music('boss');
    tone(55, 40, 2.6, 'sawtooth', .22); tone(82, 60, 2.6, 'square', .1, .3);
  }

  const MOVE_TIME = { slam: 1, sweep: .85, charge: .8, ringshot: .9, meteors: .7, breath: 1, spiral: .8, summon: 1, leap: .7, fists: .5, blink: .6, blades: .9 };
  function release(b) {                                         // the attack actually happens (host)
    const prey = nearestPlayer(b.x, b.z), rage = b.rage ? 1.35 : 1, dir = Math.atan2(prey.x - b.x, prey.z - b.z), R = b.def.radius;
    switch (b.move) {
      case 'slam': {
        const fx = b.x + Math.sin(b.face) * 2.2, fz = b.z + Math.cos(b.face) * 2.2;
        blast({ x: fx, z: fz, r: 2.8, dmg: 24, knock: 15 });
        boom(fx, 0, fz); ring(fx, 0, fz, '#ffd23d', 6, .6); shake(.55);
        for (const [k, rr] of [[1, 5.2], ...(b.rage ? [[2, 8]] : [])]) setTimeoutGame(k * .42, () => { ring(fx, 0, fz, b.def.color, rr, .35); blast({ x: fx, z: fz, r: rr - .3, inner: rr - 1.7, dmg: 14, knock: 9 }); });
        break;
      }
      case 'sweep': {
        blast({ x: b.x, z: b.z, r: R + 3.3, dmg: 22, knock: 18 });
        for (let k = 0; k < 24; k++) emit(b.x + Math.sin(k / 24 * 6.28) * (R + 2.8), .9, b.z + Math.cos(k / 24 * 6.28) * (R + 2.8), ['#fff', b.def.color], { n: 3, speed: 2, life: .35, size: .22 });
        ring(b.x, 0, b.z, '#ffffff', R + 3.6, .3); shake(.3); tone(200, 50, .35, 'sawtooth', .18); break;
      }
      case 'charge': b.charging = .9; b.chargeId = nextEvent(); tone(90, 200, .5, 'sawtooth', .2); break;
      case 'ringshot': {
        const n = b.rage ? 22 : 15;
        for (const [wave, off] of [[0, 0], ...(b.rage ? [[1, .5]] : [])]) setTimeoutGame(wave * .45, () => { for (let k = 0; k < n; k++) bolt(b.x, 1, b.z, (k + off) / n * 6.283, 6, b.def.color, 12, .34); tone(500, 120, .3, 'square', .12); });
        break;
      }
      case 'meteors': {
        const n = Math.round(6 * rage);
        for (let k = 0; k < n; k++) setTimeoutGame(k * .2, () => {
          const t = pick(party().filter(q => q.alive)) ?? prey, x = t.x + (k > 1 ? rand(-4.5, 4.5) : 0), z = t.z + (k > 1 ? rand(-4.5, 4.5) : 0);
          warn({ x, z, r: 1.9, time: 1, color: b.def.color, fx: 'boom', dmg: 20, knock: 12 });
        });
        break;
      }
      case 'breath': b.breathing = 1.7; b.sweepFrom = dir - .9; b.sweepDir = 1; tone(200, 900, 1.6, 'sawtooth', .14); break;
      case 'spiral': b.casting = 2.2; b.spin = dir; b.shotT = 0; break;
      case 'summon': {
        for (let k = 0; k < (b.rage ? 4 : 2); k++) { const a = k * 1.7 + 1, i = api.toCell(b.x + Math.sin(a) * 4), j = api.toCell(b.z + Math.cos(a) * 4); if (!api.solid(i, j)) { const m = spawnMob(b.key === 'slimeking' ? 'slime' : 'bat', i, j, false); m.awake = true; emit(m.x, .6, m.z, b.def.color, { n: 24, speed: 4 }); } }
        tone(300, 900, .5, 'square', .12); break;
      }
      case 'leap': b.air = 1.15; b.from = [b.x, b.z]; b.to = [prey.x, prey.z]; warn({ x: prey.x, z: prey.z, r: 3, time: 1.15, color: b.def.color, fx: 'leap', dmg: 26, knock: 16 }); if (b.rage) setTimeoutGame(1.15, () => { for (let k = 0; k < 10; k++) bolt(b.to[0], .8, b.to[1], k / 10 * 6.283, 5, b.def.color, 10, .3); }); tone(150, 700, .5, 'square', .14); break;
      case 'fists': {
        const launch = side => {
          if (!run.boss || run.boss.dead) return;
          const t = pick(party().filter(q => q.alive)) ?? prey, tx = t.x, tz = t.z;
          warn({ x: tx, z: tz, r: 2, time: .85, color: '#ff6a1f', fx: 'boom', dmg: 22, knock: 14 });
          b.fist = { side, t: 0, tx, tz, x: 0, y: 2, z: 0, spin: 0 };
        };
        launch(-1); setTimeoutGame(1.05, () => { b.move = 'fists'; launch(1); }); if (b.rage) setTimeoutGame(2.1, () => { b.move = 'fists'; launch(-1); }); break;
      }
      case 'blink': {
        emit(b.x, 2, b.z, ['#b06bff', '#ff3bd4'], { n: 60, speed: 6 }); ring(b.x, 0, b.z, '#b06bff', 3);
        const a = Math.random() * 6.283; let x = prey.x + Math.sin(a) * 2.6, z = prey.z + Math.cos(a) * 2.6;
        if (api.solid(api.toCell(x), api.toCell(z))) { x = prey.x; z = prey.z; }
        b.x = x; b.z = z; b.face = Math.atan2(prey.x - x, prey.z - z);
        emit(x, 2, z, ['#b06bff', '#fff'], { n: 60, speed: 6 }); tone(1200, 80, .3, 'sine', .2);
        warn({ x, z, r: 3.2, time: .65, color: '#ff3bd4', fx: 'ring', dmg: 22, knock: 14 });
        break;
      }
      case 'blades': b.casting = 2.6; b.shotT = 0; break;
    }
  }
  const timers = [];
  const setTimeoutGame = (s, f) => timers.push({ t: s, f });        // game-time delays that stop with the run

  function stepBoss(dt, t) {
    const b = run.boss;
    if (!b) return;
    const tg = b.target; tg.flashT -= dt;
    if (b.dead) {                                                   // a long, loud goodbye
      b.dead += dt;
      if (b.dead < 2.4) {
        b.rig.root.rotation.z = Math.sin(b.dead * 45) * .06 * b.dead; b.rig.pose(b, t); hitStop(0);
        if (Math.random() < dt * 22) { const x = b.x + rand(-1.5, 1.5), z = b.z + rand(-1.5, 1.5), y = rand(.3, b.def.height); emit(x, y, z, [b.def.color, '#fff', '#ffd23d'], { n: 22, speed: 6 }); ring(x, y, z, '#ffffff', 1.6, .2); tone(rand(80, 240), 30, .25, 'sawtooth', .14); shake(.22); }
      } else {
        flash('#ffffff'); boom(b.x, 0, b.z); shake(.8);
        for (let k = 0; k < 5; k++) ring(b.x, k * .5, b.z, k % 2 ? '#ffd23d' : b.def.color, 4 + k * 2, .5 + k * .15);
        emit(b.x, 1.5, b.z, [b.def.color, '#fff', '#ffd23d', '#ff3bd4'], { n: 260, speed: 12, up: 11, life: 1.8, size: .3 });
        scene.remove(b.rig.root); $('bossBar').hidden = true; run.boss = null; api.music('crawl');
        if (run.host) api.drop(b.x, b.z, [api.lootWeapon(run.floor + 6), api.lootWeapon(run.floor + 4), 40, 44, 43, 43, 43, 43]);
        if (b.def.final) victory(); else if (run.host) openPortal();
      }
      return;
    }
    const near = nearestPlayer(b.x, b.z), dx = near.x - b.x, dz = near.z - b.z, d = Math.hypot(dx, dz);
    b.squash *= Math.exp(-6 * dt); b.strike = Math.max(0, b.strike - dt * 1.7);
    if (!run.host) return mirrorBoss(b, dt, t);
    const prey = nearestPlayer(b.x, b.z);
    if (b.intro > 0) {
      b.intro -= dt; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 3);
      if (Math.random() < dt * 30) emit(b.x + rand(-2, 2), 0, b.z + rand(-2, 2), [b.def.color, '#fff'], { n: 2, speed: .5, up: 6, g: -1, life: 1 });
      if (b.intro <= 1 && !b.roared) { b.roared = true; shake(.8); ring(b.x, 0, b.z, b.def.color, 9, .7); flash(b.def.color); b.invuln = 1; b.squash = -.3; }
    } else if (near.alive) {
      if (!b.rage && b.hp < b.max * .5) {                           // second phase
        b.rage = true; b.invuln = 1.6; b.move = null; b.wind = 0; api.callout('ENRAGED!'); shake(.7); flash('#ff2a3d');
        for (let k = 0; k < 4; k++) ring(b.x, 0, b.z, '#ff2a3d', 3 + k * 2.4, .4 + k * .18);
        emit(b.x, 2, b.z, ['#ff2a3d', b.def.color], { n: 120, speed: 9, up: 8, size: .26 }); tone(60, 300, 1.2, 'sawtooth', .25);
        
      }
      b.invuln -= dt;
      const speed = b.def.speed * (b.rage ? 1.3 : 1);
      if (b.charging > 0) {
        b.charging -= dt;
        const nx = b.x + Math.sin(b.face) * 12 * dt, nz = b.z + Math.cos(b.face) * 12 * dt;
        if (api.solid(api.toCell(nx + Math.sin(b.face) * 1.2), api.toCell(nz + Math.cos(b.face) * 1.2))) { b.charging = 0; shake(.5); boom(nx, 0, nz); b.cool = 1.6; }
        else { b.x = nx; b.z = nz; emit(b.x, .2, b.z, ['#c8b8a0', b.def.color], { n: 3, speed: 3 }); }
        blast({ id: b.chargeId, x: b.x, z: b.z, r: b.def.radius + .4, dmg: 24, knock: 20 });
      } else if (b.air > 0) {
        b.air -= dt;
        const f = 1 - Math.max(0, b.air) / 1.15; b.x = b.from[0] + (b.to[0] - b.from[0]) * f; b.z = b.from[1] + (b.to[1] - b.from[1]) * f; b.y = Math.sin(f * Math.PI) * 5; b.squash = -.3 * Math.sin(f * Math.PI);
      } else if (b.breathing > 0) {
        b.breathing -= dt;
        const a = b.sweepFrom + (1 - b.breathing / 1.7) * 1.8; b.face = a;
        for (let k = 0; k < 5; k++) { const u = rand(1, 9); emit(b.x + Math.sin(a) * u + rand(-.3, .3), rand(.3, 1.4), b.z + Math.cos(a) * u + rand(-.3, .3), ['#bff2ff', '#7ad8ff', '#fff'], { n: 2, speed: 1.5, up: .5, g: 0, life: .35, size: .24 }); }
        b.tick = (b.tick ?? 0) - dt;
        if (b.tick <= 0) { b.tick = .3; blast({ x: b.x, z: b.z, r: 9.2, dir: a, arc: .26, dmg: 11, knock: 8 }); }
      } else if (b.casting > 0) {
        b.casting -= dt; b.shotT -= dt;
        if (b.move === 'spiral' && b.shotT <= 0) { b.shotT = .07; b.spin += .42; for (const off of b.rage ? [0, 2.09, 4.19] : [0, Math.PI]) bolt(b.x, 1, b.z, b.spin + off, 5.5, b.def.color, 9, .28); tone(700, 500, .05, 'square', .04); }
        if (b.move === 'blades') { b.x += dx / (d || 1) * speed * 1.5 * dt; b.z += dz / (d || 1) * speed * 1.5 * dt; if (b.shotT <= 0) { b.shotT = .55; blast({ x: b.x, z: b.z, r: 3.7, dmg: 13, knock: 9 }); } if (Math.random() < dt * 30) emit(b.x + rand(-3, 3), 1.2, b.z + rand(-3, 3), ['#e8d8ff', '#b06bff'], { n: 1, speed: 1, life: .25 }); }
      } else if (b.wind > 0) {
        b.wind += dt / (MOVE_TIME[b.move] / (b.rage ? 1.3 : 1));
        if (b.move !== 'charge') b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 2.5);
        if (Math.random() < dt * 20) emit(b.x + rand(-1.5, 1.5), rand(0, 2), b.z + rand(-1.5, 1.5), b.def.color, { n: 1, speed: .2, up: 2, g: -2, life: .5 });
        if (b.wind >= 1) { b.wind = 0; b.strike = 1; release(b); b.cool = (b.rage ? .9 : 1.5) + (b.move === 'meteors' ? .6 : 0) + (b.move === 'fists' ? 2 : 0); }
      } else {
        b.cool -= dt; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 3.5);
        const close = b.def.radius + 2;
        let moved = false;
        if (d > close) { const nx = b.x + dx / d * speed * dt, nz = b.z + dz / d * speed * dt; if (!api.solid(api.toCell(nx), api.toCell(b.z))) b.x = nx; if (!api.solid(api.toCell(b.x), api.toCell(nz))) b.z = nz; moved = true; }
        b.moving += ((moved ? 1 : 0) - b.moving) * Math.min(1, dt * 6); b.gait += dt * speed * 1.7 * b.moving;
        if (moved && b.key === 'slimeking') { const h = Math.sin(b.gait * 1.2); b.y = Math.abs(h) * .5; if (Math.abs(h) < .12) b.squash = Math.max(b.squash, .14); }
        if (b.cool <= 0 && !b.fist) {
          if (!b.queue.length) b.queue = [...b.def.moves].sort(() => Math.random() - .5);
          b.move = b.queue.shift();
          if (b.move === 'slam') { const fx = b.x + Math.sin(b.face) * 2.2, fz = b.z + Math.cos(b.face) * 2.2; warn({ x: fx, z: fz, r: 3.1, time: MOVE_TIME.slam / (b.rage ? 1.3 : 1) }); }
          if (b.move === 'sweep') warn({ x: b.x, z: b.z, r: b.def.radius + 3.6, time: MOVE_TIME.sweep / (b.rage ? 1.3 : 1) });
          if (b.move === 'charge') { b.face = Math.atan2(dx, dz); warn({ x: b.x, z: b.z, dir: b.face, len: 12, width: b.def.radius * 2.2, time: MOVE_TIME.charge / (b.rage ? 1.3 : 1) }); }
          if (b.move === 'breath') warn({ x: b.x, z: b.z, dir: Math.atan2(dx, dz) - .9, len: 9, width: 1.2, time: MOVE_TIME.breath, color: '#7ad8ff' });
          b.wind = .001; tone(140, 280, .3, 'sawtooth', .08);
        }
      }
      }
    if (b.fist) {                                                   // a thrown fist flies out and back
      const q = b.fist; q.t += dt;
      const out = q.t < .85 ? ease(q.t / .85) : Math.max(0, 1 - (q.t - .85) / .35), s = Math.sin(b.face), c = Math.cos(b.face);
      const lx = (q.tx - b.x) * c - (q.tz - b.z) * s, lz = (q.tx - b.x) * s + (q.tz - b.z) * c;
      q.x = q.side * 2.3 * (1 - out) + lx * out; q.z = .4 * (1 - out) + lz * out; q.y = 2 * (1 - out) + .5 * out + Math.sin(out * Math.PI) * 3.5; q.spin += dt * 14;
      if (q.t > 1.2) b.fist = null;
    }
    if (b.air <= 0 && !(b.moving > .2 && b.key === 'slimeking')) b.y = 0;
    drawBoss(b, dt, t);
  }
  function drawBoss(b, dt, t) {
    const tg = b.target;
    if (b.intro <= 0 && b.air <= 0 && me.dead <= 0 && Math.hypot(me.x - b.x, me.z - b.z) < b.def.radius + .45) { const [ax, az] = away(b.x, b.z); me.kx += ax * 110 * dt; me.kz += az * 110 * dt; }
    Object.assign(tg, { x: b.x, y: b.y, z: b.z });
    if (!b.rig.world) { b.rig.root.position.set(b.x, b.y, b.z); b.rig.root.rotation.y = b.face; }
    const grow = b.intro > 2 ? Math.max(.02, outBack(Math.min(1, (3.4 - b.intro) / 1.3))) : 1, flinch = Math.max(0, tg.flashT) * .5;
    b.rig.root.scale.setScalar(b.rig.world ? 1 : b.scale * grow * (1 + flinch * .25));
    b.rig.pose(b, t);
    if (b.rage && Math.random() < dt * 14) emit(b.x + rand(-1.2, 1.2), rand(.2, 3), b.z + rand(-1.2, 1.2), ['#ff2a3d', '#ff8c32'], { n: 1, speed: .2, up: 2, g: -2, life: .6 });
    $('bossFill').style.width = Math.max(0, b.hp / b.max * 100) + '%';
  }
  function mirrorBoss(b, dt, t) {           // follow what the host reports, smoothly
    const n = b.net;
    if (b.intro > 0) b.intro -= dt;
    if (n) {
      const k = Math.min(1, dt * 14);
      b.x += (n.x - b.x) * k; b.z += (n.z - b.z) * k; b.y += (n.y - b.y) * k; b.face = turnTo(b.face, n.face, k);
      Object.assign(b, { hp: n.hp, max: n.max, move: n.move, wind: n.wind, casting: n.casting, breathing: n.breathing, charging: n.charging, air: n.air, invuln: n.invuln, moving: n.moving });
      if (n.strike > b.strike + .25) b.strike = n.strike;
      if (n.squash > b.squash + .15) b.squash = n.squash;
      if (n.fist) b.fist = b.fist?.side === n.fist.side ? Object.assign(b.fist, n.fist) : { ...n.fist, spin: 0 }; else b.fist = null;
      if (b.fist) b.fist.spin += dt * 14;
      if (n.rage && !b.rage) { b.rage = true; api.callout('ENRAGED!'); shake(.7); flash('#ff2a3d'); for (let k = 0; k < 4; k++) ring(b.x, 0, b.z, '#ff2a3d', 3 + k * 2.4, .4 + k * .18); tone(60, 300, 1.2, 'sawtooth', .25); }
    }
    b.gait += dt * b.def.speed * 1.7 * b.moving;
    drawBoss(b, dt, t);
  }
  function killBoss() {
    const b = run.boss;
    b.dead = .001; b.hp = 0; b.wind = 0; b.casting = b.breathing = b.charging = 0; $('bossFill').style.width = '0%';
    clearDangers(); api.callout('BOSS DOWN!'); hitStop(.5); flash('#ffffff'); run.kills++; gainXp(120 + run.floor * 20);
    if (run.host) for (const m of run.mobs) if (!m.dead) { m.hp = 0; killMob(m, api.myPeer()); }
  }
  function clearDangers() {
    for (const w of run.tele) dropWarning(w);
    for (const b of run.bolts) scene.remove(b.mesh);
    run.tele.length = run.bolts.length = 0; timers.length = 0;
  }

  /* ---------- the journey: each area has its own goal, then its gate opens ---------- */
  const GOALS = { hunt: ['Clear the area', 'Defeat every monster here'], nests: ['Destroy the nests', 'They keep hatching until broken'], cages: ['Free the villagers', 'Break open all three cages'], seal: ['Claim the seal', 'Stand in the circle and hold it'], champion: ['Defeat the champion', 'The last thing between you and the portal'] };
  function villager(x, y, z) {
    const g = new THREE.Group(), b = kit.builder(3);
    b.box(-.12, .2, 0, .16, .4, .18, '#5a4030', 'cloth').box(.12, .2, 0, .16, .4, .18, '#5a4030', 'cloth').box(0, .68, 0, .46, .58, .3, pick(['#c85a4a', '#4a7ac8', '#5a9a5a']), 'cloth').box(0, 1.16, 0, .38, .36, .36, '#f0c098', 'plain').box(0, 1.4, 0, .44, .14, .42, '#6a4228', 'fur').box(-.09, 1.18, .19, .06, .06, .02, '#2a1a20').box(.09, 1.18, .19, .06, .06, .02, '#2a1a20').box(-.32, .72, 0, .13, .46, .15, '#f0c098').box(.32, .72, 0, .13, .46, .15, '#f0c098');
    b.mesh(g); g.position.set(x, y, z); scene.add(g); return g;
  }
  function stepFreed(dt) {
    for (let k = run.freed.length - 1; k >= 0; k--) {
      const v = run.freed[k]; v.t += dt;
      const dz = v.t > 1 ? 3.6 * dt : 0; v.z += dz;
      v.rig.position.set(v.x, api.heightAt(v.x, v.z) + Math.abs(Math.sin(v.t * (v.t > 1 ? 12 : 8))) * (v.t > 1 ? .14 : .4), v.z);
      v.rig.rotation.y = v.t > 1 ? 0 : Math.atan2(me.x - v.x, me.z - v.z);
      if (v.t > 4) { emit(v.x, v.rig.position.y + .6, v.z, ['#8affea', '#fff'], { n: 20, speed: 3 }); scene.remove(v.rig); kit.dispose(v.rig); run.freed.splice(k, 1); }
    }
  }
  const areaMobs = k => run.mobs.filter(m => !m.dead && m.area === k);
  function startArea(k) {                                          // host: fill the next area
    const a = run.layout.areas[k], extra = party().length - 1, kinds = ROSTER[Math.min(ROSTER.length - 1, run.floor - 1 + (k > 1 ? 1 : 0))];
    const place = (type, cell, elite) => { const m = spawnMob(type, cell[0], cell[1], elite); m.area = k; m.max = m.hp = Math.round(m.hp * (1 + .5 * extra)); return m; };
    const spread = a.cells.filter(([i, j]) => Math.hypot(api.toWorld(i) - me.x, api.toWorld(j) - me.z) > 9);
    const scatterFoes = (n, from = 0, elites = 0) => { for (let q = 0; q < n; q++) { const c = spread[(from + q * 3) % Math.max(1, spread.length)]; if (c) place(pick(kinds), c, q < elites); } };
    run.prove = 0; run.waveT = 1; run.goalFrom = run.time;
    if (a.kind === 'hunt') scatterFoes(Math.min(12, 6 + run.floor + extra * 2), 0, run.floor > 1 ? 1 + extra : 0);
    else if (a.kind === 'nests') { for (const p of a.points) place('nest', p, false); scatterFoes(3 + extra * 2, 1); }
    else if (a.kind === 'cages') { for (const p of a.points) { place('cage', p, false); for (const o of [[1, 1], [-1, 1]]) if (!api.solid(p[0] + o[0], p[1] + o[1])) place(pick(kinds), [p[0] + o[0], p[1] + o[1]], false); } }
    else if (a.kind === 'seal') scatterFoes(4 + extra * 2);
    else { place('brute', a.middle, false); scatterFoes(3 + extra * 2, 2, extra ? 1 : 0); }
  }
  function openWay(k, instant) {                                   // runs on every device
    const gate = run.layout.gates[k];
    if (!gate || !world.openGate(k, instant)) return;
    for (const [i, j] of gate.cells) api.setSolid(i, j, false);
    api.setSpawn([gate.i, gate.j - 2]);
    if (!instant) { shake(.5); api.callout('THE WAY OPENS'); [262, 330, 392, 523].forEach((f, i) => tone(f, f, .5, 'triangle', .1, i * .14)); tone(70, 40, 1.6, 'sawtooth', .14); }
  }
  function enterArea(k, instant) {                                 // every device moves on together
    while (run.area < k) { openWay(run.area, instant); run.area++; }
    const a = run.layout.areas[run.area];
    if (a && !instant) setTimeoutGame(1.4, () => api.banner(a.name, GOALS[a.kind][0] + ' · ' + GOALS[a.kind][1], '#ffc83d'));
  }
  function stepJourney(dt) {
    stepFreed(dt);
    const L = run.layout, a = L.areas[run.area];
    // shards from the hidden paths
    for (const s of run.pickups) {
      if (run.shards & 1 << s.k) { if (s.g.visible) { s.g.visible = false; world.claim(s.k); } continue; }
      s.g.position.y = s.y + 1.3 + Math.sin(run.time * 2.6 + s.k) * .18; s.g.rotation.y = run.time * 1.8;
      if (Math.random() < dt * 10) emit(s.x + rand(-.4, .4), s.y + 1 + rand(-.4, .8), s.z + rand(-.4, .4), ['#8affea', '#fff'], { n: 1, speed: .2, up: .8, g: -.3, life: .9, size: .1 });
      if (me.dead <= 0 && Math.hypot(me.x - s.x, me.z - s.z) < 1.5) { run.shards |= 1 << s.k; fx.pillar(s.x, s.y, s.z, '#8affea', 1.2, 12, 1); [659, 880, 1175].forEach((f, i) => tone(f, f, .18, 'triangle', .11, i * .09)); }
    }
    for (const q of api.mates()) run.shards |= (q.c?.sh ?? 0) & 7;
    const have = [0, 1, 2].filter(k => run.shards & 1 << k).length;
    if (have !== run.shardsSeen) {
      run.shardsSeen = have; world.shards(have);
      if (have === 3) { world.vaultOpen(); api.callout('THE VAULT OPENS'); run.points += 2; showPoints(); const v = world.vault(); if (run.host && v) api.drop(v.x, v.z, [api.lootWeapon(run.floor + 7), api.lootWeapon(run.floor + 5), 44, 40, 43, 43, 43, 43]); }
      else if (have) toast(`Shard ${have} of 3 · the vault by the portal stirs`);
    }
    if (!a) return;
    if (!run.introduced) { run.introduced = true; api.banner(a.name, GOALS[a.kind][0] + ' · ' + GOALS[a.kind][1], '#ffc83d'); }
    const left = areaMobs(run.area);
    // the seal
    if (run.seal) {
      const here = a.kind === 'seal';
      run.seal.visible = here;
      if (here) {
        const x = api.toWorld(a.middle[0]), z = api.toWorld(a.middle[1]), y = api.heightAt(x, z), held = party().some(q => q.alive && Math.hypot(q.x - x, q.z - z) < 3.4);
        run.seal.position.set(x, y + .12, z); run.seal.rotation.y += dt * (held ? 1.6 : .3); run.seal.children[1].scale.setScalar(Math.max(.01, run.prove / 14));
        if (held && Math.random() < dt * 26) { const q = rand(0, 6.28); emit(x + Math.sin(q) * 3.2, y + .2, z + Math.cos(q) * 3.2, ['#ffe08a', '#fff'], { n: 1, speed: .1, up: 2.6, g: -1, life: 1, size: .14 }); }
        if (run.host && held) { run.prove += dt; run.waveT -= dt; if (run.waveT <= 0 && left.length < 7) { run.waveT = 4.5; const kinds = ROSTER[Math.min(ROSTER.length - 1, run.floor)]; for (let q = 0; q < 2 + party().length; q++) { const c = a.cells[(Math.random() * a.cells.length) | 0]; const m = spawnMob(pick(kinds), c[0], c[1], false); m.area = run.area; m.awake = true; m.born = 0; fx.pillar(m.x, m.y, m.z, '#b06bff', .8, 8, .6); } } }
      }
    }
    if (!run.host || run.time - run.goalFrom < 1.5) return;
    const done = a.kind === 'seal' ? run.prove >= 14 : a.kind === 'nests' ? !left.some(m => m.type === 'nest') : a.kind === 'cages' ? !left.some(m => m.type === 'cage') : a.kind === 'champion' ? !left.some(m => m.type === 'brute') : left.length === 0;
    if (!done) return;
    api.drop(me.x, me.z, [43, 43, 40]); gainXp(30 + run.floor * 8);
    if (a.kind === 'seal' || a.kind === 'nests') for (const m of left) { m.hp = 0; killMob(m, ''); }
    if (run.area < 3) { enterArea(run.area + 1); startArea(run.area); }
    else { run.area = 4; api.callout('THE ROAD IS CLEAR'); openPortal(); }
  }
  function goalText() {
    const a = run.layout.areas[run.area];
    if (!a) return 'Find the portal';
    const left = areaMobs(run.area), of = type => left.filter(m => m.type === type).length;
    const n = a.kind === 'nests' ? `${3 - of('nest')} of 3` : a.kind === 'cages' ? `${3 - of('cage')} of 3` : a.kind === 'seal' ? `${Math.min(100, Math.floor(run.prove / 14 * 100))}%` : a.kind === 'hunt' ? `${left.length} left` : '';
    return `${run.area + 1}/4 · ${GOALS[a.kind][0]}${n ? ' · ' + n : ''}${run.shards ? '  ◆' + run.shardsSeen + '/3' : ''}`;
  }
  function goalTarget() {                                          // what the arrow points at
    if (!run.layout) return null;
    const a = run.layout.areas[run.area];
    if (!a) return null;
    if (a.kind === 'seal') return { x: api.toWorld(a.middle[0]), z: api.toWorld(a.middle[1]) };
    let best = null, d = 1e9;
    for (const m of areaMobs(run.area)) { if (a.kind === 'nests' && m.type !== 'nest' || a.kind === 'cages' && m.type !== 'cage' || a.kind === 'champion' && m.type !== 'brute') continue; const q = Math.hypot(m.x - me.x, m.z - me.z); if (q < d) { d = q; best = m; } }
    return best;
  }
  function buildJourney(layout, R) {
    run.layout = layout; run.area = 0; run.shards = 0; run.shardsSeen = 0; run.introduced = false; run.prove = 0;
    for (const gate of layout.gates) for (const [i, j] of gate.cells) api.setSolid(i, j, true);
    const kinds = shuffled(['statue', 'anvil', 'merchant', 'fountain', 'altar', 'cage'], R);
    layout.nooks.forEach((n, k) => {
      run.events.push(makeEvent(kinds[k], api.toWorld(n.i), api.toWorld(n.j)));
      const x = api.toWorld(n.i + n.side * 2), z = api.toWorld(n.j + 2), y = api.heightAt(x, z), g = new THREE.Group(), b = kit.builder(2);
      b.box(0, 0, 0, .46, .7, .46, '#8affea', 'plain', 0, .785).box(0, .46, 0, .3, .3, .3, '#ffffff', 'plain', .6, .785, .6).box(0, -.46, 0, .3, .3, .3, '#3ab8a8', 'plain', .6, .785, .6); b.mesh(g, kit.MATS.glow);
      g.position.set(x, y + 1.3, z); scene.add(g); run.pickups.push({ k, x, y, z, g });
    });
    const two = layout.areas[1 + (R() * 2 | 0)].points[2];
    run.events.push(makeEvent('obelisk', api.toWorld(two[0]) + 1.5, api.toWorld(two[1]) + 1.5));
    const seal = new THREE.Group(), ringM = new THREE.Mesh(new THREE.RingGeometry(3, 3.5, 40), glow('#ffe08a', .7)), fill = new THREE.Mesh(new THREE.CircleGeometry(3, 40), glow('#ffd23d', .3));
    ringM.rotation.x = fill.rotation.x = -Math.PI / 2; seal.add(ringM, fill);
    for (let q = 0; q < 6; q++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.3, 1.2), glow('#fff0b0', .8)); m.rotation.x = -Math.PI / 2; m.rotation.z = q * 1.047; m.position.set(Math.sin(q * 1.047) * 2, .02, Math.cos(q * 1.047) * 2); seal.add(m); }
    seal.visible = false; scene.add(seal); run.seal = seal;
    if (run.host) {
      startArea(0);
      const lair = ROSTER[Math.min(ROSTER.length - 1, run.floor)];
      layout.nooks.forEach(n => { for (const [a, b] of [[0, 0], [1, 2]]) { const m = spawnMob(pick(lair), n.i - n.side * 1 + a, n.j - 2 + b, b === 0); m.area = -1; } });
    }
  }

  /* ---------- floors ---------- */
  function clearFloor() {
    for (const v of run.freed) scene.remove(v.rig);
    for (const s of run.pickups) scene.remove(s.g);
    if (run.seal) scene.remove(run.seal);
    run.freed.length = run.pickups.length = 0; run.seal = null; run.layout = null; run.area = 0;
    for (const a of run.allies) scene.remove(a.root);
    for (const e of run.events) scene.remove(e.root);
    run.events.length = 0;
    run.allies.length = 0; run.shrine = null;
    for (const m of run.mobs) removeMob(m);
    run.mobs.length = 0; clearDangers();
    if (run.boss) { scene.remove(run.boss.rig.root); run.boss = null; }
    if (run.portal) { scene.remove(run.portal.g); run.portal = null; }
    $('bossBar').hidden = true;
  }
  const BOSS_KEYS = ['slimeking', 'colossus', 'wyrm', 'titan', 'voidking'];
  function setSeed(seed) {
    run.seed = seed;
    const R = seeded(seed);
    const lands = shuffled(REALMS, R), deep = shuffled(BIOMES, R);
    run.order = [lands[0], deep[0], deep[1], lands[1], deep[2], deep[0], lands[2], lands[3], deep[1]];       // mostly open country, with descents between
    run.final = BOSS_KEYS[2 + (R() * 3 | 0)];
  }
  function loadFloor() {
    clearFloor();
    const bossFloor = run.floor % 3 === 0;
    const R = seeded(run.seed + run.floor * 7919);
    const temple = !bossFloor && run.floor > 1 && (seeded(run.seed * 31 + run.floor)() < .025 || run.forceTemple === run.floor);
    const biome = temple ? TEMPLE : run.order[(run.floor - 1) % run.order.length];
    N = biome.open && !bossFloor ? 61 : 41;
    fx.clear(); clearScenery(); world.clear();
    const layout = generate(bossFloor ? 'arena' : biome.gen, biome, R);

    const journey = !!layout.areas;
    run.biome = biome; run.open = journey; run.temple = temple; run.exit = layout.exit; run.loaded = run.floor; run.phase = 'play'; run.seen.clear();
    api.loadLevel(floorDef(layout, biome), N);
    const chests = bossFloor || temple ? 0 : journey ? 6 : 3 + (R() * 3 | 0);
    api.setChests(chests, run.floor);
    api.place(layout.start, layout.exit);
    api.horizon(run.open || temple);
    if (journey) { world.build(layout, biome, R); buildJourney(layout, R); }
    else if (temple) buildTemple(layout);
    else if (!bossFloor) buildEvents(layout, R);
    if (bossFloor) startBoss(run.floor >= 9 ? run.final : run.floor === 3 ? 'slimeking' : 'colossus');
    else if (temple) { run.tt = 0; run.stageAt = 0; api.banner(biome.name, 'Three commandments', '#8ac8ff'); api.music('boss'); }
    else if (run.layout) { api.banner(biome.name, 'Floor ' + run.floor + ' · the road leads north', '#ffc83d'); api.music('crawl'); }
    else {
      if (run.host) {
        const extra = party().length - 1, kinds = ROSTER[Math.min(ROSTER.length - 1, run.floor - 1)], count = Math.min(24, 9 + run.floor * 2 + extra * 3), elites = Math.min(4, Math.floor(run.floor / 2) + (extra ? 1 : 0));
        layout.spots.slice(8, 8 + count).forEach(([i, j], k) => { const m = spawnMob(pick(kinds), i, j, k < elites); m.max = m.hp = Math.round(m.hp * (1 + .5 * extra)); });
      }
      api.banner(biome.name, 'Floor ' + run.floor, '#ffc83d'); api.music('crawl');
    }
    run.cine = bossFloor ? 3.4 : temple ? 3 : 1.6;
    if (run.layout) run.introduced = false;
  }
  function openPortal() {
    if (run.portal) return;
    const x = api.toWorld(run.exit[0]), z = api.toWorld(run.exit[1]), g = new THREE.Group();
    g.position.set(x, api.heightAt(x, z), z);
    const rings = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.1 - k * .25, .09, 6, 28), glow(['#7ef9ff', '#b06bff', '#ffd23d'][k], .9)); m.position.y = 1.3; g.add(m); return m; });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7, 18, 1, true), glow('#7ef9ff', .16)); beam.position.y = 3.5; g.add(beam);
    scene.add(g); run.portal = { g, rings, x, z, open: 0 };
    toast('The portal is open!'); [392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.01, .3, 'triangle', .1, i * .12));
  }
  function victory() {
    if (run.over) return;
    run.over = true;
    setTimeoutGame(3, () => api.ending(true, summary()));
    api.callout('VICTORY!');
  }
  const summary = () => `Floor ${run.floor} · Level ${run.level} · ${run.kills} monsters · ${run.relics.length} relics`;

  function chooseRelic() {
    run.choosing = true;
    const floor = run.floor, options = [...RELICS].sort(() => Math.random() - .5).slice(0, 3);
    api.offer('Floor ' + floor + ' cleared', options, id => {
      if (run.floor !== floor) return;
      run.relics.push(id);
      if (id === 'life') run.lives++;
      if (id === 'swift') me.swift = has('swift');
      run.picked = floor;
      if (party().length > 1) toast('Waiting for your party to choose');
    });
  }
  function nextFloor() {                    // runs on every device when the floor number moves on
    run.choosing = false; api.closeOffer();
    if (run.lives <= 0) { run.lives = 1; me.dead = 0; toast('Your party revived you'); }
    me.hp = Math.min(100, me.hp + 45);
    loadFloor();
  }

  /* ---------- sky, mountains and floating islands around the open realms ---------- */
  let scenery = null; const bobbing = [];
  function clearScenery() {
    bobbing.length = 0;
    if (!scenery) return;
    scene.remove(scenery); scenery.traverse(o => { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); }); scenery = null;
  }
  const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...o });
  function own(geo, mat, x, y, z, parent = scenery) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.own = true; parent.add(m); return m; }
  function stepScenery() {}
  /* ---------- the Hollow Temple: a seated stone god and its statues ---------- */
  function buildTemple(layout) {
    scenery ??= new THREE.Group(); scene.add(scenery);
    const stone = '#8f8a9c', dark = '#5a556c', deep = '#3a3650', gold = '#c8a85a', W = i => api.toWorld(i);
    const B = kit.builder(1), G = kit.builder(1);
    // two colonnades and the far wall, rising into the dark
    for (const side of [-1, 1]) for (let j = 8; j <= 35; j += 4.5) {
      const x = W(20) + side * 17.2, z = W(j);
      B.box(x, 1, z, 3.4, 2, 3.4, dark); B.box(x, 11, z, 2.2, 20, 2.2, stone); for (let t = 0; t < 4; t++) B.box(x, 4 + t * 4.6, z, 2.6, .35, 2.6, deep); B.box(x, 21.4, z, 3.8, 1.2, 3.8, dark);
      G.box(x - side * 1.15, 5, z, .12, 3.4, .5, '#2a5ad0');
    }
    for (const side of [-1, 1]) B.box(W(20) + side * 20, 11, W(21), 1.5, 23, 46, deep);
    B.box(W(20), 14, W(3), 44, 30, 2, deep);
    for (let k = -4; k <= 4; k++) { B.box(W(20) + k * 4.4, 15, W(3) + 1.2, 1.4, 26, .8, dark); G.box(W(20) + k * 4.4 + 2.2, 17, W(3) + 1.05, .3, 9, .2, '#1f3f9a'); }
    B.mesh(scenery, kit.MATS.world); G.mesh(scenery, kit.MATS.worldGlow);
    // the god: seated, enormous, smiling
    const god = new THREE.Group(); god.position.set(W(20), 2.2, W(8)); god.scale.setScalar(.72); scenery.add(god);
    part(god, [[deep, 14, 1.8, 7, 0, .9, -1], [dark, 13, 12, 1.6, 0, 8, -4], [gold, 13.4, .7, 1.8, 0, 14.2, -4], [dark, 2, 15, 2.4, -6.8, 9, -3.4], [dark, 2, 15, 2.4, 6.8, 9, -3.4],
      [stone, 3.2, 4.6, 2.8, -2.8, 4, 1.6], [stone, 3.2, 4.6, 2.8, 2.8, 4, 1.6], [stone, 3.6, 2, 5.4, -2.8, 7, .2], [stone, 3.6, 2, 5.4, 2.8, 7, .2], [stone, 3.4, .9, 2, -2.8, 2.2, 3.4], [stone, 3.4, .9, 2, 2.8, 2.2, 3.4],
      [stone, 7.4, 7, 3.6, 0, 11, -1.6], [stone, 9.4, 2.2, 3.8, 0, 14.4, -1.6], [gold, 7.6, .6, 3.8, 0, 8, -1.6], [dark, 2.4, 6.4, .3, 0, 9, 1.9], [gold, .5, 6.4, .2, 0, 9, 2.15], [gold, 3.4, .5, .25, 0, 13.2, .3],
      [stone, 2, 5.6, 2.2, -5, 11.6, -1], [stone, 2, 5.6, 2.2, 5, 11.6, -1], [stone, 2.2, 1.4, 6, -5, 8.6, .8], [stone, 2.2, 1.4, 6, 5, 8.6, .8], [dark, 2.4, 1.2, 1.8, -5, 8.6, 4.2], [dark, 2.4, 1.2, 1.8, 5, 8.6, 4.2]]);
    const head = group(god, 0, 19, -1.2);
    part(head, [[stone, 5.6, 5.4, 4, 0, 0, 0], [dark, 6.4, 1.2, 4.4, 0, 3, -.2], [gold, 6.6, .4, 4.5, 0, 2.35, -.2], [dark, 1.2, 2.4, 1.2, -2.6, 4.2, -.4], [dark, 1.2, 2.4, 1.2, 2.6, 4.2, -.4], [dark, 1.4, 3.4, 1.4, 0, 4.8, -.4], [gold, .6, .6, .6, 0, 6.8, -.4],
      [stone, 1.1, 2.2, 1.2, -3.2, -.4, 0], [stone, 1.1, 2.2, 1.2, 3.2, -.4, 0], [deep, 1.7, 1.1, .2, -1.35, .75, 2.02], [deep, 1.7, 1.1, .2, 1.35, .75, 2.02], [dark, 2, .5, .5, -1.35, 1.6, 2.1], [dark, 2, .5, .5, 1.35, 1.6, 2.1], [stone, 1, 1.7, .8, 0, -.1, 2.3],
      ['#0c0610', 4.2, 1.35, .14, 0, -1.7, 2.02], [dark, .8, .9, .2, -2.3, -1.25, 2], [dark, .8, .9, .2, 2.3, -1.25, 2]]);
    for (let k = -6; k <= 6; k++) part(head, [['#f6f2e2', .28, .5, .14, k * .31, -1.27 + Math.abs(k) * .038, 2.14, 1], ['#f6f2e2', .28, .46, .14, k * .31, -2.13 + Math.abs(k) * .038, 2.14, 1]]);   // the grin
    const irises = [-1, 1].map(side => part(head, [['#ff1f2f', .9, .6, .12, side * 1.35, .75, 2.14, 1], ['#ffd0d0', .28, .28, .12, side * 1.35, .75, 2.24, 1]]));
    // eight giant statues: four bear weapons, four carry instruments
    const holds = ['sword', 'lyre', 'axe', 'drum', 'spear', 'horn', 'hammer', 'flute'];
    const statues = [];
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const g = new THREE.Group(), x = W(20) + side * 13, z = W(15 + k * 5.2); g.position.set(x, layout.terrain(x, z), z); g.rotation.y = -side * Math.PI / 2; scenery.add(g);
      part(g, [[deep, 3.2, 1.4, 3.2, 0, .7, 0], [dark, 2.8, .4, 2.8, 0, 1.6, 0], [stone, .9, 3, .9, -.62, 3.3, 0], [stone, .9, 3, .9, .62, 3.3, 0], [dark, 2.4, 1.2, 1.6, 0, 5, 0], [stone, 2.6, 3.2, 1.5, 0, 6.8, 0], [gold, 2.7, .35, 1.6, 0, 5.6, 0], [dark, .5, 2.8, .12, 0, 4.4, .82],
        [stone, 1.6, 1.7, 1.4, 0, 9.3, 0], [dark, 1.9, .5, 1.7, 0, 10.3, 0], [dark, .4, 1, .4, -.6, 10.8, 0], [dark, .4, 1, .4, .6, 10.8, 0], [stone, .75, 2.4, .75, -1.7, 7, 0]]);
      const arm = group(g, 1.7, 8, 0), what = holds[(side < 0 ? 0 : 4) + k];
      part(arm, [[stone, .75, 2.6, .75, 0, -1.1, 0], [stone, .6, .6, 1.6, 0, -2.2, .6]]);
      const items = {
        sword: [[dark, .5, 7.6, .16, .1, .9, 1.3], [gold, 1.8, .35, .4, .1, -2.7, 1.3], [deep, .3, 1, .3, .1, -3.3, 1.3]], axe: [[deep, .34, 8, .34, .1, 0, 1.3], [dark, 2.6, 1.9, .3, .1, 3, 1.3], [gold, .5, 2.1, .34, .1, 3, 1.3]],
        spear: [[deep, .28, 11, .28, .1, .6, 1.3], [gold, .7, 1.6, .2, .1, 6.6, 1.3]], hammer: [[deep, .36, 7, .36, .1, -.4, 1.3], [dark, 2.4, 1.5, 1.5, .1, 3.2, 1.3]],
        lyre: [[gold, .3, 3, .3, -.9, -1.1, 1.4], [gold, .3, 3, .3, .9, -1.1, 1.4], [gold, 2.1, .3, .3, 0, -2.6, 1.4], [gold, 2.4, .3, .3, 0, .3, 1.4], ['#f6f2e2', .06, 2.8, .06, -.45, -1.1, 1.4], ['#f6f2e2', .06, 2.8, .06, 0, -1.1, 1.4], ['#f6f2e2', .06, 2.8, .06, .45, -1.1, 1.4]],
        drum: [['#7a3a2a', 2.4, 1.8, 2, 0, -2.1, 1.6], [gold, 2.5, .2, 2.1, 0, -1.2, 1.6], [gold, 2.5, .2, 2.1, 0, -3, 1.6], [deep, .22, 2, .22, .9, -.4, 1.4]], horn: [[gold, .5, .5, 2.4, 0, -1.8, 2], [gold, 1, 1, .6, 0, -1.8, 3.4], [gold, 1.7, 1.7, .4, 0, -1.8, 3.9]],
        flute: [[gold, .4, .4, 4.6, -.6, -2, 1.7], [deep, .14, .14, .14, -.6, -1.75, 1], [deep, .14, .14, .14, -.6, -1.75, 2.2], [deep, .14, .14, .14, -.6, -1.75, 3]]
      };
      part(arm, items[what]);
      const eye = part(g, [['#ff1f2f', .34, .2, .08, -.38, 9.45, .74, 1], ['#ff1f2f', .34, .2, .08, .38, 9.45, .74, 1]]);
      statues.push({ g, arm, eye, k, side });
    }
    // the altar, its ring of unlit flames, and the tablet of commandments
    const altar = { x: W(20), z: W(24) };
    const ay = layout.terrain(altar.x, altar.z);
    part(scenery, [[deep, 3.6, .5, 3.6, 0, .25, 0], [dark, 2.4, .5, 2.4, 0, .7, 0], [stone, 1.5, .5, 1.5, 0, 1.1, 0], ['#3a8aff', .9, .12, .9, 0, 1.42, 0, 1]], altar.x, ay, altar.z);
    for (let k = 0; k < 36; k++) { const a = k / 36 * 6.283; part(scenery, [['#2a5ad0', .5, .06, .22, 0, 0, 0, 1]], altar.x + Math.sin(a) * 4.5, ay + .06, altar.z + Math.cos(a) * 4.5).rotation.y = a; }
    const flames = Array.from({ length: 10 }, (_, k) => {
      const a = k / 10 * 6.283, x = altar.x + Math.sin(a) * 4.5, z = altar.z + Math.cos(a) * 4.5;
      part(scenery, [[deep, .5, 1.1, .5, 0, .55, 0], [gold, .7, .16, .7, 0, 1.18, 0]], x, ay, z);
      return { x, z, y: ay + 1.3, f: part(scenery, [['#3a8aff', .34, .6, .34, 0, .3, 0, 1], ['#cfe6ff', .18, .4, .18, 0, .22, 0, 1]], x, ay + 1.25, z) };
    });
    const braziers = [];
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) { const x = W(20) + side * 9.5, z = W(17.5 + k * 5); const y = layout.terrain(x, z); part(scenery, [[deep, .7, 1.6, .7, 0, .8, 0], [dark, 1.5, .5, 1.5, 0, 1.8, 0], ['#3a8aff', .9, .3, .9, 0, 2.15, 0, 1]], x, y, z); braziers.push({ x, z, y: y + 2.3 }); }
    part(scenery, [[dark, 3, 4, .5, 0, 2, 0], [deep, 3.4, .5, .8, 0, .25, 0], ['#8ac8ff', 2.2, .22, .08, 0, 3.1, .28, 1], ['#8ac8ff', 1.8, .22, .08, 0, 2.3, .28, 1], ['#8ac8ff', 2, .22, .08, 0, 1.5, .28, 1]], W(14), 0, W(31)).rotation.y = .5;
    const beams = [-1, 1].map(() => { const m = own(new THREE.CylinderGeometry(.18, .18, 1, 8, 1, true), flat('#ff1f2f', { transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0); m.visible = false; return m; });
    run.shrine = { god, head, irises, statues, beams, flames, braziers, altar, lit: 0, t: 0 };
    run.stage = 1; run.st = 0; run.prove = 0; run.praised = false;
  }
  const CALM = 6, WARN = 1.3, GAZE = 3.2;
  const eyeAt = new THREE.Vector3(), meAt = new THREE.Vector3(), mid = new THREE.Vector3();
  const COMMANDS = ['', 'WORSHIP THE GOD', 'PRAISE THE GOD', 'PROVE YOUR FAITH'];
  const HINTS = ['', 'When the eyes burn, do not move', 'When told to praise, use an emote', 'Hold the altar until every flame is lit'];
  function summon(kinds) { kinds.forEach((type, k) => { const i = 13 + (k * 5) % 14, j = 17 + ((k * 3) % 5) * 3, m = spawnMob(type, i, j, false); m.awake = true; m.born = 0; fx.pillar(m.x, m.y, m.z, '#3a8aff', .8, 9, .7); }); }
  function stepTemple(dt) {
    const S = run.shrine; if (!S || run.cine > 0) return;
    for (const b of S.braziers) if (Math.random() < dt * 9) emit(b.x + rand(-.3, .3), b.y, b.z + rand(-.3, .3), ['#3a8aff', '#8ac8ff', '#cfe6ff'], { n: 1, speed: .15, up: 2.2, g: -1.6, life: .8, size: .22 });
    const stage = run.stage ?? 1, left = run.mobs.filter(m => !m.dead).length;
    run.tt += dt; run.st = run.tt - (run.stageAt ?? 0);
    if (stage !== S.shown && stage <= 3) { S.shown = stage; api.banner(COMMANDS[stage], HINTS[stage], '#8ac8ff'); tone(80, 160, 1.4, 'sawtooth', .16); if (run.host) run.stageAt = run.tt; S.t = 0; }
    S.t += dt;
    // worship: the eyes open and anything that moves is punished
    const c = S.t % (CALM + WARN + GAZE), warning = stage === 1 && c > CALM && c <= CALM + WARN, gaze = stage === 1 && c > CALM + WARN;
    if (warning && !S.warned) { tone(55, 110, WARN, 'sawtooth', .22); api.callout('THEIR EYES...'); shake(.3); }
    if (gaze && !run.gaze) { flash('#ff1f2f'); tone(300, 40, .6, 'square', .2); clearDangers(); }
    S.warned = warning; run.gaze = gaze;
    // praise: emote before the hymn ends
    const p = S.t % 8, praising = stage === 2 && p > 4;
    if (praising && !S.praising) { S.praised = false; api.callout('PRAISE HIM!'); [392, 494, 587, 784].forEach((f, i) => tone(f, f, 1.6, 'triangle', .07, i * .25)); }
    if (praising && me.emoteT > 0) S.praised = true;
    if (!praising && S.praising && stage === 2) { if (S.praised) { fx.pillar(me.x, me.y, me.z, '#ffd23d', 1, 10, .8); toast('Your praise is heard'); } else if (me.dead <= 0) { strikePlayer(30, 0, 0, 0); fx.pillar(me.x, me.y, me.z, '#ff1f2f', 1.4, 18, .6); toast('You stayed silent'); shake(.5); } }
    S.praising = praising;
    const glowing = gaze || praising;
    S.lit += ((glowing ? 1 : warning ? .6 : .12) - S.lit) * Math.min(1, dt * 6);
    S.irises.forEach(e => e.scale.set(1, Math.max(.12, S.lit), 1));
    S.statues.forEach(q => { q.eye.visible = S.lit > .3; q.arm.rotation.x = gaze ? -.8 : praising ? -.35 + Math.sin(run.time * 6 + q.k) * .22 : warning ? -.4 * ((c - CALM) / WARN) : Math.sin(run.time * .5 + q.k) * .04; });
    S.head.rotation.x += ((gaze ? .26 : praising ? -.08 : 0) - S.head.rotation.x) * Math.min(1, dt * 3); S.head.rotation.y = gaze ? Math.sin(run.time * 1.3) * .1 : Math.sin(run.time * .25) * .04;
    if (praising && Math.random() < dt * 14) emit(me.x + rand(-9, 9), rand(2, 7), me.z + rand(-9, 9), ['#ffd23d', '#fff6c8'], { n: 1, speed: .2, up: -.3, g: .5, life: 2, size: .14 });
    // prove: stand in the altar's ring while the statues' servants come
    const inRing = q => q.alive !== false && Math.hypot(q.x - S.altar.x, q.z - S.altar.z) < 4.6;
    if (run.host && stage === 3) {
      if (party().some(inRing)) run.prove += dt;
      run.waveT = (run.waveT ?? 3) - dt;
      if (run.waveT <= 0 && left < 4 + party().length) { run.waveT = 6; summon(['knight', 'skeleton']); }
    }
    const litCount = stage > 3 ? 10 : stage === 3 ? Math.min(10, Math.floor(run.prove)) : 0;
    S.flames.forEach((f, k) => { const on = k < litCount; f.f.visible = on; if (on) { f.f.scale.setScalar(1 + Math.sin(run.time * 12 + k) * .16); if (Math.random() < dt * 8) emit(f.x, f.y + .5, f.z, ['#3a8aff', '#cfe6ff'], { n: 1, speed: .2, up: 2.4, g: -1.5, life: .6, size: .16 }); } });
    const caught = gaze && me.dead <= 0 && c > CALM + WARN + .35 && (me.moving || me.dodgeT > 0 || me.attackT >= 0);
    S.caught = caught ? .25 : (S.caught ?? 0) - dt;
    S.beams.forEach((beam, k) => {
      beam.visible = S.caught > 0;
      if (!beam.visible) return;
      eyeAt.set(k ? 1.35 : -1.35, .75, 2.3); S.head.localToWorld(eyeAt); meAt.set(me.x, me.y + .9, me.z); mid.copy(eyeAt).add(meAt).multiplyScalar(.5);
      beam.position.copy(mid); beam.scale.set(1, eyeAt.distanceTo(meAt), 1); beam.lookAt(meAt); beam.rotateX(Math.PI / 2);
    });
    if (caught) { run.burn = (run.burn ?? 0) - dt; if (run.burn <= 0) { run.burn = .45; strikePlayer(14, 0, 0, 0); fx.sparks(me.x, me.y + .9, me.z, ['#ff1f2f', '#fff'], 30, 10, 5); shake(.4); } }
    if (run.host && !run.gaze) {
      if (stage === 1) { if (!S.sent && S.t > 3) { S.sent = true; summon(['knight', 'knight', 'skeleton']); } if (S.sent && left === 0 && S.t > 2 * (CALM + WARN + GAZE)) { run.stage = 2; S.sent = false; } }
      else if (stage === 2) { if (!S.sent && S.t > 3) { S.sent = true; summon(['mage', 'skeleton', 'skeleton']); } if (S.sent && left === 0 && S.t > 17) { run.stage = 3; S.sent = false; } }
      else if (stage === 3 && run.prove >= 10) { run.stage = 4; for (const m of run.mobs) if (!m.dead) { m.hp = 0; killMob(m, ''); } }
    }
    if ((run.stage ?? 1) >= 4 && !S.done) {                            // the reward waits on the dais
      S.done = true; api.callout('FAITH PROVEN'); flash('#3a8aff'); shake(.5);
      run.events.push(makeEvent('throne', api.toWorld(20), api.toWorld(14)));
    }
  }

  /* ---------- strangers, shrines and odd machines ---------- */
  const EVENT_KINDS = ['merchant', 'anvil', 'statue', 'fountain', 'altar', 'obelisk', 'cage'];
  const EVENT_NAMES = { merchant: 'Trade', anvil: 'Forge', statue: 'Pray', fountain: 'Drink', altar: 'Pact', obelisk: 'Touch', cage: 'Free', throne: 'Arise' };
  function makeEvent(kind, x, z) {
    const root = new THREE.Group(), y = api.heightAt(x, z); root.position.set(x, y, z); scene.add(root);
    const marker = part(root, [['#ffd23d', .2, .34, .2, 0, 0, 0, 1], ['#ffd23d', .2, .16, .2, 0, -.36, 0, 1]], 0, 3.1, 0);
    let extra = () => {};
    if (kind === 'merchant') {
      const body = group(root), head = group(body, 0, 1.25), arm = group(body, .42, .95);
      part(root, [['#8a5a2b', 1.9, .5, .7, 0, .25, .75], ['#e0303a', 2.2, .16, 1.3, 0, 2.3, 0], ['#fff', .44, .18, 1.32, -.66, 2.31, 0], ['#fff', .44, .18, 1.32, .66, 2.31, 0], ['#6b4320', .12, 2.3, .12, -1.02, 1.15, .55], ['#6b4320', .12, 2.3, .12, 1.02, 1.15, .55], ['#ff5ef0', .22, .3, .22, -.5, .65, .75, 1], ['#5cf29a', .22, .3, .22, 0, .65, .75, 1], ['#ffd23d', .34, .14, .34, .55, .57, .75, 1]]);
      part(body, [['#6a3a8a', .8, .9, .55, 0, .55, 0], ['#8a5a2b', .9, .7, .4, 0, .75, -.45]]);
      part(head, [['#f0b07a', .46, .4, .42, 0, 0, 0], ['#3a2a1c', .5, .3, .14, 0, -.24, .2], ['#2e7d4f', .84, .12, .8, 0, .26, 0], ['#2e7d4f', .46, .34, .44, 0, .46, 0]]); eyes(head, .04, .22, .1, '#111', .07); part(arm, [['#6a3a8a', .16, .16, .5, 0, 0, .2]]);
      extra = t => { body.position.y = Math.sin(t * 2) * .03; head.rotation.y = Math.sin(t * .8) * .4; arm.rotation.x = -.5 + Math.sin(t * 5) * .5 * (Math.sin(t * .7) > 0 ? 1 : 0); };
    } else if (kind === 'anvil') {
      const hammer = group(root, .55, 1.3);
      part(root, [['#3a3644', .5, .5, .4, 0, .25, 0], ['#6a6678', 1.2, .34, .56, 0, .68, 0], ['#6a6678', .4, .2, .34, .74, .72, 0], ['#8a5a2b', 1.4, .9, .5, -.2, .45, -1], ['#ff6a1f', .7, .24, .2, -.2, .7, -.72, 1]]);
      part(hammer, [['#8a5a2b', .1, .1, .9, -.45, 0, 0], ['#8d8a99', .34, .34, .5, -.9, 0, 0]]);
      extra = t => { const k = (t * 1.1) % 1; hammer.rotation.z = k < .7 ? -ease(k / .7) * 1.3 : -1.3 + (k - .7) / .3 * 1.55; if (k > .97 && Math.hypot(me.x - x, me.z - z) < 14) fx.sparks(x, y + .9, z, ['#ffd23d', '#ff6a1f'], 8, 6, 5, .35); };
    } else if (kind === 'statue') {
      const wings = [-1, 1].map(side => { const w = group(root, side * .3, 2.1, -.2); part(w, [['#d8d4e4', 1.1, .7, .12, side * .55, .2, 0], ['#c4c0d4', .8, .4, .1, side * .7, -.3, 0]]); return { w, side }; });
      const orb = part(root, [['#fff6c8', .34, .34, .34, 0, 0, 0, 1]], 0, 1.7, .55);
      part(root, [['#8d8798', 1.4, .5, 1.4, 0, .25, 0], ['#d8d4e4', .8, 1.5, .5, 0, 1.25, 0], ['#d8d4e4', .46, .5, .46, 0, 2.3, 0], ['#d8d4e4', .2, .2, .7, -.3, 1.6, .25], ['#d8d4e4', .2, .2, .7, .3, 1.6, .25], ['#ffd23d', .66, .06, .66, 0, 2.75, 0, 1]]);
      extra = t => { wings.forEach(({ w, side }) => w.rotation.y = side * Math.sin(t * 1.4) * .3); orb.position.y = 1.75 + Math.sin(t * 2) * .1; orb.rotation.set(t, t * 1.4, 0); };
    } else if (kind === 'fountain') {
      part(root, [['#8d8798', 2, .5, 2, 0, .25, 0], ['#4ad8ff', 1.7, .1, 1.7, 0, .53, 0, 1], ['#8d8798', .34, 1.1, .34, 0, 1, 0], ['#8d8798', .9, .2, .9, 0, 1.6, 0], ['#bff2ff', .7, .08, .7, 0, 1.72, 0, 1]]);
      extra = (t, dt) => { if (Math.random() < dt * 24 && Math.hypot(me.x - x, me.z - z) < 18) emit(x, y + 1.9, z, ['#4ad8ff', '#bff2ff', '#fff'], { n: 1, speed: 1.2, up: 2.6, g: 8, life: .7, size: .09 }); };
    } else if (kind === 'altar') {
      const skull = part(root, [['#e8e2cc', .46, .4, .4, 0, 0, 0], ['#ff1f2f', .1, .1, .05, -.12, .02, .2, 1], ['#ff1f2f', .1, .1, .05, .12, .02, .2, 1]], 0, 1.7, 0);
      part(root, [['#2a1420', 1.7, .8, 1, 0, .4, 0], ['#b3263f', 1.8, .1, 1.1, 0, .84, 0], ['#2a1420', .24, 1.6, .24, -.95, .8, 0], ['#2a1420', .24, 1.6, .24, .95, .8, 0], ['#ff1f2f', .18, .3, .18, -.95, 1.75, 0, 1], ['#ff1f2f', .18, .3, .18, .95, 1.75, 0, 1]]);
      extra = (t, dt) => { skull.position.y = 1.7 + Math.sin(t * 1.7) * .15; skull.rotation.y = Math.sin(t * .6) * .8; if (Math.random() < dt * 8) emit(x + rand(-.8, .8), y + .9, z, '#ff1f2f', { n: 1, speed: .2, up: 1.4, g: -1, life: 1, size: .08 }); };
    } else if (kind === 'obelisk') {
      const rock = group(root, 0, 1.9), bits = [0, 1, 2, 3].map(k => part(root, [['#b06bff', .22, .5, .22, 0, 0, 0, 1]]));
      part(rock, [['#1d1433', .8, 2.6, .8, 0, 0, 0], ['#1d1433', .5, .6, .5, 0, 1.5, 0], ['#b06bff', .12, 1.8, .82, 0, 0, 0, 1], ['#b06bff', .82, .12, .82, 0, .5, 0, 1]]);
      part(root, [['#5a5468', 1.8, .3, 1.8, 0, .15, 0]]);
      extra = t => { rock.position.y = 1.9 + Math.sin(t * 1.5) * .18; rock.rotation.y = t * .6; bits.forEach((b, k) => { const a = t * 1.6 + k * 1.57; b.position.set(Math.sin(a) * 1.3, 1.5 + Math.sin(t * 3 + k) * .5, Math.cos(a) * 1.3); b.rotation.y = a; }); };
    } else if (kind === 'cage') {
      const sprite = part(root, [['#bff2ff', .3, .3, .3, 0, 0, 0, 1], ['#fff', .34, .06, .2, -.3, .08, 0, 1], ['#fff', .34, .06, .2, .3, .08, 0, 1]], 0, 1.1, 0);
      const bars = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; bars.push(['#6a6678', .08, 1.6, .08, Math.sin(a) * .7, .9, Math.cos(a) * .7]); }
      part(root, [...bars, ['#3a3644', 1.6, .2, 1.6, 0, .1, 0], ['#3a3644', 1.6, .2, 1.6, 0, 1.75, 0]]);
      extra = t => { sprite.position.set(Math.sin(t * 3) * .25, 1.1 + Math.sin(t * 5) * .2, Math.cos(t * 2.3) * .25); sprite.rotation.y = t * 4; };
    } else {                                                          // the throne left after the trial
      const blade = group(root, 0, 2.2, 0);
      for (const side of [-1, 1]) { const fang = part(blade, [['#2a0c14', .14, .5, .14, 0, .9, 0], ['#e0a828', .46, .12, .14, 0, .6, 0, 1], ['#a80c18', .3, .6, .1, 0, .25, 0, 1], ['#d81424', .24, .55, .09, side * .08, -.3, 0, 1], ['#ff2a3a', .16, .45, .08, side * .2, -.76, 0, 1], ['#ff7a80', .09, .3, .07, side * .34, -1.08, 0, 1], ['#ffd23d', .04, 1.1, .11, 0, 0, 0, 1]], side * .34, 0, 0); fang.rotation.z = side * .32; }
      part(root, [['#2a2440', 2, .4, 2, 0, .2, 0], ['#3a3260', 1.3, .4, 1.3, 0, .6, 0]]);
      extra = (t, dt) => { blade.position.y = 2.2 + Math.sin(t * 1.4) * .2; blade.rotation.y = t; if (Math.random() < dt * 30) emit(x + rand(-1, 1), y + .4, z + rand(-1, 1), ['#2a1466', '#7a5cff', '#0a0614'], { n: 1, speed: .2, up: 2.4, g: -1.6, life: 1.1, size: .2 }); };
    }
    const e = { kind, x, z, y, root, used: false, anim(t, dt) { marker.visible = !this.used; marker.position.y = 3.1 + Math.sin(t * 3) * .18; marker.rotation.y = t * 2; extra(t, dt); } };
    return e;
  }
  function buildEvents(layout, R) {
    const n = 2 + (R() < .5 ? 1 : 0), kinds = shuffled(EVENT_KINDS, R);
    layout.spots.slice(34, 34 + n).forEach(([i, j], k) => run.events.push(makeEvent(kinds[k % kinds.length], api.toWorld(i), api.toWorld(j))));
  }
  const near = () => run.events.find(e => !e.used && Math.abs(e.y - me.y) < 1 && Math.hypot(e.x - me.x, e.z - me.z) < 2.6);
  const nearLabel = () => { const e = near(); return e ? EVENT_NAMES[e.kind] : null; };
  function interact() {
    const e = near();
    if (!e || run.choosing || me.dead > 0) return false;
    if (run.mobs.some(m => !m.dead && m.awake && Math.hypot(m.x - me.x, m.z - me.z) < 7)) { toast('Not while monsters are on you'); return true; }
    const held = me.slots[me.cur], armed = held && held.w, coin = n => ` · ${n} coins`;
    const sparkle = c => { fx.pillar(me.x, me.y, me.z, c, 1, 8, .7); fx.sparks(me.x, me.y + 1, me.z, [c, '#fff'], 40, 8, 7, .6); [523, 659, 880].forEach((f, i) => tone(f, f, .14, 'triangle', .1, i * .07)); };
    const pay = n => { if (me.coins < n) { toast(`You need ${n} coins`); return false; } me.coins -= n; return true; };
    const star = () => { if (!armed) return toast('Hold a weapon first'); held.plus = (held.plus ?? 0) + 1; held.n = Math.max(held.n, api.weapons[held.w].uses); toast(`${api.weapons[held.w].name} is now +${held.plus}`); return true; };
    const gain = (k, n = 1) => { run.stats[k] += n; if (k === 'swift') me.swift = 1; };
    const menus = {
      merchant: ['Bramble the trader', `You carry ${me.coins} coins`, [['soup', 'Hearty stew', 'Restore 60 health' + coin(4), () => pay(4) && (me.hp = Math.min(100, me.hp + 60), true)], ['stone', 'Whetstone', 'Held weapon gains a star and refills' + coin(9), () => armed && pay(9) && star()], ['crate', 'Mystery crate', 'A rare weapon or better' + coin(14), () => pay(14) && (api.drop(e.x, e.z + 1.4, [api.lootWeapon(run.floor + 4)]), true)], ['charm', 'Old charm', 'Two points to spend' + coin(18), () => pay(18) && (run.points += 2, showPoints(), true)]]],
      anvil: ['The ember forge', 'Hilda hammers without looking up', [['temper', 'Temper', 'Held weapon gains a star, once, free', () => star() === true], ['reforge', 'Reforge', 'Melt it into something rarer' + coin(6), () => { if (!armed || !pay(6)) return false; const rank = Math.min(5, api.weapons[held.w].rarity + 1); const pool = api.weapons.map((w, i) => i).filter(i => i && !api.weapons[i].hidden && api.weapons[i].rarity === rank); me.slots[me.cur] = null; api.give(pick(pool)); return true; }]]],
      statue: ['Statue of the Winged Mother', 'Choose one blessing', [['might', 'Might', '+9% damage', () => (gain('might'), true)], ['vit', 'Vitality', 'Take 8% less damage', () => (gain('vit'), true)], ['swift', 'Swiftness', 'Move 5% faster', () => (gain('swift'), true)], ['arc', 'Arcana', '4% more critical hits', () => (gain('arc'), true)]]],
      fountain: ['A singing fountain', 'The water glows', [['heal', 'Drink deep', 'Full health', () => (me.hp = 100, true)], ['bottle', 'Fill a flask', 'One extra life', () => (run.lives++, true)], ['wish', 'Toss a coin', 'A wish' + coin(1), () => { if (!pay(1)) return false; if (Math.random() < .5) { gain(pick(['might', 'vit', 'swift', 'arc'])); toast('The water answers: you feel stronger'); } else { api.drop(e.x, e.z + 1.4, [43, 43, 43, 40]); toast('The water gives back'); } return true; }]]],
      altar: ['The blood altar', 'Power always has a price', [['blood', 'Blood for might', 'Lose 45 health, +2 Might', () => { me.hp = Math.max(1, me.hp - 45); gain('might', 2); return true; }], ['soul', 'Soul for steel', 'Lose a life, held weapon +3', () => { if (run.lives < 2) { toast('You have no life to spare'); return false; } if (!armed) return false; run.lives--; star(); star(); star(); return true; }]]],
      obelisk: ['The challenge stone', 'It hums, waiting for a fight', [['fight', 'Wake it', 'Elite monsters now, great loot and 2 points after', () => { run.asked = run.floor; run.wantsPrize = run.floor; if (run.host) startChallenge(); return true; }]]],
      cage: ['A trapped sprite', 'It rattles the bars hopefully', [['free', 'Set it free', 'It follows you and fights all floor', () => (addSprite(), true)]]],
      throne: ['The god is silent', 'Two crimson fangs float above the dais', [['arise', 'Take the fangs', 'Dragonfang Daggers, full health, 3 points', () => { api.give(30); me.hp = 100; run.points += 3; showPoints(); api.awaken(); fx.pillar(me.x, me.y, me.z, '#7a5cff', 2.4, 16, 1.4); fx.shock(me.x, me.y + 1, me.z, '#4ad8ff', 6, .7); api.callout('YOU HAVE AWAKENED'); return true; }]]]
    };
    const [title, hint, options] = menus[e.kind];
    run.choosing = true;
    api.offer(title, [...options, ['leave', 'Walk away', 'Maybe later', null]], id => {
      run.choosing = false;
      const option = options.find(o => o[0] === id);
      if (option && option[3]() !== false) { e.used = true; sparkle(e.kind === 'altar' ? '#ff1f2f' : e.kind === 'throne' ? '#7a5cff' : '#ffd23d'); }
    }, hint);
    return true;
  }
  function startChallenge() {                // host only
    if (run.challenged === run.floor) return;
    run.challenged = run.floor;
    const e = run.events.find(e => e.kind === 'obelisk'); if (!e) return;
    const kinds = ROSTER[Math.min(ROSTER.length - 1, run.floor)];
    for (let k = 0; k < 3 + party().length; k++) { const a = k * 1.4, i = api.toCell(e.x + Math.sin(a) * 3.5), j = api.toCell(e.z + Math.cos(a) * 3.5); if (api.solid(i, j)) continue; const m = spawnMob(pick(kinds), i, j, true); m.awake = true; m.born = 0; fx.pillar(m.x, m.y, m.z, '#b06bff', 1, 9, .7); }
    api.callout('THE STONE WAKES'); shake(.5);
  }
  function showPoints() {
    const panel = $('points'); panel.hidden = !run.points;
    $('pointsLeft').textContent = `${run.points} to spend`;
  }
  function spend(k) { if (run.points <= 0) return; run.points--; run.stats[k]++; if (k === 'swift') me.swift = 1; showPoints(); tone(660, 990, .1, 'square', .08); }

  /* ---------- allies: the shadow army and freed sprites ---------- */
  const shadowSkin = new THREE.MeshBasicMaterial({ color: '#171030' }), shadowEdge = new THREE.MeshBasicMaterial({ color: '#35208a' });
  function raiseShadow(m) {
    if (me.slots[me.cur]?.w !== 30 || run.allies.filter(a => a.shadow).length >= 7) return;
    const rig = RIGS[m.type](m.color); let n = 0;
    for (const o of rig.meshes) o.material = o.userData.base = o.userData.glow ? eyeGlow : (n++ % 3 ? shadowSkin : shadowEdge);
    const root = rig.root; root.position.set(m.x, api.heightAt(m.x, m.z), m.z); scene.add(root);
    run.allies.push({ shadow: true, rig, root, type: m.type, x: m.x, z: m.z, face: 0, born: 0, life: 40, wind: 0, strike: 0, moving: 0, gait: 0, id: ++run.seq, rest: 1, scale: m.scale * 1.08, stun: 0, charging: 0, leap: 0 });
    fx.pillar(m.x, root.position.y, m.z, '#5a3cd0', 1, 7, .9); fx.sparks(m.x, .3, m.z, ['#7a5cff', '#4ad8ff'], 26, 6, 8, .8); tone(60, 320, .9, 'sawtooth', .16);
    api.callout('RISE');
  }
  const eyeGlow = new THREE.MeshBasicMaterial({ color: '#7ad8ff' });
  function addSprite() {
    const root = blocks([['#bff2ff', .26, .26, .26, 0, 0, 0, 1], ['#fff', .3, .05, .18, -.26, .06, 0, 1], ['#fff', .3, .05, .18, .26, .06, 0, 1]]);
    root.position.set(me.x, me.y + 2, me.z); scene.add(root);
    run.allies.push({ shadow: false, root, x: me.x, z: me.z, life: 1e9, rest: 1, id: ++run.seq, born: 1 });
  }
  function stepAllies(dt) {
    for (let k = run.allies.length - 1; k >= 0; k--) {
      const a = run.allies[k]; a.life -= dt; a.rest -= dt; a.born = Math.min(1, a.born + dt * 1.2);
      if (a.life <= 0) { fx.shatter(a.root, 0, 0, .3); scene.remove(a.root); run.allies.splice(k, 1); continue; }
      let foe = null, fd = 11;
      for (const q of targets()) { const d = Math.hypot(q.x - a.x, q.z - a.z); if (d < fd) { fd = d; foe = q; } }
      const id = foe && (foe.boss ? 0 : foe.mob.id), bonus = power(0);
      if (!a.shadow) {                                        // the sprite floats at your shoulder and zaps
        a.x += (me.x + Math.sin(run.time * 2) * 1.1 - a.x) * Math.min(1, dt * 5); a.z += (me.z + Math.cos(run.time * 2) * 1.1 - a.z) * Math.min(1, dt * 5);
        a.root.position.set(a.x, me.y + 1.9 + Math.sin(run.time * 4) * .15, a.z); a.root.rotation.y += dt * 5;
        if (foe && a.rest <= 0 && fd < 8) { a.rest = 1.1; for (let i = 0; i <= 8; i++) emit(a.x + (foe.x - a.x) * i / 8, me.y + 1.9 - i * .14, a.z + (foe.z - a.z) * i / 8, ['#bff2ff', '#fff'], { n: 1, speed: .3, up: 0, g: 0, life: .2, size: .12 }); deal(id, Math.round(9 * bonus), 0, 0, 0, 0); foe.flashT = .1; tone(1400, 500, .1, 'triangle', .07); }
        continue;
      }
      const tx = foe ? foe.x : me.x + Math.sin(a.id * 2.4) * 2.4, tz = foe ? foe.z : me.z + Math.cos(a.id * 2.4) * 2.4, d = Math.hypot(tx - a.x, tz - a.z);
      let moving = false;
      a.strike = Math.max(0, a.strike - dt * 3.6);
      if (a.born >= 1) {
        if (a.wind > 0) { a.wind += dt / .28; if (a.wind >= 1) { a.wind = 0; a.strike = 1; a.rest = .5; if (foe && d < 2.2) { deal(id, Math.round(14 * bonus), (foe.x - a.x) / (d || 1), (foe.z - a.z) / (d || 1), 5, 0); foe.flashT = .1; fx.slash(a.x, a.root.position.y + .8, a.z, a.face, '#7a5cff', 1.8, { arc: 2.4 }); fx.sparks(foe.x, .9, foe.z, ['#7a5cff', '#4ad8ff'], 12, 8, 3); } } }
        else if (foe && d < 1.7 && a.rest <= 0) a.wind = .01;
        else if (d > (foe ? 1.3 : .6)) moving = walk(a, tx, tz, d > 9 ? 9 : 5.2, dt, true);
        if (d > 16 && !foe) { a.x = me.x; a.z = me.z; }
      }
      a.face = turnTo(a.face, Math.atan2(tx - a.x, tz - a.z), dt * 9); a.moving += ((moving ? 1 : 0) - a.moving) * Math.min(1, dt * 10); a.gait += dt * 8 * a.moving;
      a.root.position.set(a.x, api.heightAt(a.x, a.z) - (1 - ease(a.born)) * 1.8, a.z); a.root.rotation.set(a.strike > 0 ? Math.sin(a.strike * Math.PI) * .4 : 0, a.face, 0); a.root.scale.setScalar(a.scale);
      a.rig.pose(a, run.time);
      if (Math.random() < dt * 14) emit(a.x + rand(-.3, .3), a.root.position.y + rand(.1, 1.2), a.z + rand(-.3, .3), ['#2a1466', '#5a3cd0', '#0a0614'], { n: 1, speed: .2, up: 1.6, g: -1.4, life: .8, size: .17 });
    }
  }

  /* ---------- the party: who is here, who runs the monsters ---------- */
  function party() {                        // me first
    return [{ peer: api.myPeer(), age: run.age, x: me.x, y: me.y, z: me.z, alive: me.dead <= 0 && me.ghost <= 0, lives: run.lives, picked: run.picked, c: null }, ...api.mates()];
  }
  function nearestPlayer(x, z) {
    let best = null, d = Infinity;
    for (const q of party()) if (q.alive) { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = q; } }
    return best ?? { x: me.x, z: me.z, alive: false };
  }
  const older = (a, b) => (b.age > a.age + 400 || (Math.abs(b.age - a.age) <= 400 && b.peer < a.peer)) ? b : a;

  /* ---------- what goes over the network ---------- */
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const TYPE_KEYS = Object.keys(TYPES);
  function pack() {
    const c = { st: 'run', a: Math.round(run.age), seed: run.seed, floor: run.floor, lv: run.lives, pk: run.picked, boom: has('boom'), ob: run.asked ?? 0, fv: run.forever ? 1 : 0, sh: run.shards };
    if (!run.host) { c.hit = run.hits.filter(h => run.time - h.born < 1.5).map(h => [h.n, h.id, h.dmg, h.dx, h.dz, r1(h.knock), h.stun]); return c; }
    c.ph = run.phase;
    c.m = run.mobs.filter(m => !m.dead).slice(0, 26).map(m => [m.id, TYPE_KEYS.indexOf(m.type), r1(m.x), r1(m.z), r2(m.face), Math.max(0, Math.round(m.hp)), m.max, r2(m.wind), r1(m.strike), m.charging > 0 ? 1 : 0, m.stun > 0 ? 1 : 0, m.elite ? 1 : 0, m.d.colors.indexOf(m.color), r1(m.moving), r2(m.scale)]);
    const b = run.boss;
    c.b = b ? [BOSS_KEYS.indexOf(b.key), r1(b.x), r1(b.y), r1(b.z), r2(b.face), Math.max(0, Math.round(b.hp)), b.max, b.rage ? 1 : 0, b.def.moves.indexOf(b.move), r2(b.wind), r1(b.strike), r1(b.casting), r1(b.breathing), r1(b.charging), r1(b.air), r1(b.invuln), r2(b.squash), r1(b.moving), b.dead ? 1 : 0, b.fist ? [b.fist.side, r1(b.fist.x), r1(b.fist.y), r1(b.fist.z)] : 0] : 0;
    c.po = run.portal ? 1 : 0; c.ar = run.area;
    c.tt = r2(run.tt ?? 0); c.wv = run.stage ?? 1; c.pv = r1(run.prove ?? 0);
    c.k = run.killed.filter(k => run.time - k.born < 1.5).slice(-10).map(k => [k.id, k.by]);
    c.w = run.tele.slice(-8).map(w => [w.id, r1(w.x), r1(w.z), r1(w.r ?? 0), r2(w.dir ?? 0), r1(w.len ?? 0), r1(w.width ?? 0), r2(w.time), r2(w.t), w.color ?? '', w.fx ?? '', w.dmg ?? 0, w.knock ?? 0]);
    c.bl = run.blasts.filter(e => run.time - e.born < .7).slice(-6).map(e => [e.id, r1(e.x), r1(e.z), r1(e.r), r1(e.inner), r2(e.dir), r2(e.arc), e.dmg, e.knock]);
    c.bo = run.shotsSent.filter(e => run.time - e.born < .6).slice(-28).map(e => [e.id, r1(e.x), r1(e.y), r1(e.z), r2(e.dir), e.speed, e.color, e.dmg, e.size, Math.round((run.time - e.born) * 100)]);
    return c;
  }
  const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
  const rows = (list, n, max) => Array.isArray(list) ? list.slice(0, max).filter(r => Array.isArray(r) && r.length === n) : [];
  const nums = (r, ...skip) => r.every((v, i) => skip.includes(i) || num(v));
  const HEX = /^#[0-9a-f]{6}$/i;
  function mirror(host) {                   // guests copy the host's world
    const c = host.c;
    if (!c || c === run.lastPacket) return;
    run.lastPacket = c;
    const keep = new Set();
    for (const r of rows(c.m, 15, 26)) {
      const [id, type, x, z, face, hp, max, wind, strike, charging, stun, elite, color, moving, scale] = r;
      if (!nums(r) || !TYPE_KEYS[type] || !Number.isInteger(id)) continue;
      keep.add(id);
      let m = run.mobs.find(m => m.id === id);
      if (!m) {
        m = spawnMob(TYPE_KEYS[type], api.toCell(x), api.toCell(z), !!elite);
        run.seq = Math.max(run.seq, id); m.id = id; m.target.peer = 'm' + id; m.x = x; m.z = z;
        const tint = m.d.colors[color] ?? m.color;
        if (tint !== m.color) { scene.remove(m.rig.root); m.color = tint; m.rig = RIGS[m.type](tint); m.rig.root.scale.setScalar(m.scale); scene.add(m.rig.root); }
      }
      m.scale = scale; m.net = { x, z, face, moving }; m.hp = hp; m.max = max; m.wind = wind; m.strike = Math.max(m.strike, strike); m.charging = charging; m.stun = stun; m.awake = true;
    }
    for (const r of rows(c.k, 2, 10)) { const m = run.mobs.find(m => m.id === r[0]); if (m && !m.dead) { m.hp = 0; killFx(m, String(r[1])); } }
    for (let i = run.mobs.length - 1; i >= 0; i--) if (!run.mobs[i].dead && !keep.has(run.mobs[i].id)) { removeMob(run.mobs[i]); run.mobs.splice(i, 1); }
    const b = run.boss;
    if (b && Array.isArray(c.b) && c.b.length === 20 && nums(c.b, 19)) {
      const [, x, y, z, face, hp, max, rage, move, wind, strike, casting, breathing, charging, air, invuln, squash, moving, dead, fist] = c.b;
      b.net = { x, y, z, face, hp, max, rage, move: b.def.moves[move] ?? null, wind, strike, casting, breathing, charging, air, invuln, squash, moving, fist: Array.isArray(fist) && fist.length === 4 && nums(fist) ? { side: fist[0], x: fist[1], y: fist[2], z: fist[3] } : null };
      if (dead && !b.dead) { b.hp = 0; killBoss(); }
    } else if (b && !c.b && !b.dead && b.intro <= 0) { b.hp = 0; killBoss(); }
    if (num(c.tt)) run.tt = c.tt;
    if (num(c.wv)) run.stage = c.wv;
    if (num(c.pv)) run.prove = c.pv;
    if (run.layout && num(c.ar) && c.ar > run.area && c.ar <= 4) enterArea(c.ar, run.time < 2);
    if (c.po === 1 && !run.portal && !run.over) openPortal();
    for (const r of rows(c.w, 13, 8)) {
      const [id, x, z, rad, dir, len, width, time, t, color, fx, dmg, knock] = r;
      if (!nums(r, 0, 9, 10) || typeof id !== 'string' || run.seen.has('w' + id) || t >= time) continue;
      run.seen.add('w' + id);
      warn({ id, x, z, r: rad || undefined, dir, len, width, time, t, color: HEX.test(color) ? color : undefined, fx: String(fx), dmg, knock });
    }
    for (const r of rows(c.bl, 9, 6)) { const [id, x, z, rad, inner, dir, arc, dmg, knock] = r; if (nums(r, 0) && typeof id === 'string') blast({ id, x, z, r: rad, inner, dir, arc, dmg, knock }, true); }
    for (const r of rows(c.bo, 10, 28)) {
      const [id, x, y, z, dir, speed, color, dmg, size, age] = r;
      if (!nums(r, 0, 6) || typeof id !== 'string' || !HEX.test(color) || run.seen.has('b' + id)) continue;
      run.seen.add('b' + id); bolt(x, y, z, dir, speed, color, dmg, size, 2.6, id, age / 100);
    }
  }
  function mirrorMob(m, dt, t) {
    m.born = Math.min(1, m.born + dt * 2.4); m.target.flashT -= dt;
    if (m.dead) return stepMob(m, dt, t);
    const n = m.net;
    if (n) { const k = Math.min(1, dt * 14); m.x += (n.x - m.x) * k; m.z += (n.z - m.z) * k; m.face = turnTo(m.face, n.face, k); m.moving += (n.moving - m.moving) * Math.min(1, dt * 10); }
    m.strike = Math.max(0, m.strike - dt * 4.5);
    m.y = api.heightAt(m.x, m.z); m.gait += dt * m.d.speed * 1.6 * m.moving + (m.charging ? dt * 6 : 0);
    animateMob(m, dt, t);
    return true;
  }

  /* ---------- public ---------- */
  function targets() {
    const list = [];
    for (const m of run.mobs) if (!m.dead) list.push(m.target);
    if (run.boss && !run.boss.dead && run.boss.intro <= 0) list.push(run.boss.target);
    return list;
  }
  function start(join, forever) {                    // join: the host's packet, if a run is already under way
    run.stats = { might: 0, vit: 0, swift: 0, arc: 0 }; run.points = 0; showPoints();
    Object.assign(run, { on: true, floor: join ? join.floor : 1, lives: 3, level: 1, xp: 0, kills: 0, relics: [], over: false, choosing: false, combo: 0, comboT: 0, picked: 0, age: join ? -2000 : 0, host: !join, lastPacket: null, hits: [], hseq: 0, done: new Map(), eseq: 0, tag: Math.random().toString(36).slice(2, 5), time: 0, phase: 'play', wait: 0 });
    run.forever = join ? !!join.fv : !!forever;
    setSeed(join ? join.seed : 1 + (Math.random() * 1e6 | 0));
    me.swift = 0;
    loadFloor();
  }
  function stop() { clearFloor(); clearScenery(); world.clear(); fx.clear(); api.horizon(false); run.on = false; $('points').hidden = true; }
  function onDeath() {
    run.lives--;
    if (run.lives <= 0) { me.dead = 9999; if (party().length > 1) toast('Out of lives. Watching your party until the next floor.'); }
    else { me.dead = 2.5; toast(`${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`); if (party().length === 1) { for (const m of run.mobs) { m.awake = false; m.wind = 0; m.charging = 0; } clearDangers(); } }
  }
  function update(dt) {
    if (!run.on) return;
    run.time += dt; run.age += dt * 1000; run.comboT -= dt; run.cine -= dt;
    const all = party(), host = all.reduce(older);
    const wasHost = run.host; run.host = host === all[0];
    if (!run.host) {
      run.forever = !!host.c.fv;
      if (host.c.seed !== run.seed) { setSeed(host.c.seed); run.floor = host.c.floor; nextFloor(); }
      else if (host.c.floor !== run.floor) { run.floor = host.c.floor; nextFloor(); }
      run.phase = host.c.ph ?? 'play';
      mirror(host);
    } else {
      if (!wasHost) {                                             // take over cleanly: drop half-finished attacks
        toast('You are running the dungeon now');
        for (const m of run.mobs) { m.path = []; m.think = 0; m.rest = 1; m.kx = m.kz = m.wind = m.charging = 0; }
        const b = run.boss;
        if (b) { Object.assign(b, { cool: 1.5, move: null, wind: 0, casting: 0, breathing: 0, charging: 0, air: 0, fist: null, net: null }); b.y = 0; b.queue ??= []; }
      }
      for (const q of all.slice(1)) if (q.c.ob === run.floor) startChallenge();
      for (const q of all.slice(1)) {                               // apply the hits guests report
        let done = run.done.get(q.peer) ?? 0;
        for (const r of rows(q.c.hit, 7, 16).sort((a, b) => a[0] - b[0])) {
          const [n, id, dmg, dx, dz, knock, stun] = r;
          if (!nums(r) || n <= done || dmg < 0 || dmg > 2000) continue;
          done = n; applyHit(id, dmg, dx, dz, knock, stun, q.peer);
        }
        run.done.set(q.peer, done);
      }
    }
    if (run.phase === 'play' && run.portal && run.portal.open >= 1 && run.host && all.some(q => q.alive && Math.hypot(q.x - run.portal.x, q.z - run.portal.z) < 1.3)) { run.phase = 'relic'; run.wait = 25; }
    if (run.phase === 'relic') {
      if (!run.choosing && run.picked !== run.floor) { flash('#bff6ff'); tone(200, 1600, .5, 'sine', .18); chooseRelic(); }
      if (run.host) { run.wait -= dt; if (run.picked === run.floor && (all.every(q => q.picked === run.floor) || run.wait <= 0) || run.wait <= -1) { run.floor++; nextFloor(); } }
    }
    for (let k = timers.length - 1; k >= 0; k--) if ((timers[k].t -= dt) <= 0) timers.splice(k, 1)[0].f();
    if (has('regen') && me.dead <= 0) me.hp = Math.min(100, me.hp + dt * 1.6 * has('regen'));
    for (let k = run.mobs.length - 1; k >= 0; k--) {
      const m = run.mobs[k];
      if ((run.cine > 0 || run.phase !== 'play' || (run.temple && run.gaze)) && !m.dead) { m.rig.pose(m, run.time); continue; }
      if (!(run.host ? stepMob : mirrorMob)(m, dt, run.time)) { removeMob(m); run.mobs.splice(k, 1); }
    }
    if (run.phase !== 'play') clearDangers();
    stepBoss(dt, run.time); stepWarnings(dt); stepBolts(dt);
    stepAllies(dt); if (run.layout) { world.update(dt, me, (x, z) => api.solid(api.toCell(x), api.toCell(z))); stepJourney(dt); } if (run.temple) stepTemple(dt);
    for (const list of [run.blasts, run.shotsSent, run.killed]) while (list.length && run.time - list[0].born > 2) list.shift();
    if (run.lives <= 0 && me.dead > 0) { const friend = all.find(q => q.alive); if (friend) { me.x = friend.x; me.z = friend.z; me.y = friend.y ?? 0; } }
    if (!run.over && all.every(q => q.lives <= 0)) { run.over = true; api.ending(false, summary()); }
    const left = run.mobs.filter(m => !m.dead).length;
    if (run.host && !run.over && !run.boss && !run.portal && !run.layout && run.cine <= 0 && (run.floor % 3 === 0 || (run.temple ? run.stage >= 4 && left === 0 : left <= 2))) openPortal();
    if (run.wantsPrize === run.floor && run.mobs.some(m => m.elite && !m.dead)) run.fighting = true;
    if (run.wantsPrize === run.floor && run.fighting && !run.mobs.some(m => m.elite && !m.dead)) { run.wantsPrize = run.fighting = 0; run.points += 2; showPoints(); api.callout('CHALLENGE WON'); const e = run.events.find(e => e.kind === 'obelisk'); if (e) api.drop(e.x, e.z + 1.6, [api.lootWeapon(run.floor + 5), 44, 43, 43, 43]); }
    const p = run.portal;
    if (p) {
      p.open = Math.min(1, p.open + dt * 1.5);
      p.g.scale.setScalar(outBack(p.open));
      p.rings.forEach((r, k) => { r.rotation.y = run.time * (2 + k); r.rotation.x = Math.sin(run.time * 1.4 + k) * .6; });
      if (Math.random() < dt * 25) emit(p.x + rand(-1, 1), 0, p.z + rand(-1, 1), ['#7ef9ff', '#b06bff', '#fff'], { n: 1, speed: .2, up: 3, g: -1, life: 1 });
    }
    // HUD
    const goal = run.boss ? 'Defeat the boss' : p ? 'Find the portal' : run.layout ? goalText() : run.temple ? (run.stage >= 4 ? 'Claim your reward' : run.gaze ? 'DO NOT MOVE' : run.stage === 3 ? `Hold the altar · ${Math.min(10, Math.floor(run.prove))} of 10` : run.stage === 2 ? 'Praise him when called' : 'Worship: be still when watched') : `Monsters left: ${Math.max(0, left - 2)}`;
    const text = `Floor ${run.floor} · ${run.biome.name}|${'♥'.repeat(Math.max(0, run.lives))}  Lv ${run.level}  ★+${tier()}|${goal}`;
    if (text !== run.hudText) { run.hudText = text; const [a, b, c] = text.split('|'); $('crawlFloor').textContent = a; $('crawlStats').textContent = b; $('crawlGoal').textContent = c; }
    $('xpFill').style.width = run.xp / (run.level * 40) * 100 + '%';
  }
  const v = new THREE.Vector3();
  function placeBars(camera, W, H) {                // health bars over hurt monsters, arrow to the portal
    for (const m of run.mobs) {
      if (m.dead) continue;
      v.set(m.x, m.y + m.target.height, m.z).project(camera);
      const show = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && (m.hp < m.max || m.elite) && camera.position.distanceTo(m.rig.root.position) < 22;
      m.bar.hidden = !show;
      if (show) { m.bar.style.left = (v.x + 1) / 2 * W + 'px'; m.bar.style.top = (1 - v.y) / 2 * H + 'px'; m.fill.style.width = m.hp / m.max * 100 + '%'; }
    }
    const goal = run.portal ?? (run.layout ? goalTarget() : run.mobs.filter(m => !m.dead).length <= 6 ? run.mobs.find(m => !m.dead) : null), arrow = $('arrow');
    if (!goal) { arrow.hidden = true; return; }
    const gy = api.heightAt(goal.x, goal.z) + 1; v.set(goal.x, gy, goal.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > 0; v.set(goal.x, gy, goal.z).project(camera);
    const off = behind || Math.abs(v.x) > .85 || Math.abs(v.y) > .8;
    arrow.hidden = !off;
    if (off) { const a = Math.atan2(behind ? -v.x : v.x, behind ? -Math.abs(v.y) - .2 : v.y); arrow.style.left = (50 + Math.sin(a) * 36) + '%'; arrow.style.top = (50 - Math.cos(a) * 30) + '%'; arrow.style.rotate = a + 'rad'; arrow.style.color = run.portal ? '#7ef9ff' : '#ff5d5d'; }
  }
  // boss entrances and deaths get their own camera
  function cameraShot(camera) {
    const b = run.boss;
    if (!b || !(b.intro > .5 || b.dead)) return false;
    const h = b.def.height, k = b.dead ? Math.min(1, b.dead / 2.4) : Math.min(1, (3.4 - b.intro) / 2.9);
    const a = (b.dead ? .9 - k * 1.2 : -1 + k * 1.3), d = h * 1.25 + 3.2 - ease(k) * 1.2;
    const y = b.rig.world ? 2 : h * .55;
    camera.position.set(b.x + Math.sin(a) * d, y + .6 + ease(k) * 2.2, b.z + Math.cos(a) * d);
    camera.lookAt(b.x, y, b.z);
    return true;
  }
  const lock = () => run.boss && !run.boss.dead && run.boss.intro <= .5 ? run.boss : null;
  return { setSeed, tilt: () => run.temple ? -.6 : run.open ? -.36 : 0, lift: () => run.temple && !run.boss ? 4.4 : run.open ? .7 : 0, pull: () => run.temple ? 1.6 : 1, forceTemple: f => run.forceTemple = f, interact, nearLabel, spend, stat, isOpen: () => run.open || run.temple, cameraShot, lock, pack, run, start, stop, isHost: () => run.host, update, targets, hit: hitMob, onDeath, placeBars, tier, has, spawnMob, startBoss, openPortal, loadFloor, BOSSES: Object.keys(BOSSES) };
}
