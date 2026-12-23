// Big visual effects: additive sparks, slash crescents, scorch marks, light pillars and shattering bodies.
export function createFx(THREE, scene) {
  const MAX = 700, geo = new THREE.BoxGeometry(1, 1, 1);
  const additive = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
  const sparkMesh = new THREE.InstancedMesh(geo, additive({ color: '#ffffff' }), MAX);
  sparkMesh.frustumCulled = false; sparkMesh.count = 0; scene.add(sparkMesh);
  const sparks = [], live = [], debris = [], dummy = new THREE.Object3D(), color = new THREE.Color(), aim = new THREE.Vector3();
  const pick = c => Array.isArray(c) ? c[Math.random() * c.length | 0] : c;

  // bright streaks that stretch along their own motion
  function sparksAt(x, y, z, c, n = 12, speed = 7, up = 3, life = .4, size = .07) {
    for (let i = 0; i < n && sparks.length < MAX; i++) {
      const a = Math.random() * 6.283, s = speed * (.35 + Math.random() * .65), t = life * (.6 + Math.random() * .7);
      sparks.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: (Math.random() - .25) * up * 2, g: 9, t, max: t, size, c: pick(c) });
    }
  }
  function add(mesh, time, step) { scene.add(mesh); live.push({ mesh, time, t: 0, step }); return mesh; }
  const rings = new Map();
  const ringGeo = (inner, arc) => { const k = inner + ':' + arc; if (!rings.has(k)) rings.set(k, new THREE.RingGeometry(inner, 1, 28, 1, 0, arc)); return rings.get(k); };

  // a crescent of light that sweeps through the arc of a swing
  function slash(x, y, z, dir, c, radius = 2, { arc = 2.4, tilt = 0, flip = 1, time = .22 } = {}) {
    for (const [inner, col, lift, op] of [[.55, c, 0, .75], [.84, '#ffffff', .03, .95]]) {
      const pivot = new THREE.Group(); pivot.position.set(x, y + lift, z); pivot.rotation.set(0, dir, tilt);
      const m = new THREE.Mesh(ringGeo(inner, arc), additive({ color: col, opacity: op }));
      m.rotation.x = -Math.PI / 2; pivot.add(m);
      add(pivot, time, k => {
        const sweep = 1 - (1 - k) ** 3;
        m.rotation.z = -Math.PI / 2 - arc / 2 + flip * (sweep - .5) * arc * .7;
        m.scale.setScalar(radius * (.75 + sweep * .35)); m.material.opacity = op * (1 - k * k);
      });
    }
  }
  const discGeo = new THREE.CircleGeometry(1, 24), cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), ballGeo = new THREE.IcosahedronGeometry(1, 1);
  function scorch(x, y, z, radius, c = '#ff6a1f', time = 2.2) {
    const dark = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: '#05030a', transparent: true, opacity: .55, depthWrite: false }));
    const hot = new THREE.Mesh(discGeo, additive({ color: c, opacity: .7 }));
    const g = new THREE.Group(); g.position.set(x, y + .07, z); dark.rotation.x = hot.rotation.x = -Math.PI / 2; dark.scale.setScalar(radius); hot.position.y = .01; g.add(dark, hot);
    add(g, time, k => { hot.scale.setScalar(radius * (.9 - k * .5)); hot.material.opacity = .7 * Math.max(0, 1 - k * 2.2); dark.material.opacity = .55 * (1 - k * k); });
  }
  function pillar(x, y, z, c, radius = .9, height = 9, time = .6) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const outer = new THREE.Mesh(cylGeo, additive({ color: c, opacity: .45 })), core = new THREE.Mesh(cylGeo, additive({ color: '#ffffff', opacity: .7 }));
    g.add(outer, core);
    add(g, time, k => {
      const grow = Math.min(1, k * 5), thin = 1 - k;
      outer.scale.set(radius * thin, height * grow, radius * thin); core.scale.set(radius * .35 * thin, height * grow, radius * .35 * thin);
      outer.position.y = core.position.y = height * grow / 2; outer.material.opacity = .45 * thin; core.material.opacity = .7 * thin;
    });
  }
  function shock(x, y, z, c, radius = 3, time = .35) {       // a swelling bubble of light
    const m = new THREE.Mesh(ballGeo, additive({ color: c, opacity: .5 })); m.position.set(x, y, z);
    add(m, time, k => { m.scale.setScalar(.2 + radius * (1 - (1 - k) ** 3)); m.material.opacity = .5 * (1 - k); });
  }
  // break a creature into its own blocks and let them bounce
  function shatter(root, dx = 0, dz = 0, power = 1) {
    root.updateMatrixWorld(true);
    const meshes = []; root.traverse(o => { if (o.isMesh && o.visible) meshes.push(o); });
    for (const o of meshes) {
      if (debris.length > 160) { const old = debris.shift(); scene.remove(old.mesh); }
      const m = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale); scene.add(m);
      const out = 1.5 + Math.random() * 3;
      debris.push({ mesh: m, vx: (Math.random() - .5) * out * 2 + dx * 5 * power, vz: (Math.random() - .5) * out * 2 + dz * 5 * power, vy: 3 + Math.random() * 5, spin: (Math.random() - .5) * 14, t: 1.1 + Math.random() * .7, scale: m.scale.clone() });
    }
  }
  function clear() {
    for (const e of live) scene.remove(e.mesh);
    for (const d of debris) scene.remove(d.mesh);
    live.length = debris.length = sparks.length = 0;
  }
  function update(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.t -= dt;
      if (p.t <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 2.5; p.vz *= 1 - dt * 2.5;
    }
    sparks.forEach((p, i) => {
      const fade = p.t / p.max, len = Math.hypot(p.vx, p.vy, p.vz);
      dummy.position.set(p.x, p.y, p.z); aim.set(p.x + p.vx, p.y + p.vy, p.z + p.vz); dummy.lookAt(aim);
      dummy.scale.set(p.size * fade, p.size * fade, p.size + len * .045 * fade);
      dummy.updateMatrix(); sparkMesh.setMatrixAt(i, dummy.matrix); sparkMesh.setColorAt(i, color.set(p.c));
    });
    sparkMesh.count = sparks.length; sparkMesh.instanceMatrix.needsUpdate = true; if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i]; e.t += dt;
      const k = e.t / e.time;
      if (k >= 1) { scene.remove(e.mesh); e.mesh.traverse(o => o.material?.dispose()); live.splice(i, 1); continue; }
      e.step(k);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i], m = d.mesh; d.t -= dt;
      if (d.t <= 0) { scene.remove(m); debris.splice(i, 1); continue; }
      d.vy -= 16 * dt; m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt;
      m.rotation.x += d.spin * dt; m.rotation.z += d.spin * .7 * dt;
      if (m.position.y < .1) { m.position.y = .1; d.vy *= -.4; d.vx *= .65; d.vz *= .65; d.spin *= .6; }
      if (d.t < .35) m.scale.copy(d.scale).multiplyScalar(d.t / .35);
    }
  }
  return { sparks: sparksAt, slash, scorch, pillar, shock, shatter, update, clear };
}
