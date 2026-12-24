// The soundtrack: the mp3 files in music/, and the one table that says what plays where.
//
// The game says where it is with a "cue", as often as it likes (every frame is fine):
//   'lobby'  'camp'  'arena:<map name>'  'floor:<place id>'  'boss:<boss id>'  'finale'
// This file turns the cue into a track, fetches that one file when it is first wanted, plays it from a blob: URL
// through an <audio> element into Web Audio (iOS ignores element volume) and crossfades between tracks. If a track
// cannot load or play, fallback() turns true and the old chiptune in index.html takes over.

const CART = 'cartwheel_plaza', GEAR = 'gearsmiths_morning', DEAL = 'dealers_last_laugh', DOOR = 'past_the_trapdoor',
  SPUR = 'spurs_and_snowdrifts', RAG = 'ragtime_rat_trap', WALTZ = 'strategists_waltz', STAR = 'starship_commute',
  CATA = 'through_the_catacombs', DRIVE = 'untitled_drive';

export const TRACKS = {               // title: what "now playing" shows. tail: seconds of hush at the end that the loop skips
  [CART]: { title: 'Cartwheel Plaza' },
  [GEAR]: { title: 'Gearsmith’s Morning', tail: 1 },
  [DEAL]: { title: 'Dealer’s Last Laugh', tail: 2.5 },
  [DOOR]: { title: 'Past the Trapdoor' },
  [SPUR]: { title: 'Spurs and Snowdrifts', tail: 1.5 },
  [RAG]: { title: 'Ragtime Rat Trap' },
  [WALTZ]: { title: 'Strategist’s Waltz', tail: 1 },
  [STAR]: { title: 'Starship Commute' },
  [CATA]: { title: 'Through the Catacombs' },
  [DRIVE]: { title: '', tail: 1 }
};

/* ================= the table =================
   A value is one track, a list the place takes turns through, or { track: weight } for a weighted turn.
   A new map or boss adds one line here (or calls addMusic). Anything not listed gets the '*' entry of its group.
   The player's own picks: DRIVE is Old Bottomless, DEAL is the gambling boss, SPUR is Christmas (and now and then the lobby). */
export const MUSIC = {
  lobby: { [CATA]: 3, [DOOR]: 3, [GEAR]: 2, [CART]: 2, [SPUR]: 1 },
  december: { [SPUR]: 6 },            // weights that replace the lobby's in December
  camp: [GEAR, CATA],                 // rest: choosing a relic, a beaten boss's floor, the end screen, any home camp

  arena: {                            // the brawl maps, by name
    '*': [CART, WALTZ],
    'Torch Dungeon': CATA, 'Lava Forge': DOOR, 'Frost Crypt': SPUR, 'Candy Castle': RAG, 'North Pole': SPUR
  },

  floor: {                            // dungeon floors, by scene or map id
    '*': [CATA, DOOR, GEAR],
    // stone, deep and holy places
    crypt: CATA, temple: CATA, shroom: CATA, cathedral: CATA, boneyard: CATA, jelly: CATA, river_caves: CATA,
    // snow: the Christmas western
    charge: SPUR, mammoth: SPUR, river_falls: SPUR,
    // moon, sky and dreams
    moon: STAR, stairs: STAR, mirror: STAR, shrine: STAR, rave: STAR,
    sky_farm: STAR, sky_stalk: STAR, sky_pastures: STAR, sky_castle: STAR, sky_spire: STAR,
    // chess and puzzles
    chess: WALTZ, library: WALTZ, hourglass: WALTZ, shadow_archive: WALTZ, shadow_locks: WALTZ, shadow_mint: WALTZ,
    // parlour games, toys, fairgrounds and spooky fun
    toybox: RAG, pinball: RAG, carnival: RAG, wedding: RAG, railway: RAG, eyes: RAG, shadow_roofs: RAG, shadow_gala: RAG,
    game_ladders: RAG, game_marbles: RAG, game_cards: RAG, game_dice: RAG, game_table: RAG,
    // clockwork, workshops and quiet country
    clock: GEAR, anvil: GEAR, choco: GEAR, game_orrery: GEAR, sky_works: GEAR, river_wheels: GEAR, river_gorge: GEAR,
    sleeper: GEAR, origami: GEAR, kites: GEAR, seed: GEAR,
    // markets, parties and feasts
    birthday: CART, kitchen: CART, hive: CART, river_market: CART,
    // adventure
    magma: DOOR, volcano: DOOR, hoard: DOOR, blades: DOOR, titanwalk: DOOR, leviathan: DOOR, lighthouse: DOOR,
    river_sea: DOOR, shadow_citadel: DOOR
  },

  boss: {                             // boss fights, by boss id
    '*': [DOOR, CART, WALTZ],
    finale: DRIVE,                    // Old Bottomless
    tallyho: DEAL,                    // the gambling boss
    slimeking: CART, colossus: RAG, wyrm: DOOR, titan: WALTZ, voidking: STAR,
    grumbletooth: CART, the_referee: WALTZ, aphid_empress: CART, maestro_mantis: WALTZ, baron: RAG, sir_bloat: CART,
    old_knot: DOOR, undertow: DOOR, nosegay: RAG, madame_mimicry: RAG, vell: STAR, lord_ricochet: STAR, dame_domino: WALTZ,
    snip: RAG, otto_backwards: STAR, chef_bubbo: CART, auntie_hum: WALTZ, wick: STAR, jolly_jack: RAG
  }
};
// a set-piece version of a boss shares its tune: 'boss:titan:mordax' is the Void King
const SAME = { gloop: 'slimeking', headwaiter: 'colossus', mordax: 'voidking' };
// until the gambling boss is in the game, the Void King borrows his tune so it can be heard
const STAND_IN = { boss: 'voidking', track: DEAL, until: 'tallyho' };

