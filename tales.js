// TALES: the separate adventures chosen on the start card, next to the chairs story (saga.js).
// This file: the format, the registry, each tale's own saved progress, its co-op state and the chooser.
// tale_stage.js turns a tale's data into the camp, the sets and the cutscenes. story_sun.js is the worked example.
//
// ================================ HOW TO ADD A CAMPAIGN ================================
// 1. Write story_<name>.js: `export default { ... }` (below). Pure data plus block builders: no imports needed,
//    no THREE, no DOM. A missing or broken file only hides that card.
// 2. Add '<name>' to TALE_FILES. Hosted builds must carry tales.js, tale_stage.js and every story_<name>.js.
//
// {
//   id: 'sun',                      // same as <name>; never change it (it is the save key lg-tale-<id>)
//   title, hook,                    // the title card: one short name, one line
//   card: { colors: [sky, ground], art: [[x, y, w, h, colour], ...] },   // pixel art on a 48 x 24 grid
//   count: 'sunbeams',              // the HUD says "2 of 4 sunbeams": one per finished chapter
//   campName: 'The Valley at Night',
//   guide: 'tilly', sidekick: 'reg',  // cast ids. They replace Gran and Nib in every line the game already has
//   cast: { id: Person },
//   props: { id: (b, g) => {} },     // block builders. b(x, y, z, w, h, d, colour, pattern, rx, ry, rz) is lit,
//                                    // g(...) the same but glowing. y = 0 is the floor, +z faces the viewer.
//                                    // patterns: plain stone brick wood metal cloth fur leaf sand scale roof bark
//   sets: { id: Set },               // places of your own for films
//   camp: Camp,
//   say: { 'old words': 'new' },     // applied to every line, banner and callout the reused maps and bosses speak
//   chapters: [Chapter, ...],        // walked in order
//   finale: Finale,
//   opening: Film,                   // the first time the camp is reached
//   ending: Film,                    // after the finale
// }
//
// Person, one of:
//   { resident: 'sky_farm', vo?, ink?, name? }            the goblin who already lives on that map (saga.js PEOPLE)
//   { name, vo: [pitch, speed, wave], ink: '#rrggbb', size?, goblin: { skin, coat, hat?: [Box], body?: [Box] } }
//   { name, vo, ink, size?, rig: { legs?, body, head?, eyes?, armL?, armR?, glow? } }   any creature; arms are
//       wings or claws. Box = [x, y, z, w, h, d, colour, pattern?, rx?, ry?, rz?] on the goblin's joints:
//       body pivot is 0.6 up, head pivot 0.52 above that, arm pivots (-/+0.36, 0.2) from the body.
//
// Set = { sky: [top, horizon], ground: '#rrggbb' | null, stars?, light?: { hemi: [sky, ground, power],
//         sun: [colour, power] }, build(b, g) {} }        about 14 across; the middle is where people stand
// Camp = { sky: (done) => [top, horizon], ground, stars?: (done) => bool, light?: (done) => light,
//          build(b, g, done) {}, hello?: { castId: 'what they say when you wave' } }
//          The guide stands at (-6.2, -1). The next gate stands at (2.8, -7.2), replays in an arc at the sides and
//          back: build tall things behind z = -9 and keep the middle walkable.
//
// Chapter = {
//   id, map,                        // map: any id in saga.js MAP_IDS. Road maps (roads.js) are climbed; the others
//                                   // play their set piece (eventhost.js SET_PIECES).
//   name, reason,                   // shown on the gate and in the goal line
//   host: castId,                   // who waits there (default: the map's own resident)
//   arrive: Film, payoff: Film,     // on the real floor, before and after
//   after: Film,                    // the turn: played in camp on the way home
//   boss: undefined | false | key,  // undefined: the map's own boss if it has one. false: none. key: a crawl BOSSES
//                                   // key ('mb_sky_stalk', 'tn_gloop', 'wyrm', ...), fought after the map
//   intro: Film,                    // on the arena floor before that boss
//   piece: { title, how, go },      // renames the set piece's title card, its goal line and its resident's cry
//   say: { 'old': 'new' },          // more word swaps, only on this map
//   beside: [propId, propId],       // what stands by the host through the calm: the trouble, then the mend
// }
// Finale = { boss: key, name, line, intro: Film, cheer: 'BANNER WHEN WON', say?, way? }   name + line go on its ride's
//           board; way is the ride out of camp (portals.js KINDS)
//
// Film = [Shot, ...]  or  { on, actors, things, shots }
//   on:      'floor' (default for arrive, payoff, intro), 'camp' (default for opening, after, ending) or a set id
//   actors:  { name: [right, ahead, facing?, mood?] }   name: a cast id, 'team' (the players; place of the first),
//            'host', 'guide', 'sidekick'. Positions are from the middle of the set, or from the resident's spot on a
//            floor. facing: another actor or thing (default: the viewer). Leave actors out on a floor for the
//            standard marks: host in the middle, team on the left, sidekick beside them.
//   things:  { name: { is: propId, at: [right, ahead] | [right, up, ahead], scale?, yaw?, hidden? } }
//   shots:   { who?: name, line?: 'short!', dur: seconds, cam?, do?: [[time, verb, ...]], sfx?, card? }
//            a line stays at least long enough to read; card: { small, big, sub } is a title card
//   cam:     leave out to frame whoever speaks | 'wide' | { on: [names], yaw?, pitch?, min?, zoom?: [from, to] }
//            | { pos: [r, u, a], look: [r, u, a], pos2?, look2? }   yaw 0 looks "ahead", pitch tips down
//   verbs:   ['mood', actor, mood]   idle talk cheer sad shock point think wave shiver hush angry nod bow sit
//                                    dance ready carry look
//            ['walk', actor, [r, a], secs, thenMood?]   ['face', actor, name]   ['look', actor, name]
//            ['pop', actor, '!' | '?' | 'heart' | 'note']   ['show', name]   ['hide', name]
//            ['move', name, [r, u, a], secs]   ['grow', thing, scale, secs]   ['spin', thing, radiansPerSecond]
//            ['burst', name | [r, u, a], [colours], count]   ['shake', amount, secs]
//            ['sfx', 'pop' | 'hop' | 'whoosh' | 'chime' | 'sad' | 'mend' | 'fanfare' | 'clang' | 'boom' | 'bite']
//            ['sky', [top, horizon], secs]   ['light', power, secs]                 (sets and camp only)
// Keep it short: 3 to 6 shots, lines under about 70 letters (they are read on a phone). Every film can be skipped.
// =======================================================================================
import { createTaleStage } from './tale_stage.js';

