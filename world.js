// Outdoor floors: a journey north through walled areas, with gates, side paths, set pieces and living scenery.
export function createWorld(THREE, scene, kit, { emit, fx, toWorld }) {
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- six lands ---------- */
  const theme = o => ({ wallH: .9, noTorch: true, leaf: true, flame: ['#ffcf4a', '#fff6c8'], ...o });
  const REALMS = [
    { name: 'Skyreach Meadows', style: 'meadow', gen: 'realm', open: true, dress: 'meadow', river: true,
      theme: theme({ water: [.35, .75, 1], sky: '#bfe4ff', brick: [96, 112, 84], floor: [104, 162, 74], light: [.7, .6, .3], base: [1, .97, .88], air: ['#fff7a8', '#ffffff', '#ffd1f0'] }),
      skyTop: '#2f74d8', sun: '#fff2b8', rock: ['#8d8a92', '#7c7a84', '#9c98a0'], cap: ['#5aa83e', '#6cbc48'], capKind: 'leaf', leaves: ['#3f8f3a', '#55a844', '#74c050', '#2f7a40'], trunk: '#6a4830', roof: ['#b8423a', '#3c5ea8', '#3a8a5c', '#c8862c'], wall: '#e6d6ae', path: '#c8b48c', mountains: ['#8fb4dc', '#6a94c4'],
      names: ['Hearthwick Village', 'The River Crossing', 'Miller’s Rise', 'Skyreach Gate'], sets: [['house', 'house', 'house', 'well', 'wagon', 'crates', 'tree'], ['tree', 'tree', 'ruin', 'tower', 'rock', 'tree'], ['windmill', 'house', 'hay', 'hay', 'tree', 'crates'], ['statue', 'statue', 'tower', 'tower', 'pillar', 'pillar']] },
    { name: 'The Elderwood', style: 'forest', gen: 'realm', open: true, dress: 'meadow',
      theme: theme({ sky: '#a8d4c0', brick: [74, 92, 66], floor: [76, 122, 64], light: [.6, .7, .4], base: [.8, .92, .76], air: ['#d8ff8a', '#fff7a8'] }),
      skyTop: '#3f7aa0', sun: '#e8ffc0', rock: ['#6f7a68', '#5f6a5c', '#7d8874'], cap: ['#3f8a3a', '#4f9a40'], capKind: 'leaf', leaves: ['#2a6a38', '#3a8442', '#54a04a', '#23583a'], trunk: '#5c3f2a', roof: ['#5a7a3a', '#7a4a2a'], wall: '#c8b890', path: '#a89070', mountains: ['#5a8a80', '#3f6a68'],
      names: ['The Mossgate', 'Lantern Glade', 'The Sleeping Stones', 'Heart of the Elderwood'], sets: [['bigtree', 'tree', 'tree', 'rock', 'ruin', 'mushroom'], ['tent', 'tree', 'bigtree', 'lamp', 'lamp', 'mushroom'], ['henge', 'rock', 'bigtree', 'ruin', 'mushroom'], ['bigtree', 'bigtree', 'statue', 'statue', 'mushroom', 'mushroom']] },
    { name: 'The Fallen Kingdom', style: 'kingdom', gen: 'realm', open: true, dress: 'meadow', river: true,
      theme: theme({ water: [.2, .4, .7], sky: '#e8b4a8', brick: [104, 100, 108], floor: [124, 132, 100], light: [.6, .45, .3], base: [.95, .84, .8], air: ['#ffd9a0'] }),
      skyTop: '#4a4488', sun: '#ffb070', rock: ['#8c8694', '#7c7684', '#9a94a2'], cap: ['#a29cac', '#8c8696'], capKind: 'brick', leaves: ['#8a6a30', '#a87c34', '#6a7a38'], trunk: '#4a3426', roof: ['#6a3440', '#3a4478'], wall: '#cfc0b0', path: '#948c94', mountains: ['#8a6088', '#66486e'],
      names: ['The Outer Ward', 'The Broken Moat', 'Courtyard of Kings', 'The Throne Approach'], sets: [['house', 'ruin', 'ruin', 'wagon', 'crates', 'banner'], ['tower', 'ruin', 'banner', 'banner', 'rock'], ['fountain', 'statue', 'statue', 'house', 'ruin', 'banner'], ['tower', 'tower', 'statue', 'statue', 'banner', 'banner']] },
    { name: 'Crystal Wilds', style: 'crystal', gen: 'realm', open: true, dress: 'shroom', river: true,
      theme: theme({ water: [.45, .2, 1], sky: '#2a1c5a', brick: [80, 66, 130], floor: [62, 78, 128], flame: ['#3dffd0', '#d0fff0'], light: [.3, .9, .8], base: [.7, .66, 1], air: ['#3dffd0', '#ff6adf', '#8fe4ff'] }),
      skyTop: '#080620', sun: '#c8b8ff', stars: true, rock: ['#4a3f78', '#3a3064', '#5a4c90'], cap: ['#6a5ab0', '#5a4a9a'], capKind: 'crack', leaves: ['#3dd8c0', '#8a6aff', '#ff6adf', '#5ab0ff'], trunk: '#2c2450', roof: ['#5a3a9a', '#2a6a9a'], wall: '#8a7ac0', path: '#8c80c8', mountains: ['#3a2a72', '#291d54'], crystals: ['#3dffd0', '#8a6aff', '#ff6adf', '#5ac8ff'],
      names: ['The Glimmer Shelf', 'The Void Rift', 'The Singing Geodes', 'The Prism Crown'], sets: [['crystal', 'crystal', 'rock', 'mushroom', 'mushroom', 'obelisk'], ['crystal', 'crystal', 'obelisk', 'rock'], ['henge', 'crystal', 'crystal', 'mushroom', 'crystal'], ['obelisk', 'obelisk', 'crystal', 'crystal', 'statue', 'statue']] },
    { name: 'Sunset Dunes', style: 'dunes', gen: 'realm', open: true, dress: 'desert',
      theme: theme({ sky: '#ffc08a', brick: [176, 116, 76], floor: [220, 168, 104], flame: ['#ff8a1e', '#fff0a0'], light: [.6, .4, .2], base: [1, .86, .72], air: ['#ffd9a0'] }),
      skyTop: '#7a4a8a', sun: '#ffe0a0', rock: ['#c88e62', '#b47a52', '#d8a476'], cap: ['#e8c088', '#d8ac74'], capKind: 'sand', leaves: ['#5a8a3a', '#6e9c40'], trunk: '#8a6240', roof: ['#a8503a', '#d09040'], wall: '#e0bc88', path: '#c89c68', mountains: ['#b86a70', '#8a4a66'],
      names: ['The Caravan Rest', 'The Ribcage Road', 'The Sunken Court', 'Steps of the Sun King'], sets: [['tent', 'tent', 'wagon', 'crates', 'palm', 'palm', 'well'], ['ribs', 'ribs', 'ribs', 'ribs', 'rock'], ['ruin', 'ruin', 'pillar', 'pillar', 'fountain', 'palm'], ['obelisk', 'obelisk', 'statue', 'statue', 'pillar', 'pillar']] },
    { name: 'Frostfall Pass', style: 'tundra', gen: 'realm', open: true, dress: 2,
      theme: theme({ sky: '#c8e0f4', brick: [130, 158, 190], floor: [198, 214, 232], flame: ['#3db8ff', '#e8fbff'], light: [.4, .6, .9], base: [.86, .9, 1], air: ['#ffffff'] }),
      skyTop: '#3c5c9c', sun: '#ffffff', rock: ['#7c8ca8', '#6a7a98', '#90a0bc'], cap: ['#f4f8ff', '#e4eefc'], capKind: 'snow', leaves: ['#2c5c58', '#387068', '#24484c'], trunk: '#4a3a34', roof: ['#3a5a8a', '#8a3a44'], wall: '#cfd8e4', path: '#a8b8d0', mountains: ['#9ab4d8', '#7490bc'], crystals: ['#bfe9ff', '#7ad8ff'],
      names: ['The Lumber Camp', 'The Frozen Ford', 'Vigil of the Fallen', 'The Winter Gate'], sets: [['house', 'house', 'pine', 'pine', 'crates', 'wagon'], ['pine', 'pine', 'rock', 'crystal', 'ruin'], ['statue', 'statue', 'statue', 'ruin', 'crystal', 'pine'], ['tower', 'tower', 'crystal', 'crystal', 'pillar', 'pillar']] }
  ];

  // footprint in cells; `edge` pieces hug the walls, the rest give cover
  const SIZE = { house: [4, 4, 1], windmill: [3, 3, 1], tower: [3, 3, 1], bigtree: [3, 3, 1], tree: [2, 2, 1], pine: [2, 2, 1], palm: [1, 1, 1], rock: [2, 2, 0], ruin: [4, 1, 0], well: [2, 2, 0], wagon: [3, 2, 1], crates: [2, 1, 1], hay: [2, 2, 1], statue: [2, 2, 1], pillar: [1, 1, 0], tent: [3, 3, 1], crystal: [2, 2, 1], obelisk: [1, 1, 0], henge: [1, 1, 0], mushroom: [2, 2, 1], lamp: [1, 1, 0], banner: [1, 1, 1], fountain: [3, 3, 0], ribs: [1, 1, 1] };
  const BANDS = [[46, 57], [31, 43], [16, 28], [3, 13]];
  const STEP = 1.6;                                  // each area stands this much higher than the one before

  /* ---------- planning the ground ---------- */
  function plan(realm, R, N) {
    const g = Array.from({ length: N }, () => Array(N).fill(1));
    const land = { pits: new Set(), bridges: new Set(), props: new Map(), sets: [] };
    const key = (i, j) => i * N + j, inside = (i, j) => i > 1 && j > 1 && i < N - 2 && j < N - 2;
    const open = (i, j) => { if (inside(i, j)) g[i][j] = 0; };
    const side = R() < .5 ? 1 : -1;
    const centres = [0, 1, 2, 3].map(k => ({ i: 30 + [0, -4, 4, 0][k] * side + (R() * 3 - 1 | 0), j: (BANDS[k][0] + BANDS[k][1]) / 2 }));
    const halves = [12, 13, 13, 11];
    centres.forEach((c, k) => {
      const hh = (BANDS[k][1] - BANDS[k][0]) / 2 + .4, hw = halves[k], wob = R() * 6;
      for (let i = Math.floor(c.i - hw - 2); i <= c.i + hw + 2; i++) for (let j = BANDS[k][0]; j <= BANDS[k][1]; j++) {
        const dx = (i - c.i) / (hw * (1 + Math.sin(j * .9 + wob) * .07)), dz = (j - c.j) / hh;
        if (dx ** 4 + dz ** 4 <= 1.12) open(i, j);
      }
    });
    // passes between areas, each with a gate across it
    const gates = [0, 1, 2].map(k => {
      const gi = Math.round((centres[k].i + centres[k + 1].i) / 2), top = BANDS[k + 1][1], bottom = BANDS[k][0];
      for (let i = gi - 2; i <= gi + 2; i++) for (let j = top - 1; j <= bottom + 1; j++) open(i, j);
      const b = bottom - 2;                          // the two rows that shut
      for (let j = b; j <= b + 1; j++) for (const i of [gi - 4, gi - 3, gi + 3, gi + 4]) if (inside(i, j)) g[i][j] = 1;
      const cells = [];
      for (let i = gi - 2; i <= gi + 2; i++) for (let j = b; j <= b + 1; j++) cells.push([i, j]);
      return { k, i: gi, j: b, cells, x: toWorld(gi), z: toWorld(b) + .75 };
    });
    // a hidden side path off each of the first three areas
    const nooks = [0, 1, 2].map(k => {
      const c = centres[k], s = k === 0 ? -side : c.i < 30 ? 1 : -1;
      const ni = clamp(c.i + s * (halves[k] + 7), 7, N - 8), nj = Math.round(c.j + (k === 1 ? -1 : 1));
      for (let i = Math.min(c.i + s * (halves[k] - 3), ni); i <= Math.max(c.i + s * (halves[k] - 3), ni); i++) for (let j = nj - 1; j <= nj + 1; j++) open(i, j);
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b <= 19) open(ni + a, nj + b);
      return { k, i: ni, j: nj, side: s };
    });
    const start = [centres[0].i, 55], exit = [centres[3].i, 6];
    // the route through, and the clear lane nothing is ever built on
    const route = [start];
    gates.forEach((gate, k) => route.push([Math.round((route.at(-1)[0] + gate.i) / 2), Math.round(centres[k].j)], [gate.i, gate.j + 3], [gate.i, gate.j - 2]));
    route.push([centres[3].i, Math.round(centres[3].j)], exit);
    const lane = new Set();
    for (let s = 0; s < route.length - 1; s++) {
      const [a, b] = route[s], [c, d] = route[s + 1], steps = Math.max(Math.abs(c - a), Math.abs(d - b)) * 2 + 1;
      for (let t = 0; t <= steps; t++) { const i = Math.round(a + (c - a) * t / steps), j = Math.round(b + (d - b) * t / steps); for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) lane.add(key(i + x, j + y)); }
    }
    // water or a rift cutting across the second area, crossed by bridges
    if (realm.river) {
      const c = centres[1], at = i => Math.round(c.j + Math.sin(i * .35) * 1.2);
      const spans = [];
      for (let i = 2; i < N - 2; i++) for (let w = -1; w <= 1; w++) { const j = at(i) + w; if (g[i][j] === 0 && Math.abs(i - c.i) <= halves[1] + 1) { if (lane.has(key(i, j))) spans.push([i, j]); else { g[i][j] = 1; land.pits.add(key(i, j)); } } }
      for (const [i, j] of spans) land.bridges.add(key(i, j));
      const s = R() < .5 ? -1 : 1;                   // a second, narrower crossing off the main road
      for (let i = c.i + s * 9; i <= c.i + s * 9 + 1; i++) for (let w = -2; w <= 2; w++) { const k2 = key(i, at(i) + w); if (land.pits.delete(k2)) { g[i][at(i) + w] = 0; land.bridges.add(k2); } }
    }
    // set pieces
    const taken = new Set();
    const gateZone = (i, j) => gates.some(q => Math.abs(i - q.i) <= 5 && j >= q.j - 3 && j <= q.j + 4);
    centres.forEach((c, k) => {
      for (const kind of realm.sets[k]) {
        const [w, h, edge] = SIZE[kind];
        for (let tries = 0; tries < 260; tries++) {
          const i = Math.round(c.i + (R() * 2 - 1) * halves[k]), j = Math.round(BANDS[k][0] + R() * (BANDS[k][1] - BANDS[k][0]));
          let fits = inside(i, j) && inside(i + w - 1, j + h - 1), walls = 0;
          for (let a = -1; a <= w && fits; a++) for (let b = -1; b <= h && fits; b++) {
            const x = i + a, y = j + b, k2 = key(x, y), core = a >= 0 && b >= 0 && a < w && b < h;
            if (core && (g[x]?.[y] !== 0 || lane.has(k2) || taken.has(k2) || land.bridges.has(k2) || gateZone(x, y))) fits = false;
            else if (!core && (taken.has(k2) || land.bridges.has(k2))) fits = false;
            else if (!core && g[x]?.[y] === 1) walls++;
          }
          if (!fits || (edge && tries < 200 && !walls)) continue;
          for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) { g[i + a][j + b] = 1; taken.add(key(i + a, j + b)); }
          land.sets.push({ kind, i, j, w, h, k });
          break;
        }
      }
    });
    // everything you cannot walk on is drawn here, not by the engine
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (g[i][j] && !land.pits.has(key(i, j))) land.props.set(key(i, j), 3);
    const zb = gates.map(q => q.z);
    const terrain = (x, z) => {
      let h = .2 + Math.sin(x * .31 + z * .13) * .1 + Math.cos(z * .27 - x * .11) * .1;
      for (const b of zb) h += STEP * smooth((b + 4.5 - z) / 9);
      return h;
    };
    // where each area's monsters stand and its objective sits
    const kinds = ['hunt', 'nests', 'seal', 'cages'];
    for (let a = 3; a > 0; a--) { const b = R() * (a + 1) | 0; [kinds[a], kinds[b]] = [kinds[b], kinds[a]]; }
    const areas = centres.map((c, k) => {
      const cells = [];
      for (let i = 2; i < N - 2; i++) for (let j = BANDS[k][0]; j <= BANDS[k][1]; j++) if (!g[i][j] && !land.bridges.has(key(i, j)) && Math.abs(i - c.i) <= halves[k] + 1 && !gateZone(i, j) && Math.hypot(i - start[0], j - start[1]) > 7) cells.push([i, j]);
      for (let a = cells.length - 1; a > 0; a--) { const b = R() * (a + 1) | 0; [cells[a], cells[b]] = [cells[b], cells[a]]; }
      const points = [];
      for (const p of cells) { if (points.length === 3) break; if (points.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 7) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => !g[p[0] + x][p[1] + y])) points.push(p); }
      while (points.length < 3) points.push(cells[points.length] ?? [c.i, Math.round(c.j)]);
      const middle = cells.reduce((best, p) => Math.hypot(p[0] - c.i, p[1] - c.j) < Math.hypot(best[0] - c.i, best[1] - c.j) ? p : best, cells[0]);
      return { k, name: realm.names[k], kind: k === 3 ? 'champion' : kinds[k], cells, points, middle, ci: c.i, cj: c.j };
    });
    const spots = areas.flatMap(a => a.cells.slice(8, 20));
    return { g, start, exit, hazards: [], spots, land, terrain, areas, gates, nooks, route, lane, N };
  }

  /* ---------- building it ---------- */
  let root = null, t = 0, ground = () => 0, wind = { value: 0 };
  const animated = [], gateViews = [], beacons = [], sockets = [];
  let vaultDoor = null;
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const smoke = (x, y, z, c = ['#d8d0d8', '#a8a0ac'], rate = 2.4) => animated.push(dt => { if (Math.random() < dt * rate) emit(x + rand(-.2, .2), y, z + rand(-.2, .2), c, { n: 1, speed: .25, up: 1, g: -.5, life: 2.6, size: .3 }); });
  const flame = (x, y, z, c = ['#ff5a1f', '#ffb02e', '#ffe08a'], big = 1) => animated.push(dt => { if (Math.random() < dt * 14 * big) emit(x + rand(-.15, .15) * big, y, z + rand(-.15, .15) * big, c, { n: 1, speed: .2, up: 1.6, g: -1.4, life: .55, size: .15 * big }); });

  function build(layout, realm, R) {
    clear();
    root = new THREE.Group(); scene.add(root);
    const N = layout.N, { g: cells, land, gates, areas, nooks } = layout;
    ground = layout.terrain;
    const key = (i, j) => i * N + j;
    const pick = a => a[R() * a.length | 0], rr = (a, b) => a + R() * (b - a);
    // a few big meshes: one per stretch of the map so the hidden ones are skipped
    const chunks = Array.from({ length: 5 }, () => kit.builder(1)), lamps = kit.builder(1), far = kit.builder(.25);
    const at = z => chunks[clamp(Math.floor((z + 46) / 18.5), 0, 4)];
    const B = (x, y, z, w, h, d, c, k = 'plain', ry = 0, rx = 0, rz = 0) => at(z).box(x, y, z, w, h, d, c, k, rx, ry, rz, 0);
    const L = (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) => lamps.box(x, y, z, w, h, d, c, 'plain', rx, ry, rz);
    const walkable = (i, j) => i >= 0 && j >= 0 && i < N && j < N && (!cells[i][j] || land.bridges.has(key(i, j)));
    const built = new Set();
    for (const s of land.sets) for (let a = 0; a < s.w; a++) for (let b = 0; b < s.h; b++) built.add(key(s.i + a, s.j + b));
    const style = realm.style;

    /* cliffs, ramparts and forests that hem the route in */
    const cliff = (x, z, base, top, snug) => {
      const tall = top - base, n = Math.max(1, Math.round(tall / 1.7));
      let y = base;
      for (let s = 0; s < n; s++) {
        const h = tall / n, w = 1.62 + rr(-.08, .34) - (snug ? .1 : 0) - s * .07;
        B(x + rr(-.14, .14), y + h / 2, z + rr(-.14, .14), w, h + .06, w, pick(realm.rock), style === 'kingdom' ? 'brick' : style === 'crystal' ? 'crack' : 'stone', rr(-.14, .14));
        y += h;
      }
      B(x, y + .14, z, 1.66, .3, 1.66, pick(realm.cap), realm.capKind, rr(-.08, .08));
      if (style === 'kingdom') { if (R() < .55) B(x, y + .65, z, .8, .75, .8, pick(realm.rock), 'brick'); return y; }
      if (R() < .3) B(x + rr(-.4, .4), y + .5, z + rr(-.4, .4), .5, .42, .5, pick(realm.rock), 'stone', rr(0, 1.5), rr(-.2, .2));
      if ((style === 'meadow' || style === 'forest') && R() < .4) for (let v = 0; v < 3; v++) { const len = rr(.4, 1.3); B(x + rr(-.7, .7), y - len / 2, z + .86, .14, len, .05, pick(realm.leaves), 'leaf'); }
      if (style === 'tundra' && R() < .4) for (let v = 0; v < 3; v++) { const len = rr(.3, .9); B(x + rr(-.7, .7), y - len / 2, z + .86, .13, len, .13, '#d8f0ff', 'snow'); }
      if (style === 'crystal' && R() < .22) crystal(x + rr(-.3, .3), y + .2, z + rr(-.3, .3), rr(.5, 1.6));
      return y;
    };
    function crystal(x, y, z, size, hue = pick(realm.crystals ?? ['#8ad8ff'])) {
      L(x, y + size * .5, z, size * .26, size, size * .26, hue, rr(0, 1.5), rr(-.14, .14), rr(-.14, .14));
      L(x, y + size * 1.06, z, size * .14, size * .2, size * .14, '#ffffff', .78);
      for (let k = 0; k < 2; k++) { const a = rr(0, 6.28); L(x + Math.sin(a) * size * .25, y + size * .26, z + Math.cos(a) * size * .25, size * .14, size * .55, size * .14, hue, a, Math.cos(a) * .5, -Math.sin(a) * .5); }
    }
    const tree = (x, y, z, size = 1) => {
      const h = 3.4 * size;
      B(x, y + h * .35, z, .72 * size, h * .72, .72 * size, realm.trunk, 'bark', rr(0, 1.5), rr(-.05, .05), rr(-.05, .05));
      B(x, y + h * .82, z, .46 * size, h * .42, .46 * size, realm.trunk, 'bark', rr(0, 1.5), rr(-.12, .12), rr(-.12, .12));
      for (let k = 0; k < 4; k++) { const a = k * 1.57 + rr(-.3, .3); B(x + Math.sin(a) * .5 * size, y + .16, z + Math.cos(a) * .5 * size, .24 * size, .32 * size, .66 * size, realm.trunk, 'bark', a, .25); }
      for (let k = 0; k < 2; k++) { const a = rr(0, 6.28); B(x + Math.sin(a) * .7 * size, y + h * .74, z + Math.cos(a) * .7 * size, .2 * size, .2 * size, 1.3 * size, realm.trunk, 'bark', a, -.45); }
      B(x, y + h * 1.1, z, 2.5 * size, 1.15 * size, 2.5 * size, realm.leaves[0], 'leaf', rr(0, 1.5));
      for (let k = 0; k < 7; k++) { const a = k * .9 + rr(0, .5), d = rr(.6, 1.45) * size, w = rr(.9, 1.6) * size; B(x + Math.sin(a) * d, y + h * rr(.92, 1.34), z + Math.cos(a) * d, w, w * .72, w, pick(realm.leaves), 'leaf', rr(0, 1.5), rr(-.15, .15), rr(-.15, .15)); }
      B(x, y + h * 1.46, z, 1.25 * size, .7 * size, 1.25 * size, realm.leaves[2] ?? realm.leaves[0], 'leaf', rr(0, 1.5));
    };
    const pine = (x, y, z, size = 1) => {
      B(x, y + .7 * size, z, .46 * size, 1.5 * size, .46 * size, realm.trunk, 'bark');
      for (let k = 0; k < 5; k++) { const w = (2.3 - k * .42) * size, ry = k * .5 + rr(0, .4); B(x, y + (1.3 + k * .62) * size, z, w, .5 * size, w, pick(realm.leaves), 'leaf', ry); B(x, y + (1.6 + k * .62) * size, z, w * .66, .12 * size, w * .66, '#eef6ff', 'snow', ry); }
      B(x, y + 4.5 * size, z, .26 * size, .55 * size, .26 * size, '#eef6ff', 'snow', .78);
    };
    const colossal = (x, y, z, h) => {
      B(x, y + h / 2 - 1, z, 2.3, h, 2.3, realm.trunk, 'bark', rr(0, 1.5));
      B(x, y + h / 2 - 1, z, 2.0, h, 2.0, realm.trunk, 'bark', rr(0, 1.5) + .78);
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + rr(0, .5); B(x + Math.sin(a) * 1.5, y + .4, z + Math.cos(a) * 1.5, .7, 1.1, 2, realm.trunk, 'bark', a, .3); B(x + Math.sin(a) * 1.05, y + 2, z + Math.cos(a) * 1.05, .45, 2.8, .45, realm.trunk, 'bark', a, -Math.cos(a) * 0); }
      for (let k = 0; k < 7; k++) { const a = rr(0, 6.28), d = rr(0, 3.8), w = rr(3, 5.6); B(x + Math.sin(a) * d, y + h - 2 + rr(-1, 3), z + Math.cos(a) * d, w, rr(1.4, 2.6), w, pick(realm.leaves), 'leaf', rr(0, 1.5)); }
      if (R() < .5) { const a = rr(0, 6.28), len = rr(2, 5); B(x + Math.sin(a) * 2.6, y + h - 3 - len / 2, z + Math.cos(a) * 2.6, .1, len, .1, '#4a8a3a', 'leaf'); L(x + Math.sin(a) * 2.6, y + h - 3 - len, z + Math.cos(a) * 2.6, .28, .34, .28, '#ffe88a'); }
    };

    const near = (i, j, d) => { for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (walkable(i + a, j + b)) return true; return false; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k2 = key(i, j);
      if (!cells[i][j] || land.pits.has(k2) || built.has(k2)) continue;
      const x = toWorld(i), z = toWorld(j), y = ground(x, z);
      if (near(i, j, 1)) {
        const northWall = walkable(i, j + 1) || walkable(i - 1, j + 1) || walkable(i + 1, j + 1), southWall = walkable(i, j - 1);
        if (gates.some(q => Math.abs(i - q.i) === 3 && (j === q.j || j === q.j + 1))) continue;           // the gatehouse stands here
        const h = southWall && !northWall ? rr(.7, 1.3) : northWall ? rr(3.4, 5) : rr(2.2, 3.8);
        cliff(x, z, -1.5, y + h, false);
      } else if (near(i, j, 3)) {
        const south = walkable(i, j - 2) || walkable(i, j - 3);
        if (south || (i + j * 3) % 4) { if (R() < (south ? .35 : .5)) cliff(x, z, -1.5, y + (south ? rr(.5, 1.4) : rr(3.5, 7)), true); continue; }
        cliff(x, z, -1.5, y + rr(1.5, 3), true);
        if (style === 'forest') colossal(x, y + 1.5, z, rr(10, 16));
        else if (style === 'meadow') tree(x, y + 2, z, rr(1, 1.7));
        else if (style === 'tundra') pine(x, y + 2, z, rr(1, 1.7));
        else if (style === 'crystal') crystal(x, y + 2, z, rr(3, 8));
        else if (style === 'kingdom' && R() < .3) { const h = rr(6, 9); B(x, y + h / 2, z, 2.6, h, 2.6, pick(realm.rock), 'brick'); for (let s = 0; s < 4; s++) B(x, y + h + .4 + s * .7, z, 3.2 - s * .8, .75, 3.2 - s * .8, pick(realm.roof), 'roof'); L(x, y + h * .65, z + 1.33, .4, .8, .06, '#ffcf6a'); }
        else if (style === 'dunes') cliff(x, z, -1.5, y + rr(3, 9), true);
      } else if ((i * 7 + j * 13) % 11 === 0) {       // thinning scenery further out
        const h = rr(2, 6);
        if (style === 'forest') colossal(x, y - .5, z, rr(9, 15));
        else if (style === 'meadow' || style === 'kingdom') { B(x, y + .2, z, 3.4, 1.4, 3.4, pick(realm.cap), 'leaf'); tree(x, y + .8, z, rr(1.1, 1.8)); }
        else if (style === 'tundra') pine(x, y, z, rr(1.2, 2.2));
        else if (style === 'crystal') crystal(x, y, z, h * 1.3);
        else { B(x, y + h / 2 - .5, z, rr(2.5, 4), h, rr(2.5, 4), pick(realm.rock), 'stone', rr(0, 1.5)); B(x, y + h - .3, z, 2, .5, 2, pick(realm.cap), realm.capKind); }
      }
    }
    // the world carries on beyond the grid, standing on solid ground
    for (let k = 0; k < 130; k++) {
      const a = k / 130 * 6.283 + rr(-.02, .02), d = rr(52, 70), x = Math.sin(a) * d, z = Math.cos(a) * d, h = rr(3, 9) * (Math.cos(a) > .5 ? .4 : 1), w = rr(4, 8);
      far.box(x, h / 2 - 2, z, w, h + 2, w, pick(realm.rock), 'stone', 0, a);
      far.box(x, h + .3, z, w * 1.04, .8, w * 1.04, pick(realm.cap), realm.capKind, 0, a);
      if (style === 'forest' || style === 'meadow' || style === 'tundra') far.box(x, h + 2.2, z, w * .6, rr(2, 4.5), w * .6, pick(realm.leaves), 'leaf', 0, a + .7);
    }

    /* ---------- set pieces ---------- */
    const windows = (x, y, z, face, c = '#ffd27a') => {      // a framed, lit window on a wall facing +z (0), -z (2), ±x (1, 3)
      const ry = face * 1.5708, dx = Math.sin(ry), dz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry);
      L(x, y, z, .62, .7, .08, c, ry);
      B(x + dx * .05, y, z + dz * .05, .07, .74, .04, '#5a3a22', 'wood', ry); B(x + dx * .05, y, z + dz * .05, .66, .07, .04, '#5a3a22', 'wood', ry);
      for (const s of [-1, 1]) B(x + sx * s * .5, y, z + sz * s * .5, .24, .78, .08, '#7a4a2a', 'wood', ry);
      B(x + dx * .08, y - .45, z + dz * .08, .9, .14, .22, '#6a4228', 'wood', ry);
      for (let f = -1; f <= 1; f++) B(x + sx * f * .24 + dx * .12, y - .33, z + sz * f * .24 + dz * .12, .13, .13, .13, ['#ff5a7a', '#ffd23d', '#b88aff'][(f + 1) % 3], 'leaf');
    };
    const PIECES = {
      house(x, y, z, s) {
        const wall = realm.wall, roof = pick(realm.roof), w = 4.6, d = 4;
        B(x, y + .2, z, w + .5, .9, d + .5, pick(realm.rock), 'stone');
        B(x, y + 1.75, z, w, 2.3, d, wall, 'cloth');
        for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(x + px * w / 2, y + 1.75, z + pz * d / 2, .26, 2.4, .26, '#6a4228', 'wood');
        for (const pz of [-1, 1]) { B(x, y + 2.9, z + pz * d / 2, w + .2, .22, .22, '#6a4228', 'wood'); B(x, y + .75, z + pz * d / 2, w + .2, .16, .2, '#6a4228', 'wood'); for (const px of [-1, 1]) B(x + px * w * .36, y + 1.8, z + pz * (d / 2 + .02), .14, 2.3, .08, '#6a4228', 'wood', 0, 0, px * .62); }
        B(x - .2, y + 1.55, z + d / 2 + .03, 1, 1.8, .14, '#5a3420', 'wood'); B(x - .2, y + 2.55, z + d / 2 + .06, 1.24, .2, .18, '#6a4228', 'wood'); L(x + .12, y + 1.5, z + d / 2 + .13, .09, .09, .06, '#ffd23d');
        B(x - .2, y + .5, z + d / 2 + .45, 1.3, .24, .6, pick(realm.rock), 'stone');
        windows(x + 1.45, y + 1.8, z + d / 2 + .05, 0); windows(x + w / 2 + .05, y + 1.8, z, 1); windows(x - w / 2 - .05, y + 1.8, z, 3);
        const steps = 6;
        for (let k = 0; k < steps; k++) { const run = (d + 1.1) * (1 - k / steps); B(x, y + 3.12 + k * .36, z, w + .7, .4, run, k % 2 ? roof : new THREE.Color(roof).multiplyScalar(.84).getStyle(), 'roof'); for (const px of [-1, 1]) if (run > .8) B(x + px * w / 2, y + 3.12 + k * .36, z, .12, .36, run - .7, wall, 'cloth'); }
        B(x, y + 3.12 + steps * .36, z, w + .9, .2, .3, '#4a2c1a', 'wood');
        if (style === 'tundra') B(x, y + 3.4 + steps * .36, z, w + .4, .16, .9, '#f4f8ff', 'snow');
        B(x + 1.3, y + 4.6, z - .8, .6, 1.9, .6, '#8a6a60', 'brick'); B(x + 1.3, y + 5.6, z - .8, .76, .2, .76, pick(realm.rock), 'stone'); smoke(x + 1.3, y + 5.9, z - .8);
        for (const [bx, bz] of [[-2.7, 1.5], [-2.8, .6]]) { B(x + bx, y + .55, z + bz, .66, .9, .66, '#8a5a2b', 'wood', .5); B(x + bx, y + .8, z + bz, .72, .1, .72, '#5a5a66', 'metal', .5); }
        B(x + 2.7, y + .8, z + 1.3, .14, 1.6, .14, '#4a3426', 'wood'); L(x + 2.7, y + 1.75, z + 1.3, .3, .36, .3, '#ffd27a');
      },
      windmill(x, y, z) {
        for (let k = 0; k < 7; k++) { const w = 3.8 - k * .26; B(x, y + .6 + k * 1.05, z, w, 1.1, w, k % 2 ? '#d8cdb0' : '#cabf9e', 'brick'); }
        for (let k = 0; k < 5; k++) { const w = 2.9 - k * .56; B(x, y + 8 + k * .42, z, w, .46, w, pick(realm.roof), 'roof'); }
        B(x, y + 1.1, z + 1.95, 1, 2, .14, '#5a3420', 'wood'); windows(x, y + 4, z + 1.55, 0);
        const sails = new THREE.Group(), s = kit.builder(1);
        for (let k = 0; k < 4; k++) { const a = k * 1.5708, c = Math.cos(a), n = Math.sin(a); s.box(c * 2.5, n * 2.5, 0, 5, .2, .16, '#6a4228', 'wood', 0, 0, a); s.box(c * 3 - n * .5, n * 3 + c * .5, 0, 3.6, .95, .05, '#f4f0e0', 'cloth', 0, 0, a); for (let q = 0; q < 4; q++) s.box(c * (1.6 + q) - n * .5, n * (1.6 + q) + c * .5, .05, .07, .95, .07, '#6a4228', 'wood', 0, 0, a); }
        s.box(0, 0, .15, .6, .6, .5, '#4a3426', 'wood'); s.mesh(sails, kit.MATS.world); sails.position.set(x, y + 7.2, z + 2.2); root.add(sails); animated.push(dt => sails.rotation.z += dt * .6);
      },
      tower(x, y, z, s) {
        const stone = pick(realm.rock), h = rr(7, 9.5);
        B(x, y + .3, z, 4.2, 1, 4.2, stone, 'stone');
        B(x, y + h / 2, z, 3.2, h, 3.2, stone, 'brick'); B(x, y + h / 2, z, 2.9, h - .1, 2.9, stone, 'brick', .785);
        B(x, y + h + .2, z, 4, .5, 4, realm.cap.at(-1), 'stone');
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) B(x + a * 1.65, y + h + .8, z + b * 1.65, .62, .75, .62, stone, 'brick');
        const roof = pick(realm.roof);
        for (let k = 0; k < 5; k++) { const w = 3 - k * .56; B(x, y + h + 1 + k * .55, z, w, .6, w, roof, 'roof', k * .12); }
        B(x, y + h + 4.3, z, .12, 1.6, .12, '#4a3426', 'wood'); L(x + .55, y + h + 4.7, z, 1, .6, .05, '#ffd23d');
        for (const hy of [h * .4, h * .72]) { windows(x, y + hy, z + 1.66, 0); L(x - 1.66, y + hy, z, .06, .8, .36, '#ffcf6a'); L(x + 1.66, y + hy, z, .06, .8, .36, '#ffcf6a'); }
        B(x, y + 1, z + 1.66, 1.1, 1.9, .14, '#4a2c1a', 'wood');
      },
      tree(x, y, z) { tree(x, y - .2, z, rr(1.15, 1.45)); },
      pine(x, y, z) { pine(x, y - .2, z, rr(1.1, 1.5)); },
      bigtree(x, y, z) { colossal(x, y, z, rr(11, 15)); for (let k = 0; k < 6; k++) { const a = rr(0, 6.28); B(x + Math.sin(a) * 1.9, y + .3, z + Math.cos(a) * 1.9, .7, .5, .7, pick(realm.leaves), 'leaf', a); } },
      palm(x, y, z) {
        let px = x, pz = z; const lean = rr(0, 6.28);
        for (let k = 0; k < 6; k++) { px += Math.sin(lean) * .09 * k / 2; pz += Math.cos(lean) * .09 * k / 2; B(px, y + .35 + k * .62, pz, .44 - k * .03, .68, .44 - k * .03, realm.trunk, 'bark', k * .4); }
        for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; B(px + Math.sin(a) * .8, y + 4.15, pz + Math.cos(a) * .8, .42, .1, 1.5, pick(realm.leaves), 'leaf', a, .28); B(px + Math.sin(a) * 1.8, y + 3.75, pz + Math.cos(a) * 1.8, .3, .08, 1, pick(realm.leaves), 'leaf', a, .65); }
        for (let k = 0; k < 3; k++) B(px + Math.sin(k * 2.1) * .28, y + 3.85, pz + Math.cos(k * 2.1) * .28, .28, .3, .28, '#8a5a2b', 'wood');
      },
      rock(x, y, z) {
        B(x, y + .65, z, 2.3, 1.6, 2.1, pick(realm.rock), 'stone', rr(-.4, .4), rr(-.08, .08), rr(-.08, .08));
        B(x + rr(-.5, .5), y + 1.6, z + rr(-.5, .5), 1.3, .9, 1.3, pick(realm.rock), 'stone', rr(0, 1.5), rr(-.15, .15));
        B(x + rr(-1, 1), y + .25, z + 1.1, .7, .6, .6, pick(realm.rock), 'stone', rr(0, 1.5));
        B(x, y + 1.5, z, 1.9, .2, 1.7, pick(realm.cap), realm.capKind, rr(-.3, .3));
        if (style === 'crystal') crystal(x + rr(-.4, .4), y + 1.8, z, 1.1);
      },
      ruin(x, y, z, s) {
        for (let k = 0; k < s.w; k++) {
          const px = x - (s.w - 1) * .75 + k * 1.5, h = [3.4, 1.4, 2.6, .9][(k + s.i) % 4];
          B(px, y + h / 2 - .1, z, 1.52, h, .85, pick(realm.rock), 'brick', rr(-.03, .03));
          B(px + rr(-.3, .3), y + h + .1, z, .7, .4, .9, pick(realm.rock), 'brick', rr(-.1, .1), 0, rr(-.15, .15));
          if (h > 2) L(px, y + 1.7, z + .44, .4, .9, .03, '#1a1020');
          B(px + rr(-.5, .5), y + .2, z + rr(.6, 1.1), .5, .34, .5, pick(realm.rock), 'stone', rr(0, 1.5));
          if (R() < .5 && style !== 'dunes') B(px, y + h * .6, z + .46, .5, h * .7, .05, pick(realm.leaves), 'leaf');
        }
      },
      well(x, y, z) {
        for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; B(x + Math.sin(a) * 1.05, y + .45, z + Math.cos(a) * 1.05, .7, .95, .45, pick(realm.rock), 'brick', a); }
        L(x, y + .55, z, 1.6, .06, 1.6, '#3ab0e8');
        for (const s of [-1, 1]) B(x + s * 1.1, y + 1.6, z, .18, 2.4, .18, '#6a4228', 'wood');
        for (let k = 0; k < 3; k++) B(x, y + 2.9 + k * .24, z, 2.7 - k * .2, .24, 1.6 - k * .5, pick(realm.roof), 'roof');
        B(x, y + 2.3, z, 2.2, .12, .12, '#6a4228', 'wood'); B(x, y + 1.7, z, .05, 1.1, .05, '#d8c8a0', 'cloth'); B(x, y + 1.15, z, .42, .36, .42, '#8a5a2b', 'wood');
      },
      wagon(x, y, z) {
        B(x, y + 1, z, 3.4, .24, 1.9, '#8a5a2b', 'wood');
        for (const s of [-1, 1]) { B(x, y + 1.4, z + s * .95, 3.4, .6, .14, '#7a4a2a', 'wood'); for (const px of [-1.1, 1.1]) { B(x + px, y + .6, z + s * 1.1, 1.1, 1.1, .2, '#4a3426', 'wood'); B(x + px, y + .6, z + s * 1.1, 1.1, 1.1, .18, '#4a3426', 'wood', 0, 0, .785); B(x + px, y + .6, z + s * 1.22, .26, .26, .08, '#8a8a96', 'metal'); } }
        for (let k = 0; k < 4; k++) B(x - 1.1 + k * .75, y + 1.55, z + rr(-.3, .3), .68, .66, .68, k % 2 ? '#d8c088' : '#a06a34', k % 2 ? 'cloth' : 'wood', rr(0, .6));
        B(x + 2.5, y + .7, z, 1.8, .14, .14, '#6a4228', 'wood', 0, 0, -.3);
      },
      crates(x, y, z) {
        for (const [px, py, pz, s] of [[-.7, .55, 0, 1.1], [.6, .5, .1, 1], [-.1, 1.45, 0, .8]]) { B(x + px, y + py, z + pz, s, s, s, '#a06a34', 'wood', rr(-.3, .3)); B(x + px, y + py, z + pz, s + .04, .12, s + .04, '#5a5a66', 'metal', 0); }
        B(x + 1.4, y + .5, z - .2, .7, 1, .7, '#8a5a2b', 'wood', .5);
      },
      hay(x, y, z) { B(x, y + .7, z, 2.3, 1.4, 2, '#d8b848', 'fur', rr(-.2, .2)); B(x, y + 1.7, z, 1.6, .7, 1.4, '#e8c858', 'fur', rr(-.3, .3)); for (const s of [-1, 1]) B(x + s * .7, y + .72, z, .12, 1.46, 2.04, '#8a5a2b', 'wood'); },
      statue(x, y, z) {
        const stone = style === 'dunes' ? '#d8b080' : style === 'crystal' ? '#8a7ac8' : '#a8a4b0';
        B(x, y + .5, z, 2.8, 1.2, 2.8, pick(realm.rock), 'stone'); B(x, y + 1.3, z, 2.2, .5, 2.2, stone, 'brick');
        for (const s of [-1, 1]) B(x + s * .4, y + 2.2, z, .55, 1.5, .65, stone, 'stone');
        B(x, y + 3.4, z, 1.6, 1.4, 1, stone, 'stone'); B(x, y + 2.8, z, 1.75, .25, 1.1, '#c8a85a', 'metal'); B(x, y + 4.5, z, .95, .9, .9, stone, 'stone'); B(x, y + 5.05, z, 1.1, .28, 1.05, '#c8a85a', 'metal');
        for (const s of [-1, 1]) { B(x + s * 1.05, y + 3.75, z, .6, .55, .75, stone, 'stone'); B(x + s * 1.05, y + 3.05, z + .25, .42, 1, .42, stone, 'stone', 0, -.55); }
        B(x, y + 3, z + .85, .26, 3.4, .14, '#cfd4e4', 'metal'); B(x, y + 4.3, z + .85, 1, .22, .24, '#c8a85a', 'metal'); B(x, y + 4.8, z + .85, .2, .6, .2, '#5a3a22', 'wood');
        B(x, y + 2.8, z - .65, 1.6, 2.8, .18, style === 'kingdom' ? '#7a2c3a' : stone, 'cloth', 0, -.09);
        L(x - .2, y + 4.55, z + .47, .18, .1, .03, '#8ae8ff'); L(x + .2, y + 4.55, z + .47, .18, .1, .03, '#8ae8ff');
      },
      pillar(x, y, z) {
        B(x, y + .25, z, 1.5, .6, 1.5, pick(realm.rock), 'stone');
        const h = rr(3, 5);
        B(x, y + h / 2 + .5, z, .95, h, .95, pick(realm.rock), 'brick'); B(x, y + h / 2 + .5, z, .85, h - .05, .85, pick(realm.rock), 'brick', .785);
        B(x, y + h + .65, z, 1.4, .36, 1.4, realm.cap.at(-1), 'stone', rr(-.1, .1));
        L(x, y + h + 1.15, z, .36, .5, .36, realm.theme.flame[1]); flame(x, y + h + 1.2, z, realm.theme.flame);
      },
      tent(x, y, z) {
        const c = pick(realm.roof);
        for (let k = 0; k < 7; k++) B(x, y + .24 + k * .42, z - .2, 4.2 - k * .58, .44, 3.6, k % 2 ? c : '#e8d8b8', 'cloth');
        B(x, y + .9, z + 1.62, 1, 1.8, .14, '#2a1a20', 'cloth'); B(x, y + 1.7, z - .2, .16, 3.4, .16, '#6a4228', 'wood');
        for (const s of [-1, 1]) B(x + s * 1.9, y + .2, z + 1.9, .14, .5, .14, '#6a4228', 'wood');
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; B(x + 1.4 + Math.sin(a) * .5, y + .1, z + 2.2 + Math.cos(a) * .5, .24, .2, .24, pick(realm.rock), 'stone', a); }
        flame(x + 1.4, y + .2, z + 2.2); smoke(x + 1.4, y + 1.4, z + 2.2);
      },
      crystal(x, y, z) { B(x, y + .3, z, 2.4, .8, 2.4, pick(realm.rock), 'crack', rr(0, 1)); const hue = pick(realm.crystals ?? ['#8ad8ff']); crystal(x, y + .5, z, rr(3, 4.6), hue); crystal(x + .8, y + .4, z + .5, rr(1.2, 2), hue); animated.push(dt => { if (Math.random() < dt * 3) emit(x + rand(-1, 1), y + rand(1, 4), z + rand(-1, 1), [hue, '#ffffff'], { n: 1, speed: .15, up: .6, g: -.2, life: 1.4, size: .11 }); }); },
      obelisk(x, y, z) {
        B(x, y + .2, z, 1.6, .5, 1.6, pick(realm.rock), 'stone');
        for (let k = 0; k < 5; k++) { const w = .95 - k * .11; B(x, y + .9 + k * .95, z, w, 1, w, pick(realm.rock), 'stone'); L(x, y + .9 + k * .95, z + w / 2 + .02, .2, .34, .03, style === 'dunes' ? '#ffd23d' : '#8ae8ff'); }
        L(x, y + 5.7, z, .42, .5, .42, style === 'dunes' ? '#ffe08a' : '#bff2ff', .785);
      },
      henge(x, y, z) {
        const h = rr(2.8, 4.2), a = rr(0, 1.5);
        B(x, y + h / 2 - .2, z, 1.15, h, .7, pick(realm.rock), 'stone', a, rr(-.07, .07), rr(-.07, .07));
        B(x, y + h - .1, z, 1.5, .5, .9, pick(realm.rock), 'stone', a);
        L(x + Math.sin(a) * .37, y + h * .55, z + Math.cos(a) * .37, .22, .7, .04, '#6ac8ff', a);
      },
      mushroom(x, y, z) {
        const glowing = style === 'crystal';
        for (const [px, pz, s] of [[0, 0, 1], [.85, .6, .55], [-.75, .7, .4]]) {
          const c = glowing ? pick(realm.crystals) : pick(['#c8483a', '#d88a3a', '#8a5ab8']);
          B(x + px, y + 1.1 * s, z + pz, .55 * s, 2.3 * s, .55 * s, '#e8dcc0', 'cloth');
          if (glowing) { L(x + px, y + 2.5 * s, z + pz, 2 * s, .34 * s, 2 * s, c); L(x + px, y + 2.8 * s, z + pz, 1.3 * s, .34 * s, 1.3 * s, c); }
          else { B(x + px, y + 2.45 * s, z + pz, 2.2 * s, .4 * s, 2.2 * s, c, 'cloth'); B(x + px, y + 2.8 * s, z + pz, 1.5 * s, .4 * s, 1.5 * s, c, 'cloth'); for (let k = 0; k < 4; k++) B(x + px + Math.sin(k * 1.7) * .7 * s, y + 2.7 * s, z + pz + Math.cos(k * 1.7) * .7 * s, .24 * s, .2 * s, .24 * s, '#fff6e0', 'plain'); }
        }
      },
      lamp(x, y, z) { B(x, y + .15, z, .7, .35, .7, pick(realm.rock), 'stone'); B(x, y + 1.5, z, .18, 2.8, .18, '#3a3040', 'metal'); B(x + .35, y + 2.85, z, .8, .1, .1, '#3a3040', 'metal'); L(x + .66, y + 2.45, z, .34, .46, .34, '#ffd27a'); B(x + .66, y + 2.74, z, .46, .12, .46, '#3a3040', 'metal'); flame(x + .66, y + 2.4, z, ['#ffd27a', '#fff6c8'], .4); },
      banner(x, y, z) {
        B(x, y + .2, z, .9, .5, .9, pick(realm.rock), 'stone'); B(x, y + 2.3, z, .16, 4.4, .16, '#4a3426', 'wood');
        const cloth = new THREE.Group(), c = kit.builder(1), hue = pick(['#8a2c3a', '#2c4a8a', '#6a3a8a']);
        for (let k = 0; k < 5; k++) c.box(.55, -k * .38, 0, .95 - (k === 4 ? .4 : 0), .4, .08, hue, 'cloth');
        c.box(.55, -.6, .06, .3, .3, .03, '#ffd23d', 'metal', 0, 0, .785); c.mesh(cloth, kit.MATS.world); cloth.position.set(x, y + 4.3, z); root.add(cloth);
        animated.push(() => { cloth.rotation.y = Math.sin(t * 1.7 + x) * .35; cloth.rotation.z = Math.sin(t * 2.9 + z) * .03; });
        B(x + .5, y + 4.45, z, 1.2, .1, .1, '#4a3426', 'wood');
      },
      fountain(x, y, z) {
        for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; B(x + Math.sin(a) * 1.9, y + .4, z + Math.cos(a) * 1.9, .9, .85, .5, pick(realm.rock), 'brick', a); }
        L(x, y + .55, z, 3.4, .08, 3.4, '#4ab8f0'); B(x, y + 1.2, z, .6, 1.8, .6, pick(realm.rock), 'stone'); B(x, y + 2.1, z, 1.7, .25, 1.7, pick(realm.rock), 'stone', .4); B(x, y + 2.7, z, .34, 1, .34, pick(realm.rock), 'stone'); L(x, y + 3.35, z, .3, .3, .3, '#bfe8ff', .785);
        animated.push(dt => { if (Math.random() < dt * 30) { const a = rand(0, 6.28); emit(x + Math.sin(a) * .2, y + 3.3, z + Math.cos(a) * .2, ['#bfe8ff', '#ffffff'], { n: 1, speed: 1.3, up: 1.6, g: 7, life: .7, size: .11 }); } });
      },
      ribs(x, y, z) {
        const bone = '#e8dcc0', toward = x > 0 ? -1 : 1;
        B(x, y + 2.2, z, 1, 4.8, .9, bone, 'bone', 0, 0, -toward * .12);
        for (let k = 1; k <= 6; k++) { const u = k / 6; B(x + toward * (.3 + u * u * 4.4), y + 4.4 + Math.sin(u * 1.57) * 2.4, z, 1.3 - u * .5, .8 - u * .35, .8 - u * .3, bone, 'bone', 0, 0, toward * (1 - u) * .75); }
        B(x, y + .25, z, 1.7, .6, 1.5, '#d8c8a8', 'bone', .4);
      }
    };
    for (const s of land.sets) {
      const x = toWorld(s.i + (s.w - 1) / 2), z = toWorld(s.j + (s.h - 1) / 2);
      let y = Infinity;                              // sit on the lowest corner so nothing ever hangs in the air
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) y = Math.min(y, ground(toWorld(s.i + a * (s.w - 1)), toWorld(s.j + b * (s.h - 1))));
      PIECES[s.kind]?.(x, y - .12, z, s);
    }

    /* ---------- the road, its lanterns and the bridges ---------- */
    const onRoad = (x, z) => walkable(Math.round(x / 1.5 + (N - 1) / 2), Math.round(z / 1.5 + (N - 1) / 2));
    let since = 0, lantern = 1;
    for (let s = 0; s < layout.route.length - 1; s++) {
      const a = layout.route[s], b = layout.route[s + 1], ax = toWorld(a[0]), az = toWorld(a[1]), bx = toWorld(b[0]), bz = toWorld(b[1]), len = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < len; d += .78) {
        const u = d / len, x = ax + (bx - ax) * u + Math.sin(d * .5) * .3, z = az + (bz - az) * u;
        for (const off of [-.62, .02, .66]) { if (R() < .14) continue; const px = x + off + rr(-.12, .12), pz = z + rr(-.16, .16); if (onRoad(px, pz) && !land.bridges.has(key(Math.round(px / 1.5 + (N - 1) / 2), Math.round(pz / 1.5 + (N - 1) / 2)))) B(px, ground(px, pz) + .02, pz, rr(.46, .66), .09, rr(.46, .66), realm.path, 'stone', rr(-.3, .3)); }
        since += .78;
        if (since > 8) {
          since = 0; lantern = -lantern;
          const px = x + lantern * 2.2, pz = z, i = Math.round(px / 1.5 + (N - 1) / 2), j = Math.round(pz / 1.5 + (N - 1) / 2);
          if (walkable(i, j) && !land.bridges.has(key(i, j))) { const y = ground(px, pz); B(px, y + .55, pz, .13, 1.2, .13, '#4a3426', 'wood'); L(px, y + 1.3, pz, .26, .32, .26, realm.theme.flame[1]); B(px, y + 1.52, pz, .38, .1, .38, '#3a3040', 'metal'); }
        }
      }
    }
    for (const k of land.bridges) {
      const i = Math.floor(k / N), j = k % N, x = toWorld(i), z = toWorld(j), y = ground(x, z);
      for (let p = -2; p <= 2; p++) B(x, y + .05, z + p * .3, 1.5, .08, .26, p % 2 ? '#9a6a38' : '#8a5a2b', 'wood');
      for (const [a, b] of [[1, 0], [-1, 0]]) if (land.pits.has(key(i + a, j + b))) {
        B(x + a * .72, y + .55, z, .12, .12, 1.52, '#6a4228', 'wood'); B(x + a * .72, y + .32, z, .2, .72, .2, '#6a4228', 'wood');
        if (j % 3 === 0) { B(x + a * .72, y + .95, z, .14, .6, .14, '#4a3426', 'wood'); L(x + a * .72, y + 1.35, z, .24, .28, .24, '#ffd27a'); }
      }
      if ((i + j) % 2 === 0) B(x, y - 2.4, z, .5, 4.6, .5, '#5a4a40', 'wood');
    }

    /* ---------- gatehouses ---------- */
    gates.forEach((gate, k) => {
      const low = ground(gate.x, gate.z + 1.5) - .6, gy = ground(gate.x, gate.z), stone = realm.rock[0];
      for (const s of [-1, 1]) {
        const x = gate.x + s * 5.2;
        B(x, low + 3.1, gate.z, 2.7, 6.6, 3.2, stone, 'brick'); B(x, low + 6.6, gate.z, 3.1, .5, 3.6, realm.cap.at(-1), 'stone');
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(x + a * 1.2, low + 7.25, gate.z + b * 1.45, .62, .85, .62, stone, 'brick');
        for (let q = 0; q < 4; q++) B(x, low + 7.4 + q * .55, gate.z, 2.2 - q * .52, .6, 2.6 - q * .62, pick(realm.roof), 'roof');
        L(x, low + 4.2, gate.z + 1.65, .5, 1, .06, '#ffcf6a'); B(x - s * 1.5, gy + 3, gate.z + 1.7, .5, .5, .4, '#5a5a66', 'metal'); L(x - s * 1.5, gy + 3.45, gate.z + 1.7, .24, .4, .24, realm.theme.flame[1]); flame(x - s * 1.5, gy + 3.5, gate.z + 1.7, realm.theme.flame);
      }
      B(gate.x, gy + 5.4, gate.z, 8, 1, 1.4, stone, 'brick'); B(gate.x, gy + 6.15, gate.z, 8.2, .5, 1.6, realm.cap.at(-1), 'stone');
      for (let q = -3; q <= 3; q++) B(gate.x + q * 1.1, gy + 6.75, gate.z, .6, .7, 1.5, stone, 'brick');
      B(gate.x, gy + 5.4, gate.z + .75, 1.1, 1.1, .2, '#c8a85a', 'metal', 0, 0, .785); L(gate.x, gy + 5.4, gate.z + .9, .4, .4, .05, '#ff5a6e', 0, 0, .785);
      // the sealed bars, which sink when the area is beaten
      const bars = new THREE.Group(), glow = kit.builder(1), iron = kit.builder(1);
      for (let q = -5; q <= 5; q++) { iron.box(q * .68, 2.3, 0, .2, 4.8, .2, '#3a3646', 'metal'); iron.box(q * .68, 4.85, 0, .34, .34, .34, '#8a8496', 'metal', 0, 0, .785); }
      for (const y of [1, 2.7, 4.2]) iron.box(0, y, 0, 7.5, .22, .3, '#4a4456', 'metal');
      for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; glow.box(Math.sin(a) * 1.15, 2.7 + Math.cos(a) * 1.15, .22, .24, .24, .06, '#ff5a6e', 'plain', 0, 0, a); }
      glow.box(0, 2.7, .22, .7, .7, .08, '#ff8a96', 'plain', 0, 0, .785);
      iron.mesh(bars, kit.MATS.world); glow.mesh(bars, kit.MATS.worldGlow);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.8), additive('#ff3b5c', .16)); veil.position.y = 2.4; bars.add(veil);
      bars.position.set(gate.x, gy - .1, gate.z); root.add(bars);
      gateViews[k] = { bars, veil, open: false, k: 0, x: gate.x, y: gy, z: gate.z };
    });

    /* ---------- side paths: a beam of light, so you know something is there ---------- */
    nooks.forEach(n => {
      const x = toWorld(n.i), z = toWorld(n.j), y = ground(x, z);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 26, 10, 1, true), additive('#ffe08a', .15)); beam.position.set(x, y + 13, z); root.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 26, 6, 1, true), additive('#ffffff', .24)); core.position.copy(beam.position); root.add(core);
      for (let q = 0; q < 14; q++) { const a = q / 14 * 6.283; B(x + Math.sin(a) * 2.6, y + .03, z + Math.cos(a) * 2.6, .8, .1, .45, realm.path, 'rune', a); }
      // a broken arch over the mouth of the path
      const mx = toWorld(n.i - n.side * 6), mz = z, my = ground(mx, mz);
      for (const s of [-1, 1]) { B(mx, my + 1.6, mz + s * 2.2, .9, 3.4, .9, realm.rock[1], 'brick'); L(mx, my + 3.55, mz + s * 2.2, .3, .4, .3, '#ffe08a'); flame(mx, my + 3.6, mz + s * 2.2, ['#ffe08a', '#ffffff'], .6); }
      B(mx, my + 3.45, mz - 1.3, .8, .55, 2, realm.rock[1], 'brick', 0, .12);
      beacons[n.k] = { beam, core, x, z };
    });

    /* ---------- the sealed vault beside the portal ---------- */
    {
      const gate = gates[2], x = toWorld(layout.exit[0]), z = toWorld(layout.exit[1]) - 1, y = ground(x, z);
      const vx = x + (x > 0 ? -5.5 : 5.5);
      vaultDoor = new THREE.Group(); const d = kit.builder(1);
      for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; d.box(Math.sin(a) * 1.5, .4, Math.cos(a) * 1.5, 1.2, .9, .4, '#6a6478', 'brick', 0, a); }
      d.box(0, 1, 0, 2.2, .3, 2.2, '#c8a85a', 'metal', 0, .785); d.box(0, 1.2, 0, 1.3, .2, 1.3, '#4a3426', 'wood'); d.mesh(vaultDoor, kit.MATS.world); vaultDoor.position.set(vx, y, z + 1); root.add(vaultDoor);
      for (let q = 0; q < 3; q++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.28), new THREE.MeshBasicMaterial({ color: '#3a3050' })); s.position.set(vx - 1 + q, y + 2.2, z + 1); root.add(s); sockets[q] = s; }
      vaultDoor.userData = { x: vx, y, z: z + 1 };
    }

    /* ---------- the far landmark you are walking toward ---------- */
    const lz = -66;
    far.box(0, 1, lz - 4, 56, 12, 20, realm.rock[1], 'stone'); far.box(0, 7.4, lz - 4, 58, 1, 22, realm.cap[0], realm.capKind);
    for (let k = 0; k < 16; k++) far.box(rr(-30, 30), rr(0, 4), lz + 6.5 + rr(-1, 1), rr(4, 9), rr(4, 10), 3, pick(realm.rock), 'stone', 0, rr(-.4, .4));
    const F = (x, y, z, w, h, d, c, k = 'stone', ry = 0, rz = 0) => far.box(x, y, z, w, h, d, c, k, 0, ry, rz);
    const lamp = (x, y, z, w, h, d, c, ry = 0, rz = 0) => lamps.box(x, y, z, w, h, d, c, 'plain', 0, ry, rz);
    const spire = (x, y, z, w, h, roof) => { F(x, y + h / 2, z, w, h, w, realm.rock[2], 'brick'); F(x, y + h + .5, z, w * 1.3, 1, w * 1.3, realm.cap.at(-1)); for (let k = 0; k < 5; k++) F(x, y + h + 1.6 + k * w * .3, z, w * (1.2 - k * .23), w * .34, w * (1.2 - k * .23), roof, 'roof'); for (let k = 1; k < 4; k++) lamp(x, y + h * k / 4, z + w / 2 + .1, w * .22, w * .4, .1, '#ffe08a'); };
    if (style === 'meadow' || style === 'kingdom' || style === 'tundra') {
      const roof = style === 'tundra' ? '#bfe8ff' : realm.roof[style === 'meadow' ? 1 : 0];
      F(0, 14, lz, 20, 14, 9, realm.rock[0], 'brick'); spire(0, 8, lz - 3, 7, 30, roof); spire(-11, 8, lz, 5, 20, roof); spire(11, 8, lz, 5, 20, roof); spire(-18, 8, lz + 2, 3.6, 13, roof); spire(18, 8, lz + 2, 3.6, 13, roof);
      lamp(0, 11, lz + 4.6, 4, 6, .2, '#ffb85a'); for (let k = -4; k <= 4; k++) F(k * 2.4, 22, lz + 4, 1.2, 1.8, 1.2, realm.rock[0], 'brick');
    } else if (style === 'forest') {
      F(0, 26, lz - 4, 11, 40, 11, realm.trunk, 'bark'); F(0, 26, lz - 4, 9.5, 40, 9.5, realm.trunk, 'bark', .78);
      for (let k = 0; k < 8; k++) { const a = k * .79; F(Math.sin(a) * 8, 10, lz - 4 + Math.cos(a) * 8, 3, 6, 9, realm.trunk, 'bark', a); }
      for (let k = 0; k < 46; k++) F(rr(-26, 26), rr(36, 54), lz - 4 + rr(-12, 8), rr(7, 14), rr(4, 8), rr(7, 14), pick(realm.leaves), 'leaf', rr(0, 1.5));
      for (let k = 0; k < 40; k++) lamp(rr(-20, 20), rr(24, 40), lz + rr(-2, 6), .5, .7, .5, '#ffe88a');
      lamp(0, 14, lz + 2, 3, 7, .2, '#bfff8a');
    } else if (style === 'crystal') {
      for (let k = 0; k < 14; k++) { const h = rr(12, 44) * (k ? 1 : 1.2), x = k ? rr(-22, 22) : 0, hue = pick(realm.crystals), lean = k ? rr(-.3, .3) : 0; lamp(x, 7 + h / 2, lz - 4 + rr(-4, 4), h * .13, h, h * .13, hue, .78, lean); lamp(x - Math.sin(lean) * h * .54, 7 + h * 1.05, lz - 4, h * .07, h * .1, h * .07, '#ffffff', .78, lean); }
    } else {
      for (let k = 0; k < 12; k++) F(0, 8 + k * 2.2, lz - 6, 40 - k * 3.2, 2.3, 30 - k * 2.4, k % 2 ? realm.rock[0] : realm.rock[2], 'brick');
      lamp(0, 35.5, lz - 6, 2.4, 3, 2.4, '#ffe08a', .78); lamp(0, 12, lz + 9.2, 4, 8, .2, '#ff9a3a');
      for (const s of [-1, 1]) spire(s * 24, 8, lz + 4, 3, 16, '#ffd23d');
    }

    /* ---------- sky ---------- */
    const dome = new THREE.SphereGeometry(230, 24, 16), sc = [], top = new THREE.Color(realm.skyTop), low = new THREE.Color(realm.theme.sky), p = dome.attributes.position, mix = new THREE.Color();
    for (let k = 0; k < p.count; k++) { mix.copy(low).lerp(top, smooth(p.getY(k) / 110)); sc.push(mix.r, mix.g, mix.b); }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    root.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    const sunAt = new THREE.Vector3(-70, 62, -170);
    for (const [rad, op] of [[9, 1], [15, .28], [27, .12]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 24), additive(realm.sun, op)); m.position.copy(sunAt); m.lookAt(0, 0, 0); m.material.fog = false; root.add(m); }
    const hills = kit.builder(.08);
    for (let k = 0; k < 44; k++) {
      const a = k / 44 * 6.283 + rr(-.05, .05), ring2 = k % 2, d = ring2 ? 165 : 130, h = rr(16, 34) * (ring2 ? 1.45 : 1), x = Math.sin(a) * d, z = Math.cos(a) * d;
      for (let s = 0; s < 5; s++) { const w = (46 - s * 9) * (ring2 ? 1.2 : 1); hills.box(x, s * h / 5 + h / 10 - 4, z, w, h / 5 + .2, w * .7, realm.mountains[ring2], 'plain', 0, a); }
      if (style === 'tundra' || k % 5 === 0) hills.box(x, h - 3, z, 10, 3, 7, '#f4f8ff', 'plain', 0, a);
    }
    const hm = hills.mesh(root, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); if (hm) { hm.material.transparent = true; hm.material.opacity = .82; }
    const clouds = new THREE.Group(), c = kit.builder(.1);
    for (let k = 0; k < 16; k++) { const a = rr(0, 6.28), d = rr(80, 150), y = rr(38, 70), x = Math.sin(a) * d, z = Math.cos(a) * d; for (let q = 0; q < 4; q++) c.box(x + q * 6 - 9 + rr(-2, 2), y + rr(-1, 2), z + rr(-3, 3), rr(8, 15), rr(2, 4), rr(6, 10), '#ffffff'); }
    const cm = c.mesh(clouds, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: style === 'crystal' ? .12 : .6, fog: false, depthWrite: false }));
    root.add(clouds); animated.push(dt => clouds.rotation.y += dt * .004);
    if (realm.stars) { const stars = kit.builder(.1); for (let k = 0; k < 420; k++) { const a = rr(0, 6.28), up = rr(.08, 1.45), d = 200; stars.box(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d, .8, .8, .8, k % 4 ? '#ffffff' : '#bfd8ff'); } stars.mesh(root, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); }

    for (const chunk of chunks) { const m = chunk.mesh(root, kit.MATS.world); if (m) { m.castShadow = true; m.receiveShadow = true; } }
    lamps.mesh(root, kit.MATS.worldGlow);
    far.mesh(root, kit.MATS.body);
    scene.fog.near = 40; scene.fog.far = 150;
    livingThings(layout, realm, R);
  }

  /* ---------- grass, petals, birds and small animals ---------- */
  const tuft = (() => {
    const geo = new THREE.BufferGeometry(), pos = [];
    for (const [ox, oz, h] of [[0, 0, .44], [.17, .09, .28], [-.15, -.06, .34], [.05, -.16, .25], [-.05, .15, .3]]) pos.push(ox - .05, 0, oz, ox + .05, 0, oz, ox + .03, h, oz, ox, 0, oz - .05, ox, 0, oz + .05, ox, h, oz + .03);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return geo;
  })();
  function meadow(spots, colors, count, scale) {
    if (!spots.length) return;
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = shader => {
      shader.uniforms.wind = wind;
      shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec3 at = instanceMatrix[3].xyz;\n  float bend = sin(wind * 1.9 + at.x * .35 + at.z * .27) * .5 + sin(wind * 4.3 + at.x * 1.3) * .18;\n  transformed.x += bend * transformed.y * .55;\n  transformed.z += bend * transformed.y * .2;');
    };
    const m = new THREE.InstancedMesh(tuft, mat, count), d = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const [i, j] = spots[Math.random() * spots.length | 0], x = toWorld(i) + rand(-.75, .75), z = toWorld(j) + rand(-.75, .75);
      d.position.set(x, ground(x, z), z); d.rotation.y = rand(0, 3.14); d.scale.setScalar(rand(.65, 1.4) * scale); d.updateMatrix();
      m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.set(colors[Math.random() * colors.length | 0]));
    }
    m.frustumCulled = false; root.add(m);
  }
  const creatures = [];
  function livingThings(layout, realm, R) {
    const N = layout.N, style = realm.style;
    const open = [], edges = [], water = [...layout.land.pits].map(k => [Math.floor(k / N), k % N]);
    for (let i = 2; i < N - 2; i++) for (let j = 2; j < N - 2; j++) if (!layout.g[i][j] && !layout.land.bridges.has(i * N + j)) { open.push([i, j]); if (layout.g[i + 1][j] || layout.g[i - 1][j] || layout.g[i][j + 1] || layout.g[i][j - 1]) edges.push([i, j]); }
    const grass = { meadow: ['#7ac84a', '#5aa83a', '#9ad85a', '#4a9438'], forest: ['#4a9a3a', '#3a8434', '#6ab848', '#2e6c30'], kingdom: ['#98a048', '#b0a050', '#788a3c'], crystal: ['#3dd8c0', '#8a6aff', '#5ab0ff'], dunes: ['#c89a58', '#b08446', '#d8b070'], tundra: ['#d8e8f8', '#a8c0d8', '#8aa890'] }[style];
    const bloom = { meadow: ['#ff6a9a', '#ffd23d', '#ffffff', '#b88aff'], forest: ['#fff2a8', '#ff8ac0', '#bfe8ff'], kingdom: ['#ffb84a', '#e8e0d0'], crystal: ['#ff6adf', '#8affea'], dunes: ['#e8c890'], tundra: ['#ffffff'] }[style];
    meadow(edges, grass, 2400, 1.15); meadow(open, grass, style === 'dunes' || style === 'tundra' ? 500 : 1500, .65); meadow(edges, bloom, 420, .6);
    // wings: butterflies (or fireflies) over the path
    for (let k = 0; k < 26 && open.length; k++) {
      const [i, j] = open[Math.random() * open.length | 0], cx = toWorld(i), cz = toWorld(j), hue = bloom[k % bloom.length];
      const g = new THREE.Group(), wings = [-1, 1].map(s => { const w = new THREE.Group(); kit.builder(1).box(s * .09, 0, 0, .18, .02, .2, hue).mesh(w, kit.MATS.glow); g.add(w); return w; });
      root.add(g);
      creatures.push(() => { const x = cx + Math.sin(t * .6 + k) * 2.2, z = cz + Math.cos(t * .47 + k * 2) * 2.2; g.position.set(x, ground(x, z) + 1 + Math.sin(t * 2.3 + k) * .45, z); g.rotation.y = t * .6 + k; const f = Math.sin(t * 19 + k) * 1.1; wings[0].rotation.z = -f; wings[1].rotation.z = f; });
    }
    for (let k = 0; k < 12; k++) {                  // birds circling high
      const g = new THREE.Group(), hue = style === 'crystal' ? '#8fe4ff' : style === 'kingdom' ? '#241824' : '#f4f4ff';
      const wings = [-1, 1].map(s => { const w = new THREE.Group(); kit.builder(1).box(s * .5, 0, 0, 1, .07, .36, hue).box(s * 1.15, 0, -.06, .5, .05, .22, hue).mesh(w, kit.MATS.body); g.add(w); return w; });
      kit.builder(1).box(0, 0, .05, .24, .22, .8, hue).mesh(g, kit.MATS.body); root.add(g);
      const r = rand(10, 34), a0 = rand(0, 6.28), sp = rand(.07, .15), h = rand(15, 22);
      creatures.push(() => { const a = a0 + t * sp; g.position.set(Math.sin(a) * r, h + Math.sin(t * .9 + k) * 1.2, Math.cos(a) * r - 6); g.rotation.y = a + 1.571; const f = Math.sin(t * 6 + k * 2) * .55; wings[0].rotation.z = -f; wings[1].rotation.z = f; });
    }
    if (style !== 'crystal') for (let k = 0; k < 14 && edges.length; k++) {   // little animals that bolt when you come close
      const [i, j] = edges[Math.random() * edges.length | 0];
      let x = toWorld(i), z = toWorld(j), a = rand(0, 6.28), hop = 0, rest = rand(1, 4);
      const fur = (style === 'tundra' ? ['#f4f8ff', '#d8e0ec'] : ['#e8e0d8', '#b8946a', '#8a7a6a'])[k % 2];
      const g = new THREE.Group();
      kit.builder(3).box(0, .2, 0, .3, .26, .42, fur, 'fur').box(0, .38, .2, .22, .2, .2, fur, 'fur').box(-.06, .58, .18, .06, .24, .05, fur, 'fur').box(.06, .58, .18, .06, .24, .05, fur, 'fur').box(0, .24, -.24, .14, .14, .1, '#ffffff').box(-.07, .42, .31, .04, .04, .02, '#111111').box(.07, .42, .31, .04, .04, .02, '#111111').mesh(g, kit.MATS.body);
      root.add(g);
      creatures.push((dt, me, solidAt) => {
        const near = Math.hypot(me.x - x, me.z - z);
        if (near < 4) { a = Math.atan2(x - me.x, z - me.z); rest = 0; }
        if ((rest -= dt) <= 0) { hop += dt * (near < 5 ? 9 : 5); const step = (near < 5 ? 4.5 : 1.4) * dt, nx = x + Math.sin(a) * step, nz = z + Math.cos(a) * step; if (solidAt(nx, nz)) a += 2.2; else { x = nx; z = nz; } if (hop > 12) { hop = 0; rest = rand(1, 4); a += rand(-1.5, 1.5); } }
        g.position.set(x, ground(x, z) + Math.abs(Math.sin(hop * 1.05)) * .34, z); g.rotation.y = a;
      });
    }
    const drift = { meadow: ['#8ac84a', '#ffb0d0', '#ffffff'], forest: ['#d8ff8a', '#8ac84a', '#ffe88a'], kingdom: ['#d88a3a', '#c8a048'], crystal: ['#8affea', '#c8a8ff'], dunes: ['#e8c890', '#d8a868'], tundra: ['#ffffff', '#e8f4ff'] }[style];
    animated.push((dt, me) => { const many = style === 'tundra' ? 60 : 16; if (Math.random() < dt * many) emit(me.x + rand(-14, 14), me.y + rand(3, 8), me.z + rand(-16, 10), drift, { n: 1, speed: style === 'dunes' ? 3 : .9, up: 0, g: .55, life: 4, size: .1 }); });
    if (water.length) animated.push(dt => {
      if (Math.random() < dt * 10) { const [i, j] = water[Math.random() * water.length | 0]; emit(toWorld(i) + rand(-.6, .6), -1.2, toWorld(j) + rand(-.6, .6), ['#ffffff', '#bfe8ff'], { n: 1, speed: .1, up: .3, g: 0, life: .5, size: .12 }); }
      if (Math.random() < dt * .7) { const [i, j] = water[Math.random() * water.length | 0]; fx.sparks(toWorld(i), -1.1, toWorld(j), ['#bfe8ff', '#ffffff', '#ff9a5a'], 16, 4, 6, .6, .08); }
    });
  }

  /* ---------- things that happen as you progress ---------- */
  function openGate(k, instant) {
    const v = gateViews[k];
    if (!v || v.open) return false;
    v.open = true; v.k = instant ? 1 : 0;
    if (!instant) { fx.shock(v.x, v.y + 2.5, v.z, '#ffe08a', 5, .5); fx.sparks(v.x, v.y + 2.5, v.z, ['#ff8a96', '#ffe08a', '#fff'], 80, 10, 8, .9); fx.pillar(v.x, v.y, v.z, '#ffe08a', 2.4, 16, 1.2); }
    return true;
  }
  const claim = k => { if (beacons[k]) beacons[k].gone = true; };
  const shards = n => sockets.forEach((s, q) => s.material.color.set(q < n ? '#8affea' : '#3a3050'));
  const vault = () => vaultDoor?.userData ?? null;
  const vaultOpen = () => { if (vaultDoor && !vaultDoor.userData.open) { vaultDoor.userData.open = 0.001; const u = vaultDoor.userData; fx.pillar(u.x, u.y, u.z, '#8affea', 1.8, 18, 1.6); fx.sparks(u.x, u.y + 1.5, u.z, ['#8affea', '#ffd23d'], 90, 9, 9, 1); } };

  function update(dt, me, solidAt) {
    if (!root) return;
    t += dt; wind.value = t;
    for (const f of animated) f(dt, me);
    for (const f of creatures) f(dt, me, solidAt);
    for (const v of gateViews) if (v?.open && v.bars.visible) {
      v.k = Math.min(1, v.k + dt * .55);
      v.bars.position.y = v.y - .1 - smooth(v.k) * 5.4; v.veil.material.opacity = .16 * (1 - v.k);
      if (v.k < 1 && Math.random() < dt * 40) emit(v.x + rand(-3.5, 3.5), v.y + .1, v.z + rand(-.4, .4), ['#c8b8a0', '#8a7a6a'], { n: 1, speed: 1.6, up: 1.5, life: .8, size: .26 });
      if (v.k >= 1) v.bars.visible = false;
    }
    beacons.forEach(b => { if (!b) return; const show = b.gone ? 0 : 1; b.beam.visible = b.core.visible = !!show; if (show) { b.beam.scale.x = b.beam.scale.z = 1 + Math.sin(t * 2.4 + b.x) * .18; if (Math.random() < dt * 8) emit(b.x + rand(-1, 1), ground(b.x, b.z) + rand(.2, 5), b.z + rand(-1, 1), ['#ffe08a', '#ffffff'], { n: 1, speed: .2, up: 1, g: -.4, life: 1.2, size: .12 }); } });
    if (vaultDoor?.userData.open) { vaultDoor.userData.open = Math.min(1, vaultDoor.userData.open + dt * .6); vaultDoor.position.y = vaultDoor.userData.y - vaultDoor.userData.open * 1.1; vaultDoor.rotation.y = vaultDoor.userData.open * 3.14; }
  }
  function clear() {
    animated.length = creatures.length = gateViews.length = beacons.length = sockets.length = 0; vaultDoor = null;
    if (!root) return;
    scene.remove(root);
    const shared = new Set(Object.values(kit.MATS));
    root.traverse(o => { if (o.geometry && o.geometry !== tuft) o.geometry.dispose(); if (o.material && !shared.has(o.material)) o.material.dispose(); });
    root = null;
  }

  return { REALMS, plan, build, update, clear, openGate, claim, shards, vault, vaultOpen, STEP };
}
