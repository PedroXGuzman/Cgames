// Goblin statuses (CONTRACT3 COMBAT): what happens to YOUR goblin (timers, ways out, forced moves, screen) and how every goblin's status looks.
// The victim's device owns its status; others only get the few bytes of S.pack() and draw them with S.dress().

// [key, slot, seconds, hard, mash, floor-colour family, name, one-line tip (<= 60 chars), chip hint, ways out]
// ways out: bump / swing = a teammate, holder = hurt the one who did it, emote = a mate's emote id
const TABLE = [
  ['goo', 'hold', 2.5, 0, 0, 'slow', 'Gooped', 'Stuck in goo! Roll twice, or a friend bumps you free', 'ROLL x2', { bump: 1 }],
  ['ice', 'hold', 3, 1, 1, 'slow', 'Frozen', 'Frozen! Mash Attack or Roll; a friend can swing you out', 'MASH!', { swing: 1 }],
  ['stone', 'hold', 2.5, 1, 0, 'view', 'Stone', 'Turned to stone! Unhurt. Wait, or a friend bumps you', 'WAIT', { bump: 1 }],
  ['wrap', 'hold', 3.5, 1, 1, 'slow', 'Wrapped', 'Wrapped up! Mash to unwind; a friend can swing it off', 'MASH!', { swing: 1 }],
  ['sleep', 'hold', 3.5, 1, 0, 'view', 'Asleep', 'Zzz... a hit or a friend\'s bump wakes you', 'ZZZ', { bump: 1 }],
  ['carry', 'hold', 4, 1, 1, 'grab', 'Carried', 'Snatched! Mash, or friends hurt the carrier', 'MASH!', { holder: 1 }],
  ['swallow', 'hold', 4.5, 1, 1, 'grab', 'Swallowed', 'Gulp! Mash, or friends hurt the one who ate you', 'MASH!', { holder: 1 }],
  ['balloon', 'hold', 4, 0, 0, 'pink', 'Ballooned', 'Floating! Roll to let air out; a friend can pop you', 'ROLL: VENT', { swing: 1 }],
  ['frog', 'hold', 4, 0, 0, 'pink', 'Frog', 'Ribbit. Hop about; a friend\'s bump (kiss) cures it', 'FIND A KISS', { bump: 1 }],
  ['chicken', 'hold', 4, 0, 0, 'pink', 'Chicken', 'Bawk! Peck and flee; hurt the caster to change back', 'BAWK!', { holder: 1 }],
  ['dance', 'hold', 2.5, 1, 1, 'pink', 'Dancing', 'Can\'t stop dancing! Mash, or a friend dances along', 'MASH!', { emote: 1 }],
  ['lure', 'hold', 2.5, 1, 0, 'view', 'Lured', 'So pretty... hold the stick AWAY to break the spell', 'PULL AWAY', { holder: 1 }],
  ['flat', 'hold', 1.5, 0, 0, 'damage', 'Flattened', 'Squashed flat! A friend\'s bump pops you back', 'WAIT', { bump: 1 }],
  ['spring', 'hold', 3.5, 0, 0, 'pink', 'Springy', 'Boing! Bounce into a wall to stop', 'HIT A WALL', { bump: 1 }],
  ['box', 'hold', 3, 1, 0, 'grab', 'Boxed', 'Boxed in! Roll twice, or a friend swings it open', 'ROLL x2', { swing: 1 }],
  ['spooked', 'hold', 1.2, 1, 0, 'view', 'Spooked', 'Spooked! Roll back TOWARD the scare', 'ROLL BACK', {}],
  ['ink', 'mind', 4, 0, 0, 'view', 'Inked', 'Ink in your eyes! Each Roll wipes one blot', 'ROLL: WIPE', {}],
  ['fog', 'mind', 4, 0, 0, 'view', 'Sooted', 'Soot cloud! Stand near a friend to see more', 'FIND FRIEND', {}],
  ['upside', 'mind', 3, 0, 0, 'view', 'Upside down', 'World flipped! Your stick still matches the screen', 'WAIT', { holder: 1 }],
  ['reverse', 'mind', 3.5, 0, 0, 'view', 'Mirrored', 'Left is right! Hurt the caster to fix it', 'MIRRORED', { holder: 1 }],
  ['dizzy', 'mind', 3, 0, 0, 'view', 'Dizzy', 'Dizzy! Let go of the stick for a second', 'STAND STILL', { bump: 1 }],
  ['hiccup', 'mind', 4, 0, 0, 'slow', 'Hiccups', 'Hic! Stand still by a wall, or a friend laughs', 'BY A WALL', { emote: 3 }],
  ['sneeze', 'mind', 4, 0, 0, 'slow', 'Sneezy', 'Ah... choo! Rolling holds the sneeze back', 'ROLL', {}],
  ['lag', 'mind', 3, 0, 0, 'view', 'Lagging', 'You feel late! Hurt the caster to catch up', 'WAIT', { holder: 1 }],
  ['giggle', 'mind', 2.5, 0, 0, 'pink', 'Giggles', 'Too funny to fight! Rage emote, or walk out', 'RAGE EMOTE', {}],
  ['tether', 'mod', 6, 0, 0, 'grab', 'Roped', 'Tied! Roll 3 times with the rope tight', 'ROLL x3', { swing: 1 }],
  ['disarm', 'mod', 8, 0, 0, 'theft', 'Disarmed', 'Weapon stolen! Hit the thief twice', 'HIT THIEF x2', { holder: 1 }],
  ['hatless', 'mod', 12, 0, 0, 'theft', 'Hatless', 'Your hat! Hit the thief to get it back', 'HIT THIEF', { holder: 1 }],
  ['magnet', 'mod', 4, 0, 0, 'grab', 'Magnetised', 'Magnetised! Roll to break the pull', 'ROLL', {}],
  ['shrink', 'mod', 5, 0, 0, 'pink', 'Tiny', 'Tiny and quick! Hurt the caster to grow back', 'WAIT', { holder: 1 }],
  ['bighead', 'mod', 5, 0, 0, 'pink', 'Big head', 'Heavy head! Hurt the caster to shrink it', 'WAIT', { holder: 1 }],
  ['heavy', 'mod', 4, 0, 0, 'slow', 'Weighed down', 'Too heavy to Roll! Attack 6 times to shake it off', 'ATTACK x6', { bump: 1 }],
  ['feather', 'mod', 4, 0, 0, 'pink', 'Feather light', 'Light as a feather: hits send you flying!', 'WAIT', { holder: 1 }],
  ['butter', 'mod', 4, 0, 0, 'slow', 'Buttered', 'Slippery! Stand still a moment to wipe it off', 'STAND STILL', {}],
  ['burn', 'mod', 3, 0, 0, 'damage', 'Hot pants', 'Hot pants! Keep moving, or Roll twice', 'KEEP MOVING', { bump: 1 }],
  ['mark', 'mod', 6, 0, 0, 'damage', 'Marked', 'Marked! Roll 3 times to lose it (+coins till then)', 'ROLL x3', { bump: 1 }]
];
export const STATUSES = TABLE.map(([key, slot, s, hard, mash, family, name, tip, hint, out], i) => ({ key, code: i + 1, slot, s, hard: !!hard, mash: !!mash, family, name, tip, hint, out }));
const BY = Object.fromEntries(STATUSES.map(d => [d.key, d]));
const SLOTS = ['hold', 'mind', 'mod'], SLOT_IMMUNE = { hold: 5, mind: 6, mod: 4 }, KEY_IMMUNE = 14;
const COLOR = { grab: '#b06bff', theft: '#ffd23d', pink: '#ff7ad1', slow: '#7be05a', view: '#f4f4ff', damage: '#ff5a4a' };
const GRAVITY_KEYS = new Set(['carry', 'swallow']);
const TAU = Math.PI * 2;
export function peerHash(peer) {
  let h = 0x811c9dc5;
  for (const c of String(peer)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36).slice(-3).padStart(3, '0');
}
const num = (v, d) => Number.isFinite(v) ? v : d;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createStatuses(env) {
  const { THREE, scene, kit, me } = env;
  const emit = (...a) => env.emit?.(...a), ring = (...a) => env.ring?.(...a), tone = (...a) => env.tone?.(...a);
  const floatText = (text, color, y = 2.1) => env.floatText?.(me.x, (me.y ?? 0) + y, me.z, text, color);
  let w = {}, clock = 0, grace = 0, hardUntil = 0, rand = 9137;
  const slots = { hold: null, mind: null, mod: null }, slotUntil = { hold: 0, mind: 0, mod: 0 }, keyUntil = {}, seen = new Set(), pressAt = {}, history = [];
  const raw = [0, 0];
  let wishAt = -9, still = 0, lastPos = null, speedNow = 0, lastFoot = null, roll = 0, pull = 0, fov = 0, inertia = [0, 0];
  const R = () => (rand = rand * 16807 % 2147483647) / 2147483647;

  /* ---------- the world, as crawl hands it over ---------- */
  const footing = (x, z) => w.footing ? !!w.footing(x, z) : true;
  const heightAt = (x, z) => num(w.heightAt?.(x, z), 0);
  const party = () => w.party?.() ?? [];
  const mates = () => party().slice(1).filter(q => q && q.alive !== false);                 // party() lists me first
  const mobOf = id => id === null || id === undefined ? null : w.mob?.(id) ?? null;
  const holderOf = h => h.holder ? h.holder() ?? null : mobOf(h.src);              // o.holder(): a holder with no mob id (a boss)
  const statusString = q => typeof q.zs === 'string' ? q.zs : typeof q.z === 'string' ? q.z : '';      // q.z is normally the world z
  const dist = q => Math.hypot(q.x - me.x, q.z - me.z);
  const near = (r, test) => mates().some(q => Math.abs(num(q.y, me.y) - me.y) < 1.5 && dist(q) <= r && (!test || test(q)));
  const stepOk = (x, z) => footing(x, z) && Math.abs(heightAt(x, z) - heightAt(me.x, me.z)) <= .45;
  const edgeNear = (r = 1.2) => { for (let k = 0; k < 8; k++) if (!stepOk(me.x + Math.sin(k / 8 * TAU) * r, me.z + Math.cos(k / 8 * TAU) * r)) return true; return false; };
  function nudge(dx, dz) {                       // a forced move that never leaves safe ground
    if (!dx && !dz) return false;
    const ok = (a, b) => stepOk(me.x + a, me.z + b) && stepOk(me.x + a / 2, me.z + b / 2);
    if (!ok(dx, dz)) { if (ok(dx, 0)) dz = 0; else if (ok(0, dz)) dx = 0; else return false; }
    if (w.move) w.move(dx, dz); else { me.x += dx; me.z += dz; }
    return true;
  }
  const held = h => !!h && GRAVITY_KEYS.has(h.key) && !h.free;

  /* ---------- starting and ending ---------- */
  // the team cap: never more than half of the goblins (at least one) helpless at once
  const teamFull = () => mates().filter(q => read(statusString(q)).some(s => BY[s.key].hard)).length >= Math.max(1, Math.floor((1 + mates().length) / 2));
  const HELD_MOST = 4.5;                          // two helpless statuses in a row share this much time
  function apply(key, o = {}) {
    if (Array.isArray(key) || (typeof key === 'string' && key.includes('+'))) {          // a+b: other slots together, same slot in turn
      const [first, ...rest] = Array.isArray(key) ? key : key.split('+');
      const same = rest.filter(k => BY[k]?.slot === BY[first]?.slot), other = rest.filter(k => !same.includes(k));
      if (!apply(first, { ...o, then: same })) return false;
      for (const k of other) apply(k, { ...o, then: null });         // another slot: its own checks, team cap included
      return true;
    }
    const d = BY[key];
    if (!d || me.dead > 0) return false;
    const cur = slots[d.slot];
    // two calls in the same moment from the same monster for one slot: the second waits its turn
    if (cur && o.src != null && cur.src === o.src && cur.born === clock && cur.key !== key) { if (!cur.next.includes(key)) cur.next.push(key); return true; }
    if (cur) return false;
    const solo = party().length <= 1, src = o.src ?? null;
    if (!o.scripted) {
      if (w.safe?.()) return false;
      if (grace > 0 || me.shieldT > 0 || me.dodgeT > 0 || me.ghost > 0) return false;
      if (clock < slotUntil[d.slot] || clock < (keyUntil[key] ?? 0)) return false;
      if (d.hard && (clock < hardUntil || me.hp <= 15 || teamFull())) return false;
      const m = o.holder?.() ?? (src ? mobOf(src) : null), at = o.x !== undefined ? o : m;
      if (at && Math.hypot(at.x - me.x, at.z - me.z) > 14) return false;
    }
    start(d, o, src, solo);
    return true;
  }
  function start(d, o, src, solo) {
    let dur = num(o.dur, d.s);
    dur = o.scripted ? clamp(dur, .2, 40) : clamp(dur, .2, Math.max(d.s * 1.5, 6));
    if (d.hard && solo && !o.scripted) dur *= .7;
    if (d.hard && !o.scripted) dur *= env.ease?.() ?? 1;
    if (o.most) dur = Math.min(dur, o.most);
    const m = o.holder ? o.holder() : mobOf(src);
    const h = {
      key: d.key, d, left: dur, dur, src, arg: o.arg | 0, partner: typeof o.partner === 'string' ? o.partner : null, x: o.x, z: o.z, radius: o.radius, holder: typeof o.holder === 'function' ? o.holder : null,
      born: clock, next: (Array.isArray(o.then) ? o.then : o.then ? [o.then] : []).filter(k => BY[k]), free: !!o.scripted && !src && GRAVITY_KEYS.has(d.key),
      count: 0, countAt: -9, timer: 0, away: 0, stunT: 0, lost: 0, hits: 0, hadMob: !!m, lastHp: m?.hp ?? 0, max: m?.max ?? m?.hp ?? 1,
      hp: me.hp, wob: 0, vx: 0, vz: 0, push: null, wide: false, blots: 3, halved: false, opts: { src, partner: o.partner, x: o.x, z: o.z, arg: o.arg, scripted: o.scripted, radius: o.radius, holder: o.holder }
    };
    if (footing(me.x, me.z) && !SLOTS.some(k => held(slots[k]))) lastFoot = [me.x, me.z];     // somewhere safe to come back to
    slots[d.slot] = h;
    if (d.key === 'lag') history.length = 0;
    if (held(h) || d.hard) { me.attackT = me.castT = -1; me.open = null; }
    if (d.hard) { me.kx = me.kz = 0; }
    const pitch = { grab: [240, 90], theft: [900, 1500], pink: [500, 1100], slow: [180, 120], view: [800, 300], damage: [300, 70] }[d.family];
    tone(pitch[0], pitch[1], .22, d.family === 'damage' || d.family === 'grab' ? 'sawtooth' : 'square', .11); tone(pitch[1], pitch[0], .18, 'triangle', .09, .1);
    floatText(d.name.toUpperCase() + '!', COLOR[d.family], 2.2 + SLOTS.indexOf(d.slot) * .5);      // two at once stay readable
    ring(me.x, me.y ?? 0, me.z, COLOR[d.family], 1.4);
    emit(me.x, (me.y ?? 0) + .8, me.z, [COLOR[d.family], '#ffffff'], { n: 14, speed: 3 });
    if (!seen.has(d.key)) { seen.add(d.key); showTip(d); }
  }
  function release(h) {                          // put a carried or swallowed goblin down on safe ground beside the holder
    const m = holderOf(h), ox = m?.x ?? me.x, oz = m?.z ?? me.z, oy = heightAt(ox, oz);
    let spot = null;
    for (const r of [1.2, 2, 3, 0]) {
      for (let k = 0; k < 8 && !spot; k++) { const x = ox + Math.sin(k / 8 * TAU + 1) * r, z = oz + Math.cos(k / 8 * TAU + 1) * r; if (footing(x, z) && Math.abs(heightAt(x, z) - (footing(ox, oz) ? oy : heightAt(x, z))) <= .6) spot = [x, z]; }
      if (spot) break;
    }
    spot ??= lastFoot;
    if (spot) { me.x = spot[0]; me.z = spot[1]; me.y = heightAt(me.x, me.z); }
  }
  function end(slot, quiet, wipe) {
    const h = slots[slot]; if (!h) return;
    slots[slot] = null;
    if (held(h)) release(h);
    slotUntil[slot] = clock + SLOT_IMMUNE[slot]; keyUntil[h.key] = clock + KEY_IMMUNE;
    if (h.d.hard) hardUntil = clock + (party().length <= 1 ? 10 : 8);
    if (!quiet) {
      tone(500, 1200, .14, 'square', .09);
      emit(me.x, (me.y ?? 0) + .7, me.z, [COLOR[h.d.family], '#ffffff'], { n: 18, speed: 4, up: 3 });
      if (h.key === 'balloon') { tone(220, 40, .12, 'square', .15); floatText('POP!', '#ffffff'); }
    }
    if (!wipe && h.next.length && !me.dead) follow(h);
  }
  function follow(h) {                           // the second half of an a+b sequence starts as the first ends
    const [k, ...rest] = h.next, d = BY[k];
    let most;
    if (d.hard && !h.opts.scripted) {
      if (me.hp <= 15 || teamFull()) return;
      if (h.d.hard) { most = HELD_MOST - (clock - h.born); if (most < 1) return; }
      else if (clock < hardUntil) return;
    }
    start(d, { ...h.opts, then: rest, most }, h.opts.src, party().length <= 1);
  }
  function clear(which = 'all', quiet) {
    if (which === 'all') { for (const s of SLOTS) end(s, quiet, true); return; }
    if (SLOTS.includes(which)) return end(which, quiet);
    for (const s of SLOTS) if (slots[s]?.key === which) end(s, quiet);
  }
  const has = key => SLOTS.some(s => slots[s]?.key === key);
  const view = h => h && { key: h.key, left: h.left, dur: h.dur, src: h.src, arg: h.arg };
  const current = () => ({ hold: view(slots.hold), mind: view(slots.mind), mod: view(slots.mod) });
  function reset(newRun) {                       // floor change, death, leaving: nothing carries over
    for (const s of SLOTS) { slots[s] = null; slotUntil[s] = 0; }
    for (const k in keyUntil) delete keyUntil[k];
    hardUntil = 0; grace = 3; roll = pull = fov = still = 0; history.length = 0; lastPos = lastFoot = null; inertia = [0, 0];
    if (newRun) seen.clear();
    hideScreen();
  }

  /* ---------- every frame, the local goblin only ---------- */
  function update(dt) {
    clock += dt; if (grace > 0) grace -= dt;
    speedNow = lastPos && dt > 0 ? Math.hypot(me.x - lastPos[0], me.z - lastPos[1]) / dt : 0;
    const calm = !!w.safe?.();                  // cine, ride, relic choice...: only a boss's scripted phase carries on
    for (const s of SLOTS) if (slots[s] && (me.dead > 0 || (calm && !slots[s].opts.scripted))) end(s, true, true);
    const input = clock - wishAt < .25 ? Math.hypot(raw[0], raw[1]) : Math.min(1, speedNow);
    still = input < .2 ? still + dt : 0;
    if (!SLOTS.some(s => slots[s]?.d.hard) && footing(me.x, me.z)) lastFoot = [me.x, me.z];
    for (const s of SLOTS) if (slots[s]) step(slots[s], s, dt);
    lastPos = [me.x, me.z];
    easeCamera(dt);
  }
  function step(h, slot, dt) {
    const age = clock - h.born;
    h.left -= dt; h.wob = Math.max(0, h.wob - dt);
    if (h.left <= 0) return end(slot);
    if (h.d.hard && !h.free && me.hp <= 15) return end(slot);
    // the one who did it: death, a real stun or losing 15% of its health ends the holder kind
    if (h.hadMob) {
      const m = holderOf(h);
      if (!m || m.dead > 0 || m.hp <= 0) {
        if (h.d.out.holder || held(h) || (h.key === 'tether' && !h.partner)) return end(slot);
        h.hadMob = false;
      } else {
        h.stunT = m.stun > 0 ? h.stunT + dt : 0;             // a flinch from a light hit is not a stun
        if (m.hp < h.lastHp - .5) { h.lost += h.lastHp - m.hp; h.hits++; }
        h.lastHp = m.hp;
        const anchor = h.key === 'tether' && !h.partner;
        if ((h.d.out.holder || anchor) && (h.stunT > .3 || h.lost >= h.max * .15)) return end(slot);
        if (h.key === 'disarm' && h.hits >= 2) return end(slot);
        if (h.key === 'hatless' && h.hits >= 1) return end(slot);
      }
    }
    if (age > .6 && !h.free) {                     // help from a teammate
      const o = h.d.out;
      if (o.bump && near(1.1)) { if (h.key !== 'mark') return end(slot); if (!h.halved) { h.halved = true; h.left /= 2; } }
      if (o.swing && h.key !== 'tether' && near(2, q => q.busy)) return end(slot);
      if (o.emote && near(4, q => q.emote === o.emote)) return end(slot);
    }
    const E = EFFECTS[h.key];
    if (E) E(h, slot, dt, age);
    if (held(h) && slots[slot] === h) {             // go where the holder goes
      const m = holderOf(h), x = m?.x ?? h.x, z = m?.z ?? h.z;
      if (x !== undefined && z !== undefined) { me.x = x; me.z = z; me.y = heightAt(x, z); }
      me.kx = me.kz = me.vx = me.vz = 0;
    }
  }
  function anchorOf(h) {
    if (h.partner) { const q = party().find((p, k) => k && peerHash(p.peer) === h.partner); if (q) return q; }
    if (h.x !== undefined) return h;
    return holderOf(h);
  }
  const EFFECTS = {
    sleep(h, slot, dt, age) { if (age > .25 && me.hp < h.hp - .5) end(slot); h.hp = me.hp; if ((h.timer -= dt) <= 0) { h.timer = 1.1; tone(190, 120, .5, 'sine', .07); } },
    ice(h, slot, dt, age) {                          // a teammate walking into the block sends it sliding
      const q = age > .2 && mates().find(p => dist(p) < 1.1);
      if (q) { const d = dist(q) || 1; h.vx = (me.x - q.x) / d * 5; h.vz = (me.z - q.z) / d * 5; }
      if (Math.hypot(h.vx, h.vz) > .2) { if (!nudge(h.vx * dt, h.vz * dt)) h.vx = h.vz = 0; h.vx *= 1 - dt * 1.6; h.vz *= 1 - dt * 1.6; }
    },
    lure(h, slot, dt) {
      const to = anchorOf(h); if (!to) return;
      const dx = me.x - to.x, dz = me.z - to.z, d = Math.hypot(dx, dz), m = Math.hypot(raw[0], raw[1]);
      h.away = m > .5 && d > .01 && (raw[0] * dx + raw[1] * dz) / (m * d) > .7 ? h.away + dt : 0;
      if (h.away > .6) end(slot);
    },
    spring(h, slot, dt, age) {
      const m = Math.hypot(raw[0], raw[1]);
      if (age > .5 && m > .4 && !footing(me.x + raw[0] / m * .6, me.z + raw[1] / m * .6)) { tone(150, 500, .2, 'sine', .14); end(slot); }
      else if ((h.timer -= dt) <= 0) { h.timer = .48; tone(200, 620, .12, 'sine', .08); }
    },
    frog(h, slot, dt) { if ((h.timer -= dt) <= 0) { h.timer = 1.3; tone(160, 110, .09, 'square', .09); tone(200, 150, .09, 'square', .09, .13); } },
    chicken(h, slot, dt) { if ((h.timer -= dt) <= 0) { h.timer = 1.2; tone(900, 500, .08, 'square', .07); tone(1100, 700, .1, 'square', .07, .12); } },
    dance(h, slot, dt) { if ((h.timer -= dt) <= 0) { h.timer = .4; tone(440 + (clock * 2.5 % 3 | 0) * 110, 440, .1, 'square', .05); } },
    fog(h) { h.wide = near(3); },
    dizzy(h, slot, dt, age) { if (Math.min(still, age) >= 1) end(slot); },
    butter(h, slot, dt, age) { if (Math.min(still, age) >= .7) end(slot); },
    hiccup(h, slot, dt, age) {
      let wall = false;
      for (let k = 0; k < 4; k++) if (!footing(me.x + [.8, -.8, 0, 0][k], me.z + [0, 0, .8, -.8][k])) wall = true;
      h.away = wall && still > 0 ? h.away + dt : 0;
      if (h.away >= .7) return end(slot);
      if ((h.timer += dt) >= .9) {
        h.timer = 0;
        const a = R() * TAU, dx = Math.sin(a), dz = Math.cos(a);
        if ([.3, .6, .9].every(r => stepOk(me.x + dx * r, me.z + dz * r))) h.push = { dx: dx * 5.5, dz: dz * 5.5, t: .16 };
        floatText('HIC!', '#bfe9ff'); tone(500, 1000, .09, 'square', .1); h.wob = .2;
      }
      drift(h, dt);
    },
    sneeze(h, slot, dt) {
      if ((h.timer += dt) >= 1.2) {
        h.timer = 0; h.wob = .35; h.push = { dx: -Math.sin(me.face ?? 0) * 3.5, dz: -Math.cos(me.face ?? 0) * 3.5, t: .14 };
        me.attackT = me.castT = -1;
        floatText('AH-CHOO!', '#d8ffd0'); tone(300, 900, .12, 'sawtooth', .1); tone(900, 120, .16, 'square', .1, .12);
        emit(me.x + Math.sin(me.face ?? 0) * .5, (me.y ?? 0) + 1.1, me.z + Math.cos(me.face ?? 0) * .5, ['#e8ffe0', '#9fe08a'], { n: 18, speed: 4 });
      }
      drift(h, dt);
    },
    giggle(h, slot, dt) {
      if (me.emote === 4 && me.emoteT > 0) return end(slot);
      const to = h.x !== undefined ? h : holderOf(h);
      if (to && dist(to) > (h.radius ?? 3.5)) return end(slot);
      if ((h.timer -= dt) <= 0) { h.timer = .55; tone(700, 900, .08, 'triangle', .09); tone(750, 950, .08, 'triangle', .09, .13); }
    },
    tether(h, slot, dt, age) {
      const to = anchorOf(h); if (!to) return;
      const d = dist(to);
      if (d > 5) { const k = Math.min(d - 5, 6 * dt) / d; nudge((to.x - me.x) * k, (to.z - me.z) * k); }
      if (age > .6) {
        const line = q => { const ax = to.x - me.x, az = to.z - me.z, t = clamp(((q.x - me.x) * ax + (q.z - me.z) * az) / (ax * ax + az * az || 1), 0, 1); return Math.hypot(q.x - me.x - ax * t, q.z - me.z - az * t); };
        if (mates().some(q => q.busy && line(q) <= 2)) return end(slot);
      }
      if (h.partner) partnerGone(h, slot, age, 'tether');
    },
    magnet(h, slot, dt, age) {
      const mate = h.partner ? null : mates().find(q => read(statusString(q)).some(s => s.key === 'magnet'));
      const to = h.partner ? anchorOf(h) : mate ?? holderOf(h);
      if (to) { const d = dist(to); if (d > 1.1) { const k = Math.min(2.4 * dt, d - 1.1) / d; nudge((to.x - me.x) * k, (to.z - me.z) * k); } }
      if ((h.timer -= dt) <= 0) { h.timer = .35; tone(1200, 1600, .05, 'square', .04); }
      if (h.partner) { if (to?.roll && age > .6) return end(slot); partnerGone(h, slot, age, 'magnet'); }
    },
    burn(h, slot, dt) {
      if (still < .15 && speedNow > .8) { h.timer = 0; return; }
      if ((h.timer += dt) >= .5) {
        h.timer -= .5;
        if (me.hp > 1) { const dmg = Math.min(2, me.hp - 1); if (env.hurt) env.hurt(dmg); else me.hp -= dmg; floatText('-' + dmg, '#ff8c32', 1.6); tone(200, 90, .1, 'sawtooth', .08); }
      }
    }
  };
  function partnerGone(h, slot, age, key) {          // the other end was freed: so am I
    const q = party().find((p, k) => k && peerHash(p.peer) === h.partner); if (!q) return;
    const on = read(statusString(q)).some(s => s.key === key);
    if (on) h.linked = true; else if (h.linked && age > 1 && slots[h.d.slot] === h) end(slot);
  }
  function drift(h, dt) { if (h.push && h.push.t > 0) { const k = Math.min(dt, h.push.t); h.push.t -= dt; nudge(h.push.dx * k, h.push.dz * k); } }

  /* ---------- controls ---------- */
  function wish(wx, wz) {
    raw[0] = wx; raw[1] = wz; wishAt = clock;
    history.push([clock, wx, wz]); while (history.length > 2 && history[1][0] < clock - .5) history.shift();
    const h = slots.hold, m = slots.mind, d = slots.mod;
    if (!h && !m && !d) return [wx, wz];
    let x = wx, z = wz, forced = false;
    if (m?.key === 'lag') { const t = clock - .35; let old = null; for (const s of history) if (s[0] <= t + 1e-6) old = s; x = old?.[1] ?? 0; z = old?.[2] ?? 0; forced = true; }
    else if (m?.key === 'reverse') {                  // left and right swap, as seen on screen
      const yaw = env.yaw?.() ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), sx = -(x * c - z * s), sy = x * s + z * c;
      x = sx * c + sy * s; z = -sx * s + sy * c; forced = true;
    } else if (m?.key === 'upside') { if (Math.abs(roll) > Math.PI / 2) { x = -x; z = -z; forced = true; } }
    else if (m?.key === 'dizzy') { const a = Math.sin((clock - m.born) * 2.7) * 1.2, c = Math.cos(a), s = Math.sin(a); [x, z] = [x * c - z * s, x * s + z * c]; forced = true; }
    if (d?.key === 'bighead') { inertia[0] += (x - inertia[0]) * .09; inertia[1] += (z - inertia[1]) * .09; x = inertia[0]; z = inertia[1]; forced = true; }
    if (h) {
      if (['stone', 'sleep', 'ice', 'goo', 'dance'].includes(h.key) || held(h)) return [0, 0];
      if (h.key === 'lure' || h.key === 'spooked') {
        const to = anchorOf(h) ?? (h.key === 'spooked' ? null : h);
        const dx = to?.x !== undefined ? to.x - me.x : 0, dz = to?.x !== undefined ? to.z - me.z : 0, l = Math.hypot(dx, dz);
        if (h.key === 'spooked') { x = l > .01 ? -dx / l : -Math.sin(me.face ?? 0); z = l > .01 ? -dz / l : -Math.cos(me.face ?? 0); }
        else if (l > .8) { x = dx / l + wx * .7; z = dz / l + wz * .7; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } }
        else { x = wx * .7; z = wz * .7; }
        forced = true;
      }
    }
    if (d?.key === 'tether') {
      const to = anchorOf(d);
      if (to) { const dx = to.x - me.x, dz = to.z - me.z, l = Math.hypot(dx, dz); if (l >= 5) { const out = -(x * dx + z * dz) / l; if (out > 0) { x += dx / l * out; z += dz / l * out; } } }
    }
    const len = Math.hypot(x, z);
    if (forced && len > .05) {                        // a muddled goblin still never walks off a ledge or into lava
      const clear = a => { const c = Math.cos(a), s = Math.sin(a), ux = (x * c - z * s) / len, uz = (x * s + z * c) / len; return stepOk(me.x + ux * .7, me.z + uz * .7) && stepOk(me.x + ux * .35, me.z + uz * .35) ? [ux * len, uz * len] : null; };
      for (const a of h && (h.key === 'lure' || h.key === 'spooked') ? [0, 1, -1, 1.9, -1.9] : [0]) { const ok = clear(a); if (ok) return ok; }
      return [0, 0];
    }
    return [x, z];
  }
  function speed() {
    const h = slots.hold, d = slots.mod;
    let k = 1;
    if (h) {
      if (['goo', 'stone', 'sleep', 'ice', 'dance'].includes(h.key) || held(h)) return 0;
      if (h.key === 'frog') k *= (clock - h.born) % .55 < .3 ? 1.5 : 0;
      else if (h.key === 'wrap') k *= (clock - h.born) % .62 < .26 ? 1.2 : 0;
      else k *= { chicken: 1.35, flat: .35, box: .6, balloon: .35, lure: .55 }[h.key] ?? 1;
    }
    if (d) k *= { shrink: 1.25, bighead: .85, heavy: .6, hatless: .9, feather: 1.15 }[d.key] ?? 1;
    return k;
  }
  function grip() { const k = slots.mod?.key; return (k === 'butter' || k === 'feather') && !edgeNear() ? (k === 'butter' ? .12 : .5) : 1; }
  function knock() {
    const h = slots.hold, d = slots.mod;
    if (held(h) || h?.key === 'stone' || h?.key === 'box' || d?.key === 'heavy') return 0;
    if (d?.key === 'feather') return edgeNear(2.5) ? 1 : 3;
    return h?.key === 'ice' || h?.key === 'balloon' ? 1.5 : 1;
  }
  const BLOCKS_ATTACK = ['stone', 'ice', 'sleep', 'wrap', 'dance', 'box', 'frog', 'spooked'];
  function canAttack() { const h = slots.hold; return !(h && (BLOCKS_ATTACK.includes(h.key) || held(h))) && slots.mind?.key !== 'giggle'; }
  function armed() { return slots.mod?.key !== 'disarm' && slots.hold?.key !== 'chicken'; }
  function press(kind) {
    if (me.dead > 0 || !(slots.hold || slots.mind || slots.mod)) return false;
    const rapid = clock - (pressAt[kind] ?? -9) < .09; pressAt[kind] = clock;              // a held button repeating is not mashing
    const count = (h, slot, need, gap = .25) => { if (rapid || clock - h.countAt < gap) return; h.countAt = clock; h.wob = .25; tone(400 + h.count * 120, 700 + h.count * 120, .07, 'square', .09); if (++h.count >= need) end(slot); };
    const h = slots.hold;
    if (h) {
      const k = h.key, act = kind === 'attack' || kind === 'dodge';
      if (h.d.mash && !h.free) {
        if (act && !rapid) { h.left -= .35; h.wob = .25; tone(300 + (1 - h.left / h.dur) * 600, 200, .06, 'square', .09); emit(me.x, (me.y ?? 0) + .9, me.z, ['#ffffff', COLOR[h.d.family]], { n: 5, speed: 2.5 }); if (h.left <= 0) end('hold'); }
        return true;
      }
      if (k === 'goo') { if (kind === 'dodge') { count(h, 'hold', 2); return true; } }
      else if (k === 'box') { if (kind === 'dodge') count(h, 'hold', 2); return true; }
      else if (k === 'balloon') { if (kind === 'dodge') { if (!rapid) { h.left -= 1.4; h.wob = .3; tone(900, 120, .3, 'sawtooth', .07); if (h.left <= 0) end('hold'); } return true; } }
      else if (k === 'stone' || k === 'sleep') return true;
      else if (k === 'frog') { if (kind === 'attack' && !rapid) { tone(160, 110, .1, 'square', .1); floatText('RIBBIT', '#8fe06a', 1.3); } return true; }
      else if (k === 'chicken') { if (kind !== 'attack') return true; }
      else if (k === 'flat') { if (kind === 'dodge') return true; }
      else if (k === 'spooked' && kind === 'dodge') {
        const to = anchorOf(h), m = Math.hypot(raw[0], raw[1]);
        const dx = m > .3 ? raw[0] / m : Math.sin(me.face ?? 0), dz = m > .3 ? raw[1] / m : Math.cos(me.face ?? 0);
        const tx = to ? to.x - me.x : 0, tz = to ? to.z - me.z : 0, l = Math.hypot(tx, tz);
        if (l < .01 || (dx * tx + dz * tz) / l > .5) end('hold'); else return true;
      }
    }
    const m = slots.mind;
    if (m) {
      if (m.key === 'giggle' && kind === 'attack') return true;
      if (kind === 'dodge' && !rapid) {
        if (m.key === 'ink') { if (clock - m.countAt > .25) { m.countAt = clock; tone(800, 1400, .09, 'triangle', .1); if (--m.blots <= 0) end('mind'); } }
        else if (m.key === 'sneeze') m.timer = 0;
      }
    }
    const d = slots.mod;
    if (d) {
      if (d.key === 'heavy') { if (kind === 'dodge') return true; if (kind === 'attack') count(d, 'mod', 6, .2); }
      else if (kind === 'dodge') {
        if (d.key === 'tether') { const to = anchorOf(d); if (!to || dist(to) > 3.8) count(d, 'mod', 3); }
        else if (d.key === 'magnet' && !rapid) end('mod');
        else if (d.key === 'burn') count(d, 'mod', 2);
        else if (d.key === 'mark') count(d, 'mod', 3);
      }
    }
    return false;
  }
  function damageIn(dmg) {
    const h = slots.hold;
    if (!h) return dmg;
    if (h.key === 'stone') return 0;
    if (h.key === 'sleep' && dmg > 0 && clock - h.born > .25) { end('hold'); return Math.max(1, Math.round(dmg * .5)); }
    if (!h.d.hard || h.free) return dmg;
    const cut = dmg > 0 ? Math.max(1, Math.round(dmg * .5)) : dmg;
    if (me.hp - cut <= 15) end('hold');
    return cut;
  }
  const damageOut = () => (slots.mod?.key === 'shrink' ? .65 : 1) * (slots.hold?.key === 'chicken' ? 1 / 3 : 1);
  const targetable = () => !(slots.hold && (slots.hold.key === 'stone' || (slots.hold.key === 'swallow' && !slots.hold.free)));
  function easeCamera(dt) {
    const h = slots.hold, m = slots.mind, d = slots.mod, t = clock;
    const toRoll = m?.key === 'upside' && m.left > .3 ? Math.PI : m?.key === 'dizzy' ? Math.sin(t * 2.3) * .12 : 0;
    const step = Math.PI / .35 * dt;                  // a half turn takes .35 s
    roll += clamp(toRoll - roll, -step, step);
    const toPull = held(h) ? (h.key === 'swallow' ? -1.8 : 1.4) : h?.key === 'balloon' ? 1.2 : d?.key === 'shrink' ? -2 : d?.key === 'bighead' ? .8 : h?.key === 'sleep' ? -1.2 : h?.key === 'box' ? -1 : 0;
    const toFov = m?.key === 'dizzy' ? Math.sin(t * 3) * 4 : d?.key === 'feather' ? 6 : h?.key === 'spooked' ? 9 : h?.key === 'dance' ? Math.sin(t * 6) * 2 : 0;
    const k = 1 - Math.exp(-9 * dt);
    pull += (toPull - pull) * k; fov += (toFov - fov) * k;
  }
  const camera = () => ({ roll, pull, fov });

  /* ---------- the few bytes others see ---------- */
  function pack() {
    const list = [];
    for (const s of SLOTS) {
      const h = slots[s]; if (!h) continue;
      const arg = h.partner ? parseInt(h.partner, 36) || 0 : h.free ? 1 : h.arg;
      list.push([h.d.code.toString(36), Math.max(1, Math.ceil(h.left * 10)).toString(36), Math.max(0, h.src | 0).toString(36), Math.max(0, arg).toString(36)]);
    }
    if (!list.length) return undefined;
    const join = () => list.map(e => e.join('.')).join(';');
    for (let k = list.length - 1; k >= 0 && join().length > 48; k--) list[k][3] = '0';
    for (let k = list.length - 1; k >= 0 && join().length > 48; k--) list[k][2] = '0';
    return join();
  }
  function read(s) {
    const out = [];
    if (typeof s !== 'string' || !s || s.length > 64) return out;
    for (const part of s.split(';').slice(0, 3)) {
      const [code, left, src, arg] = part.split('.').map(v => parseInt(v, 36)), d = STATUSES[code - 1];
      if (d && left > 0) out.push({ key: d.key, left: Math.min(left / 10, 40), src: src > 0 ? src : 0, arg: arg > 0 ? arg : 0 });
    }
    return out;
  }

  /* ---------- how it looks on a goblin ---------- */
  // boxes: [x, y, z, w, h, d, color, pattern, rx, ry, rz]
  function blocks(parent, list, glow) {
    const b = kit.builder(2.4); for (const e of list) b.box(...e);
    const m = b.mesh(parent, glow ? kit.MATS.glow : kit.MATS.body); if (m) { m.userData.fx = true; m.castShadow = !glow; }
    return m;
  }
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.fx = true; parent.add(g); return g; };
  const unit = new THREE.BoxGeometry(1, 1, 1);
  function veil(parent, color, opacity, w_, h_, d_, x, y, z, geo = unit) {           // see-through block with its own material
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.scale.set(w_, h_, d_); m.position.set(x, y, z); m.userData.fx = m.userData.own = true; parent.add(m); return m;
  }
  const texts = new Map();
  function textMat(text, color) {
    const key = text + color;
    if (!texts.has(key)) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), font = 'bold 15px ui-monospace, Menlo, monospace';
      g.font = font; c.width = Math.ceil(g.measureText(text).width) + 6; c.height = 20;
      g.font = font; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#140c22'; g.strokeText(text, 3, 11); g.fillStyle = color; g.fillText(text, 3, 11);
      const img = g.getImageData(0, 0, c.width, c.height); for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0; g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
      const mat = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, alphaTest: .5 });
      texts.set(key, { mat, w: c.width / 20, h: 1 });
    }
    return texts.get(key);
  }
  function word(parent, text, color, size = .42) {
    if (typeof document === 'undefined') return group(parent);
    const t = textMat(text, color), s = new THREE.Sprite(t.mat); s.scale.set(t.w * size, size, 1); s.renderOrder = 9; s.userData.fx = true; parent.add(s); return s;
  }
  const star = c => [[0, 0, 0, .22, .07, .07, c], [0, 0, 0, .07, .22, .07, c], [0, 0, 0, .12, .12, .09, '#ffffff']];
  const heart = c => [[-.06, .04, 0, .11, .11, .06, c], [.06, .04, 0, .11, .11, .06, c], [0, -.03, 0, .15, .1, .06, c], [0, -.1, 0, .06, .06, .06, c]];
  const note = c => [[0, -.08, 0, .12, .09, .07, c], [.05, .05, 0, .04, .24, .06, c], [.11, .15, 0, .12, .07, .06, c]];
  const arrow = c => [[-.05, 0, 0, .26, .09, .07, c], [.12, .07, 0, .08, .08, .07, c], [.12, -.07, 0, .08, .08, .07, c], [.16, 0, 0, .1, .09, .07, c]];
  const spin = (f, n, make, glow = true) => Array.from({ length: n }, () => { const g = group(f.root); blocks(g, make, glow); return g; });
  const orbit = (items, t, r, y, speed = 3, tilt = .06) => items.forEach((g, i) => { const a = t * speed + i / items.length * TAU; g.position.set(Math.cos(a) * r, y + Math.sin(a) * tilt, Math.sin(a) * r); });
  const tintOf = g => g.skin ?? g.paint ?? '#4fd45a';
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const hideShape = f => { f.g.body.visible = false; f.g.extra?.beasts?.forEach(b => b && (b.root.visible = false)); };
  const keepVisible = (f, o) => { if (o) { const was = o.visible; o.visible = false; f.undo.push(() => { o.visible = was; }); } };
  const scaleFor = (f, o, x, y, z) => { o.scale.set(x, y, z); f.undo.push(() => o.scale.set(1, 1, 1)); };
  const copyOf = (o, fallback) => {              // a borrowed copy of the goblin's hat or weapon (shares its geometry: never disposed here)
    if (!o || !o.children.length) return fallback();
    const c = o.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.visible = true; c.traverse(n => { n.userData.borrowed = true; n.visible = true; }); return c;
  };
  function hopper(f, t, rate, high) { const moving = f.moving > .3; f.g.root.position.y += Math.abs(Math.sin(t * rate)) * high * (moving ? 1 : .25); }
  const LOOKS = {
    goo: {
      make(f) {
        f.blob = group(f.root);
        blocks(f.blob, [[0, .1, 0, .86, .2, .66, '#4fbf3a'], [0, .24, 0, .66, .14, .5, '#66d94a'], [-.4, .07, .2, .28, .14, .28, '#4fbf3a'], [.42, .06, -.14, .3, .12, .32, '#4fbf3a'], [.1, .05, .42, .34, .1, .2, '#3f9e30'], [-.26, .34, .24, .14, .18, .12, '#7ee860'], [.3, .3, .24, .12, .22, .1, '#7ee860']]);
        blocks(f.blob, [[-.2, .3, .28, .08, .08, .04, '#eaffd8'], [.22, .2, .34, .06, .06, .04, '#eaffd8'], [0, .33, .26, .12, .05, .04, '#eaffd8']], true);
      },
      frame(f, t) { const k = 1 + Math.sin(t * 5) * .06; f.blob.scale.set(k, 2 - k, k); }
    },
    ice: {
      make(f) {
        f.cube = group(f.root);
        veil(f.cube, '#8fd4ff', .42, 1.06, 1.56, .86, 0, .76, 0);
        const e = [];
        for (const x of [-.54, .54]) for (const z of [-.44, .44]) e.push([x, .76, z, .07, 1.62, .07, '#e8fbff']);
        for (const y of [-.02, 1.56]) { for (const z of [-.44, .44]) e.push([0, y, z, 1.14, .07, .07, '#e8fbff']); for (const x of [-.54, .54]) e.push([x, y, 0, .07, .07, .94, '#e8fbff']); }
        e.push([-.3, 1.2, .45, .1, .4, .02, '#ffffff', 'plain', 0, 0, -.6], [-.16, 1.02, .45, .06, .2, .02, '#ffffff', 'plain', 0, 0, -.6], [.44, 1.66, .2, .12, .2, .12, '#dff6ff'], [-.4, 1.64, -.2, .1, .16, .1, '#dff6ff']);
        blocks(f.cube, e, true);
      },
      frame(f) { scaleFor(f, f.g.head, 1.08, 1, .8); f.g.armL.rotation.set(0, 0, -.8); f.g.armR.rotation.set(0, 0, .8); f.g.body.rotation.set(0, 0, 0); f.g.head.rotation.set(0, 0, 0); f.g.legL.rotation.x = f.g.legR.rotation.x = 0; f.cube.position.x = f.wob ? Math.sin(f.time * 50) * .06 : 0; }
    },
    stone: {
      make(f) {
        f.base = group(f.root);
        blocks(f.base, [[0, .04, 0, .9, .1, .7, '#8d8a99', 'stone'], [-.5, .1, .2, .16, .14, .16, '#7d7a88', 'stone'], [.5, .08, -.16, .2, .12, .16, '#a9a6b4', 'stone']]);
        f.mat = new THREE.MeshLambertMaterial({ color: '#a8a6b4', map: null }); f.dark = new THREE.MeshLambertMaterial({ color: '#5c5a68' });
        f.pose = null; f.own.push(f.mat, f.dark);
      },
      frame(f) {
        const g = f.g, parts = [g.armL, g.armR, g.legL, g.legR, g.head, g.body];
        if (!f.pose) f.pose = parts.map(p => p.rotation.clone()); else parts.forEach((p, i) => p.rotation.copy(f.pose[i]));
        const dim = new Set();
        g.root.traverse(o => {
          if (!o.isMesh || o.userData.fx || !o.material || o.material.transparent) return;
          const c = o.material.color, was = o.material;
          o.material = c && c.r + c.g + c.b < .55 ? f.dark : f.mat; dim.add([o, was]);
        });
        f.undo.push(() => { for (const [o, m] of dim) o.material = m; });
      }
    },
    wrap: {
      make(f) {
        f.coil = group(f.root); f.top = group(f.root);
        const c = ['#fbf4dc', '#e4d3a4', '#f4eacb'], e = [];
        for (let i = 0; i < 6; i++) e.push([0, .18 + i * .14, 0, .74 - (i % 2) * .06 - (i === 5 ? .1 : 0), .13, .56 - (i % 2) * .04, c[i % 3], 'cloth', 0, 0, (i % 2 ? .08 : -.08)]);
        e.push([.34, .5, .3, .08, .4, .03, '#c2ac78', 'cloth', 0, 0, .5]); for (let i = 0; i < 5; i++) e.push([0, .25 + i * .14, .29, .66, .025, .015, '#8a764a', 'plain', 0, 0, (i % 2 ? -.08 : .08)]);
        blocks(f.coil, e);
        blocks(f.top, [[0, .99, 0, .69, .15, .61, '#f4eacb', 'cloth', 0, 0, .06], [0, 1.31, 0, .69, .16, .61, '#fbf4dc', 'cloth', 0, 0, -.08], [.36, 1.4, -.1, .1, .3, .06, '#d9c494', 'cloth', 0, 0, -.7]]);
      },
      frame(f, t) { keepVisible(f, f.g.armL); keepVisible(f, f.g.armR); hopper(f, t, 10, .22); const w_ = Math.sin(t * (f.wob ? 34 : 3)) * (f.wob ? .1 : .02); f.coil.rotation.z = f.top.rotation.z = w_; f.g.body.rotation.z = w_; }
    },
    sleep: {
      make(f) {
        f.cap = group(f.g.head);
        blocks(f.cap, [[0, .28, -.02, .66, .14, .58, '#f4f4ff', 'cloth'], [0, .42, -.02, .48, .16, .42, '#4a6ad8', 'cloth'], [.14, .55, -.02, .34, .14, .3, '#f4f4ff', 'cloth'], [.32, .62, -.02, .26, .12, .2, '#4a6ad8', 'cloth', 0, 0, -.3], [.47, .55, -.02, .14, .2, .14, '#4a6ad8', 'cloth', 0, 0, -.8], [.56, .42, -.02, .17, .17, .17, '#ffffff', 'fur']]);
        f.lids = group(f.g.head);
        blocks(f.lids, [[-.14, .08, .31, .2, .1, .03, '#2c6a34'], [.14, .08, .31, .2, .1, .03, '#2c6a34'], [-.14, .02, .32, .18, .03, .03, '#120a1a'], [.14, .02, .32, .18, .03, .03, '#120a1a']]);
        f.lidColor = null;
        f.zs = [0, 1, 2].map(() => word(f.root, 'Z', '#cfe4ff', .46));
        f.bubble = veil(f.g.head, '#bfe9ff', .65, .09, .09, .09, .1, -.11, .4, new THREE.IcosahedronGeometry(1, 1)); f.own.push(f.bubble.geometry);
      },
      frame(f, t) {
        keepVisible(f, f.g.extra?.hat);
        f.g.head.rotation.set(.22 + Math.sin(t * 1.8) * .07, 0, .3); f.g.body.rotation.set(.14, 0, .06 + Math.sin(t * 1.8) * .04); f.g.armL.rotation.set(-.1, 0, -.1); f.g.armR.rotation.set(-.1, 0, .1);
        f.zs.forEach((z, i) => { const k = (t * .55 + i / 3) % 1; z.position.set(.3 + k * .55 + Math.sin(k * 6) * .08, 1.45 + k * .9, 0); const s = .25 + k * .35; z.scale.set(s * .75, s, 1); z.visible = k < .92; });
        const b = .06 + (Math.sin(t * 1.8) * .5 + .5) * .09; f.bubble.scale.setScalar(b);
      }
    },
    carry: {
      make(f) { f.drop = [0, 1].map(() => word(f.root, '!', '#ffd23d', .4)); },
      frame(f, t) {
        const m = f.mob, lift = m ? (m.target?.height ?? 1.6 * (m.scale ?? 1)) * .85 : 1.2;
        f.g.root.position.y += lift + Math.sin(t * 7) * .07;
        f.g.body.rotation.set(-.25, 0, Math.sin(t * 6) * .25);
        f.g.legL.rotation.x = Math.sin(t * 15) * 1.1; f.g.legR.rotation.x = -Math.sin(t * 15) * 1.1;
        f.g.armL.rotation.set(-2.5 + Math.sin(t * 13) * .6, 0, -.5); f.g.armR.rotation.set(-2.5 - Math.sin(t * 13) * .6, 0, .5);
        f.drop.forEach((s, i) => { s.position.set(i ? .55 : -.55, 1.45 + Math.sin(t * 8 + i * 3) * .08, 0); });
      }
    },
    swallow: {
      make(f) {
        f.out = group(f.world);
        f.feet = [0, 1].map(i => { const g = group(f.out); blocks(g, [[0, .18, 0, .18, .34, .2, '#4a3525', 'cloth'], [0, .4, .05, .2, .12, .3, '#2b1d12']]); g.position.x = i ? .2 : -.2; return g; });
        f.shout = word(f.out, 'MMPH!', '#ffffff', .44);
        f.slime = group(f.root);
        blocks(f.slime, [[0, 1.42, 0, .4, .1, .4, '#ff8fa3'], [.26, 1.25, .2, .08, .3, .08, '#ffb3c0'], [-.3, .8, .2, .08, .26, .08, '#ffb3c0'], [0, .04, 0, .7, .08, .6, '#ff8fa3']]);
      },
      frame(f, t) {
        const free = f.item.arg === 1;
        f.slime.visible = free; f.out.visible = !free && f.shown;
        if (free) return;
        f.g.root.visible = false; f.g.shadow.visible = false;
        const m = f.mob, p = f.g.root.position;
        const top = m ? (m.target?.height ?? 1.6 * (m.scale ?? 1)) : .9;
        f.out.position.set(m?.x ?? p.x, (m?.y ?? p.y) + top * .9, m?.z ?? p.z);
        f.feet.forEach((g, i) => { g.rotation.x = Math.sin(t * 14 + i * Math.PI) * .7; g.rotation.z = (i ? -1 : 1) * .3; });
        f.shout.position.set(0, .9 + Math.sin(t * 9) * .06, .2); f.shout.visible = (t * .8) % 1 < .7;
        if (m?.rig) {                             // the monster bulges with a goblin in it (undone next frame by its own animation)
          const s = m.rig.root.scale, k = 1.2 + Math.sin(t * 9) * .07, was = s.clone(); s.set(was.x * k, was.y * (2.2 - k), was.z * k); const now = s.clone();
          f.undo.push(() => { if (s.equals(now)) s.copy(was); });
        }
      }
    },
    balloon: {
      make(f) {
        f.shell = veil(f.root, f.color, .28, .64, .6, .6, 0, .78, 0, new THREE.IcosahedronGeometry(1, 1)); f.own.push(f.shell.geometry);
        f.knot = group(f.root);
        blocks(f.knot, [[0, .14, 0, .14, .12, .14, '#d8202f'], [.02, -.08, 0, .03, .24, .03, '#f4f4ff'], [-.03, -.3, 0, .03, .22, .03, '#f4f4ff'], [.02, -.5, 0, .03, .2, .03, '#f4f4ff']]);
        blocks(f.knot, [[-.36, 1.04, .36, .14, .2, .06, '#ffffff'], [-.44, .86, .34, .08, .1, .06, '#ffffff']], true);
      },
      frame(f, t) {
        const v = f.wob ? Math.sin(t * 40) * .08 : 0, k = .55 + .45 * Math.min(1, f.item.left / 3);
        f.g.root.position.y += 1.2 * Math.min(1, f.age * 3) + Math.sin(t * 2.6) * .14 + v;
        scaleFor(f, f.g.body, 1 + .85 * k, 1 + .25 * k, 1 + 1.25 * k);
        f.shell.scale.set(.66 * k + .1, .6 * k + .1, .6 * k + .1);
        f.g.body.rotation.z = Math.sin(t * 2.1) * .22; f.g.armL.rotation.set(0, 0, -1.6); f.g.armR.rotation.set(0, 0, 1.6); f.g.legL.rotation.x = .3; f.g.legR.rotation.x = -.2;
      }
    },
    frog: {
      make(f) {
        const c = f.color, d = shade(c, .65);
        f.frog = group(f.root);
        blocks(f.frog, [[0, .32, -.02, .72, .38, .62, c, 'scale'], [0, .52, .2, .66, .22, .34, c, 'scale'], [0, .22, .3, .5, .14, .1, '#f4f0b8'], [-.22, .68, .22, .22, .22, .22, c], [.22, .68, .22, .22, .22, .22, c],
          [-.44, .18, -.14, .24, .2, .44, d, 'scale'], [.44, .18, -.14, .24, .2, .44, d, 'scale'], [-.52, .05, .06, .3, .08, .26, d], [.52, .05, .06, .3, .08, .26, d], [-.24, .09, .34, .14, .18, .14, d], [.24, .09, .34, .14, .18, .14, d], [0, .45, .375, .44, .04, .02, '#3a1420']]);
        blocks(f.frog, [[-.22, .7, .34, .15, .15, .03, '#fff6c8'], [.22, .7, .34, .15, .15, .03, '#fff6c8'], [-.21, .7, .36, .07, .08, .02, '#140c12'], [.21, .7, .36, .07, .08, .02, '#140c12']], true);
        f.hat = copyOf(f.g.extra?.hat, () => group(f.frog)); f.hat.position.set(0, .66, -.2); f.hat.scale.setScalar(.66); f.hat.rotation.x = -.3; f.frog.add(f.hat);
      },
      frame(f, t) { hideShape(f); const air = f.moving > .3 ? Math.max(0, Math.sin(t * 11.4)) : 0, croak = Math.max(0, Math.sin(t * 4.8)) * .05; f.g.root.position.y += air * .45; f.frog.scale.set(1.1 + croak, 1.1 - air * .15, 1.1 + air * .2); f.frog.rotation.x = -air * .3; }
    },
    chicken: {
      make(f) {
        const c = '#' + new THREE.Color(f.color).lerp(new THREE.Color('#ffffff'), .55).getHexString(), d = shade(f.color, .9);
        f.hen = group(f.root);
        blocks(f.hen, [[0, .46, -.05, .54, .42, .62, c, 'fur'], [0, .66, -.42, .34, .3, .2, c, 'fur'], [0, .86, -.5, .16, .24, .12, d, 'fur'], [-.3, .48, -.06, .08, .28, .4, d, 'fur'], [.3, .48, -.06, .08, .28, .4, d, 'fur'], [0, 1.08, -.56, .14, .22, .1, d, 'fur', -.5, 0, 0], [-.14, .98, -.54, .1, .2, .08, c, 'fur', -.4, 0, .4], [.14, .98, -.54, .1, .2, .08, c, 'fur', -.4, 0, -.4]]);
        f.neck = group(f.hen, 0, .72, .26);
        blocks(f.neck, [[0, .14, .02, .22, .3, .22, c, 'fur'], [0, .36, .08, .36, .32, .32, c, 'fur'], [0, .58, .08, .1, .14, .26, '#e0303a'], [0, .53, .22, .1, .1, .08, '#e0303a'], [0, .34, .3, .18, .09, .18, '#ffb02e'], [0, .27, .28, .12, .06, .12, '#e08a1e'], [0, .18, .24, .09, .14, .06, '#e0303a']]);
        blocks(f.neck, [[-.19, .42, .14, .03, .09, .09, '#140c12'], [.19, .42, .14, .03, .09, .09, '#140c12'], [-.11, .43, .245, .06, .07, .02, '#140c12'], [.11, .43, .245, .06, .07, .02, '#140c12']], true);
        f.legs = [-.14, .14].map(x => { const g = group(f.hen, x, .26, 0); blocks(g, [[0, -.12, 0, .07, .26, .07, '#ffb02e'], [0, -.24, .07, .18, .05, .2, '#e08a1e']]); return g; });
      },
      frame(f, t) { hideShape(f); const run = f.moving > .3; f.legs.forEach((g, i) => g.rotation.x = run ? Math.sin(t * 18 + i * Math.PI) * .9 : 0); f.neck.position.z = .26 + (run ? Math.sin(t * 18) * .07 : 0); f.neck.rotation.x = !run && (t * .9) % 1 > .7 ? .8 : 0; f.g.root.position.y += run ? Math.abs(Math.sin(t * 18)) * .08 : 0; f.hen.scale.setScalar(1.12); }
    },
    dance: {
      make(f) { f.notes = [['#ff5ef0'], ['#7ef9ff'], ['#fff36b']].map(([c]) => { const g = group(f.root); blocks(g, note(c), true); return g; }); f.floor = group(f.root); blocks(f.floor, [-1, 0, 1].flatMap(x => [-1, 0, 1].map(z => [x * .42, .03, z * .42, .38, .05, .38, ['#ff5ef0', '#7ef9ff', '#fff36b'][(x + z * 2 + 6) % 3]])), true); },
      frame(f, t) {
        const g = f.g, b = Math.sin(t * 9);
        g.root.rotation.y += Math.sin(t * 4.5) * 1.1;
        g.armL.rotation.set(-2.6 - b * .9, 0, -.6); g.armR.rotation.set(-2.6 + b * .9, 0, .6);
        g.body.rotation.set(0, 0, b * .28); g.body.position.y = .6 + Math.abs(b) * .16; g.head.rotation.z = -b * .3;
        g.legL.rotation.x = Math.max(0, b) * -1; g.legR.rotation.x = Math.max(0, -b) * -1;
        orbit(f.notes, t, .8, 1.45, 1.8, .2);
        f.floor.rotation.y = (t * 1.5 | 0) % 2 * Math.PI / 2;
      }
    },
    lure: {
      make(f) {
        f.hearts = spin(f, 3, heart('#ff5ea8'));
        f.eyes = group(f.g.head);
        for (const x of [-.14, .14]) { const g = group(f.eyes, x, .06, .33); blocks(g, heart('#ff2a80'), true); g.scale.setScalar(1.05); }
      },
      frame(f, t) { orbit(f.hearts, t, .55, 1.62, 1.6, .12); f.eyes.children.forEach(g => g.scale.setScalar(1 + Math.sin(t * 7) * .15)); f.g.armL.rotation.set(-1.5, 0, .1); f.g.armR.rotation.set(-1.5, 0, -.1); f.g.head.rotation.z = Math.sin(t * 3) * .15; }
    },
    flat: {
      make(f) { f.puff = spin(f, 4, star('#fff2a8')); },
      frame(f, t) { const s = f.g.root.scale; s.set(s.x * 1.55, s.y * .17, s.z * 1.55); f.g.armL.rotation.set(0, 0, -1.55); f.g.armR.rotation.set(0, 0, 1.55); f.g.head.rotation.set(0, 0, 0); f.root.scale.set(1 / 1.55, 1 / .17, 1 / 1.55); f.undo.push(() => f.root.scale.set(1, 1, 1)); orbit(f.puff, t, .75, .42, 3.2, .05); }
    },
    spring: {
      make(f) {
        f.coils = [-.16, .16].map(x => { const g = group(f.root, x, 0, 0), e = []; for (let i = 0; i < 4; i++) e.push([0, .05 + i * .11, 0, .28, .05, .28, '#d8dce8', 'metal', 0, i * .5, (i % 2 ? .25 : -.25)]); e.push([0, .0, 0, .3, .07, .34, '#e0303a']); blocks(g, e); return g; });
      },
      frame(f, t) {
        const k = Math.abs(Math.sin(t * 6.5)), squash = .45 + k * .75;
        f.g.root.position.y += .42 * squash + k * k * .5;
        f.coils.forEach(g => { g.scale.y = squash; g.position.y = -.42 * squash; });
        f.g.armL.rotation.set(0, 0, -.6 - k * 1.6); f.g.armR.rotation.set(0, 0, .6 + k * 1.6);
      }
    },
    box: {
      make(f) {
        f.box = group(f.root);
        const c = '#c8975a', d = '#a87a42';
        blocks(f.box, [[0, .46, 0, .86, .16, .72, d, 'wood'], [0, .76, 0, .86, .46, .72, c, 'cloth'], [0, 1.26, -.02, .86, .34, .72, c, 'cloth'], [-.36, 1.04, .34, .14, .14, .05, c], [.36, 1.04, .34, .14, .14, .05, c], [0, 1.04, -.34, .86, .14, .05, c], [-.4, 1.04, 0, .06, .14, .72, c], [.4, 1.04, 0, .06, .14, .72, c],
          [-.27, 1.47, .05, .34, .05, .72, d, 'cloth', 0, 0, .2], [.27, 1.47, .05, .34, .05, .72, d, 'cloth', 0, 0, -.2], [0, .76, .365, .14, .46, .01, '#f4e0a0'], [0, 1.26, .345, .14, .34, .01, '#f4e0a0']]);
        blocks(f.box, [[0, 1.04, .26, .62, .13, .02, '#120a12']], true);
        f.peek = group(f.box); blocks(f.peek, [[-.13, 1.04, .33, .12, .09, .02, '#fff6c8'], [.13, 1.04, .33, .12, .09, .02, '#fff6c8'], [-.12, 1.04, .345, .05, .06, .02, '#140c12'], [.12, 1.04, .345, .05, .06, .02, '#140c12']], true);
      },
      frame(f, t) { keepVisible(f, f.g.head); keepVisible(f, f.g.armL); keepVisible(f, f.g.armR); f.g.body.rotation.set(0, 0, 0); f.box.rotation.z = Math.sin(t * (f.moving > .3 ? 11 : 2)) * (f.moving > .3 ? .09 : .02) + (f.wob ? Math.sin(t * 45) * .12 : 0); f.peek.position.x = Math.sin(t * 2.2) * .12; f.g.root.position.y += .02; }
    },
    spooked: {
      make(f) {
        f.hair = group(f.g.head);
        blocks(f.hair, [-2, -1, 0, 1, 2].map(i => [i * .13, .42 - Math.abs(i) * .03, 0, .08, .34, .1, '#2a1b38', 'fur', 0, 0, -i * .28]));
        f.eyes = group(f.g.head);
        blocks(f.eyes, [[-.15, .07, .32, .22, .22, .03, '#ffffff'], [.15, .07, .32, .22, .22, .03, '#ffffff'], [-.14, .07, .34, .06, .06, .02, '#140c12'], [.14, .07, .34, .06, .06, .02, '#140c12'], [0, -.18, .3, .14, .16, .02, '#2a0a14']], true);
        f.drops = spin(f, 3, [[0, 0, 0, .09, .13, .07, '#8fe0ff'], [0, .09, 0, .04, .07, .04, '#dff6ff']]);
        f.bang = word(f.root, '!!', '#ffffff', .5);
      },
      frame(f, t) { keepVisible(f, f.g.extra?.hat); f.drops.forEach((g, i) => { const k = (t * 1.7 + i / 3) % 1; g.position.set((i - 1) * .5, 1.4 - k * .5 + (k < .2 ? k : .2), .1); }); f.bang.position.set(0, 2.05, 0); f.g.root.position.x += Math.sin(t * 40) * .03; f.g.armL.rotation.set(-2.6 + Math.sin(t * 22) * .4, 0, -.4); f.g.armR.rotation.set(-2.6 - Math.sin(t * 22) * .4, 0, .4); }
    },
    ink: {
      make(f) {
        f.blot = group(f.g.head);
        blocks(f.blot, [[-.14, .08, .32, .3, .22, .03, '#0c0818'], [-.02, -.02, .32, .18, .16, .03, '#0c0818'], [.2, -.1, .32, .2, .18, .03, '#0c0818'], [.22, .17, .32, .12, .1, .03, '#0c0818'], [-.2, -.14, .32, .08, .2, .03, '#0c0818'], [0, .27, .05, .5, .06, .4, '#0c0818'], [.31, .03, .05, .03, .3, .3, '#0c0818']]);
        f.drips = spin(f, 4, [[0, 0, 0, .09, .14, .09, '#1a1030']]);
      },
      frame(f, t) { f.drips.forEach((g, i) => { const k = (t * 1.1 + i / 4) % 1; g.position.set([-.24, .2, .02, .3][i], 1.15 - k * k * 1.1, .32); }); }
    },
    fog: {
      make(f) {
        f.soot = [0, 1, 2, 3, 4, 5].map(i => veil(f.root, i % 2 ? '#1c1822' : '#8a8098', .82, .34, .26, .34, 0, 1.2, 0));
        f.smudge = group(f.g.head); blocks(f.smudge, [[0, .1, .31, .56, .2, .02, '#1a1620'], [0, .27, 0, .5, .08, .42, '#1a1620']]);
      },
      frame(f, t) { f.soot.forEach((m, i) => { const a = t * (1 + i % 3 * .3) + i * 1.05; m.position.set(Math.cos(a) * .52, 1.05 + Math.sin(t * 2 + i) * .28 + (i % 3) * .1, Math.sin(a) * .52); m.rotation.set(t + i, t * .7, 0); m.scale.setScalar(.3 + Math.sin(t * 3 + i) * .08); }); }
    },
    upside: {
      make(f) { f.arrows = [0, 1].map(i => { const g = group(f.root); blocks(g, arrow(i ? '#ffd23d' : '#7ef9ff'), true); g.scale.setScalar(1.4); return g; }); },
      frame(f, t) { f.arrows.forEach((g, i) => { const a = t * 4 + i * Math.PI; g.position.set(Math.cos(a) * .38, 1.92 + Math.sin(a) * .34, 0); g.rotation.z = a + Math.PI / 2; }); }
    },
    reverse: {
      make(f) {
        f.swirl = group(f.root);
        const e = []; for (let i = 0; i < 20; i++) { const a = i * .65, r = .07 + i * .019; e.push([Math.cos(a) * r, i * .002, Math.sin(a) * r, .1, .07, .1, i % 2 ? '#d88aff' : '#ffffff']); } blocks(f.swirl, e, true);
        f.a = [0, 1].map(i => { const g = group(f.root); blocks(g, arrow('#d88aff'), true); g.scale.setScalar(1.3); if (i) g.scale.x = -1.3; return g; });
      },
      frame(f, t) { f.swirl.position.set(0, 1.68, 0); f.swirl.rotation.y = -t * 7; f.a.forEach((g, i) => g.position.set((i ? -1 : 1) * (.6 + Math.sin(t * 5) * .1), 1.3 + i * .25, .1)); }
    },
    dizzy: {
      make(f) { f.stars = spin(f, 4, star('#ffd23d')); },
      frame(f, t) { orbit(f.stars, t, .5, 1.6, 4.5, .1); f.stars.forEach(g => g.rotation.z = t * 5); f.g.head.rotation.z = Math.sin(t * 4) * .24; f.g.head.rotation.x = Math.cos(t * 4) * .14; f.g.body.rotation.z = Math.sin(t * 3) * .14; }
    },
    hiccup: {
      make(f) { f.hic = word(f.root, 'HIC!', '#bfe9ff', .5); f.bub = spin(f, 3, [[0, 0, 0, .11, .11, .11, '#dff6ff']]); },
      frame(f, t) {
        const k = (t / .9) % 1;
        f.hic.visible = k < .45; f.hic.position.set(.55, 1.55 + k * .5, 0);
        if (k < .18) { f.g.root.position.y += Math.sin(k / .18 * Math.PI) * .25; f.g.head.rotation.x = -.45; f.g.armL.rotation.z = -1; f.g.armR.rotation.z = 1; }
        f.bub.forEach((g, i) => { const u = (t * .8 + i / 3) % 1; g.position.set(-.35 - u * .25 + Math.sin(u * 9 + i) * .1, 1.15 + u * .8, .2); g.scale.setScalar(.5 + u * .8); });
      }
    },
    sneeze: {
      make(f) {
        f.words = [word(f.root, 'AH...', '#d8ffd0', .42), word(f.root, 'CHOO!', '#ffffff', .6)];
        f.nose = group(f.g.head); blocks(f.nose, [[0, -.07, .37, .19, .16, .1, '#ff6a5a']]);
        f.spray = spin(f, 8, [[0, 0, 0, .08, .08, .08, '#c8f8b0']]);
      },
      frame(f, t) {
        const k = (f.age % 1.2) / 1.2;
        f.words[0].visible = k > .6; f.words[0].position.set(-.5, 1.6 + (k - .6) * .4, 0);
        f.words[1].visible = k < .3 && f.age > 1; f.words[1].position.set(.5, 1.65, .2);
        if (k > .75) { f.g.head.rotation.x = -.35; f.g.body.rotation.x = -.15; }
        if (k < .2 && f.age > 1) { f.g.head.rotation.x = .7; f.g.body.rotation.x = .35; }
        f.spray.forEach((g, i) => { const u = k / .35; g.visible = u < 1 && f.age > 1; g.position.set(Math.sin(i * 2.4) * u * .55, 1.05 - u * u * .5 + Math.cos(i * 1.7) * u * .3, .35 + u * .9); });
      }
    },
    lag: {
      make(f) {
        f.ghosts = [['#39ffef', .5], ['#ff5ef0', .32]].map(([c, a]) => {
          const g = group(f.world);
          veil(g, c, a, .5, .44, .3, 0, .63, 0); veil(g, c, a, .58, .48, .5, 0, 1.12, 0); veil(g, c, a, .16, .4, .2, -.15, .2, 0); veil(g, c, a, .16, .4, .2, .15, .2, 0);
          return g;
        });
        f.trail = []; f.dots = word(f.root, '. . .', '#39ffef', .5);
      },
      frame(f, t) {
        const p = f.g.root.position; f.trail.push([t, p.x, p.y, p.z, f.g.root.rotation.y]); while (f.trail.length > 2 && f.trail[1][0] < t - .7) f.trail.shift();
        f.ghosts.forEach((g, i) => {
          let at = f.trail[0]; for (const s of f.trail) if (s[0] <= t - .18 * (i + 1)) at = s;
          const still_ = Math.hypot(at[1] - p.x, at[3] - p.z) < .25;            // standing: they jitter out to the sides
          g.position.set(at[1] + (still_ ? Math.sin(t * 5 + i * 3) * .26 + (i ? -.14 : .14) : 0), at[2], at[3]); g.rotation.y = at[4]; g.visible = f.shown;
        });
        f.dots.position.set(0, 1.8, 0);
      }
    },
    giggle: {
      make(f) { f.ha = [0, 1, 2].map(i => word(f.root, 'HA', i % 2 ? '#fff36b' : '#ff9ad8', .46)); },
      frame(f, t) {
        const g = f.g, s = Math.sin(t * 24);
        g.body.position.y += Math.abs(s) * .08; g.body.rotation.x = .35 + Math.sin(t * 6) * .15; g.head.rotation.x = -.3 + s * .12; g.armL.rotation.set(-.9, 0, .7); g.armR.rotation.set(-.9, 0, -.7);
        f.ha.forEach((w_, i) => { const k = (t * .9 + i / 3) % 1; w_.position.set([-.65, .65, .15][i], 1.1 + k * .9, 0); w_.visible = k < .8; });
      }
    },
    tether: {
      make(f) {
        const rope = group(f.world); f.rope = [];
        for (let i = 0; i < 18; i++) { const g = group(rope); blocks(g, [[0, 0, 0, .09, .09, .34, i % 2 ? '#e8c27a' : '#a9783a', 'cloth']]); f.rope.push(g); }
        f.loop = group(f.root); blocks(f.loop, [[0, .58, 0, .66, .1, .46, '#e8c27a', 'cloth'], [0, .47, 0, .62, .07, .43, '#a9783a', 'cloth'], [.3, .5, .2, .12, .14, .12, '#a9783a']]);
        f.post = group(f.world); blocks(f.post, [[0, .4, 0, .18, .8, .18, '#8a5a2b', 'wood'], [0, .84, 0, .26, .1, .26, '#6b4320', 'wood']]);
      },
      frame(f, t) {
        const p = f.g.root.position, to = f.other, rope = f.rope[0].parent;
        rope.visible = f.shown; f.post.visible = f.shown && !!to && to === f.postAt;
        if (f.post.visible) f.post.position.set(to.x, heightAt(to.x, to.z), to.z);
        const tx = to ? to.x : p.x - .9, tz = to ? to.z : p.z - .9, ty = to ? (to === f.postAt ? heightAt(tx, tz) + .75 : (to.y ?? heightAt(tx, tz)) + .6) : p.y + .05;
        const len = Math.hypot(tx - p.x, tz - p.z), sag = Math.max(0, 1 - len / 5) * .5, n = f.rope.length;
        const at = k => [p.x + (tx - p.x) * k, p.y + .55 + (ty - p.y - .55) * k - Math.sin(k * Math.PI) * sag + (len > 4.8 ? Math.sin(t * 30 + k * 9) * .03 : 0), p.z + (tz - p.z) * k];
        f.rope.forEach((g, i) => { const a = at(i / n), b = at((i + 1) / n); g.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); g.lookAt(b[0], b[1], b[2]); g.scale.z = Math.max(.2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .3); });
      }
    },
    disarm: {
      make(f) {
        f.sign = group(f.root);
        blocks(f.sign, [[0, 0, -.03, .1, .34, .05, '#d8dce8', 'metal', 0, 0, .6], [.14, -.2, -.03, .22, .07, .06, '#ffd23d', 'plain', 0, 0, .6], [.19, -.27, -.03, .07, .14, .05, '#8a5a2b', 'wood', 0, 0, .6]]);
        blocks(f.sign, [[0, -.05, .02, .66, .1, .04, '#ff2a3d', 'plain', 0, 0, .78], [0, -.05, .02, .66, .1, .04, '#ff2a3d', 'plain', 0, 0, -.78]], true);
        f.loot = group(f.world);
        const held_ = f.fx.lastHand;                       // the weapon the goblin was holding a moment ago
        const c = held_ && held_.id > 0 ? held_.mesh.clone(true) : null;
        if (c) { c.traverse(n => n.userData.borrowed = true); c.position.set(0, 0, -.3); f.loot.add(c); }
        else blocks(f.loot, [[0, 0, .2, .08, .18, .8, '#d8dce8', 'metal'], [0, 0, -.22, .32, .08, .08, '#ffd23d'], [0, 0, -.34, .08, .08, .2, '#8a5a2b', 'wood']]);
        f.glint = group(f.loot); blocks(f.glint, star('#fff2a8'), true);
      },
      frame(f, t) {
        const m = f.mob;
        f.sign.position.set(0, 1.95 + Math.sin(t * 4) * .06, 0);
        f.g.armR.rotation.set(-1.2, 0, .4 + Math.sin(t * 9) * .3);
        f.loot.visible = !!m && f.shown;
        if (m) { f.loot.position.set(m.x, (m.y ?? 0) + (m.target?.height ?? 1.6 * (m.scale ?? 1)) + .45 + Math.sin(t * 6) * .1, m.z); f.loot.rotation.set(-.9, t * 3, 0); f.loot.scale.setScalar(1.35); f.glint.position.set(.1, .2, .4); f.glint.rotation.z = t * 6; }
      }
    },
    hatless: {
      make(f) {
        f.bald = group(f.g.head);
        blocks(f.bald, [[0, .255, 0, .4, .03, .36, '#ffc8a0'], [0, .275, 0, .28, .03, .26, '#ffd8b8'], [-.06, .34, .02, .02, .14, .02, '#2a1b12', 'plain', 0, 0, .4], [.01, .36, -.02, .02, .18, .02, '#2a1b12'], [.08, .33, .02, .02, .13, .02, '#2a1b12', 'plain', 0, 0, -.5]]);
        blocks(f.bald, [[.08, .29, .06, .1, .02, .06, '#ffffff'], [-.14, .13, .31, .2, .04, .03, '#140c12', 'plain', 0, 0, -.4], [.14, .13, .31, .2, .04, .03, '#140c12', 'plain', 0, 0, .4], [0, -.19, .31, .2, .04, .03, '#140c12']], true);
        f.cloud = group(f.root); blocks(f.cloud, [[0, 0, 0, .5, .18, .3, '#6a6478'], [-.2, .1, 0, .26, .18, .26, '#7d778c'], [.14, .12, 0, .3, .2, .26, '#6a6478']]);
        f.rain = spin(f, 4, [[0, 0, 0, .04, .12, .04, '#7ad8ff']]);
        f.loot = group(f.world);
        const c = copyOf(f.g.extra?.hat, () => { const g = group(f.world); blocks(g, [[0, 0, 0, .5, .08, .46, '#d8202f'], [0, .14, 0, .34, .22, .32, '#d8202f'], [0, .3, 0, .1, .1, .1, '#ffffff']]); return g; });
        f.loot.add(c);
      },
      frame(f, t) {
        const m = f.mob;
        keepVisible(f, f.g.extra?.hat);
        f.cloud.position.set(Math.sin(t * 1.3) * .12, 2.05, 0); f.rain.forEach((g, i) => { const k = (t * 1.6 + i / 4) % 1; g.position.set((i - 1.5) * .14, 1.92 - k * .42, 0); });
        f.loot.visible = !!m && f.shown;
        if (m) { f.loot.position.set(m.x, (m.y ?? 0) + (m.target?.height ?? 1.6 * (m.scale ?? 1)) + .1 + Math.abs(Math.sin(t * 5)) * .12, m.z); f.loot.rotation.set(0, t * 2, Math.sin(t * 5) * .25); f.loot.scale.setScalar(1.3); }
      }
    },
    magnet: {
      make(f) {
        f.mag = group(f.root);
        blocks(f.mag, [[0, .17, 0, .46, .13, .13, '#8d8a99', 'metal'], [-.17, .02, 0, .13, .2, .13, '#e0303a'], [.17, .02, 0, .13, .2, .13, '#3a7ae8'], [-.17, -.13, 0, .13, .1, .13, '#e8ecf4', 'metal'], [.17, -.13, 0, .13, .1, .13, '#e8ecf4', 'metal']]);
        f.zap = group(f.world); f.bits = Array.from({ length: 12 }, (_, i) => { const g = group(f.zap); blocks(g, [[0, 0, 0, .11, .11, .11, i % 2 ? '#7ef9ff' : '#ff5a6e']], true); return g; });
      },
      frame(f, t) {
        const p = f.g.root.position, to = f.other;
        f.mag.position.set(0, 1.95 + Math.sin(t * 5) * .07, 0); f.mag.rotation.y = Math.sin(t * 3) * .5;
        f.zap.visible = f.shown;
        f.bits.forEach((g, i) => {
          const k = (i / f.bits.length + t * .9) % 1, jitter = Math.sin(i * 7 + (t * 12 | 0) * 2) * .2;
          if (to) g.position.set(p.x + (to.x - p.x) * k + jitter, p.y + .8 + jitter * .6, p.z + (to.z - p.z) * k - jitter);
          else { const a = i / f.bits.length * TAU + t * 2; g.position.set(p.x + Math.cos(a) * (.6 + jitter * .5), p.y + .7 + jitter, p.z + Math.sin(a) * (.6 + jitter * .5)); }
        });
      }
    },
    shrink: {
      make(f) { f.sq = word(f.root, 'eep!', '#ffffff', .7); f.marks = spin(f, 4, [[0, 0, 0, .06, .24, .06, '#ffffff']]); },
      frame(f, t) {
        f.g.root.scale.multiplyScalar(.48);
        f.sq.visible = (t * .8) % 1 < .45; f.sq.position.set(.8, 1.9, 0);
        f.marks.forEach((g, i) => { const a = i / 4 * TAU + .78, r = .9 + Math.sin(t * 6) * .12; g.position.set(Math.cos(a) * r, .7 + Math.sin(a) * r, 0); g.rotation.z = a - Math.PI / 2; });
      }
    },
    bighead: {
      make() {},
      frame(f, t) { const k = 2.3 * Math.min(1, f.age * 5); scaleFor(f, f.g.head, Math.max(1, k), Math.max(1, k * .95), Math.max(1, k)); f.g.head.position.y = .52 + .26 * Math.min(1, f.age * 5); f.undo.push(() => { f.g.head.position.y = .52; }); f.g.head.rotation.z = Math.sin(t * 3.2) * .2; f.g.head.rotation.x += Math.sin(t * 2.1) * .1; f.g.body.rotation.z = -Math.sin(t * 3.2) * .08; }
    },
    heavy: {
      make(f) {
        f.boots = [f.g.legL, f.g.legR].map((leg, i) => { const g = group(leg, 0, -.4, 0), x = i ? .05 : -.05; blocks(g, [[x, .12, .04, .34, .26, .4, '#767c90', 'metal'], [x, .0, .08, .38, .09, .5, '#3a3d4a', 'metal'], [x, .26, .02, .36, .06, .38, '#c8ccd8', 'metal']]); return g; });
        f.anvil = group(f.g.body, 0, .34, -.4); blocks(f.anvil, [[0, .14, 0, 1.0, .28, .44, '#5c6274', 'metal'], [.66, .19, 0, .36, .14, .3, '#5c6274', 'metal'], [0, -.08, 0, .44, .2, .32, '#454957', 'metal'], [0, -.24, 0, .72, .16, .42, '#5c6274', 'metal'], [-.02, .295, 0, .9, .04, .38, '#dde2ee', 'metal'], [-.36, -.02, .26, .1, .5, .05, '#8a5a2b', 'cloth'], [.36, -.02, .26, .1, .5, .05, '#8a5a2b', 'cloth']]);
        f.kg = word(f.root, '10T', '#ffd23d', .42);
      },
      frame(f) { f.g.body.rotation.x += .42; f.g.head.rotation.x -= .25; f.g.body.position.y -= .06; f.kg.position.set(-.55, 1.6, 0); }
    },
    feather: {
      make(f) { f.fe = spin(f, 6, [[0, 0, 0, .09, .03, .3, '#ffffff'], [0, .012, .02, .025, .02, .34, '#9fd4ff'], [0, 0, .17, .05, .02, .08, '#dff0ff']]); f.puff = group(f.root); blocks(f.puff, [[0, .05, 0, .5, .08, .5, '#ffffff'], [.3, .03, .2, .18, .06, .18, '#e8f4ff'], [-.3, .03, -.15, .22, .06, .2, '#e8f4ff']], true); },
      frame(f, t) {
        const lift = .22 + Math.sin(t * 2.4) * .08 + (f.moving > .3 ? Math.abs(Math.sin(t * 5)) * .4 : 0);
        f.g.root.position.y += lift; f.puff.position.y = -lift; f.g.armL.rotation.z -= .7 + Math.sin(t * 9) * .3; f.g.armR.rotation.z += .7 + Math.sin(t * 9) * .3;
        f.fe.forEach((g, i) => { const k = (t * .45 + i / 6) % 1, a = i * 2.4 + t; g.position.set(Math.cos(a) * .65, 1.8 - k * 1.7 - lift, Math.sin(a) * .65); g.rotation.set(Math.sin(t * 4 + i) * .5, a, Math.cos(t * 3 + i) * .6); });
      }
    },
    butter: {
      make(f) {
        f.pool = group(f.root); blocks(f.pool, [[0, .03, 0, 1.1, .05, .8, '#ffd84a'], [.46, .025, .3, .4, .04, .34, '#ffd84a'], [-.5, .025, -.24, .36, .04, .4, '#ffd84a']], true);
        f.pat = group(f.g.head); blocks(f.pat, [[0, .34, 0, .34, .14, .24, '#ffe878'], [.08, .42, 0, .14, .05, .14, '#fff6b8'], [-.18, .24, .22, .08, .2, .06, '#ffe878'], [.26, .18, .2, .06, .26, .05, '#ffe878']]);
        f.glints = spin(f, 4, star('#ffffff'));
      },
      frame(f, t) { keepVisible(f, f.g.extra?.hat); f.glints.forEach((g, i) => { const k = (t * 1.2 + i / 4) % 1; g.position.set([-.34, .34, -.2, .24][i], [.95, .55, .14, 1.3][i], .34); g.scale.setScalar(Math.sin(k * Math.PI) * .9); }); if (f.moving > .3) f.g.body.rotation.z += Math.sin(t * 9) * .22; }
    },
    burn: {
      make(f) {
        f.fire = [[-.48, .26, -.1], [.48, .26, -.1], [-.26, .36, -.34], [.26, .36, -.34], [0, .5, -.36], [-.42, .02, .28], [.42, .02, .28]].map(([x, y, z]) => { const g = group(f.root, x, y, z); blocks(g, [[0, .13, 0, .24, .28, .22, '#ff6a1f'], [0, .37, 0, .15, .26, .15, '#ff3d1f'], [0, .1, 0, .13, .2, .26, '#ffd23d'], [0, .56, 0, .08, .16, .08, '#ffb02e']], true); return g; });
        f.ow = word(f.root, 'HOT!', '#ffb02e', .46);
      },
      frame(f, t) {
        f.fire.forEach((g, i) => { g.scale.set(1, 1 + Math.sin(t * 17 + i * 2) * .38, 1); g.rotation.z = Math.sin(t * 13 + i) * .14; });
        f.ow.visible = (t * 1.2) % 1 < .5; f.ow.position.set(.6, 1.65, 0);
        if (f.moving <= .3) f.g.root.position.y += Math.abs(Math.sin(t * 12)) * .18;
        f.g.armL.rotation.set(.9, 0, -.5); f.g.armR.rotation.set(.9, 0, .5);
        if (Math.random() < f.dt * 8) emit(f.g.root.position.x, f.g.root.position.y + 1, f.g.root.position.z, ['#ffb02e', '#6a6478'], { n: 1, speed: .4, up: 1.6, g: -1.5, life: .6, size: .1 });
      }
    },
    mark: {
      make(f) {
        f.target = group(f.root);
        const e = [];
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; e.push([Math.cos(a) * .32, Math.sin(a) * .32, 0, .18, .08, .05, i % 2 ? '#ff2a3d' : '#ffffff', 'plain', 0, 0, a + Math.PI / 2]); }
        e.push([0, 0, 0, .14, .14, .07, '#ff2a3d']); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; e.push([Math.cos(a) * .42, Math.sin(a) * .42, 0, .2, .06, .04, '#ff2a3d', 'plain', 0, 0, a]); }
        blocks(f.target, e, true);
        f.floor = group(f.root); const d = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; d.push([Math.cos(a) * .72, .04, Math.sin(a) * .72, .34, .05, .1, '#ff2a3d', 'plain', 0, -a, 0]); } blocks(f.floor, d, true);
      },
      frame(f, t) { f.target.position.set(0, 2.05 + Math.sin(t * 4) * .07, 0); f.target.rotation.z = t * 1.5; f.target.scale.setScalar(1 + Math.sin(t * 6) * .08); f.floor.rotation.y = -t * 2; }
    }
  };

  const goblins = new Set();
  function drop(f) {
    for (const o of [f.root, f.world, ...f.attached]) {
      o.traverse(n => { if (n.userData.borrowed) return; if (n.userData.own) n.material.dispose(); else if (n.isMesh) n.geometry.dispose(); });
      o.removeFromParent();
    }
    for (const o of f.own) o.dispose();
  }
  function fxFor(g) {
    let rec = g.statusFx;
    if (!rec) {
      rec = g.statusFx = { g, on: new Map(), undo: [], last: null, moving: 0, lastHand: null };
      goblins.add(rec);
      (g.cleanup ??= []).push(() => strip(rec, true));
    }
    return rec;
  }
  function undoAll(rec) { for (let i = rec.undo.length - 1; i >= 0; i--) rec.undo[i](); rec.undo.length = 0; }
  function strip(rec, gone) {
    undoAll(rec);
    for (const f of rec.on.values()) drop(f);
    rec.on.clear();
    if (gone) { goblins.delete(rec); rec.g.statusFx = null; }
  }
  function makeLook(rec, key) {
    const g = rec.g, f = { g, fx: rec, root: group(g.root), world: group(scene), attached: [], own: [], undo: rec.undo, color: tintOf(g), age: 0, born: 0 };
    // pieces hung on the head, body or legs are found again here so they can be taken off
    const spots = [g.head, g.body, g.legL, g.legR], before = spots.map(s => new Set(s.children));
    LOOKS[key].make(f);
    spots.forEach((s, i) => { for (const c of s.children) if (!before[i].has(c)) f.attached.push(c); });
    return f;
  }
  function dress(goblin, list, dt = 1 / 60, time = clock) {
    if (!goblin) return;
    list = Array.isArray(list) ? list : [];
    const rec = fxFor(goblin);
    undoAll(rec);
    const hand = goblin.extra?.hand, id = goblin.extra?.held;
    if (!list.some(e => e.key === 'disarm') && hand?.children[0] && id > 0) rec.lastHand = { id, mesh: hand.children[0] };
    const p = goblin.root.position;
    if (rec.last && dt > 0) rec.moving = Math.hypot(p.x - rec.last[0], p.z - rec.last[1]) / dt;
    rec.last = [p.x, p.z];
    for (const [key, f] of rec.on) if (!list.some(e => e.key === key)) { drop(f); rec.on.delete(key); }
    const local = Math.hypot(p.x - me.x, p.z - me.z) < .06, shown = goblin.root.visible;
    for (const item of list) {
      const L = LOOKS[item.key]; if (!L) continue;
      let f = rec.on.get(item.key);
      if (!f) { f = makeLook(rec, item.key); rec.on.set(item.key, f); }
      const h = local ? slots[BY[item.key].slot] : null;
      f.age += dt; f.item = item; f.time = time; f.dt = dt; f.shown = shown; f.moving = rec.moving;
      f.wob = h && h.key === item.key ? h.wob > 0 : false;
      f.mob = item.src ? mobOf(item.src) : null;
      f.other = null; f.postAt = null;
      if (item.key === 'tether' || item.key === 'magnet') {
        const hash = item.arg ? item.arg.toString(36).padStart(3, '0') : null;
        if (hash) f.other = party().find(q => peerHash(q.peer) === hash && Math.hypot(q.x - p.x, q.z - p.z) > .1) ?? null;
        if (!f.other && h?.x !== undefined && item.key === 'tether') f.other = f.postAt = { x: h.x, z: h.z };
        if (!f.other) f.other = f.mob;
      }
      for (const o of f.attached) o.visible = shown;
      L.frame(f, time);
    }
    for (const f of rec.on.values()) f.world.visible = shown;
  }

  /* ---------- the screen: one small canvas under the buttons, a chip per status and a first-time tip ---------- */
  const DOM = typeof document !== 'undefined';
  let ui = null, tipT = 0;
  function screenUi() {
    if (ui || !DOM) return ui;
    const parent = env.parent ?? document.body;
    const canvas = document.createElement('canvas'); canvas.id = 'statusScreen';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;image-rendering:pixelated;display:none';
    const chips = document.createElement('div'); chips.id = 'statusChips';
    chips.style.cssText = 'position:fixed;left:calc(var(--sl,0px) + 10px);top:46%;pointer-events:none;z-index:2;display:grid;gap:4px';
    const tip = document.createElement('div'); tip.id = 'statusTip';
    tip.style.cssText = 'position:fixed;left:50%;top:19%;transform:translateX(-50%);width:max-content;max-width:min(78vw,440px);text-align:center;pointer-events:none;z-index:4;display:none;'
      + 'font:calc(15px*var(--u,1)) var(--display,system-ui);color:#fff6e0;background:rgba(22,16,36,.9);border:3px solid #0a0712;border-radius:12px;padding:6px 12px';
    parent.append(canvas, chips, tip);
    return (ui = { canvas, c: canvas.getContext('2d'), chips, tip, rows: new Map() });
  }
  function showTip(d) {
    const u = screenUi(); if (!u) return;
    u.tip.style.top = typeof innerHeight === 'number' && innerHeight > innerWidth ? '28%' : '19%';      // below the speech box when upright
    u.tip.textContent = d.tip; u.tip.style.boxShadow = `0 0 0 2px ${COLOR[d.family]} inset`; u.tip.style.display = 'block'; tipT = 3.6;
  }
  function hideScreen() {
    if (!ui) return;
    ui.canvas.style.display = 'none'; ui.tip.style.display = 'none'; tipT = 0;
    for (const r of ui.rows.values()) r.el.remove(); ui.rows.clear();
  }
  function screen(dt) {
    const u = screenUi(); if (!u) return;
    if (tipT > 0 && (tipT -= dt) <= 0) u.tip.style.display = 'none';
    const list = SLOTS.map(s => slots[s]).filter(Boolean);
    for (const [slot, r] of u.rows) if (!list.some(h => h.d.slot === slot && h.key === r.key)) { r.el.remove(); u.rows.delete(slot); }
    for (const h of list) {
      let r = u.rows.get(h.d.slot);
      if (!r) {
        const el = document.createElement('div'), name = document.createElement('b'), hint = document.createElement('span'), bar = document.createElement('i');
        el.style.cssText = `font:calc(13px*var(--u,1)) var(--display,system-ui);color:#fff6e0;background:rgba(22,16,36,.86);border:2px solid ${COLOR[h.d.family]};border-radius:8px;padding:2px 8px 5px;position:relative;overflow:hidden;white-space:nowrap`;
        name.textContent = h.d.name; hint.textContent = h.free ? '' : '  ' + h.d.hint; name.style.color = COLOR[h.d.family]; name.style.fontWeight = '400';
        bar.style.cssText = `position:absolute;left:0;bottom:0;height:3px;background:${COLOR[h.d.family]}`;
        el.append(name, hint, bar); u.chips.append(el);
        u.rows.set(h.d.slot, (r = { el, bar, key: h.key }));
      }
      r.bar.style.width = clamp(h.left / h.dur, 0, 1) * 100 + '%';
    }
    if (!list.length) { u.canvas.style.display = 'none'; return; }
    const vw = u.canvas.clientWidth || innerWidth, vh = u.canvas.clientHeight || innerHeight, k = 200 / Math.max(1, Math.min(vw, vh));
    const W = Math.max(1, Math.round(vw * k)), H = Math.max(1, Math.round(vh * k));
    u.canvas.style.display = 'block';
    if (u.canvas.width !== W || u.canvas.height !== H) { u.canvas.width = W; u.canvas.height = H; }
    paint(u.c, W, H, list);
  }
  function paint(c, W, H, list) {
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H);
    const at = env.screenPos?.() ?? [.5, .54], cx = clamp(at[0], .3, .7) * W, cy = clamp(at[1], .35, .65) * H;
    let wide = false;
    for (const h of list) {
      c.save(); c.globalAlpha = Math.min(1, (clock - h.born) / .25, h.left / .2 + .2);
      SCREEN[h.key](c, W, H, clock - h.born, h, cx, cy);
      c.restore(); if (h.key === 'fog' && h.wide) wide = true;
    }
    // the fairness rule: most of the middle stays readable, and a clear circle round your own goblin
    const punch = (x, y, rx, ry, inner, alpha) => {
      c.save(); c.globalCompositeOperation = 'destination-out'; c.translate(x, y); c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(inner, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
    };
    punch(W / 2, H / 2, W * .43, H * .43, .9, .58);
    const r = Math.min(W, H) * (wide ? .36 : .23);
    punch(cx, cy, r, r, .68, 1);
  }
  const dot = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const poly = (c, color, ...p) => { c.fillStyle = color; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const line = (c, color, width, ...p) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const say = (c, text, x, y, size, color) => { c.font = `bold ${size}px ui-monospace, Menlo, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#140c22'; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); };
  const frameGrad = (c, W, H, color, from = .55) => { c.save(); c.translate(W / 2, H / 2); c.scale(W / 2, H / 2); const g = c.createRadialGradient(0, 0, from, 0, 0, 1.3); g.addColorStop(0, color.replace('A', '0')); g.addColorStop(.55, color.replace('A', '.55')); g.addColorStop(1, color.replace('A', '.95')); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  const around = (W, H, i, n, inset) => {          // the i-th of n points walking round the screen's edge
    const p = (i + .5) / n * 2 * (W + H), m = inset;
    if (p < W) return [p, m, 0]; if (p < W + H) return [W - m, p - W, 1]; if (p < 2 * W + H) return [2 * W + H - p, H - m, 2]; return [m, 2 * (W + H) - p, 3];
  };
  const hash = i => (Math.sin(i * 127.1) * 43758.5453) % 1 + 1;
  const rnd = i => hash(i) % 1;
  const sparkle = (c, x, y, r, color) => { c.fillStyle = color; c.fillRect(x - r, y - 1.5, r * 2, 3); c.fillRect(x - 1.5, y - r, 3, r * 2); };
  const heartAt = (c, x, y, r, color) => { dot(c, x - r * .45, y - r * .2, r * .55, color); dot(c, x + r * .45, y - r * .2, r * .55, color); poly(c, color, x - r * .97, y, x + r * .97, y, x, y + r); };
  const curved = (c, x, y, r, a0, a1, color) => { c.strokeStyle = color; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); const ex = x + Math.cos(a1) * r, ey = y + Math.sin(a1) * r, t = a1 + Math.PI / 2; poly(c, color, ex + Math.cos(t) * 11, ey + Math.sin(t) * 11, ex + Math.cos(a1) * 10, ey + Math.sin(a1) * 10, ex - Math.cos(a1) * 10, ey - Math.sin(a1) * 10); };
  const SCREEN = {
    goo(c, W, H, t) {
      for (let i = 0; i < 16; i++) { const x = (i + rnd(i)) / 16 * W, r = 10 + rnd(i + 3) * 18, rise = Math.min(1, t * 3); dot(c, x, H + 6 - rise * r * .5, r, i % 3 ? '#4fbf3add' : '#66d94add'); dot(c, x - r * .3, H - r * .75 * rise, r * .16, '#eaffd8'); }
      for (const [x, y] of [[0, H * .8], [W, H * .72], [0, H * .6], [W, H * .9]]) dot(c, x, y, 20 + Math.sin(t * 3 + y) * 3, '#4fbf3acc');
    },
    ice(c, W, H) {
      frameGrad(c, W, H, 'rgba(170,225,255,A)');
      for (let i = 0; i < 44; i++) { const [x, y, side] = around(W, H, i, 44, 0), l = 12 + rnd(i) * 26, s = 6 + rnd(i + 9) * 7, dx = [0, -1, 0, 1][side], dy = [1, 0, -1, 0][side]; poly(c, i % 2 ? '#dff6ffee' : '#a9dcffee', x - dy * s, y - dx * s, x + dx * l, y + dy * l, x + dy * s, y + dx * s); }
    },
    stone(c, W, H) {
      frameGrad(c, W, H, 'rgba(120,118,132,A)', .5);
      for (let i = 0; i < 14; i++) { const [x, y] = around(W, H, i, 14, 0), ix = x + (W / 2 - x) * .2, iy = y + (H / 2 - y) * .2; line(c, '#2a2834', 2.5, x, y, (x + ix) / 2 + rnd(i) * 18 - 9, (y + iy) / 2 + rnd(i + 5) * 18 - 9, ix, iy); line(c, '#2a2834', 1.5, (x + ix) / 2, (y + iy) / 2, (x + ix) / 2 + rnd(i + 2) * 26 - 13, (y + iy) / 2 + rnd(i + 7) * 26 - 13); }
    },
    wrap(c, W, H, t, h) {
      const s = h.wob > 0 ? Math.sin(clock * 50) * 3 : 0;
      for (const [x0, y0, x1, y1] of [[-10, H * .26, W * .34, -10], [-10, H * .5, W * .18, -10], [W * .66, -10, W + 10, H * .3], [W * .84, -10, W + 10, H * .52], [-10, H * .64, W * .42, H + 10], [-10, H * .9, W * .2, H + 10], [W * .6, H + 10, W + 10, H * .62], [W * .8, H + 10, W + 10, H * .86], [-10, H * .93, W + 10, H * .99]]) {
        line(c, '#d9c494', 17, x0 + s, y0, x1 + s, y1); line(c, '#efe0bc', 11, x0 + s, y0 - 2, x1 + s, y1 - 2); line(c, '#a9925e', 2, x0 + s, y0 + 7, x1 + s, y1 + 7);
      }
    },
    sleep(c, W, H, t) {
      const k = Math.min(1, t * 2) * (.17 + Math.sin(t * 1.8) * .025);
      c.fillStyle = '#0c0a2aee'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H * k * .5); c.quadraticCurveTo(W / 2, H * k * 1.9, 0, H * k * .5); c.fill();
      c.beginPath(); c.moveTo(0, H); c.lineTo(W, H); c.lineTo(W, H * (1 - k * .5)); c.quadraticCurveTo(W / 2, H * (1 - k * 1.9), 0, H * (1 - k * .5)); c.fill();
      frameGrad(c, W, H, 'rgba(20,24,80,A)', .65);
      for (let i = 0; i < 4; i++) { const u = (t * .3 + i / 4) % 1; say(c, 'Z', W * (.78 + u * .14), H * (.55 - u * .45), 10 + u * 18, '#cfe4ff'); }
    },
    carry(c, W, H, t, h) {
      if (h.free) return;
      const sw = Math.sin(t * 6) * 4;
      for (const s of [0, 1]) { c.save(); c.translate(s ? W : 0, H * .6 + sw); if (s) c.scale(-1, 1); for (let i = 0; i < 4; i++) { c.fillStyle = '#7a4ab8ee'; c.fillRect(-4, -46 + i * 24, 30 - Math.abs(i - 1.5) * 4, 17); c.fillStyle = '#f4f0d8'; c.fillRect(25 - Math.abs(i - 1.5) * 4, -43 + i * 24, 9, 9); } c.restore(); }
      for (let i = 0; i < 12; i++) { const x = rnd(i) * W, y = ((rnd(i + 4) + t * 1.4) % 1) * H; line(c, '#ffffffaa', 2, x, y, x, y + 22); }
    },
    swallow(c, W, H, t, h) {
      if (h.free) { frameGrad(c, W, H, 'rgba(200,50,90,A)', .7); }
      else {
        c.fillStyle = '#7a1634ee'; c.fillRect(0, 0, W, H);
        c.save(); c.globalCompositeOperation = 'destination-out'; c.translate(W / 2, H / 2); c.scale(W * (.41 + Math.sin(t * 3) * .012), H * (.41 - Math.sin(t * 3) * .012)); dot(c, 0, 0, 1, '#000'); c.restore();
        c.save(); c.translate(W / 2, H / 2); c.scale(W / H, 1);
        for (let i = 0; i < 4; i++) { c.strokeStyle = ['#ff7a9a', '#c83a62', '#ff9ab0', '#a82a50'][i]; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, H * (.43 + i * .09) + Math.sin(t * 3 + i) * 3, 0, TAU); c.stroke(); }
        c.restore();
      }
      for (let i = 0; i < 10; i++) { const x = (i + .5) / 10 * W, u = (rnd(i) + t * .5) % 1, l = 10 + rnd(i + 1) * 18; line(c, '#ffb3c0', 5, x, 0, x, l); dot(c, x, l + u * 24, 3.5, '#ffd0d8'); }
      for (let i = 0; i < 7; i++) poly(c, '#fff6e0', W * i / 7 + 4, H, W * (i + .5) / 7, H - 18, W * (i + 1) / 7 - 4, H);
    },
    balloon(c, W, H, t) {
      for (let i = 0; i < 9; i++) { const x = (i + .5) / 9 * W, y = H - 4 + Math.sin(t * 2 + i) * 4; dot(c, x, y, 18, '#ffffffdd'); dot(c, x + 16, y + 6, 14, '#e8f4ffdd'); }
      for (let i = 0; i < 6; i++) { const s = i % 2, x = s ? W - 14 - rnd(i) * 30 : 14 + rnd(i) * 30, y = H - ((t * .25 + rnd(i + 2)) % 1) * H * 1.1; c.strokeStyle = '#ffffffcc'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6 + rnd(i + 3) * 7, 0, TAU); c.stroke(); dot(c, x - 3, y - 3, 2, '#ffffff'); }
    },
    frog(c, W, H, t) {
      for (const [x, y, r] of [[0, 0, 46], [W, 0, 38], [0, H, 56], [W, H, 50]]) { dot(c, x, y, r, '#3f9e30e0'); line(c, '#2c7a22', 3, x, y, x + (W / 2 - x) * r / W * 1.4, y + (H / 2 - y) * r / H * 1.4); }
      for (let i = 0; i < 6; i++) { const x = (i < 3 ? 20 : W - 20) + Math.sin(i * 9) * 8, y = H * (.25 + (i % 3) * .22) - (((t * 2 + i * .3) % 1) < .5 ? Math.sin(((t * 2 + i * .3) % 1) * TAU) * 6 : 0); dot(c, x, y, 3, '#2a1a10'); dot(c, x - 4, y - 3, 3, '#ffffffaa'); dot(c, x + 4, y - 3, 3, '#ffffffaa'); }
      say(c, 'RIBBIT', W * (.2 + ((t * .5 | 0) % 2) * .6), H * .16, 15, '#c8ffa8');
    },
    chicken(c, W, H, t) {
      for (let i = 0; i < 18; i++) { const u = (t * .3 + rnd(i)) % 1, side = i % 2, x = (side ? W - rnd(i + 1) * W * .2 : rnd(i + 1) * W * .2) + Math.sin(t * 4 + i) * 6, y = u * (H + 20) - 10; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 3 + i)); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, 0, 4, 11, 0, 0, TAU); c.fill(); line(c, '#c8b8a0', 1.5, 0, -10, 0, 14); c.restore(); }
      say(c, 'BAWK!', W * (.18 + ((t * 1.1 | 0) % 2) * .64), H * .18, 16, '#ffd23d');
    },
    dance(c, W, H, t) {
      const cols = ['255,94,240', '126,249,255', '255,243,107', '141,255,122'];
      for (let i = 0; i < 4; i++) { const x = (i % 2) * W + Math.sin(t * 2 + i) * W * .08, y = (i >> 1) * H + Math.cos(t * 2 + i) * H * .08, col = cols[(i + (t * 2 | 0)) % 4]; const g = c.createRadialGradient(x, y, 0, x, y, H * .55); g.addColorStop(0, `rgba(${col},.85)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - H * .6, y - H * .6, H * 1.2, H * 1.2); }
      for (let i = 0; i < 8; i++) { const [x, y] = around(W, H, i, 8, 20), b = Math.sin(t * 6 + i) * 6; dot(c, x, y + b, 5, '#ffffff'); c.fillStyle = '#ffffff'; c.fillRect(x + 3, y + b - 17, 3, 17); c.fillRect(x + 3, y + b - 17, 10, 4); }
    },
    lure(c, W, H, t) {
      frameGrad(c, W, H, 'rgba(255,120,190,A)', .6);
      for (let i = 0; i < 16; i++) { const [x, y] = around(W, H, i, 16, 16 + rnd(i) * 20); heartAt(c, x, y + Math.sin(t * 3 + i) * 5, 6 + rnd(i + 3) * 7 + Math.sin(t * 5 + i) * 1.5, i % 2 ? '#ff5ea8' : '#ff9ad0'); }
      for (let i = 0; i < 8; i++) { const u = (t * .4 + i / 8) % 1; sparkle(c, rnd(i) * W, (1 - u) * H, 5, '#ffffff'); }
    },
    flat(c, W, H, t) {
      const k = H * (.2 * Math.min(1, t * 6)) + Math.max(0, .3 - t) * Math.sin(t * 40) * 20;
      c.fillStyle = '#f4e8c8f0'; c.fillRect(0, 0, W, k); c.fillRect(0, H - k, W, k);
      c.fillStyle = '#c84a4a'; c.fillRect(0, k - 4, W, 2); c.fillRect(0, H - k + 2, W, 2);
      for (let y = 8; y < k - 8; y += 9) { c.fillStyle = '#9ac0e8'; c.fillRect(0, y, W, 1); c.fillRect(0, H - y, W, 1); }
      say(c, 'SQUASH', W / 2, k / 2 + 2, 15, '#ff6a5a');
    },
    spring(c, W, H, t) {
      const b = Math.abs(Math.sin(t * 6.5));
      for (const x of [18, W - 18]) { let px = x - 12, py = H; for (let i = 1; i <= 10; i++) { const nx = x + (i % 2 ? 12 : -12), ny = H - i * (6 + b * 9); line(c, i % 2 ? '#e8ecf4' : '#a8aec0', 5, px, py, nx, ny); px = nx; py = ny; } poly(c, '#ff5ef0', x - 14, py - 4, x + 14, py - 4, x, py - 22); }
      say(c, 'BOING', W / 2, H * .12 - b * 8, 17, '#ff9ad8');
    },
    box(c, W, H, t, h) {
      const s = h.wob > 0 ? Math.sin(clock * 50) * 4 : Math.sin(t * 5) * 1.5, top = H * .25, bot = H * .73;
      c.fillStyle = '#6a4a24f0'; c.fillRect(0, 0, W, top + s); c.fillRect(0, bot + s, W, H);
      for (let x = 0; x < W; x += 26) { c.fillStyle = '#54381a'; c.fillRect(x + s, 0, 3, top + s); c.fillRect(x + 13 + s, bot + s, 3, H); }
      c.fillStyle = '#c8975a'; c.fillRect(0, top + s - 6, W, 6); c.fillRect(0, bot + s, W, 6);
      c.fillStyle = '#f4e0a0'; c.fillRect(W * .12, s, 22, top - 8); c.fillRect(W * .8, bot + 8 + s, 22, H);
    },
    spooked(c, W, H, t) {
      frameGrad(c, W, H, 'rgba(30,20,90,A)', .5);
      for (let i = 0; i < 26; i++) { const [x, y] = around(W, H, i, 26, 0), k = .22 + rnd(i + (t * 8 | 0)) * .08; line(c, '#ffffffcc', 2, x, y, x + (W / 2 - x) * k, y + (H / 2 - y) * k); }
      say(c, '!!', W * .12 + Math.sin(t * 30) * 3, H * .25, 26, '#ffffff'); say(c, '!!', W * .88 - Math.sin(t * 30) * 3, H * .25, 26, '#ffffff');
    },
    ink(c, W, H, t, h) {
      const spots = [[.19, .3, .2], [.8, .62, .23], [.67, .18, .16]];
      for (let k = 0; k < h.blots; k++) {
        const [fx, fy, fr] = spots[k], x = fx * W, y = fy * H, r = fr * Math.min(W, H) * Math.min(1, t * 8);
        dot(c, x, y, r, '#0c0818f8');
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + k, d = r * (.9 + rnd(i + k * 9) * .6); dot(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.12 + rnd(i + k) * .2), '#0c0818f8'); }
        const drip = Math.min(1, t / 3) * r * 1.3; c.fillStyle = '#0c0818f8'; c.fillRect(x - r * .3, y, r * .18, r * .8 + drip); c.fillRect(x + r * .25, y, r * .12, r * .7 + drip * .6);
        dot(c, x - r * .35, y - r * .4, r * .12, '#8a7ab8');
      }
    },
    fog(c, W, H, t, h, cx, cy) {
      const r = Math.min(W, H) * (h.wide ? .58 : .44);
      const g = c.createRadialGradient(cx, cy, r * .5, cx, cy, r * 1.5); g.addColorStop(0, 'rgba(22,18,30,0)'); g.addColorStop(.5, 'rgba(22,18,30,.82)'); g.addColorStop(1, 'rgba(12,10,18,.97)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 22; i++) { const [x, y] = around(W, H, i, 22, 10 + rnd(i) * 30); dot(c, x + Math.sin(t * .8 + i) * 10, y + Math.cos(t * .7 + i) * 8, 12 + rnd(i + 2) * 16, 'rgba(70,60,82,.6)'); }
    },
    upside(c, W, H, t) {
      for (const [x, y] of [[W * .12, H * .5], [W * .88, H * .5]]) { curved(c, x, y, 20, t * 3, t * 3 + 2.4, '#7ef9ff'); curved(c, x, y, 20, t * 3 + Math.PI, t * 3 + Math.PI + 2.4, '#ffd23d'); }
      say(c, 'FLIPPED!', W / 2, H * .1, 15, '#ffd23d');
      c.fillStyle = '#7ef9ff66'; c.fillRect(0, 0, W, 6); c.fillRect(0, H - 6, W, 6);
    },
    reverse(c, W, H, t) {
      const s = Math.sin(t * 5) * 8;
      for (const y of [H * .1, H * .9]) { poly(c, '#d88aff', W * .5 - 62 - s, y, W * .5 - 40 - s, y - 13, W * .5 - 40 - s, y + 13); c.fillStyle = '#d88aff'; c.fillRect(W * .5 - 40 - s, y - 5, 34, 10); poly(c, '#ffffff', W * .5 + 62 + s, y, W * .5 + 40 + s, y - 13, W * .5 + 40 + s, y + 13); c.fillStyle = '#ffffff'; c.fillRect(W * .5 + 6 + s, y - 5, 34, 10); }
      for (const x of [0, W - 10]) { c.fillStyle = '#b06bff99'; c.fillRect(x, 0, 10, H); }
    },
    dizzy(c, W, H, t) {
      for (let i = 0; i < 9; i++) { const a = t * 2.2 + i / 9 * TAU, x = W / 2 + Math.cos(a) * W * .44, y = H / 2 + Math.sin(a) * H * .42; sparkle(c, x, y, 9, '#ffd23d'); sparkle(c, x, y, 4, '#ffffff'); }
      for (const [x, y] of [[0, 0], [W, H]]) { c.strokeStyle = '#fff2a8aa'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .25 + t * 3, r = i * 1.1; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); }
    },
    hiccup(c, W, H, t) {
      const n = t / .9 | 0, u = (t / .9) % 1;
      for (let k = 0; k < 2; k++) { const m = n - k; if (m >= 0) say(c, 'HIC!', W * (rnd(m * 3) < .5 ? .14 : .86), H * (.2 + rnd(m * 3 + 1) * .55) - (u + k) * 10, 22 - k * 6, '#bfe9ff'); }
      for (let i = 0; i < 8; i++) { const v = (t * .5 + i / 8) % 1; c.strokeStyle = '#dff6ffcc'; c.lineWidth = 2; c.beginPath(); c.arc((i + .5) / 8 * W + Math.sin(v * 9 + i) * 5, H - v * H * .3, 3 + rnd(i) * 5, 0, TAU); c.stroke(); }
    },
    sneeze(c, W, H, t) {
      const k = (t % 1.2) / 1.2, burst = t > 1 && k < .4;
      if (burst) { for (let i = 0; i < 40; i++) { const a = i * 2.4, d = .38 + rnd(i) * .2 + k * .3; dot(c, W / 2 + Math.cos(a) * W * d, H / 2 + Math.sin(a) * H * d, 2 + rnd(i + 1) * 4, '#c8f8b0'); } say(c, 'AH-CHOO!', W / 2, H * .13, 22, '#ffffff'); }
      else if (k > .55) say(c, k > .8 ? 'Ah... AH...' : 'Ah...', W / 2, H * .13, 14 + (k - .55) * 18, '#d8ffd0');
      for (const x of [0, W]) dot(c, x, H, 34, '#9fe08a88');
    },
    lag(c, W, H, t) {
      for (let i = 0; i < 12; i++) { const y = (rnd(i + (t * 2.5 | 0) * 13) * H) | 0, w_ = W * (.15 + rnd(i + 2) * .2), side = i % 2; c.fillStyle = side ? '#39ffefaa' : '#ff5ef0aa'; c.fillRect(side ? W - w_ : 0, y, w_, 2 + (i % 3) * 2); }
      const x = W * .5, y = H * .1; dot(c, x, y, 13, '#140c22'); dot(c, x, y, 10, '#f4f4ff'); line(c, '#140c22', 2, x, y, x + Math.cos(-t * 2) * 8, y + Math.sin(-t * 2) * 8); line(c, '#140c22', 2, x, y, x, y - 6);
      say(c, '...', x + 28, y, 16, '#39ffef');
    },
    giggle(c, W, H, t) {
      frameGrad(c, W, H, 'rgba(255,170,220,A)', .75);
      for (let i = 0; i < 10; i++) { const [x, y] = around(W, H, i, 10, 24); say(c, i % 3 ? 'ha' : 'HA', x + Math.sin(t * 9 + i) * 3, y + Math.sin(t * 7 + i * 2) * 6, i % 3 ? 14 : 19, i % 2 ? '#fff36b' : '#ff9ad8'); }
    },
    tether(c, W, H, t, h) {
      const to = anchorOf(h), taut = to && dist(to) > 4.2;
      for (const y of [H - 12, 12]) for (let x = 0; x < W; x += 9) { const s = taut ? Math.sin(t * 20 + x) * 1.5 : Math.sin(x * .05) * 5; line(c, (x / 9 | 0) % 2 ? '#e8c27a' : '#a9783a', 7, x, y + s - 3, x + 9, y + s + 3); }
      for (const x of [14, W - 14]) { c.strokeStyle = '#e8c27a'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, H - 14, 9, 13, 0, 0, TAU); c.stroke(); }
      if (taut) say(c, 'TIGHT! ROLL', W / 2, H * .14, 16, '#ffd23d');
      if (to) { const yaw = env.yaw?.() ?? 0, dx = to.x - me.x, dz = to.z - me.z, a = Math.atan2(dx * Math.sin(yaw) + dz * Math.cos(yaw), dx * Math.cos(yaw) - dz * Math.sin(yaw)), x = W / 2 + Math.cos(a) * W * .4, y = H / 2 + Math.sin(a) * H * .4; poly(c, '#ffd23d', x + Math.cos(a) * 12, y + Math.sin(a) * 12, x + Math.cos(a + 2.4) * 10, y + Math.sin(a + 2.4) * 10, x + Math.cos(a - 2.4) * 10, y + Math.sin(a - 2.4) * 10); }
    },
    disarm(c, W, H) {
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { c.fillStyle = '#ffb02edd'; c.fillRect(x, y, 34 * sx, 7 * sy); c.fillRect(x, y, 7 * sx, 34 * sy); }
      const x = W / 2, y = H * .88; line(c, '#140c22', 9, x - 16, y + 12, x + 14, y - 16); line(c, '#e8ecf4', 5, x - 16, y + 12, x + 14, y - 16); line(c, '#ffd23d', 5, x - 14, y, x - 4, y + 12);
      line(c, '#ff2a3d', 5, x - 24, y - 18, x + 24, y + 18); line(c, '#ff2a3d', 5, x + 24, y - 18, x - 24, y + 18);
    },
    hatless(c, W, H, t) {
      for (let i = 0; i < 9; i++) dot(c, W * (.14 + i * .09), 6 + Math.sin(i * 2.2) * 6 + Math.sin(t + i) * 2, 17 + rnd(i) * 9, i % 2 ? '#6a6478ee' : '#7d778cee');
      for (let i = 0; i < 16; i++) { const u = (t * 1.1 + rnd(i)) % 1, x = W * (.14 + rnd(i + 5) * .72); line(c, '#7ad8ffcc', 2, x, 24 + u * H * .22, x - 2, 33 + u * H * .22); }
    },
    magnet(c, W, H, t) {
      for (const [x, col, dir] of [[0, '224,48,58', 1], [W, '58,122,232', -1]]) {
        for (let i = 0; i < 4; i++) { const r = 14 + ((i * 16 + t * 26) % 64); c.strokeStyle = `rgba(${col},${1 - r / 90})`; c.lineWidth = 6; c.beginPath(); c.arc(x, H / 2, r, dir > 0 ? -1.2 : Math.PI - 1.2, dir > 0 ? 1.2 : Math.PI + 1.2); c.stroke(); }
        let px = x, py = H * .2; for (let i = 1; i < 6; i++) { const nx = x + dir * i * 9, ny = H * .2 + Math.sin(i * 5 + (t * 7 | 0) * 3) * 9; line(c, '#fff36b', 2, px, py, nx, ny); px = nx; py = ny; }
      }
    },
    shrink(c, W, H, t) {
      for (let i = 0; i < 26; i++) { const x = i / 25 * W, edge = Math.abs(i / 25 - .5) * 2, tall = H * (.1 + edge * edge * .42) * (.7 + rnd(i) * .5) * Math.min(1, t * 3), sway = Math.sin(t * 2 + i) * 5; poly(c, i % 2 ? '#2e7a34e8' : '#215c2ae8', x - 9, H, x + sway, H - tall, x + 9, H); }
      frameGrad(c, W, H, 'rgba(30,20,40,A)', .7);
    },
    bighead(c, W, H, t) {
      const col = env.skinColor?.() ?? '#4fd45a', sway = Math.sin(t * 3.2) * 10;
      c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H * .06); c.quadraticCurveTo(W / 2 + sway * 3, H * .38, 0, H * .06); c.fill();
      for (const s of [-1, 1]) { const x = W / 2 + s * W * .14 + sway, y = H * .1; dot(c, x, y, 9, '#fff6c8'); dot(c, x + sway * .3, y + 2, 4, '#1a0f0f'); }
      for (const x of [0, W]) { c.fillStyle = col; c.beginPath(); c.ellipse(x, H * .24 + sway * (x ? 1 : -1), 16, 34, 0, 0, TAU); c.fill(); }
    },
    heavy(c, W, H, t, h) {
      const s = h.wob > 0 ? Math.sin(clock * 50) * 3 : 0;
      for (const x of [34, W - 34]) {
        for (let y = 0; y < H - 60; y += 15) { c.strokeStyle = '#8a90a4'; c.lineWidth = 4; c.beginPath(); c.ellipse(x + s, y, (y / 15) % 2 ? 3 : 7, 10, 0, 0, TAU); c.stroke(); }
        poly(c, '#4a4e5c', x - 30 + s, H, x - 18 + s, H - 46, x + 18 + s, H - 46, x + 30 + s, H); c.strokeStyle = '#4a4e5c'; c.lineWidth = 7; c.beginPath(); c.arc(x + s, H - 50, 10, 0, TAU); c.stroke(); say(c, '10T', x + s, H - 20, 14, '#e8ecf4');
      }
      for (let i = 0; i < 6 - h.count; i++) { c.fillStyle = '#ffd23d'; c.fillRect(W / 2 - 33 + i * 11, H * .9, 8, 8); }
    },
    feather(c, W, H, t) {
      for (let i = 0; i < 16; i++) { const u = (t * .22 + rnd(i)) % 1, x = (i + .5) / 16 * W + Math.sin(t * 2 + i) * 14, y = u * (H + 30) - 15; c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2.5 + i) * .9 + 1); c.fillStyle = i % 2 ? '#ffffffee' : '#cfe8ffee'; c.beginPath(); c.ellipse(0, 0, 3.5, 10, 0, 0, TAU); c.fill(); line(c, '#7ab0e8', 1, 0, -9, 0, 14); c.restore(); }
    },
    butter(c, W, H, t) {
      for (let i = 0; i < 13; i++) { const x = (i + .5) / 13 * W; dot(c, x, H + 4, 14 + rnd(i) * 12 + Math.sin(t * 2 + i) * 2, '#ffd84ae0'); }
      for (let i = 0; i < 5; i++) { const x = ((t * .2 + i / 5) % 1) * W; line(c, '#fff6b8cc', 4, x, H - 2, x + 22, H - 16); }
      for (const x of [6, W - 6]) { c.fillStyle = '#ffe878cc'; c.fillRect(x - 6, 0, 12, H * (.3 + Math.sin(t + x) * .04)); dot(c, x, H * (.3 + Math.sin(t + x) * .04), 8, '#ffe878'); }
      sparkle(c, W * .14, H * .82, 7, '#ffffff'); sparkle(c, W * .84, H * .86, 5, '#ffffff');
    },
    burn(c, W, H, t) {
      for (const [n, col, tall] of [[13, '#ff3d1fdd', .24], [17, '#ff8c32ee', .17], [21, '#ffd23d', .09]]) for (let i = 0; i <= n; i++) { const x = i / n * W, h_ = H * tall * (.6 + .4 * Math.sin(t * 9 + i * 2.3 + n)); poly(c, col, x - W / n * .75, H, x + Math.sin(t * 7 + i) * 5, H - h_, x + W / n * .75, H); }
      frameGrad(c, W, H, 'rgba(255,90,20,A)', .8);
    },
    mark(c, W, H, t, h, cx, cy) {
      const r = Math.min(W, H) * (.29 + Math.sin(t * 6) * .012);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + t * .7; c.strokeStyle = '#ff2a3d'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r, a, a + .9); c.stroke(); line(c, '#ff2a3d', 4, cx + Math.cos(a + .45) * (r - 7), cy + Math.sin(a + .45) * (r - 7), cx + Math.cos(a + .45) * (r + 13), cy + Math.sin(a + .45) * (r + 13)); }
      for (const [x, y, sx, sy] of [[5, 5, 1, 1], [W - 5, 5, -1, 1], [5, H - 5, 1, -1], [W - 5, H - 5, -1, -1]]) { c.fillStyle = '#ff2a3d'; c.fillRect(x, y, 30 * sx, 5 * sy); c.fillRect(x, y, 5 * sx, 30 * sy); }
    }
  };

  function dispose() {
    for (const rec of [...goblins]) strip(rec, true);
    for (const t of texts.values()) { t.mat.map.dispose(); t.mat.dispose(); }
    texts.clear(); unit.dispose();
    if (ui) { ui.canvas.remove(); ui.chips.remove(); ui.tip.remove(); ui = null; }
    for (const s of SLOTS) slots[s] = null;
  }
  return { bind(world) { w = world ?? {}; }, apply, clear, has, current, reset, update, wish, speed, grip, knock, press, canAttack, armed, damageIn, damageOut, targetable, camera, screen, pack, read, dress, dispose };
}
