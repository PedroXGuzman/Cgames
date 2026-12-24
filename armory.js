// The catalog weapons inside the game (CONTRACT3_LOOT.md section 8): ids, hand models, icons, attacks, ultimates,
// Pep, drops' ceremony and the loot economy. index.html and crawl.js call in here; nothing here owns the world.
import { createArsenal, cook } from './arsenal.js';
import { createLoot, CLASSIC } from './loot.js';
import { createEnergy, price, PEP } from './energy.js';
import { usesFor } from './versus.js';
import { WEAPONS_A } from './weapons_a.js';
import { WEAPONS_B } from './weapons_b.js';
import { WEAPONS_C } from './weapons_c.js';
import { WEAPONS_D } from './weapons_d.js';
import { WEAPONS_E } from './weapons_e.js';
import { WEAPONS_F } from './weapons_f.js';
import { LEGENDS, showInHand } from './legends.js';
import { MYTHICS } from './mythics.js';

export const FIRST_ID = 100;
// append only: an id is a place in this list
export const NEW = [...WEAPONS_A, ...WEAPONS_B, ...WEAPONS_C, ...WEAPONS_D, ...WEAPONS_E, ...WEAPONS_F, ...LEGENDS, ...MYTHICS.filter(d => !d.legacy)];
const OLD = MYTHICS.filter(d => d.legacy);          // they take over the two old mythic ids
const FANGS = 40;                                   // Dragonfang's dungeon damage; it is in no bag

