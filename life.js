// A living world: set pieces to explore, swaying grass, wildlife and far-off skylines.
export function createLife(THREE, scene, api) {
  const { emit, toWorld, fx } = api;
  let root = null, t = 0, ground = () => 0;
  const animated = [], wind = { value: 0 };
  const rand = (a, b) => a + Math.random() * (b - a);

  // a few pixels of grain on every surface, so big blocks never look flat
  const grain = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const g = c.getContext('2d');
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { const v = 200 + Math.random() * 55 | 0, edge = x === 0 || y === 7 ? -28 : 0; g.fillStyle = `rgb(${v + edge},${v + edge},${v + edge})`; g.fillRect(x, y, 1, 1); }
    const tx = new THREE.CanvasTexture(c); tx.magFilter = tx.minFilter = THREE.NearestFilter; return tx;
  })();
  const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  function mason(lit = true) {             // many boxes, one mesh
    const pos = [], col = [], nor = [], uv = [], c = new THREE.Color(), P = unit.attributes.position, Q = unit.attributes.normal, U = unit.attributes.uv;
    return {
      box(x, y, z, w, h, d, color, yaw = 0, tilt = 0) {
        c.set(color); const cs = Math.cos(yaw), sn = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let k = 0; k < P.count; k++) {
          let lx = P.getX(k) * w, ly = P.getY(k) * h; const lz = P.getZ(k) * d, nx = Q.getX(k), ny = Q.getY(k), nz = Q.getZ(k);
          [lx, ly] = [lx * ct - ly * st, lx * st + ly * ct];
          pos.push(x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs); nor.push(nx * cs + nz * sn, ny, -nx * sn + nz * cs); col.push(c.r, c.g, c.b);
          uv.push(U.getX(k) * Math.max(1, Math.round(Math.max(w, d))), U.getY(k) * Math.max(1, Math.round(h)));
        }
      },
      mesh(parent) {
        if (!pos.length) return;
        const g = new THREE.BufferGeometry();
        for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
        grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
        const m = new THREE.Mesh(g, lit ? new THREE.MeshLambertMaterial({ vertexColors: true, map: grain }) : new THREE.MeshBasicMaterial({ vertexColors: true }));
        m.userData.own = true; parent.add(m); return m;
      }
    };
  }
  const piece = (parent, list, lit) => { const B = mason(lit); for (const b of list) B.box(...b); const g = new THREE.Group(); B.mesh(g); parent.add(g); return g; };
  const smoke = (x, y, z, c = ['#b8b0c0', '#8a8494'], rate = 3) => animated.push(dt => { if (Math.random() < dt * rate) emit(x + rand(-.2, .2), y, z + rand(-.2, .2), c, { n: 1, speed: .2, up: .9, g: -.5, life: 2.4, size: .28 }); });
  const fire = (x, y, z, big = 1) => animated.push(dt => { if (Math.random() < dt * 20 * big) emit(x + rand(-.25, .25) * big, y, z + rand(-.25, .25) * big, ['#ff5a1f', '#ffb02e', '#ffe08a'], { n: 1, speed: .25, up: 1.8, g: -1.6, life: .6, size: .18 * big }); });

  /* ---------- places worth finding; `solid` lists the blocked cells around the centre ---------- */
  const PLACES = {
    village: { solid: [[-2, -1], [-1, -1], [-2, -2], [-1, -2], [2, -1], [3, -1], [2, -2], [3, -2], [1, 2], [2, 2], [1, 3], [2, 3]],
      build(x, y, z, B, G, g, R) {
        for (const [ox, oz, wall, roof] of [[-2.25, -2.25, '#e8d8b0', '#b33a32'], [3.75, -2.25, '#d8c8c0', '#3a5aa8'], [2.25, 3.75, '#e0d0a0', '#3a8a5a']]) {
          const hx = x + ox, hz = z + oz;
          B.box(hx, y + .2, hz, 3.2, .5, 3.2, '#6a6674'); B.box(hx, y + 1.4, hz, 2.8, 2, 2.8, wall);
          for (const [px, pz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) B.box(hx + px, y + 1.4, hz + pz, .22, 2.1, .22, '#6b4320');
          B.box(hx, y + 1.55, hz + 1.42, 2.9, .16, .08, '#6b4320');
          for (let k = 0; k < 6; k++) B.box(hx, y + 2.55 + k * .32, hz, 3.5 - k * .56, .34, 3.3, k % 2 ? roof : new THREE.Color(roof).multiplyScalar(.82).getStyle());
          B.box(hx - .3, y + 1.05, hz + 1.43, .7, 1.3, .1, '#5a3a1c'); B.box(hx - .1, y + 1.05, hz + 1.5, .08, .1, .06, '#ffd23d');
          G.box(hx + .75, y + 1.5, hz + 1.43, .55, .55, .08, '#ffd27a'); B.box(hx + .75, y + 1.5, hz + 1.49, .07, .6, .04, '#6b4320'); B.box(hx + .75, y + 1.5, hz + 1.49, .6, .07, .04, '#6b4320');
          B.box(hx + .8, y + 3.6, hz - .6, .45, 1.6, .45, '#7a6a64'); smoke(hx + .8, y + 4.6, hz - .6);
        }
        for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; B.box(x + Math.sin(a) * .8, y + .35, z + Math.cos(a) * .8, .5, .7, .36, '#8a8a92', a); }
        G.box(x, y + .5, z, 1.2, .08, 1.2, '#4ad8ff'); for (const s of [-1, 1]) B.box(x + s * .85, y + 1.3, z, .14, 2, .14, '#6b4320'); B.box(x, y + 2.4, z, 2.2, .3, 1.2, '#b33a32');
        for (const [ox, oz] of [[-1.2, 1.6], [1.4, -.9]]) { B.box(x + ox, y + 1, z + oz, .12, 2, .12, '#3a3644'); G.box(x + ox, y + 2.15, z + oz, .34, .4, .34, '#ffd27a'); }
        for (let k = 0; k < 7; k++) B.box(x - 3.6 + k * .55, y + .4, z + 3, .1, .8, .1, '#8a5a2b'); B.box(x - 2, y + .55, z + 3, 3.4, .08, .06, '#8a5a2b');
        for (let k = 0; k < 18; k++) B.box(x - 3.4 + (k % 6) * .55, y + .3, z + 1.3 + Math.floor(k / 6) * .5, .18, .5 + R() * .3, .18, k % 4 ? '#d8b848' : '#7ab848');
      } },
    windmill: { solid: [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]],
      build(x, y, z, B, G, g) {
        for (let k = 0; k < 8; k++) B.box(x, y + .6 + k * 1.1, z - .75, 3.8 - k * .24, 1.15, 3 - k * .18, k % 2 ? '#d8cdb0' : '#cabf9e');
        for (let k = 0; k < 5; k++) B.box(x, y + 9.4 + k * .4, z - .75, 2.6 - k * .5, .4, 2.6 - k * .5, '#a8323a');
        B.box(x, y + 1, z + .72, .9, 1.9, .1, '#5a3a1c'); for (const h of [4, 6.4]) G.box(x, y + h, z + .5, .5, .6, .1, '#ffd27a');
        const sails = piece(g, [0, 1, 2, 3].flatMap(k => { const a = k * 1.5708, c = Math.cos(a), s = Math.sin(a); return [[c * 2.4, s * 2.4, 0, 4.6, .22, .14, '#6b4320', 0, a], [c * 2.8 - s * .45, s * 2.8 + c * .45, 0, 3.4, .85, .06, '#f4f0e0', 0, a]]; }));
        sails.position.set(x, y + 8.2, z + .9); animated.push(dt => sails.rotation.z += dt * .7);
      } },
    camp: { solid: [[-2, -1], [-2, 0], [2, -1], [2, 0]],
      build(x, y, z, B, G) {
        for (const [ox, c] of [[-3, '#b3563a'], [3, '#3a7a8a']]) for (let k = 0; k < 6; k++) B.box(x + ox, y + .2 + k * .34, z - .75, 2.6 - k * .42, .34, 3, k % 2 ? c : new THREE.Color(c).multiplyScalar(.8).getStyle());
        for (const ox of [-3, 3]) B.box(x + ox, y + .7, z + .78, .8, 1.3, .1, '#1c1420');
        for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; B.box(x + Math.sin(a) * .9, y + .12, z + Math.cos(a) * .9, .36, .26, .36, '#7a7682', a); }
        B.box(x, y + .2, z, 1.3, .22, .24, '#5a3a1c', .6); B.box(x, y + .28, z, 1.3, .22, .24, '#6b4320', -.7);
        for (const [ox, oz] of [[-1.3, 1.2], [1.5, .9], [.2, -1.7]]) B.box(x + ox, y + .22, z + oz, 1.3, .36, .4, '#6b4320', ox);
        B.box(x + 1.8, y + .4, z - 1.6, .7, .8, .7, '#8a5a2b'); B.box(x + 1.8, y + .82, z - 1.6, .76, .1, .76, '#5a3a1c');
        fire(x, y + .3, z, 1.4); smoke(x, y + 1.6, z, ['#8a8494', '#5a5662']);
      } },
    graveyard: { solid: [[2, -2], [-2, 2]],
      build(x, y, z, B, G, g, R) {
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j += 2) { if (R() < .2) continue; const gx = x + i * 1.3, gz = z + j * 1.2; B.box(gx, y + .45, gz, .6, .9, .18, R() < .5 ? '#8a8a96' : '#74747f', (R() - .5) * .4, (R() - .5) * .2); B.box(gx, y + .08, gz + .5, .7, .18, 1, '#4a3a2a'); if (R() < .4) G.box(gx, y + .6, gz + .12, .2, .06, .04, '#5cff9a'); }
        B.box(x + 3, y + 2.2, z - 3, .7, 4.6, .7, '#2e2430'); for (let k = 0; k < 6; k++) B.box(x + 3 + (R() - .5) * 2.4, y + 3 + R() * 2.2, z - 3 + (R() - .5) * 2.4, 2, .18, .18, '#2e2430', R() * 3, (R() - .5) * 1);
        for (let k = 0; k < 12; k++) B.box(x - 3.4 + k * .62, y + .55, z - 3.2, .08, 1.1, .08, '#2a2632'); B.box(x, y + .9, z - 3.2, 7, .08, .06, '#2a2632');
        animated.push(dt => { if (Math.random() < dt * 5) emit(x + rand(-3, 3), y + rand(.2, 1.4), z + rand(-3, 3), ['#5cff9a', '#bfffd8'], { n: 1, speed: .25, up: .4, g: -.2, life: 2.6, size: .12 }); });
      } },
    stones: { solid: [[-2, 0], [2, 0], [0, -2], [-1, -2], [1, -2]],
      build(x, y, z, B, G, g, R) {
        for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + .35, h = 2.6 + R() * 1.8, sx = x + Math.sin(a) * 4, sz = z + Math.cos(a) * 4; B.box(sx, y + h / 2 - .2, sz, 1, h, .6, '#7a7888', a, (R() - .5) * .14); G.box(sx - Math.sin(a) * .33, y + h * .55, sz - Math.cos(a) * .33, .26, .8, .05, '#5ac8ff', a); if (k % 3 === 0) B.box(sx, y + h + .05, sz, 1.8, .45, .7, '#8a8898', a); }
        for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; G.box(x + Math.sin(a) * 2.2, y + .06, z + Math.cos(a) * 2.2, .42, .04, .14, '#3a8aff', a); }
        animated.push(dt => { if (Math.random() < dt * 9) { const a = rand(0, 6.283), d = rand(0, 2.2); emit(x + Math.sin(a) * d, y + .1, z + Math.cos(a) * d, ['#5ac8ff', '#cfe6ff'], { n: 1, speed: .1, up: 1.4, g: -.8, life: 1.8, size: .1 }); } });
      } },
    greatsword: { solid: [[0, 0]],
      build(x, y, z, B, G) {
        B.box(x, y + 4.6, z, 1.7, 9, .34, '#9a9ab0', .5, .16); G.box(x, y + 4.6, z, .22, 8.6, .4, '#8ac8ff', .5, .16); B.box(x - .74, y + 9.3, z + .02, 4, .6, .7, '#c8a85a', .5, .16); B.box(x - 1.02, y + 10.7, z + .02, .55, 2.4, .55, '#5a3a2a', .5, .16); B.box(x - 1.24, y + 12.1, z + .02, 1, .8, .8, '#c8a85a', .5, .16); G.box(x - 1.24, y + 12.1, z + .02, .45, .45, .9, '#ff3b6a', .5);
        for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; B.box(x + Math.sin(a) * 1.6, y + .2 + (k % 3) * .1, z + Math.cos(a) * 1.6, .8, .5 + (k % 2) * .4, .6, '#6a6674', a, .25); }
        animated.push(dt => { if (Math.random() < dt * 6) emit(x + rand(-.8, .8), y + rand(1, 8), z + rand(-.5, .5), ['#8ac8ff', '#ffffff'], { n: 1, speed: .2, up: .6, g: -.3, life: 1.4, size: .1 }); });
      } },
    waterfall: { solid: [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [-2, -3], [-1, -3], [0, -3], [1, -3], [2, -3]],
      build(x, y, z, B, G, g, R) {
        for (let k = 0; k < 40; k++) { const px = x - 3.8 + R() * 7.6, h = 2 + R() * 7 * (1 - Math.abs(px - x) / 6); B.box(px, y + h / 2 - .3, z - 3.6 + R() * 1.4, 1.1 + R(), h, 1.4 + R(), ['#6a6270', '#7a7282', '#5a5462'][k % 3]); if (R() < .5) B.box(px, y + h - .22, z - 3.4, 1.2, .2, 1.4, '#5a9a48'); }
        const streams = Array.from({ length: 6 }, (_, k) => piece(g, [[0, 0, 0, .34, .9, .1, k % 2 ? '#bfe8ff' : '#7ac8ff']], false));
        animated.push(dt => { streams.forEach((s, k) => { for (const c of s.children) c.scale.set(1, 1, 1); const u = (t * 1.6 + k * .37) % 1; s.position.set(x - .9 + k * .36, y + 6 - u * 5.8, z - 2.1); s.scale.y = 1 + u; }); if (Math.random() < dt * 26) emit(x + rand(-1.2, 1.2), y + .3, z - 1.7, ['#ffffff', '#bfe8ff'], { n: 1, speed: 1.2, up: 2, g: 7, life: .5, size: .14 }); });
        B.box(x, y + 4.4, z - 2.5, 2.4, 4.2, .4, '#3a7ac8'); G.box(x, y + .12, z - 1.2, 4.6, .06, 2.2, '#5ab8f0');
        for (let k = 0; k < 9; k++) B.box(x + (R() - .5) * 5, y + .2, z - .2 + R() * .8, .7, .4, .6, '#8a8494', R() * 3);
      } },
    shipwreck: { solid: [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, -1], [1, -1]],
      build(x, y, z, B, G) {
        for (let k = -6; k <= 6; k++) { const w = 3.2 * Math.sqrt(1 - (k / 7.4) ** 2); B.box(x + k * .62, y + .6 + k * .09, z, .66, 1.1, w, k % 2 ? '#7a5030' : '#6a4428', 0, .12); for (const s of [-1, 1]) B.box(x + k * .62, y + 1.5 + k * .09, z + s * w / 2, .64, 1, .18, '#8a5a36', 0, .12); }
        B.box(x + .4, y + 4.4, z, .34, 7, .34, '#5a3a22', 0, -.2); B.box(x + 1, y + 6.4, z, .16, .16, 4, '#5a3a22'); for (let k = 0; k < 5; k++) B.box(x + 1 - k * .06, y + 5.9 - k * .5, z - 1.4 + (k % 2) * .4, .06, .5, 2.6 - k * .35, '#d8d0b8', 0, -.2);
        for (const [ox, oz] of [[-4.6, 1.6], [3.8, -1.9], [2.2, 2.2]]) { B.box(x + ox, y + .35, z + oz, .7, .7, .7, '#8a5a2b', ox, .2); }
        for (let k = 0; k < 22; k++) G.box(x - 4.4 + Math.sin(k * 3.1) * 1.4, y + .1, z + 2 + Math.cos(k * 1.7), .2, .12, .2, '#ffd23d');
      } }
  };

  /* ---------- grass that bends in the wind ---------- */
  const tuft = (() => {
    const g = new THREE.BufferGeometry(), pos = [];
    for (const [ox, oz, h] of [[0, 0, .42], [.16, .08, .28], [-.14, -.05, .32], [.05, -.15, .24]]) pos.push(ox - .05, 0, oz, ox + .05, 0, oz, ox, h, oz, ox, 0, oz - .05, ox, 0, oz + .05, ox, h, oz);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
  })();
  function meadow(cells, colors, count, scale) {
    if (!cells.length) return;
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = shader => {
      shader.uniforms.wind = wind;
      shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec3 at = instanceMatrix[3].xyz;\n  float bend = sin(wind * 1.9 + at.x * .35 + at.z * .27) * .5 + sin(wind * 4.3 + at.x * 1.3) * .18;\n  transformed.x += bend * transformed.y * .55;\n  transformed.z += bend * transformed.y * .2;');
    };
    const m = new THREE.InstancedMesh(tuft, mat, count), d = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const [i, j] = cells[Math.random() * cells.length | 0], x = toWorld(i) + rand(-.7, .7), z = toWorld(j) + rand(-.7, .7);
      d.position.set(x, ground(x, z), z); d.rotation.y = rand(0, 3.14); d.scale.setScalar(rand(.6, 1.35) * scale); d.updateMatrix();
      m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.set(colors[Math.random() * colors.length | 0]));
    }
    m.frustumCulled = false; m.userData.own = true; root.add(m);
  }

  /* ---------- creatures that make the place feel lived in ---------- */
  function flock(n, color, height, span, size) {
    for (let k = 0; k < n; k++) {
      const g = new THREE.Group(), wings = [-1, 1].map(s => { const w = new THREE.Group(); piece(w, [[s * .45 * size, 0, 0, .9 * size, .06 * size, .34 * size, color]], false); g.add(w); return w; });
      piece(g, [[0, 0, .05 * size, .2 * size, .18 * size, .7 * size, color]], false); root.add(g);
      const r = rand(.4, 1) * span, a0 = rand(0, 6.28), sp = rand(.08, .16), h = height + rand(-2, 3);
      animated.push(() => { const a = a0 + t * sp; g.position.set(Math.sin(a) * r, h + Math.sin(t * .9 + k) * 1.2, Math.cos(a) * r); g.rotation.y = a + 1.571; const f = Math.sin(t * 7 + k * 2) * .6; wings[0].rotation.z = -f; wings[1].rotation.z = f; });
    }
  }
  function flutter(cells, n, colors, size) {
    for (let k = 0; k < n; k++) {
      const [i, j] = cells[Math.random() * cells.length | 0], cx = toWorld(i), cz = toWorld(j), c = colors[k % colors.length];
      const g = new THREE.Group(), wings = [-1, 1].map(s => { const w = new THREE.Group(); piece(w, [[s * size, 0, 0, size * 2, .02, size * 2.2, c]], false); g.add(w); return w; });
      root.add(g);
      animated.push(() => { const x = cx + Math.sin(t * .6 + k) * 2.2, z = cz + Math.cos(t * .47 + k * 2) * 2.2; g.position.set(x, ground(x, z) + .9 + Math.sin(t * 2.3 + k) * .45, z); g.rotation.y = t * .6 + k; const f = Math.sin(t * 19 + k) * 1.1; wings[0].rotation.z = -f; wings[1].rotation.z = f; });
    }
  }
  function critters(cells, n, me, solidAt) {         // little animals that bolt when you come close
    for (let k = 0; k < n; k++) {
      const [i, j] = cells[Math.random() * cells.length | 0];
      let x = toWorld(i), z = toWorld(j), a = rand(0, 6.28), hop = 0, rest = rand(1, 4);
      const fur = ['#e8e0d8', '#b8946a', '#8a7a6a'][k % 3];
      const g = piece(root, [[0, .2, 0, .3, .26, .42, fur], [0, .38, .2, .22, .2, .2, fur], [-.06, .58, .18, .06, .24, .05, fur], [.06, .58, .18, .06, .24, .05, fur], [0, .24, -.24, .14, .14, .1, '#ffffff'], [-.07, .42, .31, .04, .04, .02, '#111111'], [.07, .42, .31, .04, .04, .02, '#111111']]);
      animated.push(dt => {
        const near = Math.hypot(me.x - x, me.z - z);
        if (near < 4) { a = Math.atan2(x - me.x, z - me.z); rest = 0; }
        if ((rest -= dt) <= 0) { hop += dt * (near < 5 ? 9 : 5); const step = (near < 5 ? 4.5 : 1.4) * dt, nx = x + Math.sin(a) * step, nz = z + Math.cos(a) * step; if (solidAt(nx, nz)) a += 2.2; else { x = nx; z = nz; } if (hop > 12) { hop = 0; rest = rand(1, 4); a += rand(-1.5, 1.5); } }
        g.position.set(x, ground(x, z) + Math.abs(Math.sin(hop * 1.05)) * .34, z); g.rotation.y = a;
      });
    }
  }

  /* ---------- the far horizon ---------- */
  function horizon(kind, R) {
    const B = mason(false);
    const P = { sky: ['#4a7a5a', '#6a98b8', '#c8d8f0'], aurora: ['#1c1840', '#2a2458', '#6a5ab8'], dusk: ['#5a3050', '#7a4268', '#d89ab0'] }[kind] ?? ['#4a7a5a', '#6a98b8', '#c8d8f0'];
    for (let k = 0; k < 150; k++) { const a = R() * 6.283, d = 56 + R() * 16, h = 2 + R() * 5, x = Math.sin(a) * d, z = Math.cos(a) * d; for (let s = 0; s < 3; s++) B.box(x, h * .28 + s * h * .3, z, h * .62 - s * h * .18, h * .34, h * .62 - s * h * .18, P[0], a); }
    for (const [a, d, s] of [[2.6, 92, 1], [.7, 104, 1.35], [4.4, 98, .8]]) {             // castles on the skyline
      const x = Math.sin(a) * d, z = Math.cos(a) * d;
      B.box(x, 9 * s, z, 16 * s, 18 * s, 9 * s, P[1], a);
      for (const [o, h] of [[-9, 26], [-4, 33], [3, 29], [9, 22]]) { const tx = x + Math.cos(a) * o * s, tz = z - Math.sin(a) * o * s; B.box(tx, h * s / 2, tz, 3.4 * s, h * s, 3.4 * s, P[1], a); for (let q = 0; q < 4; q++) B.box(tx, (h + q * 1.6 + .8) * s, tz, (4 - q) * s, 1.7 * s, (4 - q) * s, P[2], a); for (let q = 0; q < 3; q++) B.box(tx - Math.sin(a) * 1.8 * s, (h * .45 + q * 5) * s, tz - Math.cos(a) * 1.8 * s, .7 * s, 1.3 * s, .3, '#ffe08a', a); }
    }
    if (kind !== 'sky') for (let k = 0; k < 220; k++) { const a = R() * 6.283, up = .12 + R() * .9, d = 130; B.box(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d, .5, .5, .5, k % 5 ? '#ffffff' : '#bfd8ff'); }
    const m = B.mesh(root); if (m) m.material.fog = false;
    if (kind === 'aurora' || kind === 'dusk') {                       // a ringed world low in the sky
      const world = new THREE.Group(); world.position.set(62, 46, -100); root.add(world);
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 2), new THREE.MeshBasicMaterial({ color: kind === 'aurora' ? '#7a9ae8' : '#ffc88a', fog: false }));
      const ringM = new THREE.Mesh(new THREE.RingGeometry(17, 24, 48), new THREE.MeshBasicMaterial({ color: '#e8d8ff', fog: false, side: THREE.DoubleSide, transparent: true, opacity: .55 }));
      ball.userData.own = ringM.userData.own = true; ringM.rotation.set(1.25, .3, 0); world.add(ball, ringM); animated.push(dt => ringM.rotation.z += dt * .03);
    }
  }

  return {
    mason,
    places: Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v.solid])),
    populate({ sets, cells, water, open, kind, dress, height, me, solidAt, seed }) {
      this.clear();
      root = new THREE.Group(); scene.add(root); ground = height;
      let a = seed >>> 0 || 1;
      const R = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      const B = mason(), G = mason(false);
      for (const [name, i, j] of sets) { const x = toWorld(i), z = toWorld(j); PLACES[name]?.build(x, ground(x, z), z, B, G, root, R); }
      B.mesh(root); G.mesh(root);
      const green = dress === 'meadow', sand = dress === 'desert', glow = dress === 'shroom';
      if (green || sand || glow) {
        meadow(cells, green ? ['#7ac84a', '#5aa83a', '#9ad85a', '#4a9438'] : sand ? ['#c89a58', '#b08446', '#d8b070'] : ['#3dd8c0', '#8a6aff', '#5ab0ff'], open ? 3200 : 900, green ? 1 : .75);
        meadow(cells, green ? ['#ff6a9a', '#ffd23d', '#ffffff', '#b88aff'] : sand ? ['#e8c890'] : ['#ff6adf', '#8affea'], open ? 420 : 120, .55);
      }
      if (open) {
        horizon(kind, R);
        flock(kind === 'aurora' ? 6 : 14, kind === 'dusk' ? '#2a1c30' : kind === 'aurora' ? '#8fe4ff' : '#f4f4ff', 15, 36, 1);
        if (cells.length) {
          flutter(cells, green ? 26 : 14, green ? ['#ffb02e', '#ff6a9a', '#8ac8ff', '#ffffff'] : ['#8affea', '#ff8adf'], .09);
          if (kind !== 'aurora') critters(cells, 14, me, solidAt);
          const leaf = green ? ['#8ac84a', '#d8b848', '#ffb0d0'] : sand ? ['#e8c890', '#d8a868'] : ['#8affea', '#c8a8ff'];
          animated.push(dt => { if (Math.random() < dt * 14) emit(me.x + rand(-14, 14), rand(3, 7), me.z + rand(-14, 14), leaf, { n: 1, speed: 1.1, up: 0, g: .5, life: 3.6, size: .11 }); });
        }
        if (water.length) animated.push(dt => {            // fish leaping and water glinting
          if (Math.random() < dt * 9) { const [i, j] = water[Math.random() * water.length | 0]; emit(toWorld(i) + rand(-.6, .6), -1.2, toWorld(j) + rand(-.6, .6), ['#ffffff', '#bfe8ff'], { n: 1, speed: .1, up: .3, g: 0, life: .5, size: .12 }); }
          if (Math.random() < dt * .7) { const [i, j] = water[Math.random() * water.length | 0], x = toWorld(i), z = toWorld(j); fx.sparks(x, -1.1, z, ['#bfe8ff', '#ffffff', '#ff9a5a'], 16, 4, 6, .6, .08); }
        });
      }
    },
    update(dt) { if (!root) return; t += dt; wind.value = t; for (const f of animated) f(dt); },
    clear() {
      animated.length = 0;
      if (!root) return;
      scene.remove(root); root.traverse(o => { if (o.geometry && o.geometry !== tuft && o.geometry !== unit) o.geometry.dispose(); o.material?.dispose?.(); });
      root = null;
    }
  };
}
