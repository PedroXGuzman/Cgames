// Weapon economy: who drops, how rare, no repeats. No THREE. Rules in CONTRACT3_LOOT.md section 2.
// The host rolls; keys (never numeric ids) are what gets saved.

// crawl only: damage is replaced by pve (brawl numbers unchanged)
export const CLASSIC = {
  1:{rar:1,pve:20}, 2:{rar:1,pve:18}, 3:{rar:2,pve:30}, 4:{rar:0,pve:15}, 5:{rar:2,pve:28}, 6:{rar:2,pve:9},
  7:{rar:0,pve:6}, 8:{rar:1,pve:18}, 9:{rar:2,pve:30}, 10:{rar:2,pve:20}, 11:{rar:2,pve:22}, 12:{rar:3,pve:27},
  13:{rar:4,pve:100}, 14:{rar:3,pve:48}, 15:{rar:3,pve:6}, 16:{rar:4,pve:130}, 17:{rar:4,pve:92}, 18:{rar:1,pve:14},
  19:{rar:1,pve:18}, 20:{rar:2,pve:38}, 21:{rar:3,pve:70}, 22:{rar:2,pve:10}, 23:{rar:4,pve:140}, 24:{rar:2,pve:9},
  25:{rar:4,pve:96}, 27:{rar:3,pve:48}, 28:{rar:4,pve:90}, 31:{rar:4}, 32:{rar:3,pve:48}, 33:{rar:4,pve:105},
  34:{rar:2,pve:27}, 35:{rar:3,pve:22}, 36:{rar:3,pve:56}, 37:{rar:2,pve:28} };

export const DROP = { trash: .07, elite: .5, chest: .7, champion: 1, boss: 1, vault: 1, event: 1 };   // chance the source gives a weapon
const CLASS = { trash: 'trash', elite: 'rich', chest: 'rich', champion: 'prize', boss: 'prize', vault: 'prize', event: 'prize' };
// percent [common, uncommon, rare, epic] by floor band: floor 1, 2, 3-4, 5-6, 7+
export const TABLE = {
  trash: [[80, 19, 1, 0], [70, 26, 4, 0], [58, 32, 9, 1], [46, 36, 15, 3], [36, 38, 20, 6]],
  rich:  [[55, 38, 7, 0], [45, 40, 14, 1], [30, 44, 22, 4], [20, 40, 31, 9], [12, 34, 38, 16]],
  prize: [[20, 50, 28, 2], [10, 48, 36, 6], [5, 40, 42, 13], [0, 30, 47, 23], [0, 20, 48, 32]]
};
export const band = f => f <= 1 ? 0 : f === 2 ? 1 : f <= 4 ? 2 : f <= 6 ? 3 : 4;
// chance that floor n (the index; 8 and later use the last) hides one legendary (4) / mythic (5) ticket
export const TICKET = { 4: [0, .002, .006, .025, .035, .040, .055, .060, .060], 5: [0, 0, 0, .008, .012, .015, .020, .022, .025] };
export const CAP = { 4: 2, 5: 1 };            // most per run (forever mode: per 9 floors; saga: per whole saga)
// saga maps are short visits: [legendary, mythic] chance per map played, by act I..V
export const SAGA = [null, [.004, 0], [.010, .003], [.016, .006], [.025, .010], [.025, .010]];
export const RECENT = 60;                     // a key dropped this recently is left out of a refilled bag