export const TALE_FILES = ['sun', 'shadow', 'box', 'sleigh', 'film'];
export const TALES = {};
await Promise.all(TALE_FILES.map(async name => {
  try { const def = (await import(`./story_${name}.js`)).default; if (def?.id === name && def.chapters?.length) TALES[name] = def; }
  catch (e) { console.warn('tale missing', name, e); }
}));

/* ================= each tale's own save ================= */
const KEY = id => 'lg-tale-' + id;
const fresh = () => ({ v: 1, done: [], fin: false, seen: [] });
const strings = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [];
export function readTale(id, storage = globalThis.localStorage) {
  try {
    const o = JSON.parse(storage.getItem(KEY(id)));
    if (o?.v === 1) return { v: 1, done: strings(o.done), fin: !!o.fin, seen: strings(o.seen) };
  } catch {}
  return fresh();
}
export function writeTale(id, save, storage = globalThis.localStorage) { try { storage.setItem(KEY(id), JSON.stringify(save)); } catch {} }
export function clearTale(id, storage = globalThis.localStorage) { try { storage.removeItem(KEY(id)); } catch {} }

/* ================= one tale being played ================= */
// It answers to everything crawl.js asks the chairs saga (camp, finish, state/apply, render), so crawl can hold
// either one. ctx: { THREE, kit, tone, say, portals, stories, api, shipped(map), bosses, gates: BOSS_GATES,
// pieces: SET_PIECES }
export function createTale(def, ctx) {
  let save = readTale(def.id);
  let shown = null;                                  // a guest dresses its camp with the host's progress
  let seenHost = null;
  const chapters = def.chapters.filter(c => ctx.shipped(c.map));
  const persist = () => writeTale(def.id, save);
  const progressOf = () => shown ?? save;
  const nextChapter = (s = save) => chapters.find(c => !s.done.includes(c.id)) ?? null;
  const doneCount = (s = save) => chapters.filter(c => s.done.includes(c.id)).length;
  let here = null;                                   // the chapter whose map is being played: its words apply
  const S = { id: def.id, def, chapters };

  const bossKey = c => {
    if (c.boss === false) return null;
    const k = c.boss ?? 'mb_' + c.map;
    return ctx.bosses[k] ? k : null;
  };
  const finaleKey = () => [def.finale.boss, 'wyrm'].find(k => ctx.bosses[k]) ?? Object.keys(ctx.bosses)[0];
  ctx.gates.tale = { name: def.finale.name, line: def.finale.line, when: def.title, who: '' };

  const stage = createTaleStage({ ...ctx, def, chapters, host: S, progress: progressOf, next: nextChapter, done: doneCount });
  const names = stage.films;                         // every film, in a fixed order: its place is the co-op code
  ctx.stories.book = { code: n => 5000 + names.indexOf(n), id: code => names[code - 5000] ?? null, build: n => stage.build(n) };
  const mark = film => { if (!save.seen.includes(film)) { save.seen.push(film); persist(); } };

  /* ---------- where the story stands ---------- */
  S.progress = () => {
    const n = doneCount(), all = n === chapters.length;
    return { act: Math.min(4, 1 + Math.floor(n * 3 / chapters.length)), open: all ? [] : [nextChapter().map], need: { have: n, of: chapters.length }, gate: all && !save.fin ? 'tale' : null, chairs: n };
  };
  S.floor = () => 1 + doneCount() * 2;               // each chapter is a step harder than the last
  S.chapter = map => chapters.find(c => c.map === map) ?? null;
  const nameOf = id => def.cast[id]?.name ?? ctx.stories.tools.PEOPLE[def.cast[id]?.resident]?.npc;
  S.enter = map => {
    const c = map ? S.chapter(map) : null, row = c && ctx.pieces?.[c.map];
    // a renamed set piece, or one cried out by the chapter's own host, is just more words to swap
    const renamed = row ? Object.fromEntries(['title', 'how', 'go'].filter(k => c.piece?.[k]).map(k => [row[k], c.piece[k]])) : {};
    if (row && c.host && nameOf(c.host)) renamed[row.speaker] = nameOf(c.host);
    here = c && { ...c, say: { ...renamed, ...c.say } };
  };
  S.bossOf = map => { const c = S.chapter(map); return c ? bossKey(c) : null; };
  S.after = key => chapters.find(c => bossKey(c) === key)?.map ?? null;      // the map to pay off after its boss
  S.finaleKey = finaleKey;
  S.bossFilm = key => {                              // the film before a boss, if it has one
    const c = chapters.find(x => bossKey(x) === key), film = c ? c.id + '.boss' : key === finaleKey() ? 'finale' : null;
    return names.includes(film) ? film : null;
  };
  S.cheer = key => key === finaleKey() ? def.finale.cheer ?? 'THE END!' : null;
  S.label = map => S.chapter(map)?.name ?? null;
  S.goal = () => {
    const p = S.progress();
    if (p.gate) return def.finale.name + ' is waiting';
    const c = nextChapter();
    return c ? 'Next: ' + c.name : 'The end. Ride any of them again';
  };
  S.words = s => {
    if (typeof s !== 'string') return s;
    for (const table of [here?.say, !here ? def.finale.say : null, def.say]) for (const [a, b] of Object.entries(table ?? {})) s = s.split(a).join(b);
    const guide = nameOf(def.guide), side = nameOf(def.sidekick);
    s = s.split('Have some stew and try again').join('Catch your breath and try again');     // the chairs story's supper, not this one's
    if (guide) s = s.replace(/\bGran\b/g, guide);
    if (side) s = s.replace(/\bNib\b/g, side);
    return s;
  };

  /* ---------- films ---------- */
  // the next film the camp owes this party, or null. Worked out from the save, so a skipped load or a new host
  // never loses one.
  S.due = () => {
    const list = ['opening', ...chapters.filter(c => save.done.includes(c.id)).map(c => c.id + '.after'), ...(save.fin ? ['ending'] : [])];
    return list.find(f => names.includes(f) && !save.seen.includes(f)) ?? null;
  };
  S.roll = film => ctx.stories.tale(film, stage.stage(film), () => mark(film));
  S.filmStage = film => names.includes(film) ? stage.stage(film) : null;      // a guest asks where to play it
  // crawl's floor beats: play the chapter's film there, or carry straight on
  const floorFilm = (map, part) => {
    const c = S.chapter(map), film = c && c.id + '.' + part;
    return film && names.includes(film) ? S.roll(film) : false;
  };
  S.arrive = map => floorFilm(map, 'arrive');
  S.payoff = map => floorFilm(map, 'payoff');
  S.playBoss = key => { const film = S.bossFilm(key); return film ? S.roll(film) : false; };
  S.npc = (map, at, opts) => stage.npc(S.chapter(map), at, opts);

  S.finish = id => {
    if (id === 'tale:finale') save.fin = true;
    else { const c = S.chapter(id); if (!c) return; if (!save.done.includes(c.id)) save.done.push(c.id); }
    persist();
  };
  S.reset = () => { save = fresh(); persist(); };

  /* ---------- co-op: [chapters done, finale, films seen], tiny ---------- */
  S.state = () => {
    const bits = list => list.reduce((m, ok, i) => ok ? m + 2 ** i : m, 0);
    return [bits(chapters.map(c => save.done.includes(c.id))), save.fin ? 1 : 0, bits(names.slice(0, 50).map(n => save.seen.includes(n)))];
  };
  S.apply = a => {
    if (!Array.isArray(a) || !a.slice(0, 3).every(Number.isFinite)) return;
    const on = (m, i) => Math.floor(m / 2 ** i) % 2 === 1;
    const now = { v: 1, done: chapters.filter((c, i) => on(a[0], i)).map(c => c.id), fin: !!a[1], seen: names.filter((n, i) => i < 50 && on(a[2], i)) };
    // as in the chairs story, a guest keeps only what was finished or watched while it was there
    if (seenHost) {
      let changed = false;
      for (const k of ['done', 'seen']) for (const id of now[k]) if (!seenHost[k].includes(id) && !save[k].includes(id)) { save[k].push(id); changed = true; }
      if (now.fin && !seenHost.fin && !save.fin) { save.fin = true; changed = true; }
      if (changed) persist();
    }
    seenHost = shown = now;
  };
  S.takeOver = () => { shown = seenHost = null; };

  /* ---------- the parts of the saga interface crawl calls ---------- */
  S.cine = { active: false, id: null, shot: 0, play: () => false, next() {}, skip() {}, update() {} };
  S.map = { visible: false, show() {}, hide() {} };
  S.roadFilm = () => false;
  S.camp = stage.camp;
  S.update = () => {};
  S.render = renderer => stage.render(renderer);
  S.filming = () => stage.filming();                 // a film on a set of its own has the screen
  S.dispose = () => { stage.dispose(); delete ctx.gates.tale; ctx.stories.book = null; };
  return S;
}

