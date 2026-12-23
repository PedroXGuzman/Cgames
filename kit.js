// Model kit: many textured blocks merged into one mesh, with pixel-art detail and see-through scenery.
export function createKit(THREE) {
  /* ---------- a 64px atlas of 16 greyscale pixel patterns ---------- */
  const TILES = ['plain', 'stone', 'brick', 'wood', 'bark', 'leaf', 'cloth', 'metal', 'bone', 'fur', 'scale', 'roof', 'snow', 'sand', 'crack', 'rune'];
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const px = (ox, oy, x, y, v, w = 1, h = 1) => { v = Math.max(0, Math.min(255, v | 0)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(ox + x, oy + y, w, h); };
  TILES.forEach((name, n) => {
    const ox = (n % 4) * 16, oy = (n >> 2) * 16;
    const noise = (base, spread) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) px(ox, oy, x, y, base + (r() - .5) * spread); };
    if (name === 'plain') noise(238, 30);
    else if (name === 'stone') { noise(222, 46); for (let k = 0; k < 7; k++) { const x = r() * 12 | 0, y = r() * 13 | 0, w = 3 + (r() * 4 | 0); px(ox, oy, x, y, 168, w, 1); px(ox, oy, x, y + 1, 252, w, 1); } }
    else if (name === 'brick') { noise(228, 34); for (let y = 0; y < 16; y += 4) { px(ox, oy, 0, y, 150, 16, 1); for (let x = (y / 4 % 2) * 4; x < 16; x += 8) px(ox, oy, x, y, 150, 1, 4); px(ox, oy, 0, y + 1, 250, 16, 1); } }
    else if (name === 'wood') { noise(230, 22); for (let x = 0; x < 16; x += 4) { px(ox, oy, x, 0, 158, 1, 16); for (let k = 0; k < 3; k++) px(ox, oy, x + 1 + (r() * 3 | 0), r() * 12 | 0, 188, 1, 3 + (r() * 3 | 0)); } }
    else if (name === 'bark') { noise(210, 40); for (let x = 0; x < 16; x++) if (r() < .45) px(ox, oy, x, r() * 8 | 0, 140, 1, 4 + (r() * 9 | 0)); for (let k = 0; k < 10; k++) px(ox, oy, r() * 15 | 0, r() * 15 | 0, 255, 1, 2); }
    else if (name === 'leaf') { noise(200, 40); for (let k = 0; k < 34; k++) { const x = r() * 14 | 0, y = r() * 14 | 0; px(ox, oy, x, y, 255, 2, 1); px(ox, oy, x, y + 1, 232, 1, 1); px(ox, oy, x + 1, y + 1, 140, 1, 1); } }
    else if (name === 'cloth') { noise(232, 14); for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) if ((x + y) % 2 === 0) px(ox, oy, x, y, 214 + r() * 16); for (let y = 0; y < 16; y += 7) px(ox, oy, 0, y, 190, 16, 1); }
    else if (name === 'metal') { for (let y = 0; y < 16; y++) px(ox, oy, 0, y, 206 + (y < 4 ? 46 : y > 11 ? -34 : 0) + (r() - .5) * 20, 16, 1); px(ox, oy, 2, 2, 255, 2, 2); px(ox, oy, 12, 12, 130, 2, 2); px(ox, oy, 12, 2, 255); px(ox, oy, 2, 12, 140); for (let k = 0; k < 4; k++) px(ox, oy, r() * 12 | 0, r() * 15 | 0, 255, 3, 1); }
    else if (name === 'bone') { noise(240, 18); for (let k = 0; k < 6; k++) { let x = r() * 14 | 0, y = r() * 8 | 0; for (let s = 0; s < 6; s++) { px(ox, oy, x, y + s, 170); if (r() < .4) x += r() < .5 ? -1 : 1; x = Math.max(0, Math.min(15, x)); } } }
    else if (name === 'fur') { noise(214, 30); for (let k = 0; k < 48; k++) { const x = r() * 15 | 0, y = r() * 13 | 0; px(ox, oy, x, y, r() < .5 ? 255 : 160, 1, 3); } }
    else if (name === 'scale') { noise(226, 20); for (let y = 0; y < 16; y += 4) for (let x = (y / 4 % 2) * 2; x < 16; x += 4) { px(ox, oy, x, y + 3, 150, 3, 1); px(ox, oy, x + 3, y, 160, 1, 3); px(ox, oy, x, y, 255, 2, 1); } }
    else if (name === 'roof') { noise(220, 24); for (let y = 0; y < 16; y += 4) { px(ox, oy, 0, y + 3, 130, 16, 1); px(ox, oy, 0, y, 252, 16, 1); for (let x = (y / 4 % 2) * 2; x < 16; x += 4) px(ox, oy, x, y, 158, 1, 3); } }
    else if (name === 'snow') { noise(246, 14); for (let k = 0; k < 14; k++) px(ox, oy, r() * 15 | 0, r() * 15 | 0, 255, 2, 1); for (let k = 0; k < 6; k++) px(ox, oy, r() * 14 | 0, r() * 15 | 0, 216, 2, 1); }
    else if (name === 'sand') { noise(230, 34); for (let y = 2; y < 16; y += 5) for (let x = 0; x < 16; x++) px(ox, oy, x, y + Math.round(Math.sin(x * .8 + y) * 1), 196); }
    else if (name === 'crack') { noise(224, 30); for (let k = 0; k < 3; k++) { let x = r() * 15 | 0, y = 0; while (y < 16) { px(ox, oy, x, y, 100); px(ox, oy, Math.min(15, x + 1), y, 252); y++; x = Math.max(0, Math.min(15, x + (r() * 3 | 0) - 1)); } } }
    else { noise(150, 20); for (let k = 0; k < 4; k++) { const x = 2 + (k % 2) * 8, y = 2 + (k >> 1) * 8; px(ox, oy, x + 2, y, 255, 1, 5); px(ox, oy, x, y + r() * 4, 255, 5, 1); px(ox, oy, x + r() * 4, y + r() * 4, 255, 2, 2); } }
  });
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.magFilter = atlas.minFilter = THREE.NearestFilter; atlas.generateMipmaps = false;

  /* ---------- scenery between the camera and the player dissolves instead of blocking the view ---------- */
  const see = { eye: { value: new THREE.Vector3() }, focus: { value: new THREE.Vector3() }, on: { value: 0 } };
  // strength 1.02 leaves no speckle behind; near is how close in front of the player scenery may still stand;
  // gate is an optional {value: 0 | 1} that switches the effect off for the materials given it
  const open = { value: 1 };
  function seeThrough(mat, strength = .9, near = 1.1, gate = open) {
    const before = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      before?.(shader, renderer);
      Object.assign(shader.uniforms, { seeEye: see.eye, seeFocus: see.focus, seeOn: see.on, seeGate: gate });
      shader.vertexShader = 'varying vec3 vSeeAt;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 seeAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seeAt = instanceMatrix * seeAt;
        #endif
        vSeeAt = (modelMatrix * seeAt).xyz;`);
      shader.fragmentShader = 'uniform vec3 seeEye; uniform vec3 seeFocus; uniform float seeOn; uniform float seeGate; varying vec3 vSeeAt;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (seeOn * seeGate > 0.0) {
          vec3 line = seeFocus - seeEye; float len2 = max(0.01, dot(line, line));
          float along = dot(vSeeAt - seeEye, line) / len2;
          float off = length(vSeeAt - seeEye - line * clamp(along, 0.0, 1.0));
          float wide = mix(3.4, 1.9, clamp(along, 0.0, 1.0));
          float cut = (1.0 - smoothstep(wide * 0.65, wide, off)) * step(along, 1.0 - ${near.toFixed(2)} / sqrt(len2)) * step(seeFocus.y - 0.55, vSeeAt.y);
          cut = max(cut, 1.0 - smoothstep(1.4, 2.4, length(vSeeAt - seeEye)));
          vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
          float bayer = mod(cell.x * 2.0 + cell.y * 3.0, 4.0) * 0.25 + mod(cell.x + cell.y * 2.0, 4.0) * 0.0625 + 0.03;
          if (cut * ${strength.toFixed(2)} > bayer) discard;
        }`);
    };
    const key = mat.customProgramCacheKey?.bind(mat);
    mat.customProgramCacheKey = () => (key ? key() : '') + '|see' + strength + '/' + near;
    return mat;
  }
  function atlasMat(lit, world) {
    const mat = lit ? new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas }) : new THREE.MeshBasicMaterial({ vertexColors: true, map: atlas });
    mat.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute vec2 tile; varying vec2 vTile;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vTile = tile;');
      shader.fragmentShader = 'varying vec2 vTile;\n' + shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, clamp(fract(vMapUv), 0.002, 0.998) * 0.25 + vTile);');
    };
    mat.customProgramCacheKey = () => 'atlas' + (lit ? 'L' : 'B');
    // an exit is walked into, so it thins right up to the goblin
    return world === 'exit' ? seeThrough(mat, 1.02, .05) : world === 'prop' ? seeThrough(mat, 1.02, .6) : world ? seeThrough(mat) : mat;
  }
  const MATS = { body: atlasMat(true, false), glow: atlasMat(false, false), world: atlasMat(true, true), worldGlow: atlasMat(false, true), prop: atlasMat(true, 'prop'), propGlow: atlasMat(false, 'prop'), exit: atlasMat(true, 'exit'), exitGlow: atlasMat(false, 'exit'), flash: new THREE.MeshBasicMaterial({ color: '#ffffff' }) };

  /* ---------- the block builder ---------- */
  const cube = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P = cube.attributes.position, Q = cube.attributes.normal, U = cube.attributes.uv;
  const euler = new THREE.Euler(), turn = new THREE.Matrix3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), color = new THREE.Color();
  // box(x, y, z, w, h, d, color, pattern, rx, ry, rz) — position is the centre
  function builder(dense = 1.4) {
    const pos = [], nor = [], col = [], uv = [], tile = [];
    return {
      get size() { return pos.length / 108; },
      box(x, y, z, w, h, d, c, kind = 'plain', rx = 0, ry = 0, rz = 0, shade = 0) {
        const k = Math.max(0, TILES.indexOf(kind)), tu = (k % 4) * .25, tv = .75 - (k >> 2) * .25;
        turn.setFromMatrix4(m4.makeRotationFromEuler(euler.set(rx, ry, rz, 'YXZ')));
        color.set(c);
        for (let i = 0; i < P.count; i++) {
          v.set(P.getX(i) * w, P.getY(i) * h, P.getZ(i) * d).applyMatrix3(turn);
          n.set(Q.getX(i), Q.getY(i), Q.getZ(i)).applyMatrix3(turn);
          pos.push(x + v.x, y + v.y, z + v.z); nor.push(n.x, n.y, n.z);
          const face = i / 6 | 0, dim = face < 2 ? [d, h] : face < 4 ? [w, d] : [w, h];
          uv.push(U.getX(i) * Math.max(.3, dim[0] * dense), U.getY(i) * Math.max(.3, dim[1] * dense));
          tile.push(tu, tv);
          const dim_ = 1 - shade * (P.getY(i) < 0 ? 1 : 0);           // darker toward the ground
          col.push(color.r * dim_, color.g * dim_, color.b * dim_);
        }
        return this;
      },
      mesh(parent, mat = MATS.body) {
        if (!pos.length) return null;
        const geo = new THREE.BufferGeometry();
        for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['tile', tile, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, mat); parent.add(mesh); return mesh;
      }
    };
  }

  /* ---------- jointed creatures ---------- */
  function rig() {
    const root = new THREE.Group(), joints = [], meshes = [];
    let flashed = false;
    const joint = (parent = root, x = 0, y = 0, z = 0) => {
      const group = new THREE.Group(); group.position.set(x, y, z); (parent.g ?? parent).add(group);
      const lit = builder(2.4), lamp = builder(2.4);
      const j = {
        g: group, get rotation() { return group.rotation; }, get position() { return group.position; }, get scale() { return group.scale; },
        set visible(v) { group.visible = v; },
        add(list) { for (const b of list) lit.box(...b); return j; },          // [x, y, z, w, h, d, color, pattern, rx, ry, rz]
        glow(list) { for (const b of list) lamp.box(...b); return j; }
      };
      joints.push({ group, lit, lamp });
      return j;
    };
    return {
      root, joint,
      done() {
        for (const { group, lit, lamp } of joints) for (const [b, mat] of [[lit, MATS.body], [lamp, MATS.glow]]) { const m = b.mesh(group, mat); if (m) { m.userData.base = mat; m.userData.glow = mat === MATS.glow; m.castShadow = mat === MATS.body; meshes.push(m); } }
        return this;
      },
      flash(on) { if (on === flashed) return; flashed = on; for (const m of meshes) m.material = on ? MATS.flash : m.userData.base; },
      meshes
    };
  }
  const dispose = root => root?.traverse(o => o.geometry?.dispose());

  return { builder, rig, dispose, see, seeThrough, atlas, MATS, TILES };
}
