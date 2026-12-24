// Arena brawl with the whole arsenal: chest odds, goblin-on-goblin damage and crowd control.
// The dungeon numbers were made for monsters. Here whoever hosts the room prices every catalog hit (the referee),
// and the goblin it lands on has the last word: shield, roll, the damage cap and what it is still immune to.

export const PVP = {
  scale: [.6, .52, .46, .4, .26, .19, .5],       // share of the dungeon number, by rarity C U R E L M (fangs)
  hit: [22, 24, 27, 30, 34, 36, 36],             // the most one catalog hit can take
  topHit: 40,                                    // the most one capped blow takes after giant bonuses: nobody is downed in one
  windows: [[1000, 42], [4000, 85]],             // [ms, damage] one goblin can take: a full one lasts 4 s at the very least
  ultTotal: 60,                                  // one ultimate, one victim
  knock: 12, knockGap: 350,                      // a shove right after a shove is mostly shrugged off
  stun: .9, root: 1, slow: 1.5, immune: 3,       // held goblins get `immune` seconds free afterwards
  dot: 3, dotTicks: 3, dotEvery: 600,
  heal: [2000, 10],                              // weapons that heal: at most this much per window
  secs: [16, 16, 15, 14, 12, 12, 12],            // how long a catalog weapon lasts before it breaks
  // chest odds in percent: common, uncommon, rare, epic, legendary, mythic, Dragonfang
  odds: {
    plain: [60, 30, 9, 1, 0, 0, 0],
    good: [0, 34, 42, 21, 3, 0, 0],
    centre: [0, 0, 0, 58, 31, 9, 2],             // the 60-second chest in the middle
    spare: [0, 0, 50, 50, 0, 0, 0]               // its second weapon
  }
};
const SEND_MS = 1200, ROWS = 14;
// status codes (arsenal.js FOE_STATUS)
const DOT = [1, 2, 3], SLOW = [4, 9, 10, 11], HOLD = [5, 6, 8, 16, 17], ROOT = 7, SHRINK = 11, MARK = 12, WEAKEN = 13, LAUNCH = 14;
const HELD_NAME = { 5: 'FROZEN!', 6: 'STUNNED!', 8: 'ASLEEP!', 16: 'STOPPED!', 17: 'HELD!' };

export const usesFor = w => Math.max(6, Math.min(30, Math.round(PVP.secs[w.rarity ?? 0] / Math.max(.4, w.interval || .6))));
export const price = (rank, raw) => raw > 0 ? Math.max(2, Math.min(PVP.hit[rank], Math.round(raw * PVP.scale[rank]))) : 0;

// every weapon there is goes in the chests: all ids but the spoon and the two beast claws
export function createOdds(WEAPONS, rng = Math.random) {
  const pools = [[], [], [], [], [], [], []], recent = [];
  for (const id of Object.keys(WEAPONS).map(Number)) if (id && id !== 38 && id !== 39) pools[WEAPONS[id].rarity ?? 0].push(id);
  function draw(table) {
    const row = PVP.odds[table];
    let x = rng() * 100, rank = 0;
    while (rank < row.length - 1 && x >= row[rank]) x -= row[rank++];
    const fresh = pools[rank].filter(id => !recent.includes(id)), pool = fresh.length ? fresh : pools[rank];
    const id = pool[rng() * pool.length | 0];
    recent.push(id); if (recent.length > 16) recent.shift();
    return id;
  }
  function chest(type) {
    const any = a => a[rng() * a.length | 0];
    if (type === 2) return [draw('centre'), draw('spare'), 44, 42, 43, 43, 43, 40];
    if (type === 1) return [draw('good'), any([40, 41, 42, 44, 45]), 43, 43];
    return [draw('plain'), any([40, 41, 43, 43, 45])];
  }
  return { draw, chest, pools };
}

// how much of `want` still fits under the caps; `log` is that goblin's recent [time, damage]
export function room(log, want, now) {
  while (log.length && now - log[0][0] > PVP.windows[PVP.windows.length - 1][0]) log.shift();
  let n = Math.min(want, PVP.topHit);
  for (const [ms, max] of PVP.windows) n = Math.min(n, max - log.reduce((a, [t, d]) => a + (now - t < ms ? d : 0), 0));
  n = Math.max(0, Math.round(n));
  if (n) log.push([now, n]);
  return n;
}

