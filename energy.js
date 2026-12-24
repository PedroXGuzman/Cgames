// Pep meter (dungeon weapons never break, they just tire you out), team quest items and campaign progress.
// No THREE here: two small DOM HUDs plus plain state. Works headless (no document) for tests.

export const PEP = { max: 100, regen: 24, slow: 8, slowTime: 0.6, spoon: 8, dodge: 20, soup: 40, dance: 3, hit: 2, hitEvery: 0.8 };
// Pep per second of flat-out use, by rarity C U R E L M SOVEREIGN. A press costs this times the time it ties the goblin up.
// Up to Rare it is only a ceiling on the weapon's own price; from Epic up it is the price, so the strong ones all tire you.
const RATE = [8, 10, 14, 16, 17, 17.5, 20];
export function price(rarity, own, cool) {
  if (!(own > 0)) return 0;
  const rank = rarity ?? 0, n = Math.round((RATE[rank] ?? 8) * Math.max(0.05, Math.min(2.5, cool || 0.5)) * 10) / 10;
  return rank >= 3 ? n : Math.min(own, n);
}
const FIXED = { 10: 25, 11: 22, 13: 45, 30: 14, 31: 70 };          // by weapon index: shrink, bubble, hole, daggers, mask
const FREE = [0, 38, 39];                                          // spoon and the two beast weapons

// ORDER = bit index in the synced mask. Never reorder, only append.
export const ITEMS = [
  { id: 'pocket_cloud', name: 'Pocket Cloud', color: '#bfe4ff', line: 'A small loyal cloud. It gives lifts, cushions bumps and drums when nervous.',
    icon: ['..##...', '.####..', '.#####.', '#######', '#######', '.......', '.#..#..'] },
  { id: 'galoshes', name: 'Storm Galoshes', color: '#ffd23d', line: 'Big yellow boots. Nothing slippery, tippy or windy can argue with them.',
    icon: ['.###...', '.#.#...', '.###...', '.###...', '.####..', '.######', '##.##.#'] },
  { id: 'paid_stamp', name: 'PAID Stamp', color: '#ff5a6e', line: 'One thump and any bill is settled. Landlords hate this.',
    icon: ['..###..', '..###..', '...#...', '..###..', '#######', '.......', '##.#.##'] },
  { id: 'great_paddle', name: 'Great Paddle', color: '#e09a55', line: 'Steers rafts, saucers and arguments. Twice as long as a goblin.',
    icon: ['...###.', '..#####', '..#####', '..####.', '..##...', '.#.....', '#......'] },
  { id: 'otter_conch', name: 'Otter Conch', color: '#ffb59a', line: 'Toot it and the river otters hurry over to help. They bring snacks.',
    icon: ['.....##', '...####', '.###.##', '##..###', '#.#.###', '#...##.', '.####..'] },
  { id: 'lullaby_stones', name: 'Lullaby Stones', color: '#b9a0ff', line: 'Three humming pebbles. Played in order, even a river giant yawns.',
    icon: ['..###..', '.#####.', '..###..', '.......', '.#...#.', '###.###', '.#...#.'] },
  { id: 'moth_cloak', name: 'Moth Cloak', color: '#d9c49a', line: 'Hold still under it and you are furniture. Very convincing furniture.',
    icon: ['..###..', '.#####.', '.#...#.', '.##.##.', '###.###', '###.###', '#.#.#.#'] },
  { id: 'borrowed_face', name: 'Borrowed Face', color: '#ffd9c2', line: "A polite stranger's face, on loan. Please return it unscratched.",
    icon: ['.#####.', '#######', '#..#..#', '#######', '###.###', '.#...#.', '..###..'] },
  { id: 'skeleton_spoon', name: 'Skeleton Spoon', color: '#e9edd2', line: 'A spoon that is also a key. It opens locks and yoghurt.',
    icon: ['.###...', '#####..', '#####..', '.####..', '....#..', '....###', '....#.#'] },
  { id: 'thimble_notes', name: 'Thimble Notes', color: '#9fd6e8', line: 'A thimble stuffed with tiny cheat notes. It whispers what comes next.',
    icon: ['..###..', '.#####.', '.#.#.#.', '.##.##.', '.#.#.#.', '#######', '#######'] },
  { id: 'loaded_die', name: 'Loaded Die', color: '#f6f2ff', line: 'Rolls whatever you were hoping for. Do not tell the game.',
    icon: ['.#####.', '#.###.#', '#######', '###.###', '#######', '#.###.#', '.#####.'] },
  { id: 'joker_card', name: 'Joker Card', color: '#ff6ee7', line: 'Changes one rule, once. It grins the whole time.',
    icon: ['#..#..#', '##.#.##', '.#####.', '#######', '#.###.#', '##...##', '.#####.'] },
];