const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function createRolls(defs, { rng = Math.random, saved = {} } = {}) {
  const byRank = [0, 1, 2, 3, 4, 5].map(r => defs.filter(d => d.rar === r && !d.noDrop).map(d => d.key));
  const rankOf = new Map(defs.map(d => [d.key, d.rar]));
  const bags = byRank.map((all, r) => (saved.bags?.[r] ?? []).filter(k => rankOf.get(k) === r));
  const recent = (saved.recent ?? []).filter(k => rankOf.has(k)).slice(-RECENT);
  const run = { seed: 1, tickets: [], got: { 4: 0, 5: 0 }, rolled: new Set() };
  const any = list => list[rng() * list.length | 0];

  function draw(rank, { creature, scene, held = [] } = {}) {
    const free = k => !held.includes(k);
    if (!bags[rank].some(free)) {
      bags[rank] = byRank[rank].filter(k => !recent.includes(k));
      if (!bags[rank].some(free)) bags[rank] = byRank[rank].slice();
    }
    const bag = bags[rank].filter(free), pool = bag.length ? bag : byRank[rank];
    const trophy = creature && pool.find(k => k === 't_' + creature.replace(':', '_'));
    let key = trophy && rng() < .5 ? trophy : null;
    if (!key) { const local = scene ? pool.filter(k => k.startsWith('t_' + scene + '_')) : []; key = local.length && rng() < .35 ? any(local) : any(pool); }
    bags[rank] = bags[rank].filter(k => k !== key);
    recent.push(key); if (recent.length > RECENT) recent.shift();
    return key;
  }
  function startRun(seed = rng() * 1e7 | 0) { run.seed = seed; run.tickets = []; run.got = { 4: 0, 5: 0 }; run.rolled.clear(); }
  function startFloor(floor, odds) {                  // odds: a SAGA row; floor is then the visit count
    if (!odds && floor > 9 && floor % 9 === 1 && !run.rolled.has(floor)) run.got = { 4: 0, 5: 0 };       // forever mode
    if (run.rolled.has(floor)) return;                                // reloading a floor never re-rolls
    run.rolled.add(floor);
    const R = mulberry(Math.imul(run.seed, 977) + floor * 7919 | 0);  // same answer on whoever hosts
    for (const rank of [5, 4]) {
      const p = odds ? odds[rank - 4] : TICKET[rank][Math.min(8, floor)], hit = R() < p, after = 1 + (R() * 6 | 0);
      const pending = run.tickets.filter(t => t.rank === rank).length;
      if (hit && run.got[rank] + pending < CAP[rank]) run.tickets.push({ rank, after });
    }
  }
  // one loot source was used. Returns a weapon key, or null (no weapon this time).
  function roll(source, floor, opts) {
    if (rng() >= DROP[source]) return null;
    for (const t of run.tickets) t.after--;
    const due = run.tickets.filter(t => t.after <= 0).sort((a, b) => b.rank - a.rank)[0];
    if (due) { run.tickets.splice(run.tickets.indexOf(due), 1); run.got[due.rank]++; return draw(due.rank, opts); }
    let x = rng() * 100, rank = 0;
    const row = TABLE[CLASS[source]][band(floor)];
    while (rank < 3 && x >= row[rank]) x -= row[rank++];
    return draw(rank, opts);
  }
  // one common per goblin, laid by the start of floor 1
  const starter = (n, held = []) => { const out = []; while (out.length < n) out.push(draw(0, { held: held.concat(out) })); return out; };
  // guests follow the host's counts, so a new host does not drop the same ticket again
  function setGot(g) {
    for (const rank of [4, 5]) for (; run.got[rank] < (g[rank] | 0); run.got[rank]++) { const i = run.tickets.findIndex(t => t.rank === rank); if (i >= 0) run.tickets.splice(i, 1); }
  }
  return { draw, roll, starter, startRun, startFloor, got: () => ({ ...run.got }), setGot, save: () => ({ bags, recent }) };
}

// every droppable classic as a loot def
export const classicDefs = () => Object.entries(CLASSIC).map(([id, c]) => ({ key: 'classic_' + id, rar: c.rar }));

const STORE = 'lg-loot';
// createRolls plus this device's memory. A storage that throws (private mode, full) is simply ignored.
export function createLoot({ defs = [], storage, rng = Math.random } = {}) {
  const have = new Set(defs.map(d => d.key));
  const all = defs.concat(classicDefs().filter(d => !have.has(d.key)));
  let store = storage, saved = {};
  if (store === undefined) { try { store = globalThis.localStorage; } catch { store = null; } }
  try { saved = JSON.parse(store.getItem(STORE)) ?? {}; } catch {}
  const list = v => Array.isArray(v) ? v.filter(k => typeof k === 'string') : [];
  const seenKeys = new Set(list(saved.seen));
  const R = createRolls(all, { rng, saved: { bags: [0, 1, 2, 3, 4, 5].map(r => list(saved.bags?.[r])), recent: list(saved.recent) } });
  const write = () => { try { store.setItem(STORE, JSON.stringify({ ...R.save(), seen: [...seenKeys] })); } catch {} };
  const writing = fn => (...args) => { const out = fn(...args); if (out !== null) write(); return out; };
  return {
    ...R,
    draw: writing(R.draw), roll: writing(R.roll), starter: writing(R.starter),
    // true the first time this device picks the key up (show "NEW")
    seen(key) { if (seenKeys.has(key)) return false; seenKeys.add(key); write(); return true; }
  };
}