export function createArmory(G) {
  const { THREE, scene, camera, kit, blocks, WEAPONS, MODELS, RARITY, me, remotes, renderer, $ } = G;
  const defs = new Map(), ids = new Map(), keys = new Map();
  const add = (id, def) => { WEAPONS[id] = cook(def); WEAPONS[id].uses = usesFor(WEAPONS[id]); MODELS[id] = def.model; defs.set(id, def); ids.set(def.key, id); keys.set(id, def.key); };
  NEW.forEach((d, k) => add(FIRST_ID + k, d));
  for (const d of OLD) add(d.legacy, d);
  for (const id of Object.keys(CLASSIC).map(Number)) { ids.set('classic_' + id, id); keys.set(id, 'classic_' + id); }

  const isWeapon = k => !!WEAPONS[k];
  const catalog = id => defs.get(id) ?? null;
  const uses = w => !!(w?.act || w?.custom);
  const loot = createLoot({ defs: [...NEW, ...OLD] });

  /* ---------- the Pep meter ---------- */
  const pep = createEnergy({ tone: G.tone });
  const inDungeon = () => G.mode() === 'crawl';
  const inForm = () => me.formT > 0;
  // false: too tired, so the caller swings the spoon instead. cool is how long this press ties the goblin up.
  function pay(id, w, cool) {
    if (inForm() || !id || !(inDungeon() || G.versus.tamed(id))) return true;      // the original weapons are free in the arena
    cool ??= (w.shot || w.zone ? w.interval : (w.windup ?? 0) + .1 + (w.recover ?? .2)) || .5;
    return pep.spend(id, { ...w, pep: price(w.rarity, pep.cost(id, w), cool), cool });
  }

  /* ---------- the engine's window on the game ---------- */
  let skyFx = null, tintFx = null;
  const tintEl = document.createElement('div'), dimEl = document.createElement('div');
  for (const el of [tintEl, dimEl]) { el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0'; document.body.insertBefore(el, $('me')); }
  dimEl.style.background = '#05020c'; dimEl.style.transition = 'opacity .25s';
  const dome = (() => {                               // a second sky, faded in over whatever sky the place has
    const geo = new THREE.SphereGeometry(1, 20, 14), mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.BackSide, fog: false, depthWrite: false });
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -1; m.visible = false; scene.add(m);
    return m;
  })();
  function sky(top, horizon, secs) {
    const p = dome.geometry.attributes.position, c = dome.geometry.attributes.color, a = new THREE.Color(horizon), b = new THREE.Color(top), v = new THREE.Color();
    for (let i = 0; i < p.count; i++) { v.copy(a).lerp(b, Math.max(0, Math.min(1, p.getY(i) * 2.2))); c.setXYZ(i, v.r, v.g, v.b); }
    c.needsUpdate = true;
    skyFx = { t: 0, secs, fog: skyFx?.fog ?? scene.fog.color.clone(), goal: a };
  }
  function stepSky(dt) {
    if (!skyFx) return;
    skyFx.t += dt;
    const k = Math.max(0, Math.min(1, skyFx.t * 2.5, (skyFx.secs - skyFx.t) * 2));
    dome.visible = k > 0; dome.material.opacity = k * .92;
    dome.position.copy(camera.position); dome.scale.setScalar(camera.far * .9);
    scene.fog.color.copy(skyFx.fog).lerp(skyFx.goal, k);
    if (skyFx.t >= skyFx.secs) endSky();
  }
  function endSky() { if (!skyFx) return; scene.fog.color.copy(skyFx.fog); dome.visible = false; skyFx = null; }

  const rolledAgo = () => me.rolledAt ? (performance.now() - me.rolledAt) / 1000 : 99;
  const ctx = {
    THREE, scene, kit, blocks, fx: G.fx, emit: G.emit, ring: G.ring, boom: G.boom, floatText: G.floatText, tone: G.tone, shake: G.shake, flash: G.flash,
    heightAt: G.heightAt, solid: (x, z) => G.solid(G.toCell(x), G.toCell(z)), shotBlocked: G.shotBlocked, inSight: G.inSight,
    floor: () => inDungeon() ? G.crawl().run.floor : 1,
    me: () => ({ x: me.x, y: me.y, z: me.z, face: me.face, moving: me.moving, rolledAgo: rolledAgo(), hp: me.hp }),
    goblin: owner => { const o = remotes.get(owner); return o?.visible ? { x: o.x, y: o.y, z: o.z, face: o.face } : null; },
    mates: () => [...remotes.values()].filter(o => o.visible).map(o => ({ x: o.x, y: o.y, z: o.z })),
    // in the arena the foes are the other goblins and the practice bots (versus.js)
    versus: () => !inDungeon(),
    foes: owner => inDungeon() ? G.crawl().foes() : G.versus.foes(owner),
    hit(foe, blow) {
      if (!inDungeon()) return G.versus.hit(foe, blow);
      const { dmg, knock, dx, dz, st, def } = blow;
      G.crawl().hit(foe.ref, ids.get(def.key), dmg, knock, dx, dz, WEAPONS[ids.get(def.key)], st);
    },
    move: G.move,
    lunge: (vx, vz) => { me.kx += vx; me.kz += vz; },
    // (no second jump off thin air while a gate on a 3D floor is shut: it carried a goblin over the drop and round it)
    hop: vy => { if (me.vy !== 0 && inDungeon() && G.crawl().sealed()) return; me.vy = vy; me.y += .02; },
    heal: n => { if (me.dead <= 0) me.hp = Math.min(100, me.hp + (inDungeon() ? n : G.versus.heal(n))); },
    pep: n => pep.gain(n),
    coin: (x, z) => { me.coins++; G.floatText(x, G.heightAt(x, z) + 1.4, z, '+1 coin', '#ffc83d'); },
    decoy: (x, z, secs) => { if (inDungeon()) G.crawl().decoy(x, z, secs); else G.versus.decoy(x, z, secs); },
    // (a weapon that steps you somewhere never steps past a shut gate, however far the throw or wide of its doors)
    place: (x, z) => { if (G.solid(G.toCell(x), G.toCell(z)) || (inDungeon() && G.crawl().barred(me.x, me.z, x, z, me.y, 4))) return; me.x = x; me.z = z; me.y = G.heightAt(x, z); },
    banner: (name, color) => G.banner(name.toUpperCase(), '', color),
    sky,
    tint: (color, alpha, secs) => { tintEl.style.background = color; tintFx = { t: 0, secs, alpha }; }
  };
  const arsenal = createArsenal(THREE, ctx);
  arsenal.register([...NEW, ...OLD]);

  /* ---------- icons: drawn the first time they are asked for ---------- */
  const icons = new Map(), SIZE = 96;
  let studio = null;
  function iconOf(id) {
    let url = icons.get(id);
    if (url) return url;
    const list = MODELS[id] ?? MODELS[0];
    if (!studio) {
      const s2 = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 20), d = new THREE.DirectionalLight('#ffffff', 2), canvas = document.createElement('canvas');
      s2.add(new THREE.AmbientLight('#ffffff', 2.4), d); d.position.set(2, 3, 4);
      canvas.width = canvas.height = SIZE;
      studio = { s2, cam, canvas, g2: canvas.getContext('2d'), rt: new THREE.WebGLRenderTarget(SIZE, SIZE), px: new Uint8Array(SIZE * SIZE * 4) };
    }
    const { s2, cam, canvas, g2, rt, px } = studio;
    const m = blocks(list), box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3());
    m.position.sub(c);
    const hold = new THREE.Group(); hold.add(m); hold.rotation.set(-.75, -1.15, 0); s2.add(hold);
    cam.position.set(0, 0, Math.max(dim.x, dim.y, dim.z) * 1.75 + .3); cam.lookAt(0, 0, 0);
    const was = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget();
    renderer.setClearColor('#241a3c', 1); renderer.setRenderTarget(rt); renderer.render(s2, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, px);
    renderer.setRenderTarget(target); renderer.setClearColor(was, alpha);
    const img = g2.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    g2.putImageData(img, 0, 0);
    s2.remove(hold);
    icons.set(id, url = canvas.toDataURL());
    return url;
  }

  /* ---------- what sits in a goblin's hand ---------- */
  const makers = new Map();
  function maker(id) {                                // catalog weapons only; null for classics
    const def = defs.get(id);
    if (!def) return null;
    let make = makers.get(id);
    if (!make) {
      make = def.make ?? showInHand(k => { const g = new THREE.Group(); g.add(blocks(def.model)); return { root: g, meshes: [], pose() {} }; },
        { model: def.model, color: def.color, hold: WEAPONS[id].hold, rar: def.rar, dual: WEAPONS[id].dual });
      makers.set(id, make);
    }
    return make;
  }
  const dropRig = rig => { if (rig) for (const m of rig.meshes) m.geometry?.dispose(); };
  // fill the two hand pivots; `x` is the goblin's set of extras
  function hands(x, id) {
    dropRig(x.rig); dropRig(x.offRig); x.rig = x.offRig = null;
    x.hand.clear(); x.offhand.clear();
    const make = maker(id);
    if (!make) {
      x.hand.add(blocks(MODELS[id]));
      if (id === 30 || id === 38) x.offhand.add(blocks(MODELS[id]));          // one fang in each hand
      return;
    }
    x.rig = make(kit); x.hand.add(x.rig.root);
    if (WEAPONS[id].dual) { x.offRig = make(kit); x.offhand.add(x.offRig.root); }
  }
  function poseHands(x, s, time) { x.rig?.pose(s, time); x.offRig?.pose(s, time); }
  function disposeHands(x) { dropRig(x.rig); dropRig(x.offRig); }

  // the row a swing is acted out with: combo and mythic steps each have their own timing
  function swingRow(id, mv) {
    const w = WEAPONS[id], def = defs.get(id);
    if (!def) return w;
    if (def.moves && mv < 4) { const m = w.moves[mv % w.moves.length]; return { ...w, style: m.style, windup: m.windup, recover: m.recover }; }
    if (def.act === 'combo') return mv === 1 ? { ...w, style: 'back' } : mv === 2 ? { ...w, style: 'slam' } : w;
    return w;
  }
  const repeats = w => uses(w) && !w.trail;           // held button keeps shooting and casting

  /* ---------- using one ---------- */
  function record(id, row) {                          // the attack goes into the packet and is played here
    const def = defs.get(id);
    const a = G.record(id, row.dx, row.dz, row.x, row.y, row.z, row.mv);
    arsenal.fire(null, def, a);
    G.send();
  }
  // returns false when there was not the Pep for it
  function attack(id) {
    const w = WEAPONS[id], def = defs.get(id);
    const plan = arsenal.plan(def);
    if (!pay(id, { ...w, pep: plan.pep }, plan.cool)) return false;
    me.face = plan.face; me.cool = plan.cool; me.castT = 0; me.castW = id; me.castN++; me.combo = plan.mv; me.attackT = -1;
    record(id, plan);
    // arena weapons wear out (a second press, or a swing made as the beast, is free)
    if (!inDungeon() && plan.mv !== 10 && !(plan.mv === 4 && (def.use || def.moves))) G.spend();
    return true;
  }
  function ult() {
    const id = G.weaponId(), def = defs.get(id);
    if (G.locked?.() || !def?.ult || !G.started() || me.dead > 0 || me.bubble > 0 || me.flat > 0 || me.frozen > 0) return;
    const row = arsenal.ult(def);
    if (!row) return;
    me.cool = row.cool; me.castT = 0; me.castW = id; me.castN++; me.combo = 0; me.attackT = -1; me.open = null;
    record(id, row);
  }
  // another goblin's attack: pictures only
  function remote(o, id, row, age, mv) { const def = defs.get(row.wid); if (def) arsenal.fire(o.peer, def, { id, x: row.x, y: row.y, z: row.z, dx: row.dx, dz: row.dz, mv, age }); }

  /* ---------- the button for the ultimate ---------- */
  const ultButton = $('bUlt');
  let ultShown = null, ultLevel = -1, ultReady = null;
  ultButton.addEventListener('pointerdown', e => { e.preventDefault(); ultButton.classList.add('down'); ult(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) ultButton.addEventListener(t, () => ultButton.classList.remove('down'));
  ultButton.addEventListener('click', e => { if (e.detail === 0) ult(); });
  function stepButton() {
    const id = G.weaponId(), def = defs.get(id), show = !!def?.ult && G.started();
    if (show !== ultShown) { ultShown = show; ultButton.hidden = !show; }
    if (!show) return;
    const level = Math.floor(arsenal.charge() * 40) / 40, ready = level >= 1;
    if (level !== ultLevel) { ultLevel = level; ultButton.style.setProperty('--cd', String(1 - level)); }
    if (ready !== ultReady) { ultReady = ready; ultButton.classList.toggle('ready', ready); if (ready) G.tone(523, 1046, .3, 'triangle', .1); }
    const icon = $('iconUlt'); if (icon.dataset.w !== String(id)) { icon.dataset.w = id; icon.src = iconOf(id); }
  }

  /* ---------- a legendary or a mythic hits the floor: every device marks it ---------- */
  const greeted = new Set();
  function ceremony(id, x, z) {
    const rank = WEAPONS[id]?.rarity ?? 0;
    if (rank < 4 || greeted.has(id)) return;
    greeted.add(id);
    const y = G.heightAt(x, z), color = RARITY[rank][1], name = WEAPONS[id].name;
    if (rank === 4) {
      G.banner('LEGENDARY', name, color);
      G.fx.pillar(x, y, z, color, 1.4, 14, 1.6); G.ring(x, y, z, color, 4, .8); G.flash(color);
      [392, 523, 659, 784].forEach((f, i) => G.tone(f, f, .35, 'sawtooth', .09, i * .11));
      return;
    }
    dimEl.style.opacity = '.62'; setTimeout(() => { dimEl.style.opacity = '0'; G.flash(color); }, 1000);
    G.banner('MYTHIC: ' + name, '', color);
    G.hitStop(.35); G.shake(.5);
    G.fx.pillar(x, y, z, color, .9, 40, 2.2); G.fx.pillar(x, y, z, '#ffffff', .35, 40, 1.6); G.ring(x, y, z, color, 6, 1); G.ring(x, y, z, '#ffffff', 3, .6);
    G.tone(55, 55, 1.4, 'sawtooth', .16);
    [523, 622, 784, 1046, 1244, 1568].forEach((f, i) => G.tone(f, f, .5, 'square', .07, .35 + i * .13));
  }

  /* ---------- every frame ---------- */
  let pepShown = false;
  function update(dt) {
    const dungeon = inDungeon() && G.started();
    // no meter while the weapons are put away, nor in the arena while holding one that costs none
    const meter = G.started() && !G.putAway?.() && (inDungeon() || G.versus.tamed(G.weaponId()));
    if (meter !== pepShown) { pepShown = meter; pep.show(meter); }
    arsenal.equip(inForm() ? null : defs.get(G.weaponId()) ?? null);
    pep.bonus(dungeon ? 30 * G.crawl().has('ammo') : 0);
    pep.dancing(me.emoteT > 0 && me.emote === 1);
    pep.update(dt);
    arsenal.update(dt);
    stepSky(dt);
    if (tintFx) {
      tintFx.t += dt;
      tintEl.style.opacity = String(tintFx.alpha * Math.max(0, Math.min(1, tintFx.t * 3, (tintFx.secs - tintFx.t) * 2)));
      if (tintFx.t >= tintFx.secs) { tintFx = null; tintEl.style.opacity = '0'; }
    }
    stepButton();
  }
  function clearAll() { arsenal.clear(); endSky(); tintFx = null; tintEl.style.opacity = '0'; dimEl.style.opacity = '0'; }
  return {
    arsenal, loot, pep, isWeapon, catalog, uses, repeats, pay, attack, ult, remote, iconOf, hands, poseHands, disposeHands, swingRow, ceremony, update,
    idOf: key => ids.get(key), keyOf: id => keys.get(id),
    equipPeer: (peer, id) => arsenal.equip(defs.get(id) ?? null, peer),
    dropPeer: peer => arsenal.clear(peer),
    incoming: dmg => arsenal.incoming(dmg, !inDungeon()),
    hurt: dmg => arsenal.onHurt(dmg),
    parry: (x, y, z) => arsenal.parry(x, y, z),
    state: owner => arsenal.state(owner),
    die: () => { arsenal.clear(null); endSky(); tintFx = null; tintEl.style.opacity = '0'; },
    clear: clearAll,
    // a hit landed in the arena: some Pep back, and the ultimate fills far faster than on monsters
    landed(dmg) { pep.landed(); arsenal.setCharge(arsenal.charge() + dmg / 250); },
    newRun() { clearAll(); arsenal.setCharge(0); pep.reset(); greeted.clear(); },
    // how hard a classic hits in the dungeon (loot.js), as a factor on the arena number
    classic(id) { const pve = id === 30 ? FANGS : CLASSIC[id]?.pve; return pve && WEAPONS[id]?.damage ? pve / WEAPONS[id].damage : 1; },
    bossMul: id => [1, 1, 1, .85, .65, .5, .5][WEAPONS[id]?.rarity ?? 0],
    PEP, NEW
  };
}