/* ================= the chooser ================= */
const CSS = `
.lgt{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;overflow:auto;-webkit-overflow-scrolling:touch;background:rgba(10,6,18,.95);color:#fff6e0;touch-action:pan-y;
  font:700 14px var(--ui,"Nunito",ui-rounded,system-ui,sans-serif);padding:calc(env(safe-area-inset-top,0px) + 10px) 10px calc(env(safe-area-inset-bottom,0px) + 16px)}
.lgt h2{font:400 26px/1.1 var(--display,"Lilita One",ui-rounded,sans-serif);color:#ffd98a;margin:2px 0 10px;text-align:center}
.lgt-list{display:grid;gap:10px;width:100%;max-width:900px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.lgt-card{display:flex;flex-direction:column;gap:6px;background:#1c1030;border:3px solid #0a0712;box-shadow:0 0 0 2px var(--c,#6a5896) inset;border-radius:16px;padding:9px}
.lgt-card canvas{width:100%;aspect-ratio:2/1;image-rendering:pixelated;border-radius:9px;background:#0a0712}
.lgt-card b{font:400 20px/1.1 var(--display,"Lilita One",ui-rounded,sans-serif);color:var(--c,#ffd23d)}
.lgt-card p{margin:0;font-size:13px;line-height:1.3;color:#d8ccea;flex:1}
.lgt-card small{font-size:12px;color:#8affb0}
.lgt button{font:inherit;color:#fff6e0;cursor:pointer;touch-action:manipulation;border:3px solid #0a0712;border-radius:12px;background:#40306c;box-shadow:0 3px 0 #120b24;min-height:40px;padding:5px 12px}
.lgt button.lgt-go{background:linear-gradient(#fff08a,#ffa412);color:#2a1600;font:400 20px/1 var(--display,"Lilita One",ui-rounded,sans-serif);min-height:44px}
.lgt-row{display:flex;gap:6px}.lgt-row .lgt-go{flex:1}
.lgt-back{margin-top:12px;min-width:140px}
@media (orientation:landscape) and (max-height:520px){.lgt-list{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.lgt-card canvas{aspect-ratio:3/1;object-fit:cover}}
`;
// the chairs story is always the first card
const CHAIRS = {
  title: 'The Empty Chair', hook: 'The stew is gone and something woke up. Fill every chair at Gran\'s supper.',
  card: { colors: ['#2a1c4a', '#3f6a48'], art: [[20, 15, 8, 5, '#3a3644'], [19, 14, 10, 2, '#a8a4b8'], [21, 13, 6, 1, '#8aff5a'], [7, 12, 6, 2, '#a8743c'], [11, 7, 2, 12, '#a8743c'], [8, 14, 1, 5, '#8a5a2a'], [35, 12, 6, 2, '#a8743c'], [35, 7, 2, 12, '#a8743c'], [39, 14, 1, 5, '#8a5a2a'], [23, 9, 1, 3, '#d8ffc8'], [25, 6, 1, 3, '#d8ffc8']] }
};
function paint(canvas, card) {
  canvas.width = 48; canvas.height = 24;
  const g = canvas.getContext('2d'), [sky, ground] = card?.colors ?? ['#2a1c4a', '#3f6a48'];
  g.fillStyle = sky; g.fillRect(0, 0, 48, 24); g.fillStyle = ground; g.fillRect(0, 19, 48, 5);
  for (const [x, y, w, h, c] of card?.art ?? []) { g.fillStyle = c; g.fillRect(x, y, w, h); }
}
// chooseTale({ chairs, onPick(id | null), onBack }) -> close(). null is the chairs story.
export function chooseTale({ chairs = 0, onPick, onBack, parent = document.body } = {}) {
  const el = (tag, cls, at, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; at?.appendChild(e); return e; };
  const style = el('style', '', document.head, CSS), root = el('div', 'lgt', parent);
  root.id = 'taleChooser';
  const close = () => { root.remove(); style.remove(); };
  const draw = () => {
    root.replaceChildren();
    el('h2', '', root, 'Choose your adventure');
    const list = el('div', 'lgt-list', root);
    const card = (id, def, state, button, again) => {
      const box = el('div', 'lgt-card', list); box.style.setProperty('--c', id ? def.card?.colors?.[2] ?? '#ffb02e' : '#ff9ad0');
      paint(el('canvas', '', box), def.card);
      el('b', '', box, def.title); el('p', '', box, def.hook); el('small', '', box, state);
      const row = el('div', 'lgt-row', box), go = el('button', 'lgt-go', row, button);
      go.type = 'button'; go.dataset.tale = id ?? 'chairs';
      go.onclick = () => { close(); again?.(); onPick?.(id); };
      return row;
    };
    card(null, CHAIRS, chairs ? `${chairs} ${chairs === 1 ? 'chair' : 'chairs'} filled` : 'New', chairs ? 'Carry on' : 'Play');
    for (const name of TALE_FILES) {
      const def = TALES[name]; if (!def) continue;
      const s = readTale(name), n = def.chapters.filter(c => s.done.includes(c.id)).length, begun = n || s.fin || s.seen.length;
      const row = card(name, def, s.fin ? 'Finished!' : begun ? `${n} of ${def.chapters.length} ${def.count ?? 'chapters'}` : 'New', s.fin ? 'Play again' : begun ? 'Carry on' : 'Play', s.fin ? () => clearTale(name) : null);
      if (begun && !s.fin) {
        const over = el('button', '', row, 'Start over'); over.type = 'button';
        // two taps, so a stray one wipes nothing
        over.onclick = () => { if (over.textContent !== 'Sure?') { over.textContent = 'Sure?'; return; } clearTale(name); draw(); };
      }
    }
    const back = el('button', 'lgt-back', root, 'Back'); back.type = 'button';
    back.onclick = () => { close(); onBack?.(); };
  };
  draw();
  return close;
}
