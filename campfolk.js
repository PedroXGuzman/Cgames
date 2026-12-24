// What the folk standing about in camp do with themselves: Gran cooks, Nib tags along and fidgets with his pot,
// Brisket drills, Pudding dozes, Mordax washes up. No THREE in here: it only decides where each one is, which way
// they face and what they are doing; saga.js draws it. Routines run off the wall clock and goblins are taken in
// peer order, so two devices in one room see much the same thing.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const toward = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// Where Gran stands for the camp lesson ("Walk to Gran" rings this very spot).
const POST = { x: -6.2, z: -1 };
const GRAN = [ // [seconds into her round, spot, what she looks at, what she does]
  [0, { x: -7.05, z: -3.1 }, { x: -8.6, z: -3.3 }, 'stir'],       // side on to the pot, so you see the ladle go round
  [13, { x: -7.05, z: -3.1 }, { x: -8.6, z: -3.3 }, 'taste'],
  [18, { x: -1.3, z: -4.3 }, { x: 0, z: -5.4 }, 'peer'],
  [29, POST, { x: 0, z: 1 }, 'hips']
];
const BRISKET = [
  [0, { x: -2.9, z: .7 }, { x: 0, z: .7 }, 'lunge'],
  [8, { x: -2.9, z: .7 }, { x: 0, z: 3 }, 'polish'],
  [13, { x: 3.4, z: -2.9 }, { x: 8, z: -10 }, 'guard'],
  [22, { x: 3.4, z: -2.9 }, { x: 8, z: -10 }, 'lunge']
];
const stopAt = (round, t) => round.reduce((r, s) => t >= s[0] ? s : r, round[0]);

