// A tale's data made visible (the format is at the top of tales.js): its camp and gates, its own film sets,
// and its cutscenes, which run on the story_scenes.js player (actors, framing, typing, skip votes, co-op).
// where the rides stand (portals.js): the next one straight ahead, so its whole sign is on screen even held upright,
// and the ones already ridden round the sides and back
const RIDES = [[-12.5, -2.5, .6], [-7.6, -10.5, .22], [8.4, -10.5, -.22], [13, -2.5, -.6]], NEXT_RIDE = [.6, -7.4, -.04];
// the guide's round about camp: [seconds in, spot, what they turn to, what they do]
const POST = [-6.2, -1], ROUND = [[0, POST, [0, 3], 'idle'], [9, [-5, -3.4], [.6, -7.4], 'think'], [15, [-5, -3.4], [.6, -7.4], 'point'], [19, [-7.4, .9], [-9, 8], 'look'], [28, POST, [0, 3], 'nod']];
const SEATS = [[-3.6, 2.2], [3.6, 2.2], [-6, 3.8], [6, 3.8], [-3, -7], [3, -7]];
const TINY = [[0, 0, 0, .01, .01, .01, '#000000']];
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
const ACTOR_VERBS = ['mood', 'walk', 'face', 'look', 'pop'];

import { waysFor } from './portals.js';