const bits = st => st.reduce((m, c) => c > 0 && c < 20 ? m | 1 << c : m, 0);
const codes = mask => Array.from({ length: 20 }, (_, c) => c).filter(c => mask >> c & 1);

export function createVersus(V) {
  const { me, remotes, FLAG, WEAPONS, now = () => performance.now() } = V;
  const claims = [], verdicts = [], seen = new Set();
  const marked = new Map(), weak = new Map(), ults = new Map(), judged = new Map();
  const mine = { log: [], knockAt: -1e9, healed: [], dot: null };
  const bots = new Map();                                  // peer -> the same bookkeeping for a practice bot
  let lure = null;
  // new to the arena: the catalog weapons and the Dragonfang (30). The original weapons hit, shove and cost as they always did.
  const tamed = wid => wid === 30 || !!(WEAPONS[wid]?.act || WEAPONS[wid]?.custom);
  const botOf = peer => { let b = bots.get(peer); if (!b) bots.set(peer, b = { log: [], knockAt: -1e9, dot: null }); return b; };

  /* ---------- what the weapon engine sees ---------- */
  const view = (peer, x, y, z, face, hp, color, flags, ref) => ({ ref, id: peer, x, y, z, r: .4, face, hp: hp * 3.5, max: 350,
    boss: false, elite: false, type: 'goblin', color: V.colors[color], stunned: !!(flags & FLAG.frozen), st: flags & FLAG.frozen ? 1 << 5 : 0, hidden: !!(flags & FLAG.ghost) });
  // every goblin but the one attacking
  function foes(owner) {
    const list = [];
    if (!V.live()) return list;
    for (const o of remotes.values()) {
      if (!o.visible || o.peer === owner || o.state.flags & (FLAG.dead | FLAG.dodge) || o.bot?.dead > 0) continue;
      list.push(view(o.peer, o.x, o.y, o.z, o.face, o.state.hp, o.state.color, o.state.flags, o));
    }
    if (owner !== null && me.dead <= 0) list.push(view(V.myPeer(), me.x, me.y, me.z, me.face, me.hp, me.color, 0, null));      // for their pictures only
    return list;
  }

  /* ---------- the referee (the host's device) ---------- */
  function judge(attacker, victim, wid, raw, mask) {
    const t = now(), rank = WEAPONS[wid].rarity ?? 0, key = attacker + '>' + victim;
    const rate = (judged.get(key) ?? []).filter(v => t - v < 1000);
    if (rate.length >= 10) return null;
    rate.push(t); judged.set(key, rate);
    let dmg = price(rank, raw);
    if (dmg && marked.get(victim) > t) dmg = Math.round(dmg * 1.2);
    if (dmg && weak.get(attacker) > t) dmg = Math.round(dmg * .8);
    dmg = Math.min(dmg, PVP.hit[rank]);
    if (mask & 1) {                                        // bit 0: from an ultimate
      let u = ults.get(key);
      if (!u || t - u.at > 10000) ults.set(key, u = { at: t, n: 0 });
      dmg = Math.max(0, Math.min(dmg, PVP.ultTotal - u.n)); u.n += dmg;
    }
    if (mask >> MARK & 1) marked.set(victim, t + 2000);
    if (mask >> WEAKEN & 1) weak.set(victim, t + 2000);
    return dmg;
  }

  /* ---------- a catalog weapon of mine connected ---------- */
  function hit(foe, { dmg, knock, dx, dz, st, def, ult }) {
    const o = foe.ref, wid = V.idOf(def.key);
    if (!o || !wid || !V.live()) return;
    const raw = Math.max(0, Math.min(999, Math.round(dmg))), mask = bits(st ?? []) | (ult ? 1 : 0), k = Math.max(-PVP.knock, Math.min(PVP.knock, Math.round(knock)));
    o.flashT = .1; o.hurtX = dx; o.hurtZ = dz;
    if (o.bot) {
      const d = judge(V.myPeer(), o.peer, wid, raw, mask);
      if (d !== null) V.botHurt(o, wid, d, k, dx, dz, { st: codes(mask) });
    } else {
      claims.push({ born: now(), to: o.peer, row: [V.nextId(), wid, raw, k, Math.round(dx * 100), Math.round(dz * 100), mask] });
      if (claims.length > ROWS) claims.shift();
      V.hitSound();
      if (V.amHost()) rule(V.myPeer(), o.peer, claims[claims.length - 1].row);
      V.send();
    }
    V.landed(ult ? 0 : price(WEAPONS[wid].rarity ?? 0, raw));      // an ultimate does not refill itself
  }
  // host: one claim becomes one verdict
  function rule(attacker, victim, [id, wid, raw, k, dx, dz, mask]) {
    const tag = 'r' + attacker + id;
    if (seen.has(tag)) return;
    remember(tag);
    const d = judge(attacker, victim, wid, raw, mask);
    if (d === null) return;
    if (victim === V.myPeer()) return land(attacker, id, wid, d, k, dx, dz, mask);
    verdicts.push({ born: now(), to: victim, from: attacker, row: [id, wid, d, k, dx, dz, mask] });
    if (verdicts.length > ROWS * 2) verdicts.shift();
    V.send();
  }
  function remember(tag) { seen.add(tag); if (seen.size > 600) seen.delete(seen.values().next().value); }
  // a verdict against my own goblin
  function land(from, id, wid, dmg, k, dx, dz, mask) {
    const tag = 'v' + from + id;
    if (seen.has(tag)) return;
    remember(tag);
    const len = Math.hypot(dx, dz) || 1;
    V.hurt(from, id, { damage: dmg, knock: k, st: codes(mask), quiet: true }, wid, dx / len, dz / len);
  }

  const okRow = r => Array.isArray(r) && r.length === 7 && typeof r[0] === 'string' && r[0].length <= 12 && Number.isInteger(r[1]) && !!WEAPONS[r[1]]
    && Number.isInteger(r[2]) && r[2] >= 0 && r[2] <= 999 && Math.abs(r[3]) <= PVP.knock && Math.abs(r[4]) <= 100 && Math.abs(r[5]) <= 100 && Number.isInteger(r[6]) && r[6] >= 0 && r[6] < 1 << 20;
  const table = v => v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).slice(0, 6) : [];
  // another player's packet, same round as mine
  function read(o, p) {
    if (V.amHost()) for (const [victim, rows] of table(p.bh)) {
      if (victim.length > 40 || victim === o.peer || !Array.isArray(rows)) continue;
      for (const r of rows.slice(0, ROWS)) if (okRow(r)) rule(o.peer, victim, r);
    }
    if (o.peer !== V.hostPeer()) return;
    for (const [victim, by] of table(p.bv)) {
      if (victim !== V.myPeer()) continue;
      for (const [from, rows] of table(by)) if (from.length <= 40 && Array.isArray(rows)) for (const r of rows.slice(0, ROWS * 2)) if (okRow(r)) land(from, ...r);
    }
  }
  // what goes in my packet; null takes the key away
  function pack() {
    const t = now();
    for (const list of [claims, verdicts]) while (list.length && t - list[0].born > SEND_MS) list.shift();
    let bh = null, bv = null;
    if (!V.amHost()) for (const c of claims) ((bh ??= {})[c.to] ??= []).push(c.row);
    else for (const c of verdicts) (((bv ??= {})[c.to] ??= {})[c.from] ??= []).push(c.row);
    return { bh, bv };
  }

  /* ---------- crowd control on a goblin that was hit ---------- */
  // t has: immune (seconds); returns what this blow does to it
  function effects(st, immune) {
    const out = { held: 0, name: '', root: 0, slow: 0, dot: false, shrink: 0, launch: false, immune: 0 };
    for (const c of st) {
      if (DOT.includes(c)) out.dot = true;
      if (SLOW.includes(c)) out.slow = PVP.slow;
      if (c === SHRINK) out.shrink = 2;
      if (immune > 0 || out.immune) continue;
      if (HOLD.includes(c)) { out.held = PVP.stun; out.name = HELD_NAME[c]; out.immune = PVP.stun + PVP.immune; }
      else if (c === ROOT) { out.root = PVP.root; out.immune = PVP.root + PVP.immune; }
      else if (c === LAUNCH) { out.launch = true; out.immune = 1 + PVP.immune; }
    }
    return out;
  }
  const dotFor = (by, wid) => ({ by, wid, left: PVP.dotTicks, at: now() + PVP.dotEvery });
  function afflict(st, from, wid) {
    const e = effects(st, me.immune);
    if (e.held) { me.frozen = e.held; V.floatText(me.x, me.y + 2, me.z, e.name, '#cdefff'); }
    if (e.root) { me.rooted = e.root; V.floatText(me.x, me.y + 2, me.z, 'ROOTED!', '#7dff8a'); }
    if (e.launch) { me.vy = 5.5; me.y += .02; }
    if (e.immune) me.immune = e.immune;
    if (e.slow) me.slowT = e.slow;
    if (e.shrink) me.shrunk = Math.max(me.shrunk, e.shrink);
    if (e.dot) mine.dot = dotFor(from, wid);
  }
  function afflictBot(o, st, wid) {
    const b = o.bot, e = effects(st, b.immune);
    if (e.held) { b.stun = e.held; V.floatText(o.x, o.y + 2, o.z, e.name, '#cdefff'); }
    if (e.root) { b.rooted = e.root; V.floatText(o.x, o.y + 2, o.z, 'ROOTED!', '#7dff8a'); }
    if (e.immune) b.immune = e.immune;
    if (e.slow) b.slow = e.slow;
    if (e.dot) botOf(o.peer).dot = dotFor(V.myPeer(), wid);
  }
  // the cap and the shove damping, for me (hurt) and for a bot (botHurt)
  const cap = (dmg, peer) => room(peer ? botOf(peer).log : mine.log, dmg, now());
  function shove(knock, peer) {
    const who = peer ? botOf(peer) : mine, t = now(), k = t - who.knockAt < PVP.knockGap ? knock * .25 : knock;
    if (Math.abs(knock) >= 3) who.knockAt = t;
    return k;
  }

  function heal(n) {
    const t = now(), [ms, max] = PVP.heal;
    while (mine.healed.length && t - mine.healed[0][0] > ms) mine.healed.shift();
    const got = Math.max(0, Math.min(n, max - mine.healed.reduce((a, [, d]) => a + d, 0)));
    if (got) mine.healed.push([t, got]);
    return got;
  }

  // burns and bleeds tick here; holds run out
  function update(dt) {
    me.rooted = Math.max(0, (me.rooted ?? 0) - dt); me.slowT = Math.max(0, (me.slowT ?? 0) - dt);
    const t = now(), d = mine.dot;
    if (d && t >= d.at) {
      d.at = t + PVP.dotEvery;
      if (me.dead <= 0 && me.shieldT <= 0 && V.live()) V.bleed(cap(PVP.dot), d.by, d.wid);
      if (--d.left <= 0 && mine.dot === d) mine.dot = null;
    }
    for (const o of remotes.values()) {
      if (!o.bot) continue;
      const b = o.bot, k = botOf(o.peer);
      for (const f of ['immune', 'rooted', 'slow']) b[f] = Math.max(0, (b[f] ?? 0) - dt);
      if (k.dot && t >= k.dot.at) {
        const q = k.dot; q.at = t + PVP.dotEvery;
        if (b.dead <= 0) V.botHurt(o, q.wid, PVP.dot, 0, 0, 1);
        if (--q.left <= 0 && k.dot === q) k.dot = null;
      }
    }
  }
  const clearMe = () => { mine.dot = null; mine.log.length = 0; me.rooted = me.slowT = 0; };
  const clearBot = peer => bots.delete(peer);
  function reset() {
    clearMe(); bots.clear(); claims.length = verdicts.length = 0; marked.clear(); weak.clear(); ults.clear(); judged.clear(); lure = null; mine.healed.length = 0;
  }

  return {
    tamed, foes, hit, read, pack, judge, effects, afflict, afflictBot, cap, shove, heal, update, reset, clearMe, clearBot,
    pace: () => me.rooted > 0 ? 0 : me.slowT > 0 ? .65 : 1,
    // a decoy draws the practice bots off
    decoy(x, z, secs) { lure = { x, z, until: now() + Math.min(8, secs) * 1000 }; },
    lure: () => lure && now() < lure.until ? lure : null
  };
}
