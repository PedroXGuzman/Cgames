// Entrance gateways with a live view of where they lead (CONTRACT3_STORY 4.5).
// createPortals(THREE, kit, {renderer, tone, emit, banner, maps}) -> { build(mapId, spec, {x,y,z,yaw}, mapData?),
//   viewOf(mapId, spec, mapData?) -> Texture, snapshot(mapId, spec, canvas2d, mapData?), dispose() }
// A gate is { group, open(f), update(dt, t, camera, me), entered(me), camera(me, camYaw) -> {pitch, dist}|null, label, dispose() }.
// spec (a quest packet's .portal): { name, line, colors:[3 hex], frame(b, l), view(v) }.
// frame draws with kit builders: origin at the floor in the middle of the 5 x 6 opening, facing +z.
// view builds a little world: x -12..12, y 0..30, z -12..12; v.sky(top, horizon), v.box, v.glow, v.part, v.anim.

const TAU = Math.PI * 2;
const W = 5, H = 6;                                   // the opening
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export function createPortals(THREE, kit, { renderer = null, tone, emit, banner, maps } = {}) {
  const views = new Map(), gates = new Set();
  let frame = 0, lastT = null, lastDraw = -9;

  /* ---------- the little world behind a gate ---------- */
  function makeView(mapId, spec, map) {
    const key = mapId + (spec?.view ? ':spec' : map ? ':map' : ':plain');     // a stand-in never hides the real view
    let v = views.get(key);
    if (v) return v;
    const colors = spec?.colors ?? ['#8ad0ff', '#ffd23d', '#6a4a9a'];
    const scene = new THREE.Scene(), boxes = [], anims = [], own = [];
    let sky = [colors[2] ?? '#2a2050', colors[0]];
    const lit = kit.builder(1.2), glow = kit.builder(1.2);
    const record = (x, y, z, w, h, d, color, lamp) => boxes.push({ x, y, z, w, h, d, color, lamp });
    const api = {
      sky(top, horizon) { sky = [top, horizon ?? top]; },
      box(x, y, z, w, h, d, c, kind = 'plain', rx = 0, ry = 0, rz = 0) { record(x, y, z, w, h, d, c, false); lit.box(x, y, z, w, h, d, c, kind, rx, ry, rz); return api; },
      glow(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) { record(x, y, z, w, h, d, c, true); glow.box(x, y, z, w, h, d, c, 'plain', rx, ry, rz); return api; },
      part(build) {
        const g = new THREE.Group(); scene.add(g);
        const b = kit.builder(1.2), l = kit.builder(1.2);
        build(b, l); b.mesh(g, kit.MATS.body); l.mesh(g, kit.MATS.glow);
        return g;
      },
      anim(f) { anims.push(f); }
    };
    try { (spec?.view ?? fromMap(map, colors))(api); } catch (e) { console.warn('portal view', mapId, e); }
    lit.mesh(scene, kit.MATS.body); glow.mesh(scene, kit.MATS.glow);
    v = { scene, boxes, anims, own, sky, rt: null, camera: null, flat: null, texture: null, drawn: false, t: 0 };
    views.set(key, v);
    if (renderer) {
      // a sky that fades from the horizon up
      const geo = new THREE.PlaneGeometry(120, 90, 1, 6), pos = geo.attributes.position, col = [], a = new THREE.Color(sky[1]), b = new THREE.Color(sky[0]), c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { c.copy(a).lerp(b, clamp((pos.getY(i) + 8) / 34, 0, 1)); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false }), back = new THREE.Mesh(geo, mat);
      back.position.set(0, 14, -22); back.renderOrder = -10; scene.add(back); own.push(geo, mat);
      scene.background = new THREE.Color(sky[0]);
      scene.add(new THREE.HemisphereLight('#ffffff', '#6a5a80', 2.1));
      const sun = new THREE.DirectionalLight('#fff0d0', 1.5); sun.position.set(6, 14, 10); scene.add(sun);
      v.rt = new THREE.WebGLRenderTarget(96, 128, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
      v.rt.texture.colorSpace = THREE.SRGBColorSpace;
      v.camera = new THREE.PerspectiveCamera(42, W / H, 1, 90);
      v.texture = v.rt.texture;
    }
    return v;
  }

  // no view given: a model of the map's own floors, or rolling hills in the gate's colours
  function fromMap(map, colors) {
    return v => {
      const data = map ?? null;
      if (data?.pieces?.length) {
        v.sky(data.theme?.sky?.[0] ?? colors[2], data.theme?.sky?.[1] ?? colors[0]);
        const list = data.pieces.map(p => {
          if (p.k === 'ramp') return { x: (p.a[0] + p.b[0]) / 2, y: (p.a[1] + p.b[1]) / 2, z: (p.a[2] + p.b[2]) / 2, w: Math.max(p.w, Math.abs(p.a[0] - p.b[0])), d: Math.max(p.w, Math.abs(p.a[2] - p.b[2])) };
          if (p.k === 'path') return null;
          const r = p.r ?? 0;
          return { x: p.x, y: p.y ?? p.y1 ?? 0, z: p.z, w: p.w ?? r * 2, d: p.d ?? r * 2 };
        }).filter(q => q && Number.isFinite(q.x + q.y + q.z + q.w + q.d));
        if (list.length) {
          const xs = list.map(q => q.x), ys = list.map(q => q.y), zs = list.map(q => q.z);
          const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, y0 = Math.min(...ys);
          const s = 20 / Math.max(20, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
          const top = data.palette?.top ?? colors[0], side = data.palette?.side ?? colors[2];
          for (const q of list.slice(0, 90)) {
            const x = (q.x - mx) * s, y = 5 + (q.y - y0) * s * 1.2, z = (q.z - mz) * s;
            v.box(x, y, z, Math.max(.8, q.w * s), .5, Math.max(.8, q.d * s), top);
            v.box(x, y - 1.6, z, Math.max(.5, q.w * s * .5), 2.8, Math.max(.5, q.d * s * .5), side, 'stone');
          }
          return;
        }
      }
      v.sky(colors[2] ?? '#2a2050', colors[0]);
      for (let i = 0; i < 26; i++) {
        const h = hash(i + colors.join()), x = -14 + (i % 9) * 3.5 + (h % 17) / 8, row = i / 9 | 0, height = 3 + (h >> 4) % 9 - row;
        v.box(x, height / 2 - row, 3 - row * 6, 3.6, Math.max(1.5, height), 3, i % 3 ? colors[2] : colors[1], 'stone');
        v.box(x, height - row, 3 - row * 6, 3.8, .5, 3.2, colors[0]);
      }
      v.glow(5, 22, -10, 4, 4, .4, colors[1]); v.glow(5, 22, -9.8, 5, 2.6, .2, colors[1]);
      const motes = [...Array(14).keys()].map(i => v.part((b, l) => l.box(0, 0, 0, .35, .35, .35, i % 2 ? colors[0] : colors[1])));
      v.anim((dt, t) => motes.forEach((m, i) => m.position.set(Math.sin(i * 2.3 + t * .3) * 10, (i * 2.1 + t * 1.4) % 26, Math.cos(i * 1.7) * 6 + 2)));
    };
  }

  // one frame of the little world; `side` is where you stand, so the view shifts like a window
  function draw(v, t, side = 0) {
    if (!renderer || !v.rt) return;
    const dt = clamp(t - v.t, 0, .2); v.t = t;
    for (const f of v.anims) f(dt, t);
    v.camera.position.set(Math.sin(t * .22) * 3.5 + side * 1.6, 14 + Math.sin(t * .17) * 2.2, 36);
    v.camera.lookAt(side * .2, 12.5, 0);
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(v.rt); renderer.render(v.scene, v.camera);
    renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clear;
    v.drawn = true;
  }

  // without a renderer: the same boxes as flat layers, nearest in front
  function silhouettes(v) {
    const pos = [], col = [], c = new THREE.Color(), hz = new THREE.Color(v.sky[1]);
    const quad = (x0, y0, x1, y1, z, color) => {
      x0 = clamp(x0, -W / 2, W / 2); x1 = clamp(x1, -W / 2, W / 2); y0 = clamp(y0, 0, H); y1 = clamp(y1, 0, H);
      if (x1 - x0 < .01 || y1 - y0 < .01) return;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) { pos.push(x, y, z); col.push(color.r, color.g, color.b); }
    };
    for (let i = 0; i < 6; i++) quad(-W / 2, i * H / 6, W / 2, (i + 1) * H / 6, -.06, c.set(v.sky[1]).lerp(new THREE.Color(v.sky[0]), i / 5));
    const sx = W / 22, sy = H / 28;
    [...v.boxes].sort((a, b) => a.z - b.z).forEach((q, i, all) => {
      c.set(q.color); if (!q.lamp) c.lerp(hz, clamp(.55 - (q.z + 12) / 30, 0, .55));
      quad((q.x - q.w / 2) * sx, (q.y - q.h / 2) * sy, (q.x + q.w / 2) * sx, (q.y + q.h / 2) * sy, -.05 + .04 * i / all.length, c);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return geo;
  }

  const signTexture = (name, color) => {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = 192; cv.height = 40;
    const g = cv.getContext('2d');
    g.fillStyle = '#1a1028'; g.fillRect(0, 0, 192, 40);
    g.strokeStyle = color; g.lineWidth = 3; g.strokeRect(2, 2, 188, 36);
    let size = 22;
    do { g.font = `900 ${size}px ui-rounded, system-ui, sans-serif`; size--; } while (g.measureText(name).width > 176 && size > 10);
    g.fillStyle = '#fff6e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 96, 21);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  function archway(colors) {
    return (b, l) => {
      for (const s of [-1, 1]) {
        b.box(s * 3.05, .3, 0, 1.5, .6, 1.6, '#5a5470', 'stone');
        for (let i = 0; i < 6; i++) b.box(s * 2.98, .9 + i * .98, 0, .95 - (i % 2) * .12, .94, 1.05 - (i % 2) * .12, i % 2 ? '#8a82a8' : '#766e94', 'brick');
        for (let i = 0; i < 4; i++) l.box(s * 2.98, 1.4 + i * 1.4, .56, .22, .5, .06, colors[i % 2]);
      }
      for (let i = 0; i < 9; i++) { const a = -1.25 + i * .3125; b.box(Math.sin(a) * 3.25, 5.95 + Math.cos(a) * .95 - .28, 0, 1.15, .82, 1.15, i % 2 ? '#8a82a8' : '#a098c0', 'stone', 0, 0, -a * .5); }
      l.box(0, 6.75, .62, .7, .7, .1, colors[1], 'plain', 0, 0, .785);
    };
  }

  /* ---------- a gate ---------- */
  function build(mapId, spec = {}, { x = 0, y = 0, z = 0, yaw = 0 } = {}, mapData) {
    const colors = spec.colors ?? ['#8ad0ff', '#ffd23d', '#6a4a9a'], name = spec.name ?? mapId, own = [];
    const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = yaw;
    const b = kit.builder(1.5), l = kit.builder(1.5);
    try { (spec.frame ?? archway(colors))(b, l); } catch (e) { console.warn('portal frame', mapId, e); archway(colors)(b, l); }
    // every gate stands on the same broad step with a path of light into it
    b.box(0, .03, .4, 6.4, .06, 2.6, '#6a5a7a', 'stone');
    for (let i = 0; i < 4; i++) l.box(0, .075, 1.55 - i * .42, 2.6 - i * .35, .03, .14, colors[i % 2]);
    // the back is solid: you cannot peek in from behind
    b.box(0, H / 2, -.3, W + .4, H, .2, '#2a1c3a', 'stone');
    b.mesh(group, kit.MATS.prop); l.mesh(group, kit.MATS.propGlow);

    const view = makeView(mapId, spec, mapData ?? maps?.[mapId]);
    let mat, geo;
    if (renderer) { geo = new THREE.PlaneGeometry(W, H); geo.translate(0, H / 2, 0); mat = new THREE.MeshBasicMaterial({ map: view.texture, fog: false }); }
    else { geo = silhouettes(view); mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); }
    kit.seeThrough?.(mat, 1.02, .6);
    const window_ = new THREE.Mesh(geo, mat); window_.position.z = -.08; group.add(window_); own.push(geo, mat);
    // two shutters that slide away when it opens
    const leaves = [-1, 1].map(s => {
      const g = new THREE.Group(); g.position.x = s * W / 2; group.add(g);
      const bb = kit.builder(1.5), ll = kit.builder(1.5);
      bb.box(-s * W / 4, H / 2, .04, W / 2, H, .14, '#4a3560', 'wood');
      for (let i = 1; i < 4; i++) bb.box(-s * W / 4, i * H / 4, .13, W / 2, .16, .08, '#6a5a3a', 'metal');
      ll.box(-s * (W / 2 - .3), H / 2, .14, .22, .9, .06, colors[1], 'plain', 0, 0, .785);
      bb.mesh(g, kit.MATS.prop); ll.mesh(g, kit.MATS.propGlow);
      return g;
    });
    const tex = signTexture(name, colors[0]);
    if (tex) {
      const sg = new THREE.PlaneGeometry(4.8, 1), sm = new THREE.MeshBasicMaterial({ map: tex, fog: false });
      kit.seeThrough?.(sm, 1.02, .6);
      const sign = new THREE.Mesh(sg, sm); sign.position.set(0, 6.3, .95); group.add(sign); own.push(sg, sm, tex);
    }

    let open = 0, told = false, acc = 0, hum = 0;
    const local = p => { const dx = p.x - x, dz = p.z - z, c = Math.cos(yaw), s = Math.sin(yaw); return { x: dx * c - dz * s, y: (p.y ?? y) - y, z: dx * s + dz * c }; };
    const place = f => { leaves.forEach(g => { g.scale.x = Math.max(.001, 1 - f); g.visible = f < .995; }); };
    place(0);
    const gate = {
      group, view, label: { name, line: spec.line ?? '' }, dist: Infinity,
      open(f = 1) {
        const was = open; open = clamp(f, 0, 1); place(open);
        if (was < .02 && open >= .02) { tone?.(90, 220, .8, 'sawtooth', .1); emit?.(x, y + 3, z, colors, { n: 40, speed: 5, up: 4, life: 1.1, size: .16 }); }
      },
      update(dt, t = 0, camera, me) {
        if (t !== lastT) { lastT = t; frame++; }
        const p = me ? local(me) : null, d = p ? Math.hypot(p.x, p.z) : Infinity;
        gate.dist = d;
        if (renderer) {
          if (!view.drawn) draw(view, t);
          else if (d < 14 && frame - lastDraw >= 3 && [...gates].every(o => o === gate || o.dist >= d)) { lastDraw = frame; draw(view, t, p ? clamp(p.x / 6, -1.5, 1.5) : 0); }
        }
        // motes drifting out of the doorway
        if (open > .5 && d < 24) {
          acc += dt * 12;
          while (acc >= 1) { acc--; const u = (Math.random() - .5) * W, c = Math.cos(yaw), s = Math.sin(yaw); emit?.(x + u * c + s * .5, y + Math.random() * H, z - u * s + c * .5, colors, { n: 1, speed: .3, up: .8, g: -.3, life: 1.4, size: .1 }); }
        }
        if (d < 8) {
          hum -= dt;
          if (hum <= 0) { hum = 1.5; const f = 110 + hash(mapId) % 70; tone?.(f, f * 1.02, 1.4, 'sine', .035 * (1 - d / 9)); tone?.(f * 1.5, f * 1.49, 1.4, 'triangle', .018 * (1 - d / 9)); }
          if (!told) { told = true; banner?.(name, gate.label.line, colors[0]); }
        } else if (d > 11) told = false;
      },
      entered(me) {
        if (open < .99 || !me) return false;
        const p = local(me);
        return Math.abs(p.x) < 2.2 && p.z < .9 && p.z > -1.4 && Math.abs(p.y) < 2.5;
      },
      // the follow camera looks steeply down: near a gate, lower and widen it so the window is in view
      camera(me, facing = 0) {
        if (!me) return null;
        const p = local(me), d = Math.hypot(p.x, p.z);
        // only when the gate is in front of the camera, never for one at your back
        if (d > 13 || Math.abs(p.y) > 4 || p.z < -.5 || (x - me.x) * -Math.sin(facing) + (z - me.z) * -Math.cos(facing) < 0) return null;
        const k = clamp((13 - d) / 5, 0, 1);
        return { pitch: .8 - .42 * k, dist: 6.6 + 2.6 * k };
      },
      redraw(t = 0) { draw(view, t); },
      dispose() {
        gates.delete(gate);
        group.parent?.remove(group);
        group.traverse(o => o.geometry?.dispose());
        for (const o of own) o.dispose();
      }
    };
    gates.add(gate);
    return gate;
  }

  return {
    build,
    viewOf(mapId, spec, mapData) {
      const v = makeView(mapId, spec, mapData ?? maps?.[mapId]);
      if (!v.drawn) draw(v, 0);
      return v.texture;
    },
    // the same view as a still picture on a 2D canvas, for a card in the page
    snapshot(mapId, spec, canvas, mapData) {
      if (!renderer || !canvas) return false;
      const v = makeView(mapId, spec, mapData ?? maps?.[mapId]), w = 96, h = 128, px = new Uint8Array(w * h * 4);
      draw(v, v.t + .05);
      renderer.readRenderTargetPixels(v.rt, 0, 0, w, h, px);
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d'), img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // GL rows run upward
      g.putImageData(img, 0, 0);
      return true;
    },
    dispose() {
      for (const g of [...gates]) g.dispose();
      for (const v of views.values()) { v.scene.traverse(o => o.geometry?.dispose()); for (const o of v.own) o.dispose(); v.rt?.dispose(); }
      views.clear();
    }
  };
}