export function createTaleStage({ THREE, kit, tone, say, portals, stories, api, def, chapters, progress, next, done }) {
  const tools = () => stories.tools;
  const ways = waysFor(chapters.map(c => c.map), def.finale.way ? [def.finale.way] : []);

  /* ---------- the films, in a fixed order: a film's place is what co-op sends ---------- */
  const films = new Map();
  const add = (name, film, on, chapter) => {
    if (!film) return;
    const f = Array.isArray(film) ? { shots: film } : film;
    films.set(name, { on: f.on ?? on, actors: f.actors, things: f.things ?? {}, shots: f.shots ?? [], chapter });
  };
  add('opening', def.opening, 'camp'); add('ending', def.ending, 'camp'); add('finale', def.finale.intro, 'floor');
  for (const c of def.chapters) { add(c.id + '.arrive', c.arrive, 'floor', c); add(c.id + '.payoff', c.payoff, 'floor', c); add(c.id + '.after', c.after, 'camp', c); add(c.id + '.boss', c.intro, 'floor', c); }

  /* ---------- the people ---------- */
  function person(id, chapter) {
    let p = id === 'guide' ? def.cast[def.guide] : id === 'sidekick' ? def.cast[def.sidekick]
      : id === 'host' ? def.cast[chapter?.host] ?? (chapter && { resident: chapter.map }) : def.cast[id];
    if (!p) return null;
    const home = p.resident ? tools().PEOPLE[p.resident] : null;
    return { ...p, name: p.name ?? home?.npc ?? id, vo: p.vo ?? home?.vo ?? [500, 10, 'square'], ink: p.ink ?? home?.color ?? '#ffd98a' };
  }
  function body(scene, p) {
    const T = tools();
    if (p.resident) return T.resident(scene, p.resident);
    const g = p.goblin, r = p.rig;
    const parts = r ? { legs: r.legs ?? TINY, body: r.body ?? TINY, head: r.head ?? TINY, eyes: r.eyes ?? TINY, armL: r.armL ?? TINY, armR: r.armR ?? TINY, glow: r.glow }
      : T.goblinParts(g?.skin ?? '#86e055', g?.coat ?? '#8a6ac0', { head: g?.hat ?? [], body: g?.body ?? [] });
    const a = T.actor(T.goblinActor(scene, parts), { size: p.size ?? 1, name: p.name });
    a.tall = p.tall ?? .2;
    return a;
  }

  /* ---------- places of the tale's own ---------- */
  function sky(scene) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vDir; void main(){ float h=normalize(vDir).y; float k=floor(smoothstep(-0.02,0.5,h)*24.0)/24.0; gl_FragColor=vec4(mix(horizon,top,k),1.0); \n#include <colorspace_fragment>\n }'
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 12), mat);      // inside the game camera's reach
    mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.userData.scene = true; scene.add(mesh);
    const now = () => [mat.uniforms.top.value.clone(), mat.uniforms.horizon.value.clone()];
    return {
      set([top, low]) { mat.uniforms.top.value.set(top); mat.uniforms.horizon.value.set(low); },
      to([top, low]) { const [a, b] = now(), c = new THREE.Color(top), d = new THREE.Color(low); return k => { mat.uniforms.top.value.copy(a).lerp(c, k); mat.uniforms.horizon.value.copy(b).lerp(d, k); }; },
      dispose() { mesh.geometry.dispose(); mat.dispose(); }
    };
  }
  function makeSet(spec, n = 0) {
    const scene = new THREE.Scene(), of = v => typeof v === 'function' ? v(n) : v;
    const light = of(spec.light) ?? {}, [skyC, groundC, power] = light.hemi ?? ['#c8d0ff', '#4a3a50', 1.8], [sunC, sunP] = light.sun ?? ['#ffe8c8', 1.3];
    const hemi = new THREE.HemisphereLight(skyC, groundC, power), sun = new THREE.DirectionalLight(sunC, sunP);
    sun.position.set(-8, 14, 10); scene.add(hemi, sun);
    const dome = sky(scene); dome.set(of(spec.sky) ?? ['#141236', '#4a3478']);
    const still = new THREE.Group(), lit = kit.builder(1.6), glow = kit.builder(1.6);
    const b = (...a) => lit.box(...a), g = (...a) => glow.box(...a);
    if (spec.ground !== null) b(0, -.5, -4, 90, 1, 90, spec.ground ?? '#3f6a48', 'leaf');
    spec.build?.(b, g, n);
    if (of(spec.stars)) for (let i = 0; i < 70; i++) { const a = i * 2.399, y = 6 + (i * 37 % 19); g(Math.sin(a) * 30, y, Math.cos(a) * 30 - 4, .14, .14, .14, '#fff6d0'); }
    lit.mesh(still, kit.MATS.body); glow.mesh(still, kit.MATS.glow); scene.add(still);
    return { scene, sky: dome, hemi, dispose() { dome.dispose(); still.traverse(o => o.geometry?.dispose()); } };
  }

  /* ---------- where a film is played ---------- */
  function stage(name) {
    const f = films.get(name);
    if (!f) return null;
    if (f.on === 'floor') return api.floorStage();
    const camp = f.on === 'camp', spec = camp ? null : def.sets?.[f.on];
    if (!camp && !spec || camp && !CP.on) return null;                          // a camp film waits for the camp
    const set = camp ? campSet() : makeSet(spec), c = camp ? { x: -1, y: 0, z: -2 } : { x: 0, y: 0, z: 0 };
    return {
      scene: set.scene, set, own: !camp, camera: api.camera, heightAt: () => 0, reach: 16,
      anchors: { start: { x: c.x, y: 0, z: c.z + 9 }, door: { x: c.x, y: 0, z: c.z - 12 }, npc: c },
      party: api.sceneParty(), hide: camp ? [...api.sceneHide(), ...extras()] : [], host: api.isHost, voters: api.voters
    };
  }

  /* ---------- a film's data -> a scene for the player ---------- */
  let filmSet = null;                                  // the own set now on screen
  const build = name => {
    const f = films.get(name);
    if (!f) return null;
    return (R, T) => {
      const at = R.stage, set = at.set, floor = !set, view = T.VIEW(), tall = view.tall;
      const xyz = p => p.length > 2 ? p : [p[0], 0, p[1]];
      const raw = p => { const [r, u, a] = xyz(p); return { x: R.npc.x + R.rx * r + R.fx * a, y: R.npc.y + u, z: R.npc.z + R.rz * r + R.fz * a }; };
      // on a real floor nobody is stood in a wall or off a drop, and a phone held upright squeezes the stage
      const where = p => { if (!floor) return raw(p); const [r, u, a] = xyz(p), s = R.spot(R.npc, r * (tall ? .65 : 1), a); return { x: s.x, y: s.y + u, z: s.z }; };

      // who is in it: whoever is placed, speaks or is told to do something
      const wanted = new Set(Object.keys(f.actors ?? (floor ? { host: 1, team: 1, sidekick: 1 } : {})));
      for (const s of f.shots) {
        if (s.who) wanted.add(s.who);
        for (const [, verb, who] of s.do ?? []) if (ACTOR_VERBS.includes(verb) && !(who in f.things)) wanted.add(who);
        for (const who of s.cam?.on ?? []) if (!(who in f.things)) wanted.add(who);
      }
      const cast = T.troupe(R, { party: wanted.has('team'), nib: false }), { goblins } = cast, actors = new Map(), people = new Map();
      if (goblins.length) { actors.set('team', goblins[0]); people.set('team', { name: 'You', vo: [640, 12, 'square'], ink: '#7dff8a' }); }
      const marks = T.marks(R, goblins.length);
      let spare = 0;
      for (const id of wanted) {
        if (id === 'team') continue;
        const p = person(id, f.chapter);
        if (!p) { console.warn('tale film', name, 'has nobody called', id); continue; }
        const a = cast.add(body(at.scene, p));
        actors.set(id, a); people.set(id, p);
      }
      const things = new Map();
      for (const [id, t] of Object.entries(f.things)) {
        const g = T.model(at.scene, (b, gl) => def.props?.[t.is]?.(b, gl));
        const p = where(t.at ?? [0, 0]);
        g.position.set(p.x, p.y, p.z); g.rotation.y = t.yaw ?? 0; g.scale.setScalar(t.scale ?? 1); g.visible = !t.hidden;
        things.set(id, g);
      }
      const viewer = where([0, -6]);
      const target = id => actors.get(id) ?? (things.has(id) ? things.get(id).position : id === 'viewer' ? viewer : null);

      // everybody to their marks
      for (const [id, a] of actors) {
        if (id === 'team') continue;
        const spot = f.actors?.[id];
        // on a floor the sidekick stands front right; shots of the host are then taken from the left
        const p = spot ? where(spot) : floor && id === 'host' ? R.npc : floor && id === 'sidekick' ? where([tall ? 1.4 : 1.1, -1.25]) : where(id === 'host' ? [0, 0] : id === 'sidekick' ? [-1, -1.4] : [1.3 + spare++ * 1.1, -.4]);
        const face = spot?.[2] ? target(spot[2]) : floor && id !== 'host' ? actors.get('host') : null;
        a.place(p, R.yawTo(p, face ?? viewer)); a.face = face; a.eyesOn = face;
        if (spot?.[3]) a.set(spot[3]);
      }
      if (goblins.length) {
        const spot = f.actors?.team, face = spot?.[2] ? target(spot[2]) : actors.get('host') ?? actors.get('guide') ?? actors.get('sidekick');
        goblins.forEach((g, i) => {
          const p = spot ? where(tall ? [spot[0] - (i % 2) * .5, spot[1] - i * .75] : [spot[0] - i * .92, spot[1] + (i % 2) * .7]) : floor ? marks.goblins[i] : where([-1.7 - i * .9, -.6 + (i % 2) * .7]);
          g.place(p, R.yawTo(p, face ?? viewer)); g.face = face; g.eyesOn = face;
          if (spot?.[3]) g.set(spot[3]);
        });
      }

      const each = (id, fn) => id === 'team' ? goblins.forEach(fn) : actors.has(id) && fn(actors.get(id), 0);
      const pointsOf = id => {
        const a = actors.get(id);
        // T.body is only wide along x: on a floor the camera often looks down x, so widen along z as well
        if (a) { const q = a.at(), w = .5 * a.size; return [...T.body(a), { x: q.x, y: q.y + .8, z: q.z - w }, { x: q.x, y: q.y + .8, z: q.z + w }]; }
        const g = things.get(id);
        if (!g) return [];
        g.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(g);
        if (!Number.isFinite(box.max.y)) return [g.position.clone()];
        const z = (box.min.z + box.max.z) / 2, x = (box.min.x + box.max.x) / 2;
        return [{ x: box.min.x, y: box.min.y, z }, { x: box.max.x, y: box.min.y, z }, { x: box.min.x, y: box.max.y, z }, { x: box.max.x, y: box.max.y, z }, { x, y: box.min.y, z: box.min.z }, { x, y: box.max.y, z: box.max.z }];
      };

      /* ----- what happens ----- */
      const tweens = [], spins = new Map(), bursts = [];
      let shaking = 0, shakeFor = 0;
      const tween = (secs, fn, quiet) => { if (quiet || !(secs > 0)) fn(1); else tweens.push({ t: 0, secs, fn }); };
      const verbs = {
        mood: (q, who, mood) => each(who, g => g.set(mood)),
        walk: (q, who, p, secs = 1.5, then) => each(who, (g, i) => { g.face = null; g.go(where([p[0] - i * .9, p[1]]), secs + i * .15, { hop: .2, instant: q, then: then ?? 'idle' }); }),
        face: (q, who, whom) => each(who, g => { g.face = target(whom); }),
        look: (q, who, whom) => each(who, g => { g.eyesOn = target(whom); }),
        pop: (q, who, kind) => { if (q) return; each(who, (g, i) => { if (!i) g.pop(at.scene, kind); }); T.sfx('pop'); },
        show: (q, id) => { if (things.has(id)) things.get(id).visible = true; each(id, g => { g.visible = true; }); },
        hide: (q, id) => { if (things.has(id)) things.get(id).visible = false; each(id, g => { g.visible = false; }); },
        move: (q, id, p, secs) => {
          const g = things.get(id), a = actors.get(id), to = where(p);
          if (g) { const from = g.position.clone(); tween(secs, k => g.position.copy(mix(from, to, T.ease(k))), q); }
          else if (a) { const from = a.at(); tween(secs, k => a.place(mix(from, to, T.ease(k))), q); }
        },
        grow: (q, id, scale, secs) => { const g = things.get(id); if (!g) return; const from = g.scale.x; g.visible = true; tween(secs, k => g.scale.setScalar(Math.max(.001, lerp(from, scale, k >= 1 ? 1 : T.back(k)))), q); },
        spin: (q, id, speed) => { if (things.has(id)) spins.set(things.get(id), speed); },
        burst: (q, id, colours, count = 40) => { if (q) return; const t = typeof id === 'string' ? target(id) : raw(id); if (t) bursts.push([t.at?.() ?? t, colours, count]); },
        shake: (q, amount, secs = .6) => { if (!q) { shaking = amount; shakeFor = secs; } },
        sfx: (q, kind) => { if (!q) T.sfx(kind); },
        sky: (q, colours, secs) => { if (set) tween(secs, set.sky.to(colours), q); },
        light: (q, power, secs) => { if (!set) return; const from = set.hemi.intensity; tween(secs, k => { set.hemi.intensity = lerp(from, power, k); }, q); }
      };

      const shots = f.shots.map((s, i) => {
        const speaker = actors.get(s.who), who = people.get(s.who);
        const c = s.cam;
        const cam = c?.pos ? R2 => u => {
          const k = T.ease(u), look = mix(raw(c.look), raw(c.look2 ?? c.look), k), pos = mix(raw(c.pos), raw(c.pos2 ?? c.pos), k);
          if (tall) return { pos: mix(look, pos, 1.45), look };
          // on its side a title card is deep: stand back a little and ride higher, so feet stay above it
          const far = mix(look, pos, 1.12), dip = s.card ? .8 : 0;
          return { pos: { ...far, y: far.y - dip }, look: { ...look, y: look.y - dip } };
        } : R2 => {
          const buddy = ['team', 'host', 'guide', 'sidekick'].find(id => id !== s.who && actors.has(id));
          const names = c === 'wide' ? [...actors.keys(), ...things.keys()].filter(id => things.get(id)?.visible !== false) : c?.on ?? (speaker ? [s.who, buddy].filter(Boolean) : [...actors.keys()]);
          const points = () => { const p = names.flatMap(pointsOf); return p.length ? p : T.box(R.npc, 1.5, 2); };
          const faces = () => names.filter(id => actors.has(id)).map(id => T.headOf(actors.get(id)));
          // never film a speaker through someone standing in front of them: swing to the other side
          let side = 0;
          if (speaker) {
            const from = speaker.at();
            for (const [id, a] of actors) {
              if (names.includes(id) || id === 'team') continue;
              const p = a.at(), dx = p.x - from.x, dz = p.z - from.z;
              if (dx * R.fx + dz * R.fz < -.3 && Math.hypot(dx, dz) < 3) side += Math.sign(dx * R.rx + dz * R.rz);
            }
          }
          // never a shot with somebody's shoulder over the speaker's face: try other sides until it is clear
          const yaw = c?.yaw ?? (side ? -Math.sign(side) * .32 : i % 2 ? .22 : -.22);
          let shot = null, hits = Infinity;
          const walled = R2.bad ?? 0;
          for (const turn of [0, -2 * yaw, .45, -.45, .8, -.8, 1.1, -1.1]) {
            const tried = T.frame(R2, { points, faces, yaw: yaw + turn, pitch: c?.pitch ?? .18, min: c?.min ?? 4.4 });
            const n = speaker && names.includes(s.who) ? covered(T.poseOf(R2, tried, 1).pos, speaker, actors, goblins) + (tried.bad ? 9 : 0) : 0;
            if (n < hits) { shot = tried; hits = n; }
            if (!n) break;
          }
          R2.bad = Math.max(walled, shot.bad);                // only the chosen side decides what has to melt
          const [z0, z1] = c?.zoom ?? [1.08, tall ? 1 : .95];      // upright there is no width to push into
          return u => T.poseOf(R2, shot, lerp(z0, z1, T.ease(u)));
        };
        const cues = [...(s.do ?? [])].sort((a, b) => a[0] - b[0]).map(([t, verb, ...args]) => [t, q => verbs[verb]?.(q, ...args)]);
        // whoever talks gets looked at
        if (speaker) cues.unshift([0, () => { for (const [, a] of actors) if (a !== speaker) a.eyesOn = speaker; for (const g of goblins) if (g !== speaker) g.eyesOn = speaker; }]);
        // and nobody says a line with their back to us (unless the shot itself turns them to something)
        if (speaker && s.who !== 'team' && !(s.do ?? []).some(q => (q[1] === 'face' || q[1] === 'walk') && q[2] === s.who)) cues.push([0, () => {
          const to = speaker.face?.at?.() ?? speaker.face, from = speaker.at();
          if (!to) return;
          const turned = Math.abs(Math.atan2(Math.sin(Math.atan2(to.x - from.x, to.z - from.z) - Math.atan2(viewer.x - from.x, viewer.z - from.z)), Math.cos(Math.atan2(to.x - from.x, to.z - from.z) - Math.atan2(viewer.x - from.x, viewer.z - from.z))));
          if (turned > 1.3) speaker.face = viewer;
        }]);
        return { who: who?.name ?? '', line: s.line ?? '', dur: s.dur ?? 3.5, speaker, vo: who?.vo, ink: who?.ink, card: s.card, sfx: s.sfx, cam, cues };
      });

      if (at.own) filmSet = set;
      return {
        cast, shots,
        tick(dt, t, fxs) {
          for (const [p, colours, count] of bursts.splice(0)) fxs.add(p.x, p.y + .9, p.z, colours, { n: count, spread: .5, v: [0, 2.2, 0], jit: 3, g: 5, life: 1.4, size: .12 });
          for (let k = tweens.length - 1; k >= 0; k--) { const w = tweens[k]; w.t += dt; w.fn(Math.min(1, w.t / w.secs)); if (w.t >= w.secs) tweens.splice(k, 1); }
          for (const [g, speed] of spins) g.rotation.y += speed * dt;
          shakeFor -= dt;
        },
        shake: () => shakeFor > 0 ? shaking : 0,
        dispose() { for (const g of things.values()) { g.parent?.remove(g); g.traverse(o => o.geometry?.dispose()); } if (at.own) { set.dispose(); if (filmSet === set) filmSet = null; } }
      };
    };
  };

  // how much of the speaker's face other people stand in front of, seen from `eye`
  function covered(eye, speaker, actors, goblins) {
    const s = speaker.at(), others = [...actors.values(), ...goblins.slice(1)].filter(a => a !== speaker && a.visible);
    let n = 0;
    for (const [side, up] of [[0, 1.15], [-.22, 1.15], [.22, 1.15], [0, .95], [0, 1.35]]) {
      const dx = s.x - eye.x, dz = s.z - eye.z, len = Math.hypot(dx, dz) || 1;
      const t = { x: s.x - dz / len * side * speaker.size, y: s.y + up * speaker.size, z: s.z + dx / len * side * speaker.size };
      const vx = t.x - eye.x, vz = t.z - eye.z, l2 = vx * vx + vz * vz || 1;
      if (others.some(a => {
        const p = a.at(), k = ((p.x - eye.x) * vx + (p.z - eye.z) * vz) / l2;
        if (k <= 0 || k >= .93) return false;
        const y = eye.y + (t.y - eye.y) * k;
        return Math.hypot(eye.x + vx * k - p.x, eye.z + vz * k - p.z) < .52 * a.size && y > p.y && y < p.y + 1.75 * a.size;
      })) n++;
    }
    return n;
  }

  /* ---------- camp ---------- */
  const CP = { on: false, gates: [], sig: '', offer: null, set: null, setSig: '', folk: [], t: 0, me: null, camera: null, held: false, said: new Map() };
  function campSet() {
    const p = progress(), n = done(p), sig = n + '/' + p.fin;
    if (CP.set && CP.setSig === sig) return CP.set;
    if (stories.active && CP.set) return CP.set;                              // never pull the stage from under a film
    dropCamp();
    const set = makeSet(def.camp, n + (p.fin ? 1 : 0));
    CP.set = set; CP.setSig = sig; CP.sig = '';
    const settle = (id, chapter, x, z) => {
      const who = person(id, chapter);
      if (!who) return null;
      const a = body(set.scene, who);
      a.place({ x, y: 0, z }, 0);
      CP.folk.push({ id, a, who, x, z, seat: id !== 'guide' && id !== 'sidekick', close: false, waveT: 0, hail: 0 });
      return a;
    };
    settle('guide', null, ...POST);
    settle('sidekick', null, 2.6, -.6);
    chapters.filter(c => p.done.includes(c.id)).slice(-SEATS.length).forEach((c, i) => settle('host', c, ...SEATS[i]));
    return set;
  }
  const extras = () => [...CP.folk.flatMap(f => [f.a.rig.root, f.a.rig.shadow]), ...CP.gates.map(g => g.gate.group)];
  function dropGates() { for (const g of CP.gates) g.gate.dispose(); CP.gates = []; CP.sig = ''; }
  function dropCamp() {
    dropGates();
    for (const f of CP.folk) f.a.dispose();
    CP.folk = [];
    CP.set?.dispose(); CP.set = null; CP.setSig = '';
  }
  // a ride for the next chapter (or the finale), and one back to each chapter already done
  function layGates() {
    if (!portals) return;
    const p = progress(), nx = next(p);
    const ahead = nx ? nx.map : 'boss_tale';
    let ids = [ahead, ...chapters.filter(c => p.done.includes(c.id)).map(c => c.map).reverse()];
    ids = (CP.offer ?? ids).slice(0, 5);
    if (ids.join() === CP.sig) return;
    dropGates(); CP.sig = ids.join();
    const colour = def.card?.colors?.[2] ?? '#ffb02e';
    let spot = 0;
    CP.gates = ids.map((id, i) => {
      const c = chapters.find(x => x.map === id);
      const [x, z, yaw] = i === 0 ? NEXT_RIDE : RIDES[spot++];
      const spec = c ? { name: c.name, line: c.reason.slice(0, 60), colors: [colour, '#ffd23d', '#2a2050'], way: ways[c.map] }
        : { name: def.finale.name, line: def.finale.line.slice(0, 60), colors: ['#ff3b4f', '#ffd23d', '#2a0a14'], way: def.finale.way };
      const gate = portals.build(id, spec, { x, y: 0, z, yaw });
      CP.set.scene.add(gate.group); gate.open(1);
      return { id, gate };
    });
  }

  /* ----- what the folk in camp do with themselves ----- */
  const nearest = (a, crew) => crew.reduce((b, q) => !b || Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? q : b, null);
  // somebody walking up gets noticed: a wave the first time, then their full attention
  function notice(f, g, dt, reach) {
    const d = g ? Math.hypot(g.x - f.a.x, g.z - f.a.z) : 99;
    f.waveT -= dt;
    if (!f.close && d < reach) { f.close = true; f.waveT = 1.4; }
    else if (f.close && d > reach + 1) f.close = false;
    return f.close ? g : null;
  }
  const stop = a => { if (a.path) a.place({ x: a.x, y: a.y, z: a.z }); };
  const stroll = (a, x, z, speed) => { const far = Math.hypot(x - a.x, z - a.z); if (far > .25 && !a.path) a.go({ x, y: 0, z }, far / speed, { hop: .1 }); return far > .25; };
  function potter(f, crew, me, now) {
    const a = f.a, g = nearest(a, crew);
    if (f.id === 'sidekick') {                                             // trots after you, and fidgets when you stop
      const to = me && { x: me.x + (me.x > 8 ? -1.5 : 1.5), z: me.z + .3 };
      if (to && Math.hypot(to.x - a.x, to.z - a.z) > (a.path ? 0 : .9)) {
        if (!a.path || Math.hypot(a.path.x1 - to.x, a.path.z1 - to.z) > 1) a.go({ x: to.x, y: 0, z: to.z }, Math.hypot(to.x - a.x, to.z - a.z) / 4.5, { hop: .12 });
      }
      const beat = now % 24;
      a.face = me; a.eyesOn = beat > 21 ? null : me;
      a.set(beat < 2.4 ? 'look' : beat > 6 && beat < 7.6 ? 'cheer' : beat > 11 && beat < 13.4 ? 'think' : beat > 17 && beat < 19 ? 'dance' : 'idle');
      return;
    }
    if (f.id === 'guide') {                                                // a round of their own, broken off for you
      const [, spot, at, act] = ROUND.reduce((r, s) => now % 36 >= s[0] ? s : r, ROUND[0]);
      const greet = notice(f, g, f.dt, 3);
      if (CP.held) {                                                       // the lesson points at this very spot
        if (stroll(a, ...POST, 2.2)) return;
        a.face = g; a.eyesOn = g; a.set(greet && f.waveT > 0 ? 'wave' : 'idle');
      } else if (greet) { stop(a); a.face = greet; a.eyesOn = greet; a.set(f.waveT > 0 ? 'wave' : 'idle'); }
      else if (!stroll(a, spot[0], spot[1], 1.5)) { a.face = { x: at[0], z: at[1] }; a.eyesOn = null; a.set(act); }
      return;
    }
    // the friends from the places already done: they turn to see you, and have their own little moments between
    const greet = notice(f, g, f.dt, 2.8), beat = (now + a.seed * 3) % 17;
    const watched = g && Math.hypot(g.x - a.x, g.z - a.z) < 6 ? g : null;
    a.face = greet ?? { x: f.x * .4, z: 6 }; a.eyesOn = watched;
    a.set(greet && f.waveT > 0 ? 'wave' : beat < 1.6 ? 'cheer' : beat > 4 && beat < 6.5 ? 'look' : beat > 9 && beat < 10.5 ? 'nod' : beat > 13 && beat < 14.5 ? 'think' : 'idle');
  }
  const camp = {
    get visible() { return CP.on; },
    get scene() { return campSet().scene; },
    get camera() { return CP.camera ??= new THREE.PerspectiveCamera(44, 1, .2, 200); },
    show() { CP.on = true; CP.me = null; campSet(); CP.sig = ''; },
    hide() { CP.on = false; CP.held = false; CP.said.clear(); portals?.end?.(); dropCamp(); },
    offer(ids) { CP.offer = ids && ids.length ? [...ids] : null; },           // a guest shows the host's rides
    ids: () => CP.gates.map(g => g.id),
    gates: () => CP.gates,
    choose() {},
    // while the lesson runs the guide waits where the arrow points; whoever is speaking moves their mouth and hands
    hold(v) { CP.held = !!v; },
    speak(name, seconds = 3) { CP.said.set(String(name).toLowerCase(), seconds); },
    hello(me = CP.me) {
      const at = me ?? { x: 0, z: 4 };
      const f = CP.folk.filter(q => q.id !== 'sidekick').reduce((b, q) => !b || Math.hypot(q.a.x - at.x, q.a.z - at.z) < Math.hypot(b.a.x - at.x, b.a.z - at.z) ? q : b, null);
      if (!f) return null;
      const line = def.camp.hello?.[f.id === 'guide' ? def.guide : f.id] ?? 'Ready when you are!';
      f.hail = 2.5; camp.speak(f.who.name, 2.2);
      say?.(f.who.name, line, f.who.ink);
      return { name: f.who.name, line };
    },
    update(dt, t = 0, me = null, team = null) {
      if (!CP.on) return;
      CP.me = me; CP.t += dt;
      campSet();
      const filming = stories.active, now = Date.now() / 1000, crew = team?.length ? team : me ? [me] : [];
      if (!filming) layGates();
      for (const g of CP.gates) { g.gate.group.visible = !filming; if (!filming) g.gate.update(dt, CP.t, camp.camera, me); }
      for (const [k, v] of CP.said) CP.said.set(k, v - dt);
      for (const f of CP.folk) {
        const a = f.a;
        a.visible = !filming;
        if (filming) { a.update(dt, t); continue; }
        f.dt = dt; f.hail = Math.max(0, f.hail - dt);
        potter(f, crew, me, now);
        a.talking = (CP.said.get(f.who.name.toLowerCase()) ?? 0) > 0;
        if (f.hail > 0) { stop(a); a.face = me; a.eyesOn = me; a.set('wave'); }
        else if (a.talking) a.set('idle');
        a.update(dt, t);
      }
    }
  };
  function render(renderer) {
    if (filmSet && stories.active) { renderer.render(filmSet.scene, api.camera); return true; }
    if (!CP.on || !CP.set) return false;
    if (stories.active) { renderer.render(CP.set.scene, api.camera); return true; }
    const cam = camp.camera, size = renderer.getSize(new THREE.Vector2()), me = CP.me;
    cam.aspect = size.x / size.y; cam.updateProjectionMatrix();
    // the same framing as the chairs camp, so walking about feels the same
    let pos = me ? [me.x, (me.y ?? 0) + 9.2, me.z + 12.4] : [0, 10, 18], look = me ? [me.x, (me.y ?? 0) + 2.3, me.z - 3.4] : [0, 1.6, -1];
    [pos, look] = portals?.shot?.(pos, look) ?? [pos, look];                  // a departure takes the camera
    cam.position.set(...pos); cam.lookAt(...look);
    renderer.render(CP.set.scene, cam);
    return true;
  }

  /* ---------- the host, waiting on the floor through the calm ---------- */
  function npc(chapter, at, { scene, face, solved = false, team, ground, say: speak } = {}) {
    const who = chapter && person('host', chapter);
    if (!who || !scene) return null;
    const a = body(scene, who);
    a.place(at, face ? Math.atan2(face.x - at.x, face.z - at.z) : 0);
    // the trouble (or what mended it) stays beside them, where the films put it
    const prop = chapter.beside?.[solved ? 1 : 0];
    let thing = null;
    if (prop) {
      thing = tools().model(scene, (b, g) => def.props?.[prop]?.(b, g));
      let fx = 0, fz = -1;
      if (face) { const L = Math.hypot(at.x - face.x, at.z - face.z) || 1; fx = (at.x - face.x) / L; fz = (at.z - face.z) / L; }
      thing.position.set(at.x - fz * 1.85 - fx * .45, at.y, at.z + fx * 1.85 - fz * .45);
    }
    // what they call out: the set piece's own cry, or their last word on the way in
    const shots = Array.isArray(chapter.arrive) ? chapter.arrive : chapter.arrive?.shots ?? [];
    const line = solved ? '' : chapter.piece?.go ?? shots.filter(s => s.who === 'host' && s.line).at(-1)?.line;
    return stories.keeper(a, thing, at, { face, solved, team, ground, say: speak }, { name: who.name, color: who.ink, vo: who.vo, line, joy: 'dance' });
  }

  return { films: [...films.keys()], build, stage, camp, npc, render, filming: () => !!filmSet && stories.active, dispose() { camp.hide(); filmSet?.dispose(); filmSet = null; } };
}