const doc = () => globalThis.document;
const el = (tag, cls, parent, text) => { const e = doc().createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
const hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
const uScale = () => parseFloat(getComputedStyle(doc().documentElement).getPropertyValue('--u')) || 1;

/* ---------- shared look (falls back when the page's variables are missing) ---------- */
const CSS = `
.lg-pep{position:fixed;z-index:2;pointer-events:none;width:0;height:0}
.lg-pep canvas{position:absolute;transform:translate(-50%,-50%)}
.lg-pep.winded canvas{animation:lgshake .3s linear}
.lg-pop{position:absolute;left:0;top:0;transform:translate(-50%,-92px);font:400 calc(15px*var(--u,1)) var(--display,system-ui);white-space:nowrap;text-shadow:0 2px 0 #0a0712,0 0 4px #0a0712,0 0 2px #0a0712;animation:lgpop .9s ease-out forwards}
.lg-bag{position:fixed;z-index:2;display:flex;flex-wrap:wrap;gap:calc(3px*var(--u,1));max-width:calc(198px*var(--u,1));pointer-events:none}
.lg-item{pointer-events:auto;touch-action:manipulation;cursor:pointer;width:calc(30px*var(--u,1));height:calc(30px*var(--u,1));padding:calc(2px*var(--u,1));border:2px solid #0a0712;border-radius:8px;background:rgba(22,16,36,.86);box-shadow:inset 0 0 0 1px var(--c),0 2px 0 rgba(0,0,0,.45);display:grid;place-items:center}
.lg-item.fresh{animation:lgfresh .5s ease-in-out 4}
.lg-item canvas,.lg-card canvas{image-rendering:pixelated;width:100%;height:100%;display:block}
.lg-card{position:fixed;z-index:6;left:50%;top:38%;transform:translate(-50%,-50%);display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;width:min(86vw,calc(320px*var(--u,1)));padding:10px 12px;text-align:left;color:#fff6e0;background:linear-gradient(rgba(44,32,72,.97),rgba(20,14,34,.97));border:3px solid #0a0712;border-radius:14px;box-shadow:inset 0 0 0 2px var(--c),0 8px 22px rgba(0,0,0,.55);pointer-events:auto;cursor:pointer;animation:lgrise .3s cubic-bezier(.2,1.5,.4,1)}
.lg-card i{display:block;width:calc(46px*var(--u,1));height:calc(46px*var(--u,1))}
.lg-card small{display:block;font:900 calc(9px*var(--u,1)) var(--ui,system-ui);color:#b7a9da;letter-spacing:1px;text-transform:uppercase}
.lg-card b{display:block;font:400 calc(18px*var(--u,1)) var(--display,system-ui);color:var(--c);text-shadow:0 2px 0 #0a0712;line-height:1.15}
.lg-card span{display:block;font:800 calc(12px*var(--u,1))/1.3 var(--ui,system-ui)}
.lg-pep[hidden],.lg-bag[hidden]{display:none}
body.menu :is(.lg-pep,.lg-bag,.lg-card),body.intro :is(.lg-pep,.lg-bag,.lg-card){visibility:hidden}
@keyframes lgpop{0%{transform:translate(-50%,-40px) scale(.5);opacity:0}18%{transform:translate(-50%,-70px) scale(1.15);opacity:1}100%{transform:translate(-50%,-104px) scale(1);opacity:0}}
@keyframes lgshake{20%,60%{translate:-6px 0}40%,80%{translate:6px 0}}
@keyframes lgfresh{50%{transform:scale(1.3);filter:brightness(1.6)}}
@keyframes lgrise{from{opacity:0;transform:translate(-50%,-30%) scale(.8)}}
@media (prefers-reduced-motion:reduce){.lg-pep canvas,.lg-item,.lg-card,.lg-pop{animation-timing-function:steps(1)!important}.lg-pep.winded canvas,.lg-item.fresh{animation:none}}
`;
function addCss() { if (!doc().getElementById('lg-energy-css')) el('style', '', doc().head, CSS).id = 'lg-energy-css'; }

/* ---------- pixel icon: 7x7 pattern, shaded, with a dark rim ---------- */
export function itemIcon(id) {
  const it = ITEMS.find(i => i.id === id), c = doc().createElement('canvas');
  c.width = c.height = 9;
  if (!it) return c;
  const g = c.getContext('2d'), on = (x, y) => it.icon[y]?.[x] === '#';
  g.fillStyle = '#0a0712';
  for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (on(x, y)) {
    g.fillStyle = y < 2 ? hexMix(it.color, '#ffffff', 0.4) : y < 5 ? it.color : hexMix(it.color, '#2a1650', 0.3);     // lit from above
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  return c;
}

/* ====================================================== Pep ====================================================== */
export function createEnergy({ parent = doc()?.body, tone } = {}) {
  let value = PEP.max, extra = 0, slow = 0, dance = false, shown = false;
  let ghost = value, ghostWait = 0, winded = 0, hushed = 0, dodged = 0, fed = 0, lastCost = 0, spin = 0, measure = 0, drawn = '';
  let box = null, canvas = null, g = null, size = 1;
  const max = () => PEP.max + extra;
  const beep = (...a) => tone?.(...a);

  function cost(wid, w) {
    if (FREE.includes(wid)) return 0;
    if (w?.pep !== undefined) return w.pep;                            // catalog weapons price themselves
    if (FIXED[wid] !== undefined) return FIXED[wid];
    if (!w) return 0;
    const f = w.zone || w.spread || w.wave ? 1.5 : !w.shot && w.arc >= 2 ? 1.3 : 1;
    return Math.max(3, Math.min(60, Math.round(w.damage * f / 2.5)));
  }
  function spend(wid, w) {
    const n = cost(wid, w);
    if (!n) return true;
    if (value + 1e-6 < n) {                       // too tired: the caller swings the spoon instead
      lastCost = n; winded = 0.45; ghost = value; drawn = '';
      if (hushed <= 0) {
        hushed = 1.2; beep(950, 330, 0.16, 'sine', 0.13); beep(420, 210, 0.12, 'triangle', 0.08, 0.13);
        pop('winded!', '#ff8a96');
        if (box) { box.classList.remove('winded'); void box.offsetWidth; box.classList.add('winded'); }
      }
      return false;
    }
    value = Math.max(0, value - n); lastCost = n; ghostWait = 0.25;
    slow = Math.max(PEP.slowTime, Math.min(2.5, (w?.cool ?? 0) + 0.15));      // still busy: no quick breath between slow swings
    return true;
  }
  function gain(n, label, color) {
    const before = value;
    value = Math.max(0, Math.min(max(), value + n));
    if (value > before && label) pop(label, color);
    return value - before;
  }
  const spoonHit = () => { gain(PEP.spoon, `+${PEP.spoon}`, '#7ff0ff'); };
  const landed = () => { if (fed <= 0) { fed = PEP.hitEvery; gain(PEP.hit); } };      // a weapon that connects gives a little back
  const refill = n => { if (Number.isFinite(n) && gain(n, `+${Math.round(n)} PEP`, '#8dffbb') > 0) beep(520, 1040, 0.14, 'triangle', 0.08); };
  function perfectDodge() {                        // one reward per roll, however many things it dodged
    if (dodged > 0) return;
    dodged = 0.6;
    if (gain(PEP.dodge, `DODGE +${PEP.dodge}`, '#ffe06b') > 0) { beep(700, 1400, 0.1, 'square', 0.06); beep(1050, 2100, 0.1, 'square', 0.05, 0.08); }
  }
  const dancing = on => { dance = !!on; };
  function bonus(extraMax) {                       // total extra room (Bottomless Sack = 30); safe to call again
    const was = extra;
    extra = Math.max(0, extraMax || 0);
    if (extra > was) value += extra - was;
    value = Math.min(value, max()); ghost = Math.min(Math.max(ghost, value), max()); drawn = '';
  }

  function update(dt) {
    if (!(dt > 0)) return;
    const a = Math.min(dt, slow), wasLow = value < max() * 0.35;
    slow -= a;
    value = Math.min(max(), value + (a * PEP.slow + (dt - a) * PEP.regen) * (dance ? PEP.dance : 1));
    if (wasLow) spin = 1;
    if (spin && value >= max()) { spin = 0; beep(880, 1320, 0.09, 'triangle', 0.05); }
    winded = Math.max(0, winded - dt); hushed -= dt; dodged -= dt; fed -= dt;
    if ((ghostWait -= dt) <= 0) ghost = Math.max(value, ghost - 70 * dt);
    ghost = Math.max(ghost, value);
    if (!shown || !box) return;
    if ((measure -= dt) <= 0) place();
    draw();
  }

  /* ---------- ring round the attack button ---------- */
  function build() {
    if (box || !parent) return;
    addCss();
    box = el('div', 'lg-pep', parent); box.hidden = true;
    box.setAttribute('role', 'meter'); box.setAttribute('aria-label', 'Pep'); box.setAttribute('aria-valuemin', '0');
    canvas = el('canvas', '', box); g = canvas.getContext('2d');
    globalThis.addEventListener?.('resize', resized);
  }
  const resized = () => { measure = 0; drawn = ''; if (shown) { place(); draw(); } };
  function place() {
    measure = 0.4;
    const b = doc().getElementById('bAttack'), r = b?.getBoundingClientRect();
    let s;
    if (r && r.width > 0) {
      if (b.classList.contains('down') && canvas.style.width) return;    // a pressed button sits a little off
      s = r.width / 100;
      Object.assign(box.style, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', right: '', bottom: '' });
    } else {                                       // no button on screen: same corner it would be in
      s = uScale();
      Object.assign(box.style, { left: '', top: '', right: `calc(var(--sr,0px) + ${12 + 50 * s}px)`, bottom: `calc(var(--sb,0px) + ${14 + 54 * s}px)` });
    }
    const px = Math.round(140 * s * Math.min(3, globalThis.devicePixelRatio || 1));
    if (s !== size || canvas.width !== px) { size = s; canvas.width = canvas.height = px; canvas.style.width = canvas.style.height = 140 * s + 'px'; drawn = ''; }
  }
  function draw() {
    const top = max(), low = value < Math.max(25, lastCost), tick = dance ? Math.floor(performance.now() / 120) : 0;
    const key = [Math.round(value * 2), Math.round(ghost * 2), top, winded > 0 ? Math.floor(winded * 12) : -1, low, tick].join();
    if (key === drawn) return;
    drawn = key;
    box.setAttribute('aria-valuenow', Math.floor(value)); box.setAttribute('aria-valuemax', top);
    const k = canvas.width / 140, a0 = Math.PI * 145 / 180, sweep = Math.PI * 250 / 180;
    g.setTransform(k, 0, 0, k, 70 * k, 70 * k); g.clearRect(-70, -70, 140, 140);
    const arc = (r, w, from, to, color, cap = 'butt') => { g.lineWidth = w; g.strokeStyle = color; g.lineCap = cap; g.beginPath(); g.arc(0, 0, r, from, to); g.stroke(); };
    const n = Math.round(top / 5), step = sweep / n, gap = 0.026;
    arc(56, 11, a0, a0 + sweep, winded > 0 && Math.floor(winded * 12) % 2 ? '#8f1f35' : '#0a0712', 'round');
    for (let i = 0; i < n; i++) {
      const from = a0 + i * step + gap / 2, len = step - gap, part = v => Math.max(0, Math.min(1, (v - i * top / n) / (top / n)));
      arc(56, 7, from, from + len, winded > 0 ? '#4a1d33' : '#33264f');
      const was = part(ghost), now = part(value);
      if (was > now) arc(56, 7, from, from + len * was, '#fff1b8');
      if (now <= 0) continue;
      const t = i / Math.max(1, n - 1);
      const color = dance ? ['#ff7ad1', '#ffe06b', '#7ff0ff', '#8dffbb'][(i + tick) % 4] : low ? '#ffab24' : hexMix('#45e4ff', '#8f7bff', t);
      arc(56, 7, from, from + len * now, color);
      arc(58.2, 2, from, from + len * now, 'rgba(255,255,255,.55)');
    }
    // the number, on a small badge up and to the left, clear of the other buttons
    g.save(); g.translate(-38, -43);
    g.fillStyle = '#0a0712'; g.beginPath(); g.roundRect ? g.roundRect(-21, -10, 42, 20, 9) : g.rect(-21, -10, 42, 20); g.fill();
    const ink = winded > 0 ? '#ff8a96' : low ? '#ffc04a' : '#7ff0ff';
    g.fillStyle = ink; g.beginPath();                 // little bolt
    [[-12, -8], [-17.5, 1.5], [-13.5, 1.5], [-16, 8], [-9, -2], [-13, -2], [-9.5, -8]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.fill();
    g.font = '400 14px "Lilita One", ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff6e0'; g.fillText(String(Math.floor(value + 1e-6)), 6, 1);
    g.restore();
  }
  function pop(text, color) {
    if (!shown || !box) return;
    const p = el('b', 'lg-pop', box, text); p.style.color = color;
    setTimeout(() => p.remove(), 900);
    for (const old of [...box.querySelectorAll('.lg-pop')].slice(0, -2)) old.remove();
  }

  return {
    get value() { return value; }, get max() { return max(); },
    cost, spend, gain, spoonHit, landed, refill, perfectDodge, dancing, bonus, update,
    show(on) { shown = !!on; build(); if (!box) return; box.hidden = !shown; if (shown) { drawn = ''; place(); draw(); } },
    reset() { extra = 0; value = ghost = PEP.max; slow = winded = hushed = dodged = lastCost = spin = 0; dance = false; drawn = ''; if (shown && box) draw(); },
    dispose() { shown = false; globalThis.removeEventListener?.('resize', resized); box?.remove(); box = canvas = g = null; }
  };
}

/* ================================================ quest inventory ================================================ */
const KEY = 'lg-quest', LAST = 5;                   // campaigns have six chapters, 0..5
const IDS = ITEMS.map(i => i.id);
const known = list => Array.isArray(list) ? IDS.filter(id => list.includes(id)) : [];
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};

// whatever is stored, hand back a well-formed save
function clean(raw) {
  const d = obj(raw), run = obj(d.run), camp = {};
  for (const [id, c] of Object.entries(obj(d.camp))) {
    const items = {};
    for (const [k, ch] of Object.entries(obj(obj(c).items))) if (IDS.includes(k)) items[k] = Number(ch) || 0;
    camp[id] = { chapter: Math.max(0, Math.min(LAST, Math.floor(Number(obj(c).chapter) || 0))), endings: Array.isArray(obj(c).endings) ? c.endings.filter(e => typeof e === 'string') : [], done: !!obj(c).done, items };
  }
  return { v: 1, run: { c: typeof run.c === 'string' ? run.c : null, ch: Number(run.ch) || 0, items: known(run.items) }, camp, trunk: known(d.trunk) };
}
const deviceStorage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function createInventory({ parent = doc()?.body, storage = deviceStorage(), tone } = {}) {
  let data;
  try { data = clean(JSON.parse(storage?.getItem(KEY) ?? 'null')); } catch { data = clean(null); }
  let cur = data.run.c, chapter = data.run.ch, shown = false, timer = 0, cardTimer = 0;
  const held = new Set(data.run.items);
  let bag = null, card = null, pushCss = null, fresh = new Set(), placedAt = '';

  const list = () => IDS.filter(id => held.has(id));
  const camp = id => data.camp[id] ??= { chapter: 0, endings: [], done: false, items: {} };
  function save() {
    data.run = { c: cur, ch: chapter, items: list() };
    try { storage?.setItem(KEY, JSON.stringify(data)); } catch {}      // private browsing: keep playing from memory
  }
  function take(id) {                                // newly in the team's hands
    held.add(id); fresh.add(id);
    if (cur) camp(cur).items[id] ??= chapter;
  }
  function announce(id) {
    [660, 880, 1100, 1320].forEach((f, i) => tone?.(f, f * 1.02, 0.12, 'square', 0.07, i * 0.09));
    open(id, 'New team item!', 4200);
  }
  const has = id => held.has(id);
  function grant(id) {
    if (!IDS.includes(id) || held.has(id)) return false;
    take(id); save(); render(); announce(id);
    return true;
  }
  const mask = () => IDS.reduce((m, id, i) => held.has(id) ? m | 1 << i : m, 0);
  function apply(m) {                                // guests: copy the host's team set
    if (!Number.isFinite(m) || m === mask()) return;
    const added = [];
    IDS.forEach((id, i) => { if (!(m >> i & 1)) held.delete(id); else if (!held.has(id)) { take(id); added.push(id); } });
    save(); render();
    if (added.length && added.length < 3) announce(added[added.length - 1]);     // joining late stays quiet
  }
  const trunk = () => [...data.trunk];
  // chapter (optional): only bring back what had been earned by then
  function startRun(campaignId, carryId = null, from) {
    cur = campaignId ?? null; held.clear(); fresh.clear(); closeCard();
    const c = cur ? data.camp[cur] : null;
    chapter = Number.isFinite(from) ? from : c?.chapter ?? 0;
    if (c) for (const [id, ch] of Object.entries(c.items)) if (ch <= chapter) held.add(id);
    if (carryId && data.trunk.includes(carryId)) held.add(carryId);
    save(); render();
  }
  const progress = () => Object.fromEntries(Object.entries(data.camp).filter(([, c]) => c.chapter || c.done)
    .map(([id, c]) => [id, { chapter: c.chapter, endings: [...c.endings], done: c.done }]));
  // call when a chapter is COMPLETED; the finale also passes the ending reached
  function record(campaignId, chapterIndex, endingId) {
    if (!campaignId || !Number.isFinite(chapterIndex)) return;
    const c = camp(campaignId);
    c.chapter = Math.max(c.chapter, Math.max(0, Math.min(LAST, chapterIndex + 1)));
    if (endingId && !c.endings.includes(endingId)) c.endings.push(endingId);
    if (campaignId === cur) chapter = Math.max(chapter, Math.min(LAST, chapterIndex + 1));
    if (endingId || chapterIndex >= LAST) c.done = true;
    if (c.done) data.trunk = known([...data.trunk, ...Object.keys(c.items), ...(campaignId === cur ? list() : [])]);
    save();
  }

  /* ---------- icons under the hearts; tap one for its name and line ---------- */
  function build() {
    if (bag || !parent) return;
    addCss();
    bag = el('div', 'lg-bag', parent); bag.hidden = true; bag.setAttribute('aria-label', 'Team items');
    pushCss = el('style', '', doc().head);
    globalThis.addEventListener?.('resize', place);
    render();
  }
  function render() {
    if (!bag) return;
    bag.textContent = '';
    for (const id of list()) {
      const it = ITEMS[IDS.indexOf(id)], b = el('button', 'lg-item' + (fresh.has(id) ? ' fresh' : ''), bag);
      b.type = 'button'; b.style.setProperty('--c', it.color); b.setAttribute('aria-label', it.name); b.dataset.item = id; b.append(itemIcon(id));
      const look = e => { e.preventDefault(); e.stopPropagation(); card?.dataset.item === id ? closeCard() : open(id, 'Team item', 6000); };
      b.addEventListener('pointerdown', look);
      b.addEventListener('click', e => { if (e.detail === 0) look(e); });             // keyboard
    }
    fresh.clear(); placedAt = ''; place();
  }
  function open(id, title, ms) {
    closeCard();
    if (!shown || !parent) return;
    const it = ITEMS[IDS.indexOf(id)];
    card = el('div', 'lg-card', parent); card.dataset.item = id; card.style.setProperty('--c', it.color); card.setAttribute('role', 'status');
    el('i', '', card).append(itemIcon(id));
    const text = el('div', '', card); el('small', '', text, title); el('b', '', text, it.name); el('span', '', text, it.line);
    card.addEventListener('pointerdown', e => { e.preventDefault(); closeCard(); });
    const b = bag && !bag.hidden ? bag.getBoundingClientRect() : null, h = card.offsetHeight;    // offset sizes ignore the pop-in scale
    if (b?.height && b.right > (innerWidth - card.offsetWidth) / 2 && b.bottom + 8 > card.offsetTop - h / 2 && b.top < card.offsetTop + h / 2) card.style.top = b.bottom + 8 + h / 2 + 'px';
    cardTimer = setTimeout(closeCard, ms);
  }
  function closeCard() { clearTimeout(cardTimer); card?.remove(); card = null; }
  // under the health bar, stepping below the floor title if they would collide; also nudges the stat buttons down
  function place() {
    if (!bag || bag.hidden) return;
    const me = doc().getElementById('me')?.getBoundingClientRect(), u = uScale();
    const left = me?.width ? me.left : 10, at = me?.width ? me.bottom + 5 : 58 * u;
    Object.assign(bag.style, { left: left + 'px', top: at + 'px' });
    let r = bag.getBoundingClientRect(), y = at;
    const head = doc().getElementById('crawlTop');
    const hits = head && [...head.children].some(c => {
      const range = doc().createRange(); range.selectNodeContents(c);
      const t = range.getBoundingClientRect();        // the written words, not the full-width box
      return t.width > 0 && t.left < r.right + 4 && t.right > r.left - 4 && t.top < r.bottom && t.bottom > r.top;
    });
    if (hits) {
      y = head.getBoundingClientRect().bottom + 5;
      const talk = doc().getElementById('speech');     // tall screens put the speech bubble just under the title
      if (talk && innerHeight > innerWidth) y = Math.max(y, (parseFloat(getComputedStyle(talk).top) || 0) + 86 * u);
      bag.style.top = y + 'px'; r = bag.getBoundingClientRect();
    }
    // stat buttons go under the icons, or beside them where below would run into the thumb stick
    const tall = doc().getElementById('points')?.offsetHeight || 170 * u, under = y + r.height + 6;
    const aside = innerWidth > innerHeight && under + tall > innerHeight - 170;
    const css = !r.height ? '' : aside ? `#points{left:${Math.round(r.right + 6)}px!important;top:${Math.round(y)}px!important}` : `#points{top:${Math.round(under)}px!important}`;
    if (css !== placedAt) pushCss.textContent = placedAt = css;
  }
  function show(on) {
    shown = !!on; build();
    if (!bag) return;
    bag.hidden = !shown; clearInterval(timer);
    if (shown) { place(); timer = setInterval(place, 500); }
    else { closeCard(); pushCss.textContent = placedAt = ''; }
  }

  return {
    has, grant, mask, apply, list, startRun, trunk, progress, record, show,
    dispose() { shown = false; clearInterval(timer); closeCard(); globalThis.removeEventListener?.('resize', place); bag?.remove(); pushCss?.remove(); bag = pushCss = null; }
  };
}