export function createCampFolk() {
  const who = new Map(), said = new Map();
  let lesson = false, idle = 0, was = '';
  const get = (name, at, yaw) => { let s = who.get(name); if (!s) who.set(name, s = { x: at.x, z: at.z, yaw, look: 0, gait: 0, walking: false, close: false, waveT: 0, poked: 0 }); return s; };
  // step toward a spot; true while still on the way
  function walk(s, to, dt, speed) {
    const dx = to.x - s.x, dz = to.z - s.z, d = Math.hypot(dx, dz);
    if (d < (s.walking ? .08 : .25)) return false;
    const step = Math.min(d, speed * dt);
    s.x += dx / d * step; s.z += dz / d * step; s.gait += step * 4.2;
    face(s, Math.atan2(dx, dz), dt, 12);
    return true;
  }
  const face = (s, yaw, dt, rate = 6) => { s.yaw += turn(s.yaw, yaw) * (1 - Math.exp(-rate * dt)); };
  // the head leads the body, and keeps watching whoever matters
  function gaze(s, at, dt) {
    const want = at ? clamp(turn(s.yaw, toward(s, at)), -1, 1) : 0;
    s.look += (want - s.look) * (1 - Math.exp(-8 * dt));
  }
  const nearest = (s, team) => team.reduce((b, g) => !b || Math.hypot(g.x - s.x, g.z - s.z) < Math.hypot(b.x - s.x, b.z - s.z) ? g : b, null);
  // a goblin coming up gets noticed: a wave the first time, then her full attention
  function notice(s, g, dt, reach) {
    const d = g ? Math.hypot(g.x - s.x, g.z - s.z) : 99;
    s.waveT -= dt;
    if (!s.close && d < reach) { s.close = true; s.waveT = 1.4; }
    else if (s.close && d > reach + 1) s.close = false;
    return s.close ? g : null;
  }
  function rounds(name, round, period, now, dt, team, speed, reach, start) {
    const s = get(name, start, 0), [, spot, at, act] = stopAt(round, now % period);
    const g = nearest(s, team), greet = notice(s, g, dt, reach);
    let mood = act;
    s.walking = false;
    if (greet) { face(s, toward(s, greet), dt); mood = s.waveT > 0 ? 'wave' : 'idle'; }
    else if (walk(s, spot, dt, speed)) { s.walking = true; mood = 'walk'; }
    else face(s, toward(s, at), dt);
    gaze(s, greet ?? (g && Math.hypot(g.x - s.x, g.z - s.z) < 6 && !s.walking ? g : null), dt);
    return { s, mood };
  }
  const out = (name, s, mood, more) => ({ name, x: s.x, z: s.z, yaw: s.yaw, mood, look: s.look, gait: s.gait, talk: (said.get(name) ?? 0) > 0, ...more });

  return {
    // while the lesson runs Gran waits where the arrow points
    hold(v) { lesson = !!v; },
    speak(name, seconds = 3) { said.set(String(name).toLowerCase(), seconds); },
    // team: [{ x, z, peer }]. here: which of the optional ones are in camp. now: seconds on the wall clock.
    update(dt, now, team, here = {}) {
      dt = Math.min(dt, .1);
      for (const [k, v] of said) said.set(k, v - dt);
      const crew = [...team].sort((a, b) => String(a.peer).localeCompare(String(b.peer))), list = [];

      // Gran
      if (lesson) {
        const s = get('gran', POST, .5), g = nearest(s, crew);
        const greet = notice(s, g, dt, 4);
        s.walking = walk(s, POST, dt, 2.2);
        if (!s.walking && g) face(s, toward(s, g), dt);
        gaze(s, g, dt);
        list.push(out('gran', s, s.walking ? 'walk' : greet && s.waveT > 0 ? 'wave' : 'idle'));
      } else {
        const { s, mood } = rounds('gran', GRAN, 40, now, dt, crew, 2.2, 2.8, POST);
        list.push(out('gran', s, mood));
      }

      // Nib: at somebody's elbow, taking turns between the goblins
      const pick = crew[Math.floor(now / 15) % Math.max(1, crew.length)];
      if (pick) {
        const key = crew.map(g => Math.round(g.x) + ',' + Math.round(g.z)).join();
        idle = key === was ? idle + dt : 0; was = key;
        const s = get('nib', { x: pick.x + 1.4, z: pick.z + .1 }, -.3);
        // nobody has moved for a while: he goes to fret over the empty door bowl, and comes back
        const fretting = idle > 9 && (idle - 9) % 18 < 8;
        const side = pick.x > 8 ? -1.5 : 1.5;                      // clear of the lanterns, the table and the door
        const spot = fretting ? { x: 1.3, z: -4.4 } : { x: clamp(pick.x + side, -12, 12), z: clamp(pick.z + .15, -4.2, 1.7) };
        const far = Math.hypot(spot.x - s.x, spot.z - s.z);
        s.walking = (s.walking || far > .9) && walk(s, spot, dt, clamp(1.6 + far * 1.6, 2, 7));
        const g = nearest(s, crew);
        let mood = 'walk';
        if (!s.walking) {
          const beat = now % 24;
          if (fretting) { face(s, toward(s, { x: 0, z: -5.4 }), dt); mood = 'sad'; }
          else {
            if (g) face(s, toward(s, g), dt);
            mood = beat < 2.4 ? 'peek' : beat > 6 && beat < 7.6 ? 'trip' : beat > 11 && beat < 13.4 ? 'think' : beat > 17 && beat < 19 ? 'cheer' : beat > 21 ? 'look' : 'idle';
          }
        }
        gaze(s, !s.walking && !fretting && mood !== 'peek' && mood !== 'look' ? g : null, dt);
        list.push(out('nib', s, mood));
      }

      if (here.brisket) {
        const { s, mood } = rounds('brisket', BRISKET, 30, now + 7, dt, crew, 2.8, 2.4, { x: -2.9, z: .7 });
        list.push(out('brisket', s, mood === 'wave' ? 'salute' : mood));
      }
      if (here.washing) {
        const s = get('mordax', { x: -9, z: 1 }, 0), g = nearest(s, crew), close = g && Math.hypot(g.x - s.x, g.z - s.z) < 3.5;
        face(s, close ? toward(s, g) : 0, dt, 3);
        gaze(s, close ? g : null, dt);
        list.push(out('mordax', s, close ? 'idle' : now % 11 < 8 ? 'scrub' : 'admire'));
      }
      if (here.asleep) {
        const s = get('pudding', { x: 4.6, z: 1.2 }, -.3), g = nearest(s, crew), near = g && Math.hypot(g.x - s.x, g.z - s.z) < 2.6;
        s.poked = near ? Math.min(1, s.poked + dt * 1.5) : Math.max(0, s.poked - dt * .7);
        gaze(s, s.poked > .5 ? g : null, dt);
        list.push(out('pudding', s, s.poked > .5 ? 'stir_awake' : 'sleep'));
      }
      return list;
    }
  };
}