export function addMusic(group, id, entry) { MUSIC[group][id] = entry; }      // e.g. addMusic('floor', 'casino', 'ragtime_rat_trap')

/* ================= playing it ================= */
const LEVEL = .5;                     // the volume slider at full: under the sound effects, not over them
const DUCK = .4;                      // while somebody is talking
const FADE = 1.6, LOOP_FADE = 3;      // seconds
const SETTLE = .4, SETTLE_CAMP = 1.5; // a cue has to hold this long before the music follows it (no flicker restarts)
const RESUME = 45e3, RETRY = 60e3;    // ms: back this soon carries on where it was; a broken track is tried again after this

function silentWav() {                // a short silence, played on the first tap so iOS lets the element play later
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const put = (at, s) => { for (let i = 0; i < s.length; i++) b[at + i] = s.charCodeAt(i); };
  put(0, 'RIFF'); v.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  put(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

// enabled(): Sound and Music are both on. volume(): the slider, 0 to 1. talking(): duck under it. title(name): a new tune.
export function createSoundtrack({ enabled = () => true, volume = () => .7, talking = () => false, title = () => {}, folder = 'music/' } = {}) {
  let ctx = null, level = null, duck = null, decks = [], front = null, broken = false, paused = false, silence = null;
  let asked = null, askedAt = 0, cue = null, forced = null, hushed = false, talkedAt = -1e9, levelNow = -1, duckNow = 1;
  let loading = null, fellBack = false, gambler = false;
  const urls = new Map(), failed = new Map(), picks = new Map(), seen = new Map(), left = new Map();
  const now = () => performance.now();
  const usable = t => !(now() - (failed.get(t) ?? -1e9) < RETRY);
  const audible = () => enabled() && volume() > 0 && !document.hidden;

  /* ---------- cue to track ---------- */
  function entry(name) {
    const parts = String(name).split(':'), kind = parts[0], id = parts.length > 1 ? parts[parts.length - 1] : null;
    if (kind === 'lobby' || kind === 'menu') {
      return { slot: 'lobby', pool: new Date().getMonth() === 11 ? { ...MUSIC.lobby, ...MUSIC.december } : MUSIC.lobby };
    }
    if (kind === 'camp') return { slot: 'camp', pool: MUSIC.camp, keep: true };
    if (kind === 'arena' || kind === 'fight') return { slot: 'arena:' + id, pool: MUSIC.arena[id] ?? MUSIC.arena['*'] };
    if (kind === 'boss' || kind === 'titan' && id || kind === 'finale') {
      const raw = kind === 'finale' ? 'finale' : id, boss = SAME[raw] ?? raw;
      const pool = boss === STAND_IN.boss && !gambler ? STAND_IN.track : MUSIC.boss[boss] ?? MUSIC.boss['*'];
      return { slot: 'boss:' + boss, pool, fight: true };
    }
    const place = id ?? (kind === 'floor' || kind === 'crawl' ? null : kind);
    return { slot: 'floor:' + place, pool: MUSIC.floor[place] ?? MUSIC.floor['*'] };
  }
  const names = pool => typeof pool === 'string' ? [pool] : Array.isArray(pool) ? pool : Object.keys(pool);
  function draw(pool, not) {
    let list = names(pool).filter(usable);
    if (list.length > 1) list = list.filter(t => t !== not);
    const weight = t => Array.isArray(pool) || typeof pool === 'string' ? 1 : pool[t];
    let roll = Math.random() * list.reduce((n, t) => n + weight(t), 0);
    for (const t of list) if ((roll -= weight(t)) < 0) return t;
    return list[0] ?? null;
  }
  function choose({ slot, pool, keep }) {
    const list = names(pool), had = picks.get(slot);
    let t = had && list.includes(had) && usable(had) && now() - seen.get(slot) < RESUME ? had : null;
    if (!t && keep && front && list.includes(front.track)) t = front.track;
    t ??= draw(pool, had);
    picks.set(slot, t); seen.set(slot, now());
    return t;
  }

  /* ---------- the two decks ---------- */
  function setup(context) {
    ctx = context;
    try {
      level = ctx.createGain(); duck = ctx.createGain(); level.gain.value = 0;
      level.connect(duck); duck.connect(ctx.destination);
      silence = silentWav();
      decks = [0, 1].map(() => {
        const el = new Audio(); el.preload = 'auto'; el.loop = true; el.setAttribute('playsinline', '');
        const gain = ctx.createGain(); gain.gain.value = 0;
        ctx.createMediaElementSource(el).connect(gain); gain.connect(level);
        const d = { el, gain, track: null, url: null, stopAt: 0, blessed: false };
        el.addEventListener('error', () => { if (d.track && el.src === d.url) broke(d); });
        return d;
      });
    } catch (e) { broken = true; console.warn('music', e); }
  }
  function fade(d, to, secs) {
    const g = d.gain.gain, t = ctx.currentTime, from = g.value;
    g.cancelScheduledValues(t); g.setValueAtTime(from, t); g.linearRampToValueAtTime(to, t + secs);
  }
  function stop(d) { d.el.pause(); d.gain.gain.cancelScheduledValues(0); d.gain.gain.value = 0; d.track = d.url = null; d.stopAt = 0; if (front === d) front = null; }
  function fadeOut(d, secs) {
    if (d.el.currentTime > 0) left.set(d.track, { at: now(), time: d.el.currentTime });
    fade(d, 0, secs); d.stopAt = now() + secs * 1000 + 150;
    if (front === d) front = null;
  }
  function broke(d) {
    const t = d.track; if (!t) return;
    failed.set(t, now()); console.warn('music: cannot play', t);
    if (urls.has(t)) { URL.revokeObjectURL(urls.get(t)); urls.delete(t); }
    stop(d);
  }
  function play(d) {
    const url = d.url;
    d.el.play().then(() => {
      d.blessed = true;
      if (!audible()) d.el.pause();
    }).catch(e => {
      // not allowed yet: the next tap tries again. Aborted: something newer took the deck.
      if (d.url === url && e.name !== 'NotAllowedError' && e.name !== 'AbortError') broke(d);
    });
  }
  function bring(t, spec, again) {
    const secs = again ? LOOP_FADE : FADE;
    const still = !again && decks.find(d => d !== front && d.track === t);
    if (still) {                                        // on its way out: turn it round, no restart
      if (front) fadeOut(front, secs);
      still.stopAt = 0; fade(still, 1, secs); front = still; play(still); title(TRACKS[t]?.title ?? '');
      return;
    }
    const url = urls.get(t);
    if (!url) return load(t);
    const d = decks.find(d => d !== front && !d.track) ?? decks.find(d => d !== front);
    stop(d);
    d.track = t; d.url = url; d.el.src = url;
    const memo = left.get(t);
    if (!again && memo && now() - memo.at < (spec.fight ? 10e3 : RESUME)) {
      d.el.addEventListener('loadedmetadata', () => { if (d.url === url && memo.time < d.el.duration - 20) d.el.currentTime = memo.time; }, { once: true });
    }
    const old = front; if (old) fadeOut(old, secs);
    front = d; fade(d, 1, secs); play(d);
    if (!again) title(TRACKS[t]?.title ?? '');
  }

  /* ---------- fetching: one file at a time, only when it is wanted ---------- */
  function load(t) {
    if (loading?.track === t) return;
    loading?.abort.abort();
    const abort = new AbortController(), job = loading = { track: t, abort }, slow = setTimeout(() => abort.abort(), 30e3);
    fetch(folder + t + '.mp3', { signal: abort.signal })
      .then(r => { if (!r.ok) throw new Error(r.status + ' for ' + t); return r.arrayBuffer(); })
      .then(data => {
        failed.delete(t);
        urls.set(t, URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' })));
        for (const [name, url] of urls) {                // hold on to three at most
          if (urls.size <= 3) break;
          if (name === t || decks.some(d => d.track === name)) continue;
          URL.revokeObjectURL(url); urls.delete(name);
        }
      })
      .catch(e => { if (loading === job) { failed.set(t, now()); console.warn('music: cannot load', t, e.message); } })
      .finally(() => { clearTimeout(slow); if (loading === job) loading = null; tick(); });
  }

  /* ---------- ten times a second ---------- */
  function tick() {
    if (!ctx || broken) return;
    const t = now();
    const want = volume() * LEVEL;
    if (want !== levelNow) { levelNow = want; level.gain.setTargetAtTime(want, ctx.currentTime, .05); }
    if (talking() || hushed) talkedAt = t;
    const low = t - talkedAt < 700 ? DUCK : 1;           // held a moment, so it does not pump between two lines
    if (low !== duckNow) { duckNow = low; duck.gain.setTargetAtTime(low, ctx.currentTime, low < 1 ? .1 : .4); }
    if (!audible()) {
      if (!paused) { paused = true; for (const d of decks) d.el.pause(); const job = loading; loading = null; job?.abort.abort(); }
      return;
    }
    if (paused) { paused = false; ctx.resume?.()?.catch(() => {}); for (const d of decks) if (d.track) play(d); }
    for (const d of decks) if (d.stopAt && t > d.stopAt) stop(d);
    const next = forced ?? asked;
    if (next !== null && next !== cue && (cue === null || t - askedAt >= (next === 'camp' ? SETTLE_CAMP : SETTLE) * 1000)) cue = next;
    if (cue === null) return;
    const spec = entry(cue), track = choose(spec);
    fellBack = !track || failed.has(track) && !front;     // having another go at a broken one: the chiptune carries on
    if (!track) { if (front) fadeOut(front, FADE); return; }
    if (front?.track !== track) return bring(track, spec);
    const { el } = front, end = (el.duration || 0) - (TRACKS[track]?.tail ?? .5);
    if (end > 20 && el.currentTime > 10 && el.currentTime >= end - LOOP_FADE) {
      // the loop point: the same tune again from the top, or the next one where the place takes turns
      const after = draw(spec.pool, track) ?? track;
      picks.set(spec.slot, after);
      bring(after, spec, after === track);
    }
  }
  setInterval(tick, 100);
  document.addEventListener('visibilitychange', tick);
  addEventListener('pagehide', () => { for (const d of decks) d.el.pause(); paused = true; });

  return {
    // where the game is now
    cue(name) { if (name !== asked) { asked = name; askedAt = now(); } },
    // a story scene or a camp screen can hold its own music over whatever the game asks for; hold(null) lets go
    hold(name) { forced = name; askedAt = now(); },
    duck(on) { hushed = !!on; },
    // call from every tap or key press: the first one unlocks audio (iOS wants it on the tap itself)
    unlock(context) {
      if (broken || !context) return;
      if (!ctx) setup(context);
      if (broken) return;
      if (ctx.state !== 'running') ctx.resume?.()?.catch(() => {});
      for (const d of decks) {
        if (d.track) { if (d.el.paused && audible()) play(d); }
        // not while music is off: on iOS even a silent element stops whatever the player is already listening to
        else if (!d.blessed && enabled() && volume() > 0) {
          d.el.src = silence;
          d.el.play().then(() => { d.blessed = true; if (d.el.src === silence) d.el.pause(); }).catch(() => {});
        }
      }
      tick();
    },
    // the boss ids the game can field: once the gambling boss is among them, the Void King gets his own tune back
    setBosses(ids) { gambler = ids.some(id => String(id).split(':').pop() === STAND_IN.until); },
    // true: no track can be played here, so the chiptune should
    fallback: () => broken || fellBack,
    state: () => ({
      cue, asked, track: front?.track ?? null, time: front?.el.currentTime ?? 0, duration: front?.el.duration ?? 0,
      playing: !!front && !front.el.paused, fallback: broken || fellBack, loading: loading?.track ?? null, cached: [...urls.keys()],
      level: level?.gain.value ?? 0, duck: duck?.gain.value ?? 1,
      decks: decks.map(d => ({ track: d.track, paused: d.el.paused, gain: +d.gain.gain.value.toFixed(3) }))
    }),
    // testers: jump close to the loop point
    seek(seconds) { if (front) front.el.currentTime = seconds; }
  };
}
