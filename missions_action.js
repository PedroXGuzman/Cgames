// Action missions: fourteen little goblin capers, each with its own props, voices and twist.
// The host runs the rules; everything a guest needs is in a short array of numbers (S), and every
// device plays the same feedback by watching those numbers change.
// S[0] = 0 waiting, 1 running, 2 done. S[1] = party size when it started.

export function createActionMissions(ctx) {
  const { THREE, kit } = ctx;
  // the contract names both the 3D scene and the floor's SCENES entry `scene`, so take whichever is which
  const stage = typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;
  const word = (v, d) => (typeof v === 'string' && v ? v : d);
  const plural = w => (/(s|x|ch|sh)$/i.test(w) ? w + 'es' : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
  const tint = (v, d) => (/^#[0-9a-f]{6}$/i.test(v ?? '') ? v : d);
  const singular = w => w.replace(/ies$/i, 'y').replace(/(ch|sh|x)es$/i, '$1').replace(/([^s])s$/i, '$1');
  // the step's own noun, in the singular: `what` if given, else `thing` (which the story writes in the plural)
  const noun = (p, d) => word(p.what, null) ?? singular(word(p.thing, d));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const GOLD = '#ffd23d', GREEN = '#7dff8a', RED = '#ff4d5e', BLUE = '#6ad8ff', PINK = '#ff7ad0', WHITE = '#ffffff';
  const PROPS = ['nest', 'cage', 'mole'];

  /* ---------- the party and the monsters ---------- */
  const party = () => ctx.party();
  const alive = () => party().filter(q => q.alive);
  const near = (x, z, r) => alive().filter(q => Math.hypot(q.x - x, q.z - z) < r);
  const emoting = (x, z, r, id) => near(x, z, r).filter(q => id ? q.emote === id : q.emote > 0);
  const foes = () => ctx.mobs().filter(m => !m.dead && !PROPS.includes(m.type));
  const byId = id => (id ? ctx.mobs().find(m => m.id === id && !m.dead) : undefined);
  const hash = p => { let h = 0; for (const c of String(p)) h = (h * 31 + c.charCodeAt(0)) % 999983; return h + 1; };
  const tone = (a, b, t = .15, w = 'square', v = .09, d = 0) => ctx.tone(a, b, t, w, v, d);
  // strikes this job has marked on the floor; once it is done, the ones still counting down never land
  let marked = [];
  const warn = o => { const w = ctx.warn(o); if (w) marked.push(w); return w; };
  const callOff = () => { for (const w of marked) if (w.t < w.time) { w.dmg = 0; w.fx = ''; w.time = w.t; if (w.g) w.g.visible = false; } marked = []; };
  const chime = (base = 523) => [1, 1.26, 1.5, 2].forEach((f, i) => tone(base * f, base * f, .14, 'triangle', .1, i * .08));
  const buzz = () => { tone(180, 90, .3, 'sawtooth', .12); tone(120, 60, .35, 'square', .08, .08); };
  const say = (who, line, color = GOLD) => ctx.say(who, line, color);
  const ground = (x, z) => ctx.heightAt(x, z);
  const sparkle = (x, z, colors, n = 14, up = 4, lift = .8, speed = 3) => ctx.emit(x, ground(x, z) + lift, z, colors, { n, speed, up, life: .8 });
  function cheer(x, z, text, color = GOLD) {
    const y = ground(x, z);
    ctx.ring(x, y + .15, z, color, 2.6, .5); sparkle(x, z, [color, WHITE], 30, 6); chime();
    if (text) ctx.floatText(x, y + 2.6, z, text, color);
  }
  function oops(x, z, text) {
    const y = ground(x, z);
    ctx.ring(x, y + .15, z, RED, 2.4, .45); sparkle(x, z, [RED, '#3a1a2a'], 20); buzz(); ctx.shake(.2);
    if (text) ctx.floatText(x, y + 2.4, z, text, RED);
  }

  /* ---------- model helpers ---------- */
  function model(parent, fn, tall) {              // fn(lit, glowing) draws blocks: box(x,y,z,w,h,d,colour,kind,rx,ry,rz)
    const g = new THREE.Group(), b = kit.builder(2.4), l = kit.builder(2.4);
    fn(b, l); b.mesh(g, tall ? kit.MATS.world : kit.MATS.body); l.mesh(g, tall ? kit.MATS.worldGlow : kit.MATS.glow); parent.add(g); return g;     // tall: dissolves in front of the goblin
  }
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  function eyes(b, l, y, z, gap, s = .12, c = '#1a1024') {
    for (const e of [-1, 1]) { l.box(e * gap, y, z, s * 1.7, s * 1.7, .04, WHITE); l.box(e * gap, y - s * .15, z + .03, s, s, .04, c); }
  }
  // ingredients and other things a goblin might chase, about one unit across
  const SHAPES = {
    fish(b, l) { b.box(0, .4, 0, .7, .4, .24, '#5ab0e8', 'scale'); b.box(.45, .4, 0, .24, .5, .14, '#3a80c8', 'scale'); b.box(.6, .4, 0, .14, .66, .12, '#3a80c8', 'scale'); b.box(-.05, .66, 0, .34, .16, .1, '#3a80c8'); l.box(-.22, .48, .13, .12, .12, .04, WHITE); l.box(-.22, .48, .16, .06, .06, .03, '#101020'); },
    cheese(b, l) { b.box(0, .28, 0, .84, .44, .6, '#ffcf3a', 'sand'); b.box(-.12, .54, 0, .56, .12, .58, '#ffe070', 'sand'); for (const [x, y] of [[-.2, .3], [.2, .2], [.25, .4]]) b.box(x, y, .31, .14, .14, .03, '#c8901a'); },
    onion(b) { b.box(0, .36, 0, .62, .56, .62, '#d880c0', 'cloth'); b.box(0, .36, 0, .5, .68, .5, '#e8a8d8', 'cloth'); b.box(0, .78, 0, .14, .24, .14, '#e8dcb0'); b.box(.08, .94, 0, .08, .24, .08, '#6ac84a', 'leaf', 0, 0, -.5); b.box(-.08, .94, 0, .08, .24, .08, '#6ac84a', 'leaf', 0, 0, .5); },
    pepper(b) { b.box(0, .5, 0, .42, .5, .4, '#e8342a', 'plain', 0, 0, .15); b.box(-.1, .2, 0, .26, .3, .26, '#e8342a', 'plain', 0, 0, .5); b.box(-.26, .06, 0, .14, .18, .14, '#c82018', 'plain', 0, 0, 1); b.box(.06, .82, 0, .14, .24, .14, '#4aa83a', 'leaf', 0, 0, -.4); },
    mushroom(b, l) { b.box(0, .22, 0, .3, .44, .3, '#f4e8d0', 'cloth'); b.box(0, .56, 0, .86, .26, .86, '#e8485a'); b.box(0, .76, 0, .54, .18, .54, '#e8485a'); for (const [x, z] of [[-.22, .2], [.26, -.1], [.05, .32]]) l.box(x, .71, z, .16, .06, .16, WHITE); },
    egg(b, l) { b.box(0, .42, 0, .56, .62, .56, '#fff2c8', 'bone'); b.box(0, .44, 0, .44, .8, .44, '#fff6da', 'bone'); l.box(.1, .6, .29, .1, .16, .02, WHITE); },
    carrot(b) { b.box(0, .5, 0, .36, .34, .36, '#ff8a2a', 'bark'); b.box(0, .24, 0, .26, .24, .26, '#f07818', 'bark'); b.box(0, .06, 0, .14, .16, .14, '#e06808'); for (const a of [-.5, 0, .5]) b.box(a * .3, .84, 0, .1, .36, .1, '#4ab83a', 'leaf', 0, 0, -a); },
    bone(b) { b.box(0, .36, 0, .7, .18, .18, '#f0e8d8', 'bone'); for (const x of [-.4, .4]) for (const y of [.26, .48]) b.box(x, y, 0, .2, .22, .22, '#f8f2e4', 'bone'); },
    jar(b, l) { b.box(0, .36, 0, .54, .66, .54, '#8ac8d8', 'metal'); l.box(0, .3, .28, .36, .36, .02, PINK); b.box(0, .76, 0, .4, .16, .4, '#8a5a2a', 'wood'); },
    page(b, l) { b.box(0, .5, 0, .66, .84, .05, '#f4ecd8', 'cloth', 0, 0, .12); for (let i = 0; i < 4; i++) l.box(0, .76 - i * .17, .045, .44 - (i % 2) * .1, .045, .01, '#6a4a9a', 'plain', 0, 0, .12); },
    spoon(b, l) { l.box(0, .34, 0, .16, .7, .1, '#e8a81a', 'metal', 0, 0, .35); l.box(-.19, .84, 0, .44, .52, .14, GOLD, 'metal', 0, 0, .35); l.box(-.19, .84, .09, .22, .28, .02, '#fff6c0', 'plain', 0, 0, .35); },
    gem(b, l) { l.box(0, .5, 0, .46, .46, .46, '#6af0ff', 'plain', .6, .6, .6); l.box(0, .5, 0, .34, .66, .34, '#c0fbff', 'plain', 0, .785, 0); },
    key(b, l) { for (const [x, y, w, h] of [[0, .86, .42, .1], [0, .56, .42, .1], [-.17, .71, .1, .3], [.17, .71, .1, .3], [0, .3, .11, .46], [.12, .14, .2, .09], [.1, .3, .16, .08]]) l.box(x, y, 0, w, h, .1, GOLD, 'metal'); },
    candle(b, l) { b.box(0, .34, 0, .28, .66, .28, '#f4ecd8', 'cloth'); l.box(0, .8, 0, .14, .24, .14, '#ffb02e', 'plain', 0, .785, 0); l.box(0, .86, 0, .07, .16, .07, '#fff6c8'); },
    flower(b, l) { b.box(0, .28, 0, .1, .56, .1, '#4aa83a', 'leaf'); b.box(.14, .24, 0, .26, .08, .14, '#5ac84a', 'leaf', 0, 0, .4); for (let i = 0; i < 6; i++) b.box(Math.cos(i / 6 * TAU) * .24, .7 + Math.sin(i / 6 * TAU) * .24, 0, .22, .22, .1, PINK); l.box(0, .7, .07, .2, .2, .06, GOLD); },
    kite(b, l) { l.box(0, .62, 0, .5, .5, .06, '#ff5a5a', 'cloth', 0, 0, .785); b.box(0, .62, 0, .06, .72, .08, '#6a4020'); b.box(0, .62, 0, .72, .06, .08, '#6a4020'); for (let i = 0; i < 3; i++) l.box((i % 2) * .16 - .08, .2 - i * .14, 0, .14, .08, .05, GOLD, 'cloth'); },
    ring(b, l) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(Math.cos(a) * .3, .46 + Math.sin(a) * .3, 0, .18, .12, .14, GOLD, 'metal', 0, 0, a + 1.57); } l.box(0, .86, 0, .2, .2, .18, '#c0fbff', 'plain', 0, 0, .785); },
    orb(b, l) { l.box(0, .46, 0, .56, .38, .38, '#ffe8ff'); l.box(0, .46, 0, .38, .56, .38, '#ffe8ff'); l.box(0, .46, 0, .38, .38, .56, '#ffe8ff'); l.box(-.12, .62, .29, .14, .14, .02, WHITE); },
    barrel(b) { b.box(0, .44, 0, .62, .86, .62, '#8a5a2a', 'wood'); b.box(0, .44, 0, .58, .8, .58, '#9a6a34', 'wood', 0, .785, 0); for (const y of [.16, .72]) { b.box(0, y, 0, .68, .1, .68, '#5a5a68', 'metal'); b.box(0, y, 0, .66, .1, .66, '#5a5a68', 'metal', 0, .785, 0); } },
    wood(b) { for (const [x, y] of [[-.22, .16], [.22, .16], [0, .42]]) { b.box(x, y, 0, .3, .3, .9, '#8a5a30', 'bark'); b.box(x, y, .47, .24, .24, .04, '#e0b878', 'wood'); } b.box(0, .28, 0, .82, .08, .12, '#c83a3a', 'cloth'); },
    fork(b, l) { l.box(0, .3, 0, .14, .62, .1, '#e8a81a', 'metal'); l.box(0, .66, 0, .5, .14, .12, GOLD, 'metal'); for (const x of [-.19, 0, .19]) l.box(x, .94, 0, .1, .46, .1, GOLD, 'metal'); },
    whisk(b, l) { b.box(0, .2, 0, .18, .42, .18, '#8a5a2a', 'wood'); for (const x of [-.24, -.09, .09, .24]) { l.box(x, .72, 0, .06, .5, .06, GOLD, 'metal'); l.box(x / 2, .46, 0, .17, .06, .06, GOLD, 'metal'); l.box(x / 2, .98, 0, .17, .06, .06, GOLD, 'metal'); } },
    blade(b, l) { l.box(0, .52, 0, .34, .66, .1, '#d8e8f8', 'metal', 0, 0, .25); l.box(-.12, .94, 0, .2, .24, .09, '#d8e8f8', 'metal', 0, 0, .8); l.box(.02, .52, .06, .07, .58, .02, WHITE, 'plain', 0, 0, .25); b.box(.1, .14, 0, .36, .12, .12, '#5a5a68', 'metal', 0, 0, -.2); },
    dumpling(b) { b.box(0, .3, 0, .8, .44, .62, '#f8ecd0', 'cloth'); b.box(0, .56, 0, .56, .16, .48, '#f8ecd0', 'cloth'); for (const x of [-.18, 0, .18]) b.box(x, .7, 0, .1, .18, .3, '#e8d4a8', 'cloth', 0, 0, -x); },
    eggshell(b, l) { b.box(0, .26, 0, .64, .4, .56, '#fff2c8', 'bone'); for (const [x, h] of [[-.24, .26], [-.02, .14], [.22, .32]]) b.box(x, .46 + h / 2, 0, .16, h, .5, '#fff2c8', 'bone'); l.box(.12, .26, .29, .08, .14, .02, WHITE); },
    gear(b, l) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(Math.cos(a) * .32, .46 + Math.sin(a) * .32, 0, .18, .18, .16, '#c8a060', 'metal', 0, 0, a); } b.box(0, .46, 0, .46, .46, .14, '#a8844a', 'metal'); l.box(0, .46, .09, .14, .14, .02, '#fff0b0'); }
  };
  // where a runaway's eyes sit (height, how far forward): flat things wear them close
  const FACES = { page: [.8, .1], ring: [1.14, .14], gear: [.72, .16], kite: [.96, .12], candle: [.62, .24], key: [1.29, .1], fork: [.99, .12], whisk: [.34, .16], blade: [.82, .13], dumpling: [.56, .5], eggshell: [.44, .45] };
  const WORDS = [['dumpling', /dumpling/], ['eggshell', /egg ?shell/], ['blade', /(sword|blade) shard/], ['fork', /fork/], ['whisk', /whisk/], ['wood', /wood|log\b|bundle|stick/], ['barrel', /barrel|keg|crate/], ['kite', /kite/], ['ring', /\bring\b|wedding/], ['orb', /pearl|memor|gumball|dream|soul|wish/], ['fish', /fish|sardine|eel/], ['cheese', /cheese|butter|wax|crumb/], ['onion', /onion|garlic|turnip|bulb/], ['pepper', /pepper|chil|spic|ember/], ['mushroom', /mushroom|spore|fung|truffle/], ['egg', /egg|yolk/], ['carrot', /carrot|root|radish/], ['bone', /bone|knuckle|tooth|fang|claw/], ['jar', /jar|jug|bucket|jam|honey|sauce|tear|oil|water|milk|juice|syrup/], ['page', /page|recipe|scroll|note|map|paper|letter/], ['gem', /shard|gem|crystal|salt|ice|frost|star|sugar|snow/], ['spoon', /spoon|ladle|fork|whisk|sword|blade/], ['key', /key|bell|coin|crown|gold/], ['candle', /candle|flame|fire|light|wick/], ['flower', /flower|petal|leaf|herb|moss|blossom|feather/], ['gear', /gear|cog|spring|bolt|clock/]];
  const shapeOf = (name, fallback) => { const t = String(name ?? '').toLowerCase(); return WORDS.find(w => w[1].test(t))?.[0] ?? fallback; };
  const item = (parent, shape, scale = 1) => { const g = model(parent, SHAPES[shape] ?? SHAPES.gem); g.scale.setScalar(scale); return g; };
  function crown(parent, scale = 1) {
    const g = model(parent, (b, l) => { b.box(0, .12, 0, .9, .24, .9, GOLD, 'metal'); for (const [x, z] of [[-.38, -.38], [.38, -.38], [-.38, .38], [.38, .38], [0, .4], [0, -.4]]) { b.box(x, .38, z, .16, .32, .16, GOLD, 'metal'); l.box(x, .6, z, .1, .1, .1, RED); } l.box(0, .12, .47, .18, .16, .03, BLUE); });
    g.scale.setScalar(scale); return g;
  }
  function critter(parent, who, colour, scale = 1) {       // whoever is in the cage: a frog, a pawn, a rider...
    const w = who.toLowerCase(), g = model(parent, (b, l) => {
      for (const e of [-1, 1]) { b.box(e * .18, .1, .08, .22, .18, .34, colour, 'plain', 0, 0, 0, .3); b.box(e * .42, .56, 0, .14, .34, .16, colour, 'plain', 0, 0, e * .5); }
      if (w.includes('frog')) { b.box(0, .52, 0, .74, .62, .56, colour); b.box(0, .34, .29, .5, .26, .02, '#e8f8c0'); for (const e of [-1, 1]) { b.box(e * .24, .94, .08, .3, .3, .3, colour); l.box(e * .24, .96, .25, .2, .2, .03, WHITE); l.box(e * .24, .95, .28, .09, .12, .02, '#101020'); } b.box(0, .66, .29, .46, .06, .02, '#2a3a1a'); }
      else if (w.includes('pawn')) { b.box(0, .34, 0, .7, .26, .7, colour, 'stone'); b.box(0, .62, 0, .42, .38, .42, colour, 'stone'); b.box(0, .84, 0, .6, .12, .6, colour, 'stone'); b.box(0, 1.14, 0, .52, .5, .52, colour, 'stone'); eyes(b, l, 1.18, .27, .12, .08); }
      else { b.box(0, .5, 0, .56, .52, .4, colour, 'cloth'); b.box(0, 1, 0, .56, .5, .46, '#f0c8a0'); eyes(b, l, 1.04, .24, .12, .08); b.box(0, .86, .24, .18, .06, .02, '#7a2a3a'); b.box(0, 1.3, 0, .62, .16, .52, '#6a4228', 'fur'); b.box(0, 1.44, -.04, .34, .16, .3, colour, 'cloth'); }
    });
    g.scale.setScalar(scale); return g;
  }

  /* ---------- a mission: shared plumbing around each caper ---------- */
  function mission(area, R, size, info, make) {
    const root = new THREE.Group(), S = new Array(size).fill(0), own = [], mats = new Map(), tweens = [];
    let P = S.slice(), built = false, synced = false, intro = false, clock = 0, def = null;
    const rr = (a, b) => a + R() * (b - a);
    const shuffle = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const at = c => { const x = ctx.toWorld(c[0]), z = ctx.toWorld(c[1]); return { x, z, y: ground(x, z), i: c[0], j: c[1] }; };
    const middle = at(area.middle);
    const cellSet = new Set(area.cells.map(c => c[0] * 1000 + c[1]));
    const openAt = (x, z) => cellSet.has(ctx.toCell(x) * 1000 + ctx.toCell(z));

    /* spots: n open places, at least `gap` apart and `away` from the middle, the same on every device */
    function spots(n, gap = 5, away = 0) {
      const pool = [...shuffle([...(area.points ?? []), ...(area.slots ?? [])]), ...area.cells], out = [];
      for (let g = gap; out.length < n && g >= 0; g -= 1.5) {
        for (const c of pool) {
          if (out.length >= n) break;
          const p = at(c);
          if (Math.hypot(p.x - middle.x, p.z - middle.z) < away && g > 1) continue;
          if (out.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= Math.max(g, .5))) out.push(p);
        }
      }
      while (out.length < n) out.push(middle);
      return out;
    }
    /* a walking route over open cells, as a line you can measure along */
    function route(stops) {
      const nearest = p => area.cells.reduce((b, c) => Math.hypot(ctx.toWorld(c[0]) - p.x, ctx.toWorld(c[1]) - p.z) < Math.hypot(ctx.toWorld(b[0]) - p.x, ctx.toWorld(b[1]) - p.z) ? c : b, area.cells[0]);
      const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; for (const [dx, dy] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) if (!cellSet.has(Math.round(x + dx) * 1000 + Math.round(y + dy))) return false; } return true; };
      const leg = (a, b) => {
        const from = new Map([[a[0] * 1000 + a[1], null]]), queue = [a];
        for (let h = 0; h < queue.length; h++) {
          const c = queue[h];
          if (c[0] === b[0] && c[1] === b[1]) break;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [c[0] + dx, c[1] + dy], k = n[0] * 1000 + n[1]; if (cellSet.has(k) && !from.has(k)) { from.set(k, c); queue.push(n); } }
        }
        if (!from.has(b[0] * 1000 + b[1])) return [a, b];
        const path = [b];
        for (let c = from.get(b[0] * 1000 + b[1]); c; c = from.get(c[0] * 1000 + c[1])) path.unshift(c);
        const out = [path[0]];
        for (let i = 0; i < path.length - 1;) { let j = path.length - 1; while (j > i + 1 && !clear(path[i], path[j])) j--; out.push(path[j]); i = j; }
        return out;
      };
      const cells = [];
      for (let k = 0; k < stops.length - 1; k++) cells.push(...leg(nearest(stops[k]), nearest(stops[k + 1])).slice(k ? 1 : 0));
      const pts = cells.map(at), acc = [0], marks = [];
      for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
      for (const s of stops) { const c = nearest(s); const k = cells.findIndex((q, n) => n >= (marks.at(-1)?.k ?? 0) && q[0] === c[0] && q[1] === c[1]); marks.push({ k: Math.max(0, k), d: acc[Math.max(0, k)] }); }
      const len = acc.at(-1);
      return {
        len, marks: marks.map(m => m.d), pts,
        at(d) {
          d = clamp(d, 0, len);
          let k = 1; while (k < pts.length - 1 && acc[k] < d) k++;
          const a = pts[k - 1] ?? pts[0], b = pts[k] ?? a, f = (d - acc[k - 1]) / Math.max(.001, acc[k] - acc[k - 1]);
          return { x: a.x + (b.x - a.x) * clamp(f, 0, 1), z: a.z + (b.z - a.z) * clamp(f, 0, 1), face: Math.atan2(b.x - a.x, b.z - a.z) };
        }
      };
    }

    /* see-through shapes need their own materials, freed with the mission */
    function paint(color, opacity, add = true) {
      const key = color + opacity + add;
      if (!mats.has(key)) { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); mats.set(key, m); own.push(m); }
      return mats.get(key);
    }
    function flat(parent, geo, color, opacity, y, add) { const m = new THREE.Mesh(geo, paint(color, opacity, add)); m.rotation.x = -Math.PI / 2; m.position.y = y; parent.add(m); return m; }
    const disc = (parent, r, color, opacity = .25, y = .06) => flat(parent, new THREE.CircleGeometry(r, 32), color, opacity, y);
    const hoop = (parent, r, color, opacity = .8, y = .08, thick = .14) => flat(parent, new THREE.RingGeometry(r - thick, r, 40), color, opacity, y);
    function dial(parent, r, color, y = .12) {      // a ring that fills clockwise from the north
      hoop(parent, r, '#101018', .5, y - .02, .34).material.blending = THREE.NormalBlending;
      const fill = new THREE.Mesh(new THREE.RingGeometry(r - .29, r - .05, 48, 1, Math.PI / 2, TAU), paint(color, .95, false));
      fill.rotation.x = -Math.PI / 2; fill.position.y = y; fill.scale.x = -1; parent.add(fill);
      return { set(f) { fill.geometry.setDrawRange(0, Math.round(clamp(f, 0, 1) * 48) * 6); fill.visible = f > .01; } };
    }
    function beacon(parent, color, height = 2.6) {  // a shaft of light and a bobbing arrow: "this one!"
      const g = group(parent);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 7, 10, 1, true), paint(color, .13)); shaft.position.y = 3.5; g.add(shaft);
      const arrow = model(g, (b, l) => { l.box(0, .46, 0, .24, .34, .24, color); l.box(0, .22, 0, .62, .16, .62, color); l.box(0, .06, 0, .4, .16, .4, color); l.box(0, -.09, 0, .18, .16, .18, WHITE); });
      return { g, arrow, move(x, y, z) { g.position.set(x, y, z); arrow.position.y = height + Math.sin(clock * 4 + x) * .18; arrow.rotation.y = clock * 2; }, show(v) { g.visible = v; } };
    }
    /* a thing hopping from one place to another, with a happy arc */
    function fly(obj, from, to, height = 2.5, secs = .6, end) {
      for (let k = tweens.length - 1; k >= 0; k--) if (tweens[k].obj === obj) tweens.splice(k, 1);
      tweens.push({ obj, from: { x: from.x, y: from.y, z: from.z }, to: { x: to.x, y: to.y, z: to.z }, height, secs, t: 0, end });
      obj.position.set(from.x, from.y, from.z); obj.visible = true;
    }
    const flying = obj => tweens.some(t => t.obj === obj);
    function stepTweens(dt) {
      for (let k = tweens.length - 1; k >= 0; k--) {
        const t = tweens[k]; t.t += dt;
        const f = Math.min(1, t.t / t.secs);
        t.obj.position.set(t.from.x + (t.to.x - t.from.x) * f, t.from.y + (t.to.y - t.from.y) * f + Math.sin(f * Math.PI) * t.height, t.from.z + (t.to.z - t.from.z) * f);
        if (f >= 1) { tweens.splice(k, 1); t.end?.(); }
      }
    }
    const glide = (obj, x, z, dt, rate = 10) => {                  // smooth out network steps
      const f = Math.min(1, dt * rate), far = Math.hypot(x - obj.position.x, z - obj.position.z) > 6;
      obj.position.x += (x - obj.position.x) * (far ? 1 : f); obj.position.z += (z - obj.position.z) * (far ? 1 : f); obj.position.y = ground(obj.position.x, obj.position.z);
    };

    /* monsters for this errand, well away from the goblins' toes */
    function spawnFoes(count, around, lo = 7, hi = 40) {
      const out = [], kinds = ctx.roster();
      for (let q = 0; q < count && foes().length < 16 && kinds.length; q++) {
        let fit = area.cells.filter(c => { const x = ctx.toWorld(c[0]), z = ctx.toWorld(c[1]), d = around ? Math.hypot(x - around.x, z - around.z) : lo; return d >= lo && d <= hi && !near(x, z, 6).length; });
        if (!fit.length) fit = area.cells;
        const c = fit[Math.random() * fit.length | 0], m = ctx.spawn(kinds[Math.random() * kinds.length | 0], c[0], c[1], { tag: 'm:' + info.id });
        if (!m) continue;
        out.push(m); ctx.fx.pillar(m.x, m.y, m.z, '#b06bff', .8, 8, .6);
      }
      return out;
    }

    const k = { S, root, area, R, rr, shuffle, at, middle, spots, route, openAt, disc, hoop, dial, beacon, fly, flying, glide, paint, spawnFoes,
      get clock() { return clock; }, get P() { return P; }, changed: i => S[i] !== P[i], rose: i => S[i] > P[i], win() { S[0] = 2; callOff(); } };
    def = make(k);

    const self = {
      title: def.title ?? info.title, hint: def.hint ?? info.hint,
      setup() { if (built) return; built = true; stage.add(root); def.build(); def.view(0); },
      update(dt) {
        if (!built) self.setup();
        clock += dt;
        if (ctx.isHost() && S[0] < 2) {
          if (S[0] === 0) { S[1] = clamp(party().length, 1, 4); S[0] = 1; def.start(); }
          else def.step(dt);
        }
        if (S[0] === 1 && !intro) { intro = true; def.intro?.(); }
        stepTweens(dt); def.view(dt);
        if (S[0] === 2 && P[0] !== 2) { def.won?.(); stepTweens(99); ctx.ring(middle.x, middle.y + .2, middle.z, GOLD, 7, .8); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, .2, 'square', .08, i * .1)); }
        P = S.slice();
      },
      state() { return S.map(v => (Number.isFinite(v) ? (Number.isInteger(v) ? v : Math.round(v * 100) / 100) : 0)); },
      apply(a) {
        if (!Array.isArray(a)) return;
        for (let i = 0; i < size; i++) if (Number.isFinite(a[i])) S[i] = a[i];
        if (!synced) { synced = true; P = S.slice(); }             // a late joiner gets the picture, not the fanfare
      },
      done: () => S[0] === 2,
      hud: () => (S[0] === 2 ? 'Quest step done!' : def.hud()),
      target() { if (S[0] === 2) return null; const p = def.target(); return p ? { x: p.x, z: p.z } : null; },
      dispose() { stage.remove(root); root.traverse(o => o.geometry?.dispose()); own.forEach(m => m.dispose()); tweens.length = 0; built = false; }
    };
    return self;
  }
  const nearestMe = list => list.reduce((b, p) => (!b || Math.hypot(p.x - ctx.me.x, p.z - ctx.me.z) < Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z) ? p : b), null);
  const num = (v, d, a, b) => clamp(Number.isFinite(v) ? v : d, a, b);
  const create = (id, size, title, hint, make) => (params, area, R) => mission(area, R, size, { id, title, hint }, k => make(k, params ?? {}));

  /* ================= HUNT: see off the intruders. They play hot potato with Grandma's spoon ================= */
  // S: 2 seen off, 3 spoon holder's monster id, 4 pass timer, 5 passes so far
  const hunt = create('hunt', 6, 'Hot Spoon!', 'Whoever holds the golden spoon counts triple. Stay close so they cannot pass it', (k, p) => {
    const { S } = k, HOP = 7, who = word(p.who, 'gatecrasher'), goal = () => num(p.count, 10, 3, 30) + 2 * (S[1] - 1);
    // `thing` is what they stole; some floors repeat the thieves' name there, and then it is Grandma's spoon
    const loot = p.thing && p.thing !== who ? word(p.thing, 'golden spoon') : 'golden spoon';
    const piece = loot.split(' ').at(-1), shape = shapeOf(loot, 'spoon');
    let prize, light, sack, last = null, known = null;
    return {
      title: `Hot ${piece.replace(/^./, c => c.toUpperCase())}!`, hint: `Whoever holds the ${loot} counts triple. Stay close so they cannot pass it`,
      build() {
        prize = item(k.root, shape, 2.1); light = k.beacon(k.root, GOLD, 4.2); prize.visible = false; light.show(false);
        sack = group(k.root);                       // Grandma's rack, filling as the goblins win them back
        const home = k.spots(1, 4, 8)[0]; sack.position.set(home.x, home.y, home.z);
        model(sack, b => { b.box(0, .12, 0, 2.2, .24, 1.2, '#8a5a2a', 'wood'); for (const x of [-.95, .95]) b.box(x, .8, 0, .2, 1.4, .2, '#6a4020', 'bark'); b.box(0, 1.46, 0, 2.2, .2, .2, '#c8a060', 'wood'); });
        for (let i = 0; i < 5; i++) { const t = item(sack, shape, .9); t.position.set((i - 2) * .38, .3, 0); t.visible = false; }
      },
      start() { k.spawnFoes(Math.min(goal(), 5 + S[1])); S[4] = 1.5; },
      intro() { say(word(p.who, 'Gatecrasher').replace(/^./, c => c.toUpperCase()), `Hands off our new ${piece}! Finders keepers!`, '#b06bff'); },
      step(dt) {
        const crew = foes(), ids = new Set(crew.map(m => m.id));
        if (known) for (const id of known) if (!ids.has(id)) { S[2] += id === S[3] ? 3 : 1; if (id === S[3]) { S[3] = 0; S[4] = 2.5; } }
        known = ids;
        if (S[2] >= goal()) { S[2] = goal(); return k.win(); }
        const want = Math.min(goal() - S[2], 4 + S[1] * 2);
        if (crew.length < want && (crew.length < 3 || want - crew.length >= 3)) for (const m of k.spawnFoes(want - crew.length)) known.add(m.id);
        const holder = byId(S[3]);
        S[4] -= dt;
        const pass = list => { const far = list.map(m => ({ m, d: Math.min(99, ...alive().map(q => Math.hypot(q.x - m.x, q.z - m.z))) })).sort((a, b) => b.d - a.d); S[3] = far[Math.random() * Math.ceil(far.length / 2) | 0].m.id; S[4] = HOP; S[5]++; };
        if (!holder) { if (S[4] <= 0 && crew.length) pass(crew); }
        else if (near(holder.x, holder.z, 3.6).length) S[4] = Math.max(S[4], 2.5);      // cornered: no passing
        else if (S[4] <= 0 && crew.length > 1) pass(crew.filter(m => m.id !== S[3]));
      },
      view(dt) {
        const holder = byId(S[3]), jackpot = S[2] - k.P[2] >= 3 && k.P[3] && k.P[3] !== S[3];
        sack.children.slice(1).forEach((t, i) => { t.visible = i < Math.floor(S[2] / Math.max(1, goal()) * 5); });
        if (holder) {
          const head = holder.y + (holder.target?.height ?? 1.6) + .35;
          const to = { x: holder.x, y: head, z: holder.z };
          if (k.changed(5) && last) { k.fly(prize, last, to, 3, .45); tone(500, 1200, .25, 'triangle', .1); }
          if (!k.flying(prize)) prize.position.set(to.x, to.y, to.z);
          prize.visible = true; prize.rotation.y = k.clock * 3;
          prize.rotation.z = S[4] < 2 && S[4] > 0 ? Math.sin(k.clock * 30) * .4 : Math.sin(k.clock * 3) * .15;   // about to throw it
          light.show(true); light.move(holder.x, holder.y, holder.z); light.arrow.position.y += head - holder.y;
          last = to;
        } else if (!k.flying(prize)) { prize.visible = false; light.show(false); }
        if (jackpot && last) { cheer(last.x, last.z, `${piece.toUpperCase()} BONUS x3!`); ctx.callout(`${piece.toUpperCase()} GRABBED! x3`); }
        else if (k.rose(2)) tone(500 + S[2] * 20, 700 + S[2] * 20, .1, 'square', .07);
      },
      won() { say('Nib', `Every last ${who} is gone. The ${piece} is MINE now. Kidding!`, GREEN); },
      hud() { return `See off the ${plural(who)}: ${S[2]} of ${goal()}${S[3] ? ` · ${piece} holder counts x3` : ''}`; },
      target() { return byId(S[3]) ?? nearestMe(foes()) ?? k.middle; }
    };
  });

  /* ================= NESTS: smash it, then catch its runaway core before it grows back ================= */
  // S: per nest (from 2): monster id, state 0 whole 1 core loose 2 core caught, time left
  const nests = create('nests', 14, 'Catch the Cores', 'Smash one, then grab its core before it grows right back', (k, p) => {
    const { S } = k, count = () => num(p.count, 3, 1, 4), loose = () => (S[1] > 1 ? 10 : 12);
    const what = noun(p, 'nest'), tone_ = tint(p.color, '#ffd23d');
    const core = /eggs?$/i.test(what) ? 'yolk' : 'core', CORE = core.toUpperCase();     // eggs have yolks
    const places = k.spots(4, 8, 0);
    const cores = places.map(q => {
      const a0 = k.rr(0, TAU);
      for (const r of [4, 3, 2.2]) for (let n = 0; n < 8; n++) { const x = q.x + Math.sin(a0 + n * .785) * r, z = q.z + Math.cos(a0 + n * .785) * r; if (k.openAt(x, z)) return { x, z, y: ground(x, z) }; }
      return { x: q.x, z: q.z + 1.6, y: ground(q.x, q.z + 1.6) };
    });
    const objs = [];
    const base = i => 2 + i * 3, caught = () => [0, 1, 2, 3].filter(i => i < count() && S[base(i) + 1] === 2).length;
    function lay(i) { const m = ctx.prop('nest', places[i].i, places[i].j, 'm:nest'); S[base(i)] = m?.id ?? 0; S[base(i) + 1] = 0; }
    return {
      build() {
        places.forEach((q, i) => {
          const bed = model(k.root, (b, l) => { for (let a = 0; a < 16; a++) { const t = a / 16 * TAU; b.box(Math.cos(t) * 1.3, .14 + (a % 2) * .08, Math.sin(t) * 1.3, .66, .22, .3, a % 2 ? '#5a4060' : '#7a5a70', 'bark', 0, -t + 1.57 + (a % 3 - 1) * .25, 0); if (a % 4 === 0) l.box(Math.cos(t) * 1.3, .32, Math.sin(t) * 1.3, .16, .16, .16, tone_); } });
          bed.position.set(q.x, q.y, q.z);
          const yolk = group(k.root);
          model(yolk, (b, l) => { l.box(0, .62, 0, .7, .5, .5, tone_); l.box(0, .62, 0, .5, .7, .5, tone_); l.box(0, .62, 0, .5, .5, .7, tone_); eyes(b, l, .68, .37, .15, .1); b.box(0, .44, .37, .22, .1, .03, '#3a1a2a'); b.box(0, 1.06, 0, .08, .24, .08, '#2a1a2a'); l.box(0, 1.22, 0, .14, .14, .14, WHITE); for (const e of [-1, 1]) { b.box(e * .18, .2, 0, .1, .3, .1, '#2a1a2a'); b.box(e * .18, .05, .08, .18, .1, .28, '#ff9a2a'); } });
          const spot = group(k.root, cores[i].x, cores[i].y, cores[i].z), d = k.dial(spot, 1.3, tone_), light = k.beacon(k.root, tone_);
          objs.push({ bed, core: yolk, spot, d, light });
        });
      },
      title: `Catch the ${core === 'yolk' ? 'Yolks' : 'Cores'}`, hint: `Smash one, then grab its ${core} before it grows right back`,
      start() { for (let i = 0; i < count(); i++) lay(i); k.spawnFoes(2 + S[1]); },
      intro() { say(`The ${what}`, `Smash my shell all you like. My ${CORE} has legs!`, tone_); },
      step(dt) {
        for (let i = 0; i < count(); i++) {
          const b = base(i);
          if (S[b + 1] === 0 && !byId(S[b])) { S[b + 1] = 1; S[b + 2] = loose(); }
          else if (S[b + 1] === 1) {
            S[b + 2] -= dt;
            if (loose() - S[b + 2] > .7 && near(cores[i].x, cores[i].z, 1.5).length) S[b + 1] = 2;
            else if (S[b + 2] <= 0) { warn({ x: cores[i].x, z: cores[i].z, r: 2.2, time: 1.1, color: tone_, dmg: 10, knock: 8 }); lay(i); }
          }
        }
        if (caught() >= count()) k.win();
      },
      view(dt) {
        objs.forEach((o, i) => {
          const b = base(i), st = S[b + 1], used = i < count() && S[0] > 0, q = places[i], y = cores[i];
          o.bed.visible = used && st !== 2;
          o.spot.visible = used && st === 1; o.light.show(used && st === 1);
          if (used && st === 1) {
            if (k.P[b + 1] !== 1) { k.fly(o.core, q, y, 4, .7); cheer(q.x, q.z, `GRAB THE ${CORE}!`, tone_); }
            o.core.visible = true; o.d.set(S[b + 2] / loose()); o.light.move(y.x, y.y, y.z);
            if (!k.flying(o.core)) { o.core.position.set(y.x, y.y + Math.abs(Math.sin(k.clock * 7)) * .35, y.z); o.core.rotation.z = Math.sin(k.clock * (S[b + 2] < 4 ? 26 : 9)) * .22; }
            if (Math.ceil(S[b + 2]) < Math.ceil(k.P[b + 2]) && S[b + 2] < 4) tone(900, 900, .06, 'square', .09);
          } else if (!k.flying(o.core)) o.core.visible = false;
          if (used && st === 2 && k.P[b + 1] === 1) { cheer(y.x, y.z, `${CORE} BAGGED!`, tone_); o.core.visible = false; }
          if (used && st === 0 && k.P[b + 1] === 1) { oops(y.x, y.z, 'It grew back!'); k.fly(o.core, y, q, 4, .6, () => { o.core.visible = false; }); }
        });
      },
      hud() {
        let t = 99;
        for (let i = 0; i < count(); i++) if (S[base(i) + 1] === 1) t = Math.min(t, S[base(i) + 2]);
        return t < 99 ? `GRAB THE ${CORE}! ${Math.ceil(t)}s · ${caught()} of ${count()}` : `Smash the ${plural(what)}: ${caught()} of ${count()}`;
      },
      target() {
        const list = [...Array(count()).keys()];
        return nearestMe(list.filter(i => S[base(i) + 1] === 1).map(i => cores[i])) ?? nearestMe(list.filter(i => S[base(i) + 1] === 0).map(i => places[i]));
      }
    };
  });

  /* ================= CAGES: free your friends. One "friend" is very much not ================= */
  // S: per cage (from 2): monster id, broken
  const cages = create('cages', 10, 'Jailbreak', 'Smash the cages. One captive is a fake: WAVE and watch who waves back', (k, p) => {
    const { S } = k, places = k.spots(4, 9, 0), who = word(p.who, null) ?? singular(word(p.thing, 'cousin')), fake = k.R() * 4 | 0;
    const names = k.shuffle(['Burp', 'Pickle', 'Snot', 'Mildred', 'Noodle', 'Pudding']).slice(0, 4).map(n => `${n} the ${who}`);
    const colour = tint(p.color, '#c8904a'), real = () => [0, 1, 2, 3].filter(i => i !== fake), need = () => num(p.count, 3, 1, 3);
    const objs = [], seen = [false, false, false, false];
    let helpT = 2;
    const base = i => 2 + i * 2, freed = () => real().filter(i => S[base(i) + 1]).length;
    return {
      build() {
        places.forEach((q, i) => {
          const hero = group(k.root, q.x, q.y, q.z); critter(hero, who, colour, 1.05);
          let tail = null, red = null;
          if (i === fake) {
            model(hero, b => { for (const e of [-1, 1]) b.box(e * .13, .9, .33, .24, .09, .05, '#1a1010', 'fur', 0, 0, e * -.3); b.box(0, 1.5, 0, .4, .12, .4, '#2a2a3a', 'cloth'); b.box(0, 1.66, 0, .24, .24, .24, '#2a2a3a', 'cloth'); });   // a very good disguise
            tail = group(hero, 0, .4, -.22); model(tail, b => { b.box(0, 0, -.34, .16, .16, .7, '#7a3a9a', 'scale'); b.box(0, .1, -.74, .3, .3, .2, '#b04ac0', 'scale'); });
            red = model(hero, (b, l) => { for (const e of [-1, 1]) l.box(e * .12, 1.06, .34, .16, .13, .03, '#ff1a3a'); });
          }
          const mark = k.hoop(k.root, 1.3, GREEN, .5); mark.position.set(q.x, q.y + .08, q.z);
          objs.push({ hero, tail, red, mark, t: 0 });
        });
      },
      start() { places.forEach((q, i) => { S[base(i)] = ctx.prop('cage', q.i, q.j, 'm:cage')?.id ?? 0; }); k.spawnFoes(3 + S[1] * 2); },
      intro() { say(names[(fake + 1) % 4], 'Psst! One of us is a FAKE. WAVE at us, the real ones wave back!', GREEN); },
      step() {
        for (let i = 0; i < 4; i++) {
          if (S[base(i) + 1] || byId(S[base(i)])) continue;
          S[base(i) + 1] = 1;
          if (i === fake) { k.spawnFoes(3 + S[1], places[i], 2, 9); warn({ x: places[i].x, z: places[i].z, r: 2.6, time: 1.2, color: '#b04ac0', dmg: 14, knock: 12 }); }
        }
        if (freed() >= need()) k.win();
      },
      view(dt) {
        helpT -= dt;
        objs.forEach((o, i) => {
          const q = places[i], out = S[base(i) + 1], true_ = i !== fake, hello = !out && emoting(q.x, q.z, 5, 2).length > 0;
          const stock = byId(S[base(i)])?.rig?.root?.children?.[0]?.children?.find(c => c.isGroup);
          if (stock) stock.visible = false;
          if (hello && !seen[i]) {
            seen[i] = true;
            if (true_) { say(names[i], 'HELLOOO! It is really me! Look, I am waving!', GREEN); ctx.floatText(q.x, q.y + 2.6, q.z, '*waves*', GREEN); chime(660); }
            else { say(names[i], '...uh. Beep? I mean... hello, fellow goblin.', '#d86ae8'); ctx.floatText(q.x, q.y + 2.6, q.z, 'FAKE!', RED); buzz(); }
          }
          if (!out) {
            o.hero.visible = S[0] > 0; o.mark.visible = false;
            o.hero.position.set(q.x, q.y + (true_ && hello ? Math.abs(Math.sin(k.clock * 10)) * .35 : 0), q.z);
            o.hero.rotation.y = Math.atan2(ctx.me.x - q.x, ctx.me.z - q.z);
            o.hero.rotation.z = true_ && hello ? Math.sin(k.clock * 12) * .18 : Math.sin(k.clock * 1.5 + i) * .05;
            if (o.tail) { o.tail.rotation.y = Math.sin(k.clock * 3.4) * .7; o.red.visible = seen[i] || Math.sin(k.clock * 1.3) > .94; }
          } else {
            if (!k.P[base(i) + 1]) {
              o.t = 0;
              if (true_) { cheer(q.x, q.z, 'FREE!', GREEN); say(names[i], 'Sweet freedom! And only mildly nibbled!', GREEN); }
              else { oops(q.x, q.z, 'SURPRISE!'); ctx.boom(q.x, q.y, q.z); say(`Definitely A ${who}`, 'SURPRISE! It was ME, a monster in a small hat!', '#d86ae8'); }
            }
            o.mark.visible = true_;
            o.t += dt;                                              // the freed one scampers off home
            o.hero.position.set(q.x, q.y + Math.abs(Math.sin(o.t * 11)) * .4, q.z + Math.max(0, o.t - 1) * 4); o.hero.rotation.set(0, 0, 0);
            o.hero.visible = true_ && o.t < 3.2;
          }
        });
        if (helpT <= 0 && S[0] === 1) { helpT = 3.5; const left = [0, 1, 2, 3].filter(i => !S[base(i) + 1]); if (left.length) { const i = left[Math.random() * left.length | 0]; ctx.floatText(places[i].x, places[i].y + 2.4, places[i].z, i === fake ? 'halp. normal halp.' : 'HELP!', WHITE); } }
      },
      hud() { return `Free the real ${plural(who)}: ${freed()} of ${need()} · one is a fake (WAVE at them)`; },
      target() { return nearestMe([0, 1, 2, 3].filter(i => !S[base(i) + 1] && !(i === fake && seen[i])).map(i => places[i])); }
    };
  });

  /* ================= CHAMPION: the giant stops for lunch. Steal the lunch ================= */
  // S: 2 champion id, 3 lunches thrown, 4 lunch loose, 5 lunch timer, 6 lunch spot, 7 champion's full health
  const champion = create('champion', 8, 'The Lunch Heist', 'Fight the giant. When it throws down lunch, steal it or it heals', (k, p) => {
    const { S } = k, lunches = k.spots(3, 9, 6), name = word(p.name ?? p.who, (typeof ctx.scene === 'function' ? ctx.scene()?.champ : null) ?? 'The Big One'), LOOSE = 10;
    let hat, lunch, spot, d, light, last = null;
    return {
      build() {
        hat = crown(k.root, 2); hat.visible = false;
        lunch = model(k.root, (b, l) => { const M = '#c0682a', D = '#a0501e', W = '#f8f2e4'; b.box(.3, .8, 0, 1, 1.24, 1.1, M, 'fur'); b.box(.3, .8, 0, 1.2, .96, .86, M, 'fur'); b.box(.88, .8, 0, .34, .84, .76, D, 'fur'); b.box(-.34, .72, 0, .5, .8, .76, D, 'fur'); b.box(-.66, .64, 0, .3, .48, .48, D, 'fur'); b.box(-1.14, .6, 0, .76, .26, .26, W, 'bone'); for (const y of [.42, .76]) b.box(-1.6, y, 0, .32, .34, .38, W, 'bone'); l.box(.3, 1.45, .1, .56, .05, .34, '#ffd8a0'); l.box(.5, 1.1, .56, .3, .14, .03, '#ffd8a0'); });
        lunch.scale.setScalar(1.15);
        spot = group(k.root); d = k.dial(spot, 1.6, RED); light = k.beacon(k.root, PINK, 3); lunch.visible = false;
      },
      start() {
        const m = ctx.champion(area_i(k), area_j(k));
        if (!m) { S[0] = 0; return; }
        S[2] = m.id; S[7] = m.max ?? m.hp; k.spawnFoes(2 + S[1]);
      },
      intro() { say(name, 'WHO DISTURBS MY LUNCH BREAK?', RED); },
      step(dt) {
        const m = byId(S[2]);
        if (!m) return k.win();
        S[7] = Math.max(S[7], m.max ?? 0, m.hp);
        const frac = m.hp / S[7];
        if (!S[4] && S[3] < 2 && frac < [.68, .36][S[3]]) {
          S[6] = S[3] % lunches.length; S[3]++; S[4] = 1; S[5] = LOOSE; k.spawnFoes(1 + S[1], m, 4, 14);
          warn({ x: m.x, z: m.z, r: 4.2, time: 1.3, color: RED, dmg: 16, knock: 16 });
        }
        if (S[4]) {
          S[5] -= dt;
          const q = lunches[S[6]];
          if (LOOSE - S[5] > .8 && near(q.x, q.z, 1.7).length) { S[4] = 0; S[5] = 0; ctx.drop(q.x, q.z, [40, 40, 43, 43, 43]); if ('stun' in m) m.stun = 4; }
          else if (S[5] <= 0) { S[4] = 0; m.hp = Math.min(S[7], m.hp + Math.round(S[7] * .2)); S[5] = -1; }
        }
      },
      view(dt) {
        const m = byId(S[2]), q = lunches[S[6] | 0];
        if (m) { const h = m.target?.height ?? 4; hat.visible = true; hat.position.set(m.x, m.y + h + .5 + Math.sin(k.clock * 3) * .12, m.z); hat.rotation.y = k.clock; last = m; }
        else hat.visible = false;
        spot.visible = !!S[4]; light.show(!!S[4]);
        if (S[4]) {
          spot.position.set(q.x, q.y, q.z); light.move(q.x, q.y, q.z); d.set(S[5] / LOOSE);
          if (!k.P[4]) { k.fly(lunch, last ?? k.middle, q, 6, .8); ctx.callout('STEAL ITS LUNCH!'); say(name, 'Hold on. Snack time. NOBODY touch my drumstick.', RED); }
          if (!k.flying(lunch)) { lunch.visible = true; lunch.position.set(q.x, q.y, q.z); lunch.rotation.y = k.clock * 1.4; }
        } else if (k.P[4]) {
          lunch.visible = false;
          if (S[5] < 0) { oops(last?.x ?? q.x, last?.z ?? q.z, 'CHOMP! It healed!'); say(name, 'Mmmm. Much better. Now, where was I? Ah yes, SQUASHING.', RED); }
          else { cheer(q.x, q.z, 'LUNCH STOLEN!', PINK); say(name, 'MY DRUMSTICK! You absolute MONSTERS!', RED); }
        }
      },
      won() { say(name, 'Defeated... on an empty stomach...', RED); const q = last ?? k.middle; lunch.visible = false; hat.visible = true; hat.position.set(q.x, ground(q.x, q.z), q.z); cheer(q.x, q.z, 'THE CROWN IS OURS!'); },
      hud() {
        if (S[4]) return `STEAL THE LUNCH! ${Math.ceil(S[5])}s`;
        const m = byId(S[2]);
        return `Topple ${name}${m && S[7] ? `: ${Math.max(1, Math.ceil(m.hp / S[7] * 100))}%` : ''}`;
      },
      target() { return S[4] ? lunches[S[6]] : byId(S[2]) ?? k.middle; }
    };
    function area_i(q) { return q.area.middle[0]; }
    function area_j(q) { return q.area.middle[1]; }
  });

  /* ================= SEAL: hold it down. It is ticklish and keeps hopping away ================= */
  // S: 2 progress 0..1, 3 which spot, 4 goblins on it, 5 in the air
  const seal = create('seal', 6, 'Hold It Down!', 'Stand on it to hold it. More goblins hold faster. It hops!', (k, p) => {
    const { S } = k, hold = () => num(p.seconds, 18, 8, 60), label = word(p.label, 'Great Seal'), colour = tint(p.color, GOLD);
    const places = [k.middle, ...k.spots(2, 10, 8)];
    let lid, d, rim, light, waveT = 2;
    return {
      build() {
        places.forEach(q => {
          const socket = model(k.root, (b, l) => { for (let a = 0; a < 14; a++) { const t = a / 14 * TAU; b.box(Math.cos(t) * 2.35, .16, Math.sin(t) * 2.35, .9, .32, .46, '#6a6478', 'stone', 0, -t + 1.57, 0); if (a % 2) l.box(Math.cos(t) * 2.35, .34, Math.sin(t) * 2.35, .2, .06, .2, colour); } });
          socket.position.set(q.x, q.y, q.z);
        });
        lid = group(k.root);
        model(lid, (b, l) => {
          for (const a of [0, 1, 2, 3]) b.box(0, .16 + a * .008, 0, 3.6, .22, 1.6, '#9a94ac', 'metal', 0, a * .785, 0);
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; l.box(Math.cos(a) * 1.45, .3, Math.sin(a) * 1.45, .34, .05, .14, colour, 'rune', 0, -a, 0); }
          b.box(0, .5, 0, 1.2, .5, 1.2, '#b8b2cc', 'stone', 0, .785, 0); l.box(0, .78, 0, .5, .12, .5, colour, 'plain', 0, .785, 0);
          for (const e of [-1, 1]) { l.box(e * .34, .56, .88, .34, .3, .06, WHITE); l.box(e * .34, .54, .92, .16, .16, .04, '#20101a'); b.box(e * .34, .76, .9, .44, .09, .08, '#3a3040', 'plain', 0, 0, e * .35); }
        });
        rim = group(k.root); d = k.dial(rim, 2.9, colour, .5); light = k.beacon(k.root, colour, 3.2);
      },
      start() { k.spawnFoes(3 + S[1]); },
      intro() { say(`The ${label}`, 'Stand on ME? How dare you! I am VERY ticklish!', colour); },
      step(dt) {
        const q = places[S[3] | 0];
        if (S[5] > 0) { S[5] = Math.max(0, S[5] - dt); return; }
        S[4] = near(q.x, q.z, 2.7).length;
        const third = Math.floor(S[2] * 3 + 1e-6) / 3;
        if (S[4]) S[2] = Math.min(1, S[2] + dt / hold() * (1 + .4 * (S[4] - 1)));
        else S[2] = Math.max(third, S[2] - dt / hold() * .35);
        if (S[4] && (waveT -= dt) <= 0) { waveT = 6; if (foes().length < 3 + S[1] * 2) k.spawnFoes(1 + S[1], q, 7, 18); }
        if (S[2] >= 1) return k.win();
        const next = Math.min(2, Math.floor(S[2] * 3 + 1e-6));
        if (next !== S[3]) { S[2] = next / 3; S[3] = next; S[5] = 1.4; S[4] = 0; ctx.blast({ x: q.x, z: q.z, r: 3, dmg: 6, knock: 14 }); }
      },
      view(dt) {
        const q = places[S[3] | 0], on = S[4] > 0;
        rim.position.set(q.x, q.y, q.z); d.set(S[2]); light.move(q.x, q.y, q.z); light.show(!on && !(S[5] > 0) && S[0] < 2);
        if (k.changed(3)) {
          const from = places[k.P[3] | 0];
          k.fly(lid, from, q, 8, 1.3, () => { ctx.shake(.35); tone(90, 40, .4, 'sawtooth', .18); ctx.ring(q.x, q.y + .2, q.z, colour, 4, .5); });
          ctx.boom(from.x, from.y, from.z); ctx.callout('IT HOPPED AWAY!'); say(`The ${label}`, S[3] === 1 ? 'Hee hee! Tickles! Catch me, short stuff!' : 'You AGAIN? Fine. One more hop!', colour);
        }
        if (!k.flying(lid)) {
          const rattle = on || S[0] === 2 ? .02 : .12;
          lid.position.set(q.x + Math.sin(k.clock * 37) * rattle * .4, q.y + (on ? .12 : .45 + Math.abs(Math.sin(k.clock * 13)) * .25), q.z);
          lid.rotation.set(Math.sin(k.clock * 23) * rattle, lid.rotation.y * .9, Math.cos(k.clock * 19) * rattle);
          if (S[0] === 1 && Math.random() < dt * (on ? 5 : 16)) { const a = Math.random() * TAU; ctx.emit(q.x + Math.cos(a) * 1.9, q.y + .5, q.z + Math.sin(a) * 1.9, [WHITE, colour], { n: 1, speed: .4, up: 2.4, g: -.6, life: 1, size: .16 }); }
        }
        if (Math.floor(S[2] * 10) > Math.floor(k.P[2] * 10)) tone(300 + S[2] * 600, 320 + S[2] * 600, .09, 'triangle', .08);
      },
      won() { const q = places[S[3] | 0]; lid.position.set(q.x, q.y + .05, q.z); lid.rotation.set(0, 0, 0); cheer(q.x, q.z, 'DONE!', colour); say(`The ${label}`, 'Okay, okay. I am calm. I am a calm... thing.', colour); },
      hud() { return S[5] > 0 ? `The ${label} hopped! Chase it!` : `Hold the ${label}: ${Math.floor(S[2] * 100)}%${S[4] > 1 ? ` · ${S[4]} goblins!` : ''}`; },
      target() { return places[S[3] | 0]; }
    };
  });

  /* ================= SURVIVE: time flies when you are dancing ================= */
  // S: 2 seconds left, 3 someone is dancing at the drum
  const survive = create('survive', 4, 'Outlast the Night', 'Stay alive. Dance by the drum and time flies faster', (k, p) => {
    const { S } = k, total = num(p.seconds, 45, 20, 90), label = word(p.label, 'the Long Night');
    const drum = k.spots(1, 4, 0)[0];
    let skin, glass, top, pile, waveT = 3, potT = 6, warned = false;
    return {
      build() {
        const g = group(k.root, drum.x, drum.y, drum.z);
        model(g, b => { b.box(0, .5, 0, 1.7, .9, 1.7, '#a8402a', 'wood'); b.box(0, .5, 0, 1.55, .9, 1.55, '#c85a3a', 'wood', 0, .785, 0); for (const y of [.14, .88]) { b.box(0, y, 0, 1.8, .14, 1.8, GOLD, 'metal'); b.box(0, y, 0, 1.66, .14, 1.66, GOLD, 'metal', 0, .785, 0); } });
        skin = model(g, b => { b.box(0, 1, 0, 1.6, .1, 1.6, '#f0e0c0', 'cloth'); b.box(0, 1, 0, 1.46, .11, 1.46, '#f0e0c0', 'cloth', 0, .785, 0); });
        k.hoop(g, 4, PINK, .55);
        glass = group(g, 0, 0, -2.4);
        model(glass, b => { for (const y of [.15, 3.45]) b.box(0, y, 0, 1.7, .3, 1.2, '#6a4020', 'wood'); for (const x of [-.75, .75]) b.box(x, 1.8, 0, .16, 3.2, .16, '#8a5a2a', 'bark'); for (const [y, w] of [[2.55, 1.1], [2.05, .6], [1.8, .26], [1.55, .6], [1.05, 1.1]]) for (const x of [-1, 1]) b.box(x * w / 2, y, .2, .07, .5, .07, '#bff2ff', 'metal'); });
        top = group(glass, 0, 1.85, 0); model(top, (b, l) => { l.box(0, .28, 0, .36, .55, .4, '#ffcf4a', 'sand'); l.box(0, .78, 0, .8, .5, .4, '#ffcf4a', 'sand'); });
        pile = group(glass, 0, .3, 0); model(pile, (b, l) => { l.box(0, .2, 0, 1.2, .4, .5, '#ffcf4a', 'sand'); l.box(0, .55, 0, .7, .3, .45, '#ffcf4a', 'sand'); });
      },
      start() { S[2] = total; k.spawnFoes(2 + S[1]); },
      intro() { say('Drum', `BOOM! Here comes ${label}! DANCE by me and time flies!`, PINK); },
      step(dt) {
        const dancing = emoting(drum.x, drum.z, 4.2, 1).length;
        S[3] = dancing ? 1 : 0;
        S[2] = Math.max(0, S[2] - dt * (dancing ? 2.4 + .3 * (dancing - 1) : 1));
        if (S[2] <= 0) return k.win();
        if ((waveT -= dt) <= 0) { waveT = 7; if (foes().length < 3 + S[1] * 3) k.spawnFoes(1 + S[1]); }
        if (S[2] < total - 8 && (potT -= dt) <= 0) {
          potT = 5.5;
          // only goblins in this job's own area are aimed at
          const b = k.area.box, list = alive().filter(q => !b || q.x > ctx.toWorld(b.i0) - .75 && q.x < ctx.toWorld(b.i1) + .75 && q.z > ctx.toWorld(b.j0) - .75 && q.z < ctx.toWorld(b.j1) + .75), q = list[Math.random() * list.length | 0];
          if (q) warn({ x: q.x, z: q.z, r: 1.8, time: 1.4, color: '#ffb02e', fx: 'boom', dmg: 9, knock: 9 });
        }
      },
      view(dt) {
        const f = clamp(S[0] ? S[2] / total : 1, 0, 1), dancing = !!S[3];
        top.scale.setScalar(Math.max(.01, f)); pile.scale.set(1, Math.max(.05, (1 - f) * 2.4), 1);
        skin.position.y = dancing ? Math.abs(Math.sin(k.clock * 9)) * .14 : 0;
        glass.rotation.z = dancing ? Math.sin(k.clock * 9) * .08 : 0;
        if (dancing) {
          if (Math.floor(k.clock * 3.4) !== Math.floor((k.clock - dt) * 3.4)) { tone(110, 60, .12, 'sine', .2); ctx.floatText(drum.x + Math.sin(k.clock * 5) * 2, drum.y + 2.5, drum.z, '♪', PINK); ctx.ring(drum.x, drum.y + .2, drum.z, PINK, 4.2, .3); }
          if (!k.P[3] && !warned) { warned = true; say('Drum', 'YES! Look at those hips! Time is FLYING!', PINK); }
        }
        if (Math.random() < dt * 12) ctx.emit(drum.x, drum.y + 2, drum.z - 2.4, '#ffcf4a', { n: 1, speed: .1, up: 0, g: 3, life: .5, size: .08 });
        for (const mark of [30, 15, 5]) if (S[0] === 1 && k.P[2] > mark && S[2] <= mark) { ctx.callout(mark === 5 ? 'ALMOST!' : `${mark} SECONDS`); tone(700, 700, .15, 'square', .1); }
      },
      won() { cheer(drum.x, drum.z, 'PHEW!'); say('Drum', 'It is over! You lived! I had my doubts, honestly.', PINK); },
      hud() { return `Survive ${label}: ${Math.ceil(S[2])}s${S[3] ? ' · DANCING! x2' : ' · dance by the drum!'}`; },
      target() { return drum; }
    };
  });

  /* ================= DEFEND: the precious thing, versus a parade of crumb rats ================= */
  // S: 2 time left, 3 nibbles, 4 parade clock, 5+6 rats dealt with (bits), 7 times ruined
  const defend = create('defend', 8, 'Guard It!', 'Run into rats to boot them. RAGE scares every rat nearby', (k, p) => {
    const { S } = k, total = num(p.seconds, 40, 20, 90), MAX = 48, BITES = 5;
    const what = word(p.what ?? p.thing, 'Great Cake'), colour = tint(p.color, GOLD), w = what.toLowerCase();
    const kind = /fire|flame|brazier|torch/.test(w) ? 'fire' : /kettle|pot|cauldron|soup|stew/.test(w) ? 'kettle' : /ladle|spoon|sword|hammer/.test(w) ? 'ladle' : /sapling|tree|sprout|flower/.test(w) ? 'tree' : /steam|dumpling|basket/.test(w) ? 'steamer' : 'cake';
    const cake = k.middle;
    const rats = Array.from({ length: MAX }, (_, i) => {       // each one's path is fixed, so every device agrees
      const a0 = i * 2.4 + k.rr(-.4, .4);
      for (let n = 0; n < 10; n++) { const a = a0 + n * .63, r = k.rr(8.5, 11); const x = cake.x + Math.sin(a) * r, z = cake.z + Math.cos(a) * r; if (k.openAt(x, z)) return { x, z, d: r }; }
      return { x: cake.x + Math.sin(a0) * 6, z: cake.z + Math.cos(a0) * 6, d: 6 };
    });
    const gap = () => 3.4 / (1 + .35 * (S[1] - 1)), born = i => 2 + i * gap(), walk = i => (rats[i].d - 1.6) / 1.5;
    const bit = i => Math.floor(S[5 + (i / 24 | 0)] / 2 ** (i % 24)) % 2 === 1;
    const setBit = i => { if (!bit(i)) S[5 + (i / 24 | 0)] += 2 ** (i % 24); };
    const pos = i => { const f = clamp((S[4] - born(i)) / walk(i), 0, 1) * (rats[i].d - 1.6) / rats[i].d, q = rats[i]; return { x: q.x + (cake.x - q.x) * f, z: q.z + (cake.z - q.z) * f, f: (S[4] - born(i)) / walk(i) }; };
    const out = i => S[4] >= born(i) && !bit(i);
    let body, face, pips = [], chunks = [], models = [], booted = [], waveT = 7, eek = 0;
    function precious(b, l) {
      if (kind === 'cake') {
        for (const [wd, y, h, c] of [[2.6, .64, .8, '#8a4a2a'], [2, 1.38, .68, '#f8d8a0'], [1.4, 1.99, .54, '#ff8ab8']]) { b.box(0, y, 0, wd, h, wd, c, 'cloth'); b.box(0, y + h / 2, 0, wd + .14, .16, wd + .14, '#fff6f0', 'snow'); for (let q = -wd / 2 + .2; q < wd / 2; q += .46) if (wd !== 2 || Math.abs(q) > .6) b.box(q, y + h / 2 - .2, wd / 2 + .05, .2, .34 + (Math.abs(q * 7) % .2), .08, '#fff6f0', 'snow'); }
        b.box(0, 2.6, 0, .24, .6, .24, colour, 'cloth'); l.box(0, 3.06, 0, .24, .38, .24, '#ffb02e', 'plain', 0, .785, 0); l.box(0, 3.14, 0, .12, .24, .12, '#fff6c8');
      } else if (kind === 'fire') {
        for (let a = 0; a < 4; a++) b.box(0, .5 + a * .03, 0, 2.4, .34, .34, '#6a4020', 'bark', 0, a * .785, 0);
        b.box(0, .34, 0, 2.2, .2, 2.2, '#4a4450', 'stone');
        l.box(0, 1.2, 0, 1.3, 1.2, 1.3, '#ff5a1f', 'plain', 0, .785, 0); l.box(0, 1.9, 0, .9, 1.1, .9, colour); l.box(0, 2.6, 0, .46, .8, .46, '#fff2a8', 'plain', 0, .785, 0);
      } else if (kind === 'kettle') {
        b.box(0, 1.2, 0, 2.2, 1.6, 2.2, '#34343f', 'metal'); b.box(0, 1.2, 0, 2.1, 1.7, 2.1, '#3a3a48', 'metal', 0, .785, 0); b.box(0, 2.1, 0, 2.5, .24, 2.5, colour, 'metal'); l.box(0, 2.24, 0, 2, .06, 2, '#e8902a');
        for (const e of [-1, 1]) b.box(e * .7, .34, 0, .4, .3, .4, '#26262e', 'metal');
      } else if (kind === 'ladle') {
        b.box(0, .6, 0, 2.2, .8, 1.4, '#4a4a58', 'metal'); b.box(0, 1.1, 0, 2.8, .26, 1.6, '#5a5a6a', 'metal');
        b.box(.5, 1.9, 0, .28, 1.8, .22, colour, 'metal', 0, 0, -.7); b.box(-.34, 1.42, 0, .9, .42, .9, colour, 'metal'); l.box(-.34, 1.66, 0, .6, .06, .6, '#fff6c0');
      } else if (kind === 'tree') {
        b.box(0, .4, 0, 2.4, .5, 2.4, '#6a4428', 'crack'); b.box(0, 1.4, 0, .4, 1.8, .4, '#8a5a30', 'bark');
        for (const [x, y, z, s] of [[0, 2.6, 0, 1.4], [-.7, 2.1, .2, .8], [.7, 2.2, -.2, .9]]) b.box(x, y, z, s, s * .8, s, colour, 'leaf');
      } else {
        for (const [y, wd] of [[.6, 2.4], [1.32, 2.2], [2.04, 2]]) { b.box(0, y, 0, wd, .64, wd, '#d8b06a', 'wood'); b.box(0, y, 0, wd * .92, .66, wd * .92, '#c89a54', 'wood', 0, .785, 0); b.box(0, y + .34, 0, wd + .14, .1, wd + .14, '#8a6030', 'wood'); }
        b.box(0, 2.56, 0, 1.4, .3, 1.4, colour, 'wood');
      }
    }
    return {
      build() {
        body = group(k.root, cake.x, cake.y, cake.z);
        model(body, (b, l) => { b.box(0, .12, 0, 3.2, .24, 3.2, '#c8ccd8', 'metal'); precious(b, l); });
        const front = { cake: 1.03, fire: .96, kettle: 1.13, ladle: .72, tree: .23, steamer: 1.13 }[kind];
        face = model(body, (b, l) => { eyes(b, l, 1.45, front + .02, kind === 'tree' ? .14 : .34, .15); b.box(0, 1.14, front + .02, .4, .1, .03, '#7a2a3a'); });
        for (let i = 0; i < 5; i++) { const g = group(body, 0, 0, 0); model(g, (b, l) => { l.box(0, 0, 0, .24, .34, .24, colour, 'plain', 0, .785, 0); l.box(0, 0, 0, .12, .46, .12, WHITE); }); pips.push(g); }
        for (let i = 0; i < BITES; i++) { const a = i / BITES * TAU + .5; chunks.push(model(body, (b, l) => { l.box(Math.sin(a) * 1.62, .46, Math.cos(a) * 1.62, .46, .3, .46, colour, 'plain', 0, a, 0); b.box(Math.sin(a) * 1.62, .7, Math.cos(a) * 1.62, .24, .22, .24, RED); })); }
        k.hoop(body, 2.4, colour, .5);
        for (let i = 0; i < MAX; i++) {
          const m = model(k.root, (b, l) => { b.box(0, .26, 0, .44, .36, .66, '#8a7a9a', 'fur'); b.box(0, .34, .44, .34, .3, .3, '#9a8aaa', 'fur'); for (const e of [-1, 1]) { b.box(e * .18, .56, .36, .2, .2, .06, '#e890a8'); l.box(e * .09, .4, .6, .07, .07, .03, '#ff2a3a'); b.box(e * .18, .06, .16, .12, .12, .2, '#e890a8'); b.box(e * .18, .06, -.2, .12, .12, .2, '#e890a8'); } b.box(0, .24, -.6, .08, .08, .6, '#e890a8', 'plain', .3, 0, 0); b.box(0, .3, .62, .1, .08, .08, '#e890a8'); b.box(0, .5, -.02, .3, .08, .3, WHITE, 'cloth'); });
          m.visible = false; models.push(m); booted.push(false);
        }
      },
      start() { S[2] = total; k.spawnFoes(1 + S[1]); },
      intro() { say(`The ${what}`, 'Eek! Rats! I am too young and important to be nibbled!', PINK); },
      step(dt) {
        S[2] = Math.max(0, S[2] - dt); S[4] += dt;
        if (S[2] <= 0) return k.win();
        const growl = alive().filter(q => q.emote === 4);
        for (let i = 0; i < MAX; i++) {
          if (!out(i)) continue;
          const q = pos(i);
          if (near(q.x, q.z, 1.35).length || growl.some(g => Math.hypot(g.x - q.x, g.z - q.z) < 6)) setBit(i);
          else if (q.f >= 1) { setBit(i); S[3]++; }
        }
        if (S[3] >= BITES) { S[3] = 0; S[7]++; S[2] = Math.max(S[2], total * .6); for (let i = 0; i < MAX; i++) if (out(i)) setBit(i); k.spawnFoes(2 + S[1], cake, 6, 16); }
        if (S[4] > born(MAX - 1) + walk(MAX - 1)) { S[4] = 0; S[5] = S[6] = 0; }
        if ((waveT -= dt) <= 0) { waveT = 11; if (foes().length < 2 + S[1] * 2) k.spawnFoes(1 + (S[1] > 2 ? 1 : 0), cake, 8, 18); }
      },
      view(dt) {
        eek = Math.max(0, eek - dt);
        const lit = Math.ceil(clamp(S[0] ? S[2] / total : 1, 0, 1) * 5);
        pips.forEach((g, i) => { const a = i / 5 * TAU + k.clock * .7; g.visible = i < lit; g.position.set(Math.sin(a) * 1.7, 3.3 + Math.sin(k.clock * 3 + i) * .14, Math.cos(a) * 1.7); });
        chunks.forEach((c, i) => { c.visible = i >= S[3]; });
        face.position.x = Math.sin(k.clock * (eek ? 30 : 1.7)) * (eek ? .1 : .05);
        body.rotation.z = eek ? Math.sin(k.clock * 34) * .06 : 0;
        for (let i = 0; i < MAX; i++) {
          const m = models[i];
          if (S[0] === 1 && out(i)) {
            const q = pos(i); m.visible = true; booted[i] = false;
            m.position.set(q.x, ground(q.x, q.z) + Math.abs(Math.sin(k.clock * 14 + i)) * .08, q.z); m.rotation.set(0, Math.atan2(cake.x - q.x, cake.z - q.z), 0); m.scale.setScalar(1.25);
          } else if (m.visible && !booted[i]) {
            booted[i] = true;
            if (S[0] === 2 || (S[3] > k.P[3] && pos(i).f >= 1)) { m.visible = false; continue; }
            const from = m.position, away = Math.atan2(from.x - cake.x, from.z - cake.z), to = { x: from.x + Math.sin(away) * 5, y: from.y, z: from.z + Math.cos(away) * 5 };
            ctx.floatText(from.x, from.y + 1.4, from.z, 'SQUEAK!', WHITE); tone(1400, 2200, .12, 'square', .07); sparkle(from.x, from.z, [WHITE, '#e890a8'], 8);
            k.fly(m, from, to, 3, .6, () => { m.visible = false; });
          } else if (m.visible) m.rotation.x += dt * 16;
        }
        if (k.rose(3)) { eek = 1.2; oops(cake.x, cake.z, 'CHOMP!'); if (S[3] === 1) say(`The ${what}`, 'OW! They nibbled me! Do something, you lumps!', PINK); }
        if (k.rose(7)) { oops(cake.x, cake.z, 'RUINED!'); ctx.callout('START IT AGAIN!'); say(`The ${what}`, 'I got better. Try not to let that happen twice.', PINK); }
        if (S[0] === 1 && lit < Math.ceil(k.P[2] / total * 5) && lit < 5) { tone(880, 440, .2, 'triangle', .1); ctx.floatText(cake.x, cake.y + 3.8, cake.z, 'pff', colour); }
      },
      won() { cheer(cake.x, cake.z, 'SAVED!', colour); say(`The ${what}`, 'My heroes! You may each have ONE crumb.', PINK); },
      hud() { return `Guard the ${what} ${Math.ceil(S[2])}s · nibbles ${S[3]}/${BITES} · RAGE scares rats`; },
      target() { const list = []; for (let i = 0; i < MAX; i++) if (out(i)) list.push(pos(i)); return nearestMe(list) ?? cake; }
    };
  });

  /* ================= COLLECT: the ingredients have legs, and opinions ================= */
  // S: per item (from 2): 0..2 perch it is on, +4 when puffed out, 9 caught
  const collect = create('collect', 9, 'Runaways', 'They flee! Chase them tired, corner with two goblins, or WAVE', (k, p) => {
    const { S } = k, count = num(p.count, 5, 2, 7), thing = noun(p, 'ingredient'), colour = tint(p.color, GOLD);
    const shape = shapeOf(thing, null), mixed = k.shuffle(['onion', 'carrot', 'fish', 'cheese', 'pepper', 'mushroom', 'egg']);
    const pool = k.spots(12, 4.5, 0);
    const perches = Array.from({ length: count }, (_, i) => {
      const out = [pool[i % pool.length]];
      while (out.length < 3) { const last = out.at(-1); const fit = k.shuffle(pool.filter(q => !out.includes(q) && Math.hypot(q.x - last.x, q.z - last.z) > 5 && Math.hypot(q.x - last.x, q.z - last.z) < 16)); out.push(fit[0] ?? pool[(i + out.length * 3) % pool.length]); }
      return out;
    });
    const got = i => S[2 + i] === 9, perch = i => perches[i][got(i) ? 0 : S[2 + i] % 4], tired = i => S[2 + i] >= 4 || S[2 + i] % 4 === 2;
    const objs = [], cool = [];
    return {
      build() {
        for (let i = 0; i < count; i++) {
          const g = group(k.root), body = group(g, 0, .34, 0), kind = shape ?? mixed[i % mixed.length]; item(body, kind, 1.5);
          const [eyeY, eyeZ] = FACES[kind] ?? [.7, .46];
          model(body, (b, l) => eyes(b, l, eyeY, eyeZ, .18, .11));
          const legs = [-1, 1].map(e => { const l = group(g, e * .17, .38, 0); model(l, b => { b.box(0, -.18, 0, .1, .38, .1, '#3a2a3a'); b.box(0, -.36, .08, .18, .08, .28, '#c85a3a'); }); return l; });
          const light = k.beacon(k.root, colour, 2.4);
          objs.push({ g, body, legs, light, t: 0 });
        }
      },
      start() { k.spawnFoes(2 + S[1] * 2); },
      intro() { say(`The ${plural(thing)}`, 'Stew?! Nobody said anything about STEW! Leg it!', GREEN); },
      step(dt) {
        let n = 0;
        for (let i = 0; i < count; i++) {
          if (got(i)) { n++; continue; }
          cool[i] = Math.max(0, (cool[i] ?? 0) - dt);
          const q = perch(i), at = S[2 + i] % 4;
          if (cool[i] > 0) continue;
          if (!tired(i) && (emoting(q.x, q.z, 6, 2).length || near(q.x, q.z, 5.5).length >= 2)) S[2 + i] = at + 4;
          if (tired(i)) { if (near(q.x, q.z, 1.5).length) { S[2 + i] = 9; n++; } }
          else if (near(q.x, q.z, 3).length) { S[2 + i] = at + 1; cool[i] = 1.1; }
        }
        if (n >= count) k.win();
      },
      view(dt) {
        objs.forEach((o, i) => {
          const q = perch(i), was = k.P[2 + i];
          o.light.show(!got(i) && S[0] > 0);
          if (got(i)) {
            if (was !== 9 && o.g.visible) { const from = perches[i][was % 4]; cheer(from.x, from.z, 'GOTCHA!', GREEN); k.fly(o.g, from, { x: ctx.me.x, y: ctx.me.y + 1, z: ctx.me.z }, 3, .5, () => { o.g.visible = false; }); }
            else if (!k.flying(o.g)) o.g.visible = false;
            return;
          }
          if (was !== 9 && was % 4 !== S[2 + i] % 4) { const from = perches[i][was % 4]; k.fly(o.g, from, q, 3.2, .7); ctx.floatText(from.x, from.y + 1.8, from.z, ['NOPE!', 'EEK!', 'NOT TODAY!'][i % 3], WHITE); tone(600, 1300, .18, 'square', .08); }
          if (!k.flying(o.g)) o.g.position.set(q.x, q.y, q.z);
          o.g.visible = S[0] > 0;
          const puff = tired(i), fast = k.flying(o.g);
          o.g.rotation.y = fast ? o.g.rotation.y + dt * 14 : Math.atan2(ctx.me.x - q.x, ctx.me.z - q.z);
          o.body.position.y = .34 + (puff ? Math.sin(k.clock * 7) * .05 - .12 : Math.abs(Math.sin(k.clock * 4 + i)) * .12);
          o.body.scale.y = puff ? .85 + Math.sin(k.clock * 7) * .07 : 1;
          o.legs.forEach((l, s) => { l.rotation.x = fast ? Math.sin(k.clock * 30 + s * 3) : puff ? (s ? -1.1 : 1.1) : Math.sin(k.clock * 4 + s * 3 + i) * .2; });
          o.light.move(q.x, q.y, q.z);
          if (puff && (o.t -= dt) <= 0) { o.t = .5; ctx.emit(q.x, q.y + 1.7, q.z, BLUE, { n: 2, speed: 1.4, up: 1, g: 8, life: .5, size: .1 }); if (was !== 9 && !(was >= 4 || was % 4 === 2)) ctx.floatText(q.x, q.y + 2.2, q.z, '*puff puff*', BLUE); }
        });
      },
      won() { say('Nib', `All ${count} caught! Into the sack, you wiggly things!`, GREEN); },
      hud() { let n = 0; for (let i = 0; i < count; i++) n += got(i) ? 1 : 0; return `Catch the ${plural(thing)}: ${n} of ${count} · they run!`; },
      target() { const list = []; for (let i = 0; i < count; i++) if (!got(i)) list.push(perch(i)); return nearestMe(list); }
    };
  });

  /* ================= LIGHT: wake every one of them before the Snuffer tucks them back in ================= */
  // S: 2..5 charge of each, 6 ghost x, 7 ghost z, 8 ghost sulking, 9 snuffing time
  const light = create('light', 10, 'Lights On!', 'Stand by each until it wakes. Run into the Snuffer to shoo him off', (k, p) => {
    const { S } = k, count = () => num(p.count, S[1] > 2 ? 4 : 3, 2, 4);
    const what = noun(p, 'brazier'), thing = what.toLowerCase(), colour = tint(p.color, GOLD);
    const kind = /bell/.test(thing) ? 'bell' : /lantern|lamp/.test(thing) ? 'lantern' : /mush|shroom/.test(thing) ? 'mushroom' : /mirror/.test(thing) ? 'mirror' : 'brazier';
    const places = k.spots(4, 9, 0);
    const lair = k.spots(8, 3, 0).reduce((b, q) => (Math.min(...places.map(s => Math.hypot(s.x - q.x, s.z - q.z))) > Math.min(...places.map(s => Math.hypot(s.x - b.x, s.z - b.z))) ? q : b));
    const objs = []; let ghost, zz = 0;
    const lit = i => S[2 + i] >= 1, howMany = () => [0, 1, 2, 3].filter(i => i < count() && lit(i)).length;
    const note = i => [392, 494, 587, 784][i];
    return {
      build() {
        places.forEach((q, i) => {
          const g = group(k.root, q.x, q.y, q.z), swing = group(g, 0, kind === 'bell' ? 2.9 : 0, 0);
          model(g, b => {
            if (kind === 'bell') { for (const x of [-1.1, 1.1]) b.box(x, 1.6, -.2, .34, 3.2, .34, '#6a4a2a', 'bark'); b.box(0, 3.15, -.2, 2.8, .34, .4, '#8a5a2a', 'wood'); }
            else if (kind === 'brazier') { b.box(0, .2, 0, 1, .4, 1, '#5a5a6a', 'stone'); b.box(0, .8, 0, .36, .9, .36, '#4a4a5a', 'metal'); b.box(0, 1.35, 0, 1.3, .34, 1.3, '#8a6a3a', 'metal'); }
            else if (kind === 'lantern') { b.box(0, 1.3, -.45, .22, 2.6, .22, '#4a3a30', 'bark'); b.box(0, 2.55, -.05, .18, .18, 1, '#4a3a30', 'wood'); }
            else if (kind === 'mirror') { b.box(0, .2, 0, 1.4, .4, .8, '#6a5a7a', 'stone'); b.box(0, 1.7, -.2, 1.7, 2.6, .24, '#c8a85a', 'metal'); b.box(0, 1.7, -.06, 1.34, 2.24, .06, '#2a3450'); b.box(0, 3.14, -.2, .7, .34, .3, '#c8a85a', 'metal'); }
            else b.box(0, .7, 0, .6, 1.4, .6, '#f0e0d8', 'cloth');
          });
          let on;
          if (kind === 'bell') { model(swing, b => { b.box(0, -.3, -.2, .5, .34, .5, GOLD, 'metal'); b.box(0, -.75, -.2, .9, .6, .9, GOLD, 'metal'); b.box(0, -1.12, -.2, 1.2, .2, 1.2, '#c8a02a', 'metal'); b.box(0, -1.34, -.2, .22, .3, .22, '#6a4020'); }); on = model(swing, (b, l) => { l.box(0, -.7, .27, .5, .2, .03, '#fff6c8'); for (const e of [-1, 1]) l.box(e * .2, -.55, .27, .12, .1, .03, '#20101a'); }); }
          else if (kind === 'brazier') on = model(swing, (b, l) => { l.box(0, 1.75, 0, .7, .6, .7, '#ff6a1f', 'plain', 0, .785, 0); l.box(0, 2.15, 0, .42, .6, .42, colour); l.box(0, 2.5, 0, .2, .36, .2, '#fff2a8', 'plain', 0, .785, 0); });
          else if (kind === 'lantern') { model(swing, b => { for (const y of [1.55, 2.35]) b.box(0, y, .35, .74, .14, .74, '#3a3a4a', 'metal'); for (const x of [-.3, .3]) for (const z of [.05, .65]) b.box(x, 1.95, z, .08, .8, .08, '#3a3a4a', 'metal'); }); on = model(swing, (b, l) => l.box(0, 1.95, .35, .46, .66, .46, colour)); }
          else if (kind === 'mirror') on = model(swing, (b, l) => { l.box(0, 1.7, -.01, 1.28, 2.18, .02, colour); l.box(-.2, 2.1, .02, .22, 1, .02, WHITE, 'plain', 0, 0, -.6); for (const e of [-1, 1]) l.box(e * .26, 1.7, .03, .16, .24, .02, '#20284a'); l.box(0, 1.3, .03, .4, .08, .02, '#20284a'); });
          else { model(swing, b => { b.box(0, 1.6, 0, 2.2, .5, 2.2, '#5a3a7a'); b.box(0, 2, 0, 1.4, .4, 1.4, '#5a3a7a'); }); on = model(swing, (b, l) => { l.box(0, 1.64, 0, 2.3, .4, 2.3, PINK); l.box(0, 2.06, 0, 1.5, .34, 1.5, PINK); for (const [x, z] of [[-.6, .7], [.7, .3], [0, -.4]]) l.box(x, 2.25, z, .34, .12, .34, WHITE); }); }
          const d = k.dial(g, 2.2, colour), beam = k.beacon(k.root, '#8ac8ff', 3.8);
          objs.push({ g, swing, on, d, beam });
        });
        ghost = group(k.root);
        model(ghost, (b, l) => { l.box(0, 1.1, 0, 1, .8, .8, '#e8f0ff', 'cloth'); l.box(0, 1.6, 0, .76, .4, .66, '#e8f0ff', 'cloth'); for (let i = -1; i <= 1; i++) l.box(i * .34, .6 - Math.abs(i) * .08, 0, .26, .36, .6, '#d0d8f0', 'cloth'); for (const e of [-1, 1]) { l.box(e * .22, 1.4, .42, .22, .06, .03, '#20284a'); l.box(e * .66, 1.05, .1, .34, .18, .18, '#d0d8f0', 'cloth', 0, 0, e * .5); } l.box(0, 1.14, .42, .16, .14, .03, '#4a3a6a'); b.box(0, 1.95, 0, .7, .26, .7, '#8a6a3a', 'metal'); b.box(0, 2.2, 0, .46, .26, .46, '#a8844a', 'metal'); b.box(.06, 2.44, 0, .22, .26, .22, '#c8a060', 'metal'); b.box(.9, 1.5, .2, .1, 1.4, .1, '#8a5a2a', 'wood', 0, 0, -.3); b.box(1.12, 2.2, .2, .44, .34, .44, '#a8844a', 'metal', 0, 0, -.3); });
        ghost.position.set(lair.x, lair.y, lair.z); ghost.visible = false;
      },
      start() { S[6] = lair.x; S[7] = lair.z; k.spawnFoes(2 + S[1]); },
      intro() { say('The Snuffer', `Shhh. Bedtime. Every ${what} you wake, I tuck back in.`, '#a8c8ff'); },
      step(dt) {
        let n = 0;
        for (let i = 0; i < count(); i++) {
          const q = places[i];
          if (!lit(i)) {
            const who = near(q.x, q.z, 2.4).length;
            S[2 + i] = who ? Math.min(1, S[2 + i] + dt * (1 + .6 * (who - 1)) / 2) : Math.max(0, S[2 + i] - dt * .2);
          }
          if (lit(i)) n++;
        }
        if (n >= count()) return k.win();
        let gx = S[6], gz = S[7];
        if (S[8] <= 0 && n && (near(gx, gz, 1.7).length || alive().some(q => q.emote === 4 && Math.hypot(q.x - gx, q.z - gz) < 6))) { S[8] = S[1] > 1 ? 8 : 10; S[9] = 0; }
        S[8] = Math.max(0, S[8] - dt);
        let goal = lair, i = -1;
        if (S[8] <= 0 && n) {
          let best = 1e9;
          places.forEach((q, j) => { const d = Math.hypot(q.x - gx, q.z - gz); if (j < count() && lit(j) && d < best) { best = d; i = j; goal = q; } });
        }
        const dx = goal.x - gx, dz = goal.z - gz, d = Math.hypot(dx, dz), speed = S[8] > 0 ? 6 : 1.7;
        if (d > 1.2) { const step = Math.min(d - 1.1, speed * dt); gx += dx / d * step; gz += dz / d * step; S[9] = 0; }
        else if (i >= 0) { S[9] += dt; if (S[9] >= 3) { S[2 + i] = 0; S[9] = 0; } }
        S[6] = gx; S[7] = gz;
      },
      view(dt) {
        objs.forEach((o, i) => {
          const q = places[i], used = i < count() && (S[0] > 0), on = lit(i);
          o.g.visible = used; o.beam.show(used && !on); o.beam.move(q.x, q.y, q.z);
          if (!used) return;
          o.on.visible = on || (kind === 'bell' && S[2 + i] > .5); o.d.set(S[2 + i]);
          o.swing.rotation.z = kind === 'bell' ? Math.sin(k.clock * 7 + i) * (on ? .35 : S[2 + i] * .2) : 0;
          if (kind === 'brazier' && on) o.on.scale.y = 1 + Math.sin(k.clock * 17 + i) * .06;
          if (on && k.P[2 + i] < 1) { cheer(q.x, q.z, kind === 'bell' ? 'BONG!' : 'AWAKE!', colour); tone(note(i), note(i), 1.2, 'triangle', .14); ctx.fx.pillar(q.x, q.y, q.z, colour, 1, 10, .7); }
          if (!on && k.P[2 + i] >= 1) { oops(q.x, q.z, 'snuffed...'); say('The Snuffer', 'There there. Nighty night.', '#a8c8ff'); }
          if (on && Math.random() < dt * 3) sparkle(q.x, q.z, [GOLD, '#fff2a8'], 2, 2, 2.4, 1);
          if (kind === 'bell' && on && Math.floor((k.clock + i * .5) / 2.2) !== Math.floor((k.clock - dt + i * .5) / 2.2)) tone(note(i), note(i), .5, 'triangle', .05);
        });
        ghost.visible = S[0] === 1 && howMany() > 0;
        if (ghost.visible) {
          const px = ghost.position.x, pz = ghost.position.z;
          k.glide(ghost, S[6], S[7], dt, 8);
          ghost.position.y += .25 + Math.sin(k.clock * 2.4) * .2;
          const dx = S[6] - px, dz = S[7] - pz;
          if (Math.hypot(dx, dz) > .02) ghost.rotation.y = Math.atan2(dx, dz);
          ghost.rotation.z = S[8] > 0 ? Math.sin(k.clock * 20) * .2 : S[9] > 0 ? Math.sin(k.clock * 8) * .15 : 0;
          if (S[8] > 0 && k.P[8] <= 0) { oops(S[6], S[7], 'BOOP!'); say('The Snuffer', 'RUDE! I will sulk. Briefly. Then I am coming back.', '#a8c8ff'); }
          if ((zz -= dt) <= 0) { zz = S[9] > 0 ? .4 : 1.4; ctx.floatText(S[6], ground(S[6], S[7]) + 3, S[7], S[9] > 0 ? 'snuffing...' : 'z', '#a8c8ff'); }
        }
      },
      won() { say('The Snuffer', 'Oh, FINE. Stay up all night then. See if I care.', '#a8c8ff'); },
      hud() { return `Wake the ${plural(what)}: ${howMany()} of ${count()}${S[9] > 0 ? ' · SHOO THE SNUFFER!' : ' · all at once'}`; },
      target() { if (S[9] > 0) return { x: S[6], z: S[7] }; return nearestMe(places.filter((q, i) => i < count() && !lit(i))); }
    };
  });

  /* ================= ESCORT: walk a nervous, hungry stew pot home ================= */
  // S: 2 distance walked, 3 mood 0 walking 1 scared 2 hungry 3 waiting, 4 snacks eaten, 5 bravery, 6 ambushes
  const escort = create('escort', 7, 'Walk Them Home', 'Stay close. WAVE makes them brave. Fetch a snack when they sulk', (k, p) => {
    const { S } = k, name = word(p.name ?? p.who, 'Sir Slosh the pot'), label = word(p.label, 'home'), colour = tint(p.color, '#ffb060');
    const where_ = label === 'home' ? 'home' : `to ${label}`;
    const n_ = name.toLowerCase(), kind = /worm|caterpillar|snake/.test(n_) ? 'worm' : /jelly|slime|blob/.test(n_) ? 'jelly' : /ghost|spirit|granny/.test(n_) ? 'ghost' : 'pot';
    const low = k.area.cells.reduce((b, c) => (c[1] - Math.abs(c[0] - k.area.ci) * .4 > b[1] - Math.abs(b[0] - k.area.ci) * .4 ? c : b));
    const high = k.area.cells.reduce((b, c) => (c[1] + Math.abs(c[0] - k.area.ci) * .4 < b[1] + Math.abs(b[0] - k.area.ci) * .4 ? c : b));
    const side = k.spots(8, 4, 0), flip = k.R() < .5 ? -1 : 1;
    const bend = (up) => side.reduce((b, q) => { const score = s => s.x * flip * (up ? -1 : 1) - Math.abs(s.z - (k.middle.z + (up ? -5 : 5))) * 1.5; return score(q) > score(b) ? q : b; });
    const way = k.route([k.at(low), bend(false), bend(true), k.at(high)]);
    const home = way.at(way.len);
    const snacks = [.34, .68].map(f => { const q = way.at(way.len * f); const fit = side.filter(s => { const d = Math.hypot(s.x - q.x, s.z - q.z); return d > 6 && d < 14; }); return fit[0] ?? side.reduce((b, s) => (Math.abs(Math.hypot(s.x - q.x, s.z - q.z) - 8) < Math.abs(Math.hypot(b.x - q.x, b.z - q.z) - 8) ? s : b)); });
    let pot, body, lid, legs = [], face, snack, light, flag, moaned = 0;
    const where = () => way.at(S[2]);
    return {
      build() {
        const marks = model(k.root, (b, l) => { for (let d = 1.6; d < way.len - 1; d += 1.6) { const q = way.at(d); l.box(q.x, ground(q.x, q.z) + .05, q.z, .24, .05, .34, '#d8b060', 'plain', 0, q.face, 0); } });
        marks.name = 'trail';
        flag = model(k.root, (b, l) => { b.box(0, .14, 0, 2.6, .28, 2.6, '#8a8290', 'stone'); b.box(-1.1, 1.6, -1, .18, 3.2, .18, '#6a4a2a', 'bark'); l.box(-.45, 2.7, -1, 1.2, .8, .08, colour, 'cloth'); for (const x of [-.6, 0, .6]) l.box(x, .3, .2, .3, .1, .3, colour, 'plain', 0, x, 0); });
        flag.position.set(home.x, ground(home.x, home.z), home.z);
        pot = group(k.root); body = group(pot, 0, 1.15, 0); lid = group(body, 0, .95, 0); legs = [];
        if (kind === 'pot') {
          model(body, (b, l) => { b.box(0, 0, 0, 1.7, 1.1, 1.5, '#34343f', 'metal'); b.box(0, -.06, 0, 1.5, 1.3, 1.3, '#3a3a48', 'metal'); b.box(0, .62, 0, 1.9, .2, 1.7, '#55556a', 'metal'); l.box(0, .72, 0, 1.5, .06, 1.3, colour); for (const e of [-1, 1]) b.box(e * 1, .2, 0, .22, .4, .5, '#55556a', 'metal'); });
          face = model(body, (b, l) => { eyes(b, l, .1, .78, .32, .17); b.box(0, -.3, .78, .5, .12, .04, '#e88a8a'); });
          model(lid, b => { b.box(0, 0, 0, 1.5, .16, 1.3, '#66667c', 'metal'); b.box(0, .2, 0, .34, .26, .34, '#c8502a', 'wood'); });
          legs = [-1, 1].map(e => { const l = group(pot, e * .42, .7, 0); model(l, b => { b.box(0, -.3, 0, .2, .6, .2, '#e8a02a', 'scale'); b.box(0, -.64, .18, .26, .12, .5, '#e8a02a'); for (const t of [-.2, .2]) b.box(t, -.64, .12, .14, .1, .36, '#e8a02a', 'plain', 0, t * 2, 0); }); return l; });
        } else if (kind === 'worm') {
          legs = [0, 1, 2, 3].map(n => { const seg = group(pot, 0, .45, -.2 - n * .72); model(seg, b => { b.box(0, 0, 0, .86 - n * .1, .8 - n * .1, .72, n % 2 ? '#c8e86a' : colour, 'scale'); for (const e of [-1, 1]) b.box(e * .28, -.44 + n * .03, 0, .18, .16, .24, '#5a7a2a'); }); return seg; });
          model(body, b => { b.box(0, 0, .2, 1.1, 1, 1, colour, 'scale'); for (const e of [-1, 1]) { b.box(e * .26, .7, .2, .09, .5, .09, '#5a7a2a', 'plain', 0, 0, e * -.3); b.box(e * .36, .98, .2, .2, .2, .2, '#ff8ab0'); } });
          face = model(body, (b, l) => { eyes(b, l, .08, .72, .22, .14); b.box(0, -.26, .72, .34, .1, .04, '#4a2a2a'); for (const e of [-1, 1]) b.box(e * .26, .08, .76, .4, .4, .04, '#6a4020', 'wood'); b.box(0, .1, .76, .14, .06, .04, '#6a4020'); });
        } else if (kind === 'jelly') {
          model(body, (b, l) => { l.box(0, .1, 0, 1.6, .7, 1.6, colour); l.box(0, .56, 0, 1.2, .34, 1.2, colour); l.box(0, .8, 0, .66, .2, .66, WHITE); l.box(0, -.3, 0, 1.8, .18, 1.8, WHITE); });
          face = model(body, (b, l) => { eyes(b, l, .14, .83, .3, .17); b.box(0, -.12, .83, .24, .14, .03, '#5a1a4a'); });
          legs = [-.55, -.18, .18, .55].map((x, n) => { const t = group(body, x, -.34, n % 2 ? .3 : -.3); model(t, (b, l) => { for (let q = 0; q < 3; q++) l.box((q % 2) * .1, -.18 - q * .26, 0, .14, .28, .14, colour); }); return t; });
        } else {
          model(body, (b, l) => { l.box(0, .1, 0, 1, 1.2, .8, '#e0f4ec', 'cloth'); for (let i = -1; i <= 1; i++) l.box(i * .34, -.66 + Math.abs(i) * .08, 0, .26, .36, .62, '#c0e0d8', 'cloth'); l.box(0, .98, 0, .84, .66, .68, '#e8f8f2'); b.box(0, 1.44, -.1, .54, .34, .5, '#c8c8d8', 'fur'); b.box(0, .5, .06, 1.1, .3, .9, colour, 'cloth'); b.box(.86, -.1, .1, .5, .46, .26, '#8a2a4a', 'cloth'); b.box(.86, .26, .1, .3, .24, .08, '#c8a85a', 'metal'); });
          face = model(body, (b, l) => { eyes(b, l, 1, .36, .2, .1); for (const e of [-1, 1]) b.box(e * .2, 1, .4, .3, .24, .02, '#c8a85a', 'metal', 0, 0, 0); eyes(b, l, 1, .42, .2, .08); b.box(0, .76, .36, .22, .06, .03, '#3a5a5a'); });
        }
        const p0 = way.at(0); pot.position.set(p0.x, ground(p0.x, p0.z), p0.z);
        snack = item(k.root, 'carrot', 1.8); snack.visible = false; lid.visible = kind === 'pot'; light = k.beacon(k.root, GOLD, 3.6);
      },
      start() { k.spawnFoes(1 + S[1], where(), 9, 25); },
      intro() { say(name, `Walk me ${where_}? I scare VERY easily. Just so you know.`, colour); },
      step(dt) {
        const q = where(), company = near(q.x, q.z, 6.5).length;
        S[5] = Math.max(0, S[5] - dt);
        if (emoting(q.x, q.z, 5, 2).length) S[5] = 4;
        if (S[6] < 3 && S[2] > way.len * [.15, .48, .8][S[6]]) { S[6]++; k.spawnFoes(1 + S[1], q, 6, 13); }
        if (S[4] < 2 && S[2] >= way.len * [.34, .68][S[4]]) {
          S[3] = 2;
          const s = snacks[S[4]];
          if (near(s.x, s.z, 1.5).length) { S[4]++; S[3] = 0; }
          return;
        }
        S[3] = !company ? 3 : S[5] <= 0 && foes().some(m => Math.hypot(m.x - q.x, m.z - q.z) < 3.4) ? 1 : 0;
        if (S[3] === 0) S[2] = Math.min(way.len, S[2] + dt * (1.6 + .3 * (company - 1) + (S[5] > 0 ? .9 : 0)));
        if (S[2] >= way.len) k.win();
      },
      view(dt) {
        const q = where(), px = pot.position.x, pz = pot.position.z, mood = S[3];
        if (S[0] === 0) return;
        k.glide(pot, q.x, q.z, dt, 9);
        const walking = Math.hypot(pot.position.x - px, pot.position.z - pz) > .005, hungry = mood === 2;
        pot.rotation.y = walking ? q.face : pot.rotation.y + (Math.atan2(ctx.me.x - q.x, ctx.me.z - q.z) - pot.rotation.y) * Math.min(1, dt * 3);
        if (kind === 'pot') legs.forEach((l, i) => { l.rotation.x = walking ? Math.sin(k.clock * (S[5] > 0 ? 15 : 10) + i * 3.14) * .7 : hungry ? -1.5 : 0; });
        else if (kind === 'worm') legs.forEach((l, i) => { l.position.y = .45 + (walking ? Math.abs(Math.sin(k.clock * 8 - i * .9)) * .34 : 0); });
        else if (kind === 'jelly') legs.forEach((l, i) => { l.rotation.z = Math.sin(k.clock * (walking ? 9 : 3) + i) * .35; });
        const float = kind === 'ghost' || kind === 'jelly';
        body.position.y = hungry ? .62 : mood === 1 ? .85 : 1.15 + (float ? .3 + Math.sin(k.clock * 3) * .18 : walking ? Math.abs(Math.sin(k.clock * 10)) * .12 : 0) - (kind === 'worm' ? .5 : 0);
        body.rotation.z = mood === 1 ? Math.sin(k.clock * 34) * .07 : walking ? Math.sin(k.clock * 10) * .07 : 0;
        lid.position.y = .95 + (mood === 1 ? -.14 : S[5] > 0 ? Math.abs(Math.sin(k.clock * 9)) * .5 : Math.max(0, Math.sin(k.clock * 5)) * .08);
        face.scale.y = mood === 1 ? 1.25 : 1;
        if (Math.random() < dt * 8) ctx.emit(pot.position.x, pot.position.y + 2.2, pot.position.z, ['#fff2d0', '#ffd8a0'], { n: 1, speed: .3, up: 1.4, g: -.5, life: .9, size: .14 });
        snack.visible = hungry; light.show(mood !== 0 || S[0] === 1);
        const s = snacks[Math.min(1, S[4])];
        if (hungry) { snack.position.set(s.x, s.y + .3 + Math.sin(k.clock * 4) * .2, s.z); snack.rotation.y = k.clock * 2; light.move(s.x, s.y, s.z); }
        else light.move(home.x, ground(home.x, home.z), home.z);
        if (k.changed(3)) {
          if (mood === 1 && k.clock - moaned > 6) { moaned = k.clock; say(name, 'MONSTER! I am small and delicate! Do something!', colour); tone(500, 250, .4, 'sawtooth', .08); }
          if (mood === 2) { say(name, 'Cannot. Go. On. Must. Have. SNACK.', colour); ctx.callout('FETCH THE SNACK!'); }
          if (mood === 3 && k.clock - moaned > 5) { moaned = k.clock; say(name, 'Waaait for meee!', colour); }
        }
        if (k.rose(4)) { const c = snacks[S[4] - 1]; cheer(c.x, c.z, 'SNACK!', '#ff9a3a'); const c2 = item(k.root, 'carrot', 1.4); k.fly(c2, c, { x: pot.position.x, y: pot.position.y + 2, z: pot.position.z }, 4, .7, () => { c2.visible = false; }); say(name, 'Mmmf. Delicious. I feel enormous. Onward!', colour); }
        if (S[5] > 0 && k.P[5] <= 0) { ctx.floatText(q.x, ground(q.x, q.z) + 3.4, q.z, 'BRAVE!', PINK); chime(440); }
      },
      won() { cheer(home.x, home.z, 'SAFE AT LAST!', colour); say(name, 'We made it! You are all invited round for biscuits.', colour); },
      hud() { const pc = Math.floor(S[2] / way.len * 100); return `Walk ${name} ${where_}: ${pc}%${S[3] === 1 ? ' · scared! Clear monsters' : S[3] === 2 ? ' · fetch the snack!' : S[3] === 3 ? ' · stay close!' : ''}`; },
      target() { return S[3] === 2 ? snacks[S[4]] : where(); }
    };
  });

  /* ================= DELIVER: the customer is very particular about the colour ================= */
  // S: 2 delivered, 3 times spat out, then 5 items from 4: holder (-1 eaten, 0 floor), x, z
  const HUES = [['RED', '#ff4d5e'], ['BLUE', '#4ab0ff'], ['YELLOW', '#ffd23d'], ['GREEN', '#6ae86a'], ['PINK', '#ff7ae0']];
  const deliver = create('deliver', 19, 'Special Delivery', 'Bring the colour it asks for. Any emote drops what you carry', (k, p) => {
    const { S } = k, N = 5, goal = num(p.count, 3, 1, N);
    const what = noun(p, 'snack'), label = word(p.label, 'Old Chompy'), shape = shapeOf(what, 'jar'), l_ = label.toLowerCase();
    const order = k.shuffle([0, 1, 2, 3, 4]);
    const mouth = k.middle, homes = k.spots(N, 6, 8);
    const objs = [], cool = new Map(), had = new Map();
    let jaw, head, frog, bubble, cravings = [], tongue, chew = 0;
    const BACK = 2.7;                                    // how far behind the feeding spot the head sits
    const off = i => 4 + i * 3, want = () => order[Math.min(N - 1, S[2])], colourOf = i => HUES[i][0];
    const carrierOf = i => (S[off(i)] > 0 ? party().find(q => hash(q.peer) === S[off(i)]) : null);
    const mine = () => { const h = hash(party()[0].peer); return [0, 1, 2, 3, 4].find(i => S[off(i)] === h); };
    function tagged(parent, i, scale) {                  // the thing, wearing a big coloured band and flag
      const g = group(parent); item(g, shape, 1.2);
      model(g, (b, l) => { l.box(0, .06, 0, 1, .12, 1, HUES[i][1]); l.box(0, .52, 0, .84, .26, .84, HUES[i][1], 'cloth'); b.box(.46, .66, 0, .06, 1.2, .06, '#6a4a2a', 'wood'); l.box(.72, 1.12, 0, .5, .34, .06, HUES[i][1], 'cloth'); });
      g.scale.setScalar(scale); return g;
    }
    return {
      build() {
        // goblins walk right into the mouth, so it lies flat; everything tall stands behind it
        frog = group(k.root, mouth.x, mouth.y, mouth.z);
        model(frog, (b, l) => {
          l.box(0, .04, 0, 3.2, .05, 2.2, '#4a1020'); l.box(0, .045, 0, 2.4, .05, 2.8, '#4a1020');
          for (let a = 0; a < 18; a++) { const t = a / 18 * TAU; if (Math.sin(t) > -.8) b.box(Math.cos(t) * 1.95, .13, Math.sin(t) * 1.55, .7, .26, .4, a % 2 ? '#8a8a9a' : '#7a7a8a', 'stone', 0, -t + 1.57, 0); }
          for (let i = -2; i <= 2; i++) b.box(i * .5, .34, 1.55, .24, .2, .16, '#f0e8d0', 'bone');
          for (const e of [-1, 1]) { b.box(e * 2.35, .14, .8, .8, .28, .9, '#7a7a8a', 'stone'); b.box(e * 2.35, .08, 1.38, 1, .16, .4, '#8a8a9a', 'stone'); }
        });
        head = group(frog, 0, 0, -BACK);
        model(head, (b, l) => {
          b.box(0, .45, -.2, 3, .9, .8, '#7a7a8a', 'stone'); l.box(0, .5, .22, 2.3, .56, .03, '#2a0814');
          for (const e of [-1, 1]) b.box(e * 1.85, .34, -.1, .8, .68, 1.1, '#8a8a9a', 'stone');
        }, true);
        jaw = group(head, 0, .9, -.4);
        model(jaw, (b, l) => {
          b.box(0, .45, .5, 3.3, .7, 1.2, '#9a9aae', 'stone'); for (let i = -2; i <= 2; i++) b.box(i * .55, .02, 1.02, .26, .3, .14, '#f0e8d0', 'bone');
          for (const e of [-1, 1]) { b.box(e * 1, 1.1, .6, 1, .8, .8, '#9a9aae', 'stone'); l.box(e * 1, 1.14, 1.03, .7, .56, .05, '#fff6c8'); l.box(e * 1, 1.1, 1.07, .24, .44, .04, '#20101a'); b.box(e * 1, 1.56, .66, 1.1, .18, .9, '#7a7a8a', 'stone', 0, 0, e * -.2); l.box(e * .3, .62, 1.11, .16, .12, .03, '#3a3a4a'); }
          if (/sapling|tree|patch|garden/.test(l_)) { b.box(0, 1.5, .25, .3, 1.4, .3, '#8a5a30', 'bark'); for (const [x, y, s] of [[0, 2.5, 1.1], [-.6, 2, .7], [.6, 2.1, .7]]) b.box(x, y, .25, s, s * .8, s, '#4ab84a', 'leaf'); }
          else if (/fire|forge|oven|stove|pit/.test(l_)) { l.box(0, 1.3, .2, .9, .9, .9, '#ff5a1f', 'plain', 0, .785, 0); l.box(0, 2, .2, .5, .8, .5, '#ffb02e'); l.box(0, 2.5, .2, .24, .5, .24, '#fff2a8'); }
          else if (/lamp|light|pump|beacon/.test(l_)) { b.box(0, 1.3, .3, .9, .3, .9, '#c8a85a', 'metal'); l.box(0, 1.9, .3, .7, .9, .7, '#ffe88a'); b.box(0, 2.5, .3, .9, .24, .9, '#c8a85a', 'metal'); }
          else if (/sphinx|pharaoh|king/.test(l_)) { b.box(0, 1.2, .2, 2.2, .8, .8, '#e8c04a', 'cloth'); b.box(0, 1.8, .2, 1.4, .5, .7, '#3a6ac8', 'cloth'); }
        }, true);
        tongue = model(frog, b => { b.box(0, .09, -.2, 1.1, .08, 1.5, '#e85a7a', 'cloth'); b.box(0, .09, .62, .8, .07, .24, '#e85a7a', 'cloth'); });
        bubble = group(k.root, mouth.x + 3.3, mouth.y + 3.4, mouth.z - BACK);
        model(bubble, (b, l) => { l.box(0, .2, -.6, 2.6, 2.1, .1, WHITE); l.box(0, .2, -.61, 2.2, 2.5, .1, WHITE); l.box(-.6, -1.35, -.6, .36, .36, .1, WHITE); l.box(-.9, -1.8, -.6, .22, .22, .1, WHITE); });
        cravings = HUES.map((h, i) => { const m = tagged(bubble, i, 1.2); m.position.y = -.7; m.visible = false; return m; });
        k.hoop(frog, 3.1, GREEN, .55);
        homes.forEach((q, i) => {
          const stand = model(k.root, (b, l) => { b.box(0, .12, 0, 1.3, .24, 1.3, '#8a8290', 'stone'); l.box(0, .27, 0, 1, .06, 1, HUES[i][1]); }); stand.position.set(q.x, q.y, q.z);
          const g = tagged(k.root, i, 1.1), beam = k.beacon(k.root, HUES[i][1], 2.6);
          objs.push({ g, beam });
        });
      },
      start() { homes.forEach((q, i) => { S[off(i)] = 0; S[off(i) + 1] = q.x; S[off(i) + 2] = q.z; }); k.spawnFoes(2 + S[1]); },
      intro() { say(label, `BRING ME the ${colourOf(want())} ${what}. Only the ${colourOf(want())} one!`, GREEN); },
      step(dt) {
        const list = party(), busy = new Set();
        for (let i = 0; i < N; i++) if (S[off(i)] > 0) busy.add(S[off(i)]);
        for (const [key, t] of cool) cool.set(key, t - dt);
        for (let i = 0; i < N; i++) {
          const o = off(i);
          if (S[o] > 0) {
            const q = carrierOf(i);
            if (!q || !q.alive) { S[o] = 0; continue; }
            S[o + 1] = q.x; S[o + 2] = q.z;
            const drop = q.emote > 0 && !had.get(S[o]);
            if (Math.hypot(q.x - mouth.x, q.z - mouth.z) < 3.2) {
              if (i === want()) { S[o] = -1; S[o + 1] = mouth.x; S[o + 2] = mouth.z; S[2]++; if (S[2] >= goal) return k.win(); k.spawnFoes(1 + (S[1] > 1 ? 1 : 0), mouth, 9, 22); }
              else { cool.set(S[o], 1.5); S[o] = 0; S[o + 1] = homes[i].x; S[o + 2] = homes[i].z; S[3]++; warn({ x: q.x, z: q.z, r: 1.8, time: 1, color: GREEN, dmg: 8, knock: 12 }); }
            } else if (drop) { cool.set(S[o], 1.6); S[o] = 0; }
          } else if (S[o] === 0) {
            const q = near(S[o + 1], S[o + 2], 1.4).find(q => { const h = hash(q.peer); return !busy.has(h) && !(cool.get(h) > 0); });
            if (q) { S[o] = hash(q.peer); busy.add(S[o]); }
          }
        }
        for (const q of list) had.set(hash(q.peer), q.emote > 0);
      },
      view(dt) {
        chew = Math.max(0, chew - dt);
        const craving = want(), running = S[0] === 1;
        cravings.forEach((m, i) => { m.visible = running && i === craving; m.rotation.y = Math.sin(k.clock * 2) * .5; });
        bubble.visible = running; bubble.position.y = mouth.y + 3.4 + Math.sin(k.clock * 2) * .2;
        // a goblin poking about where the head is: it ducks into the ground so you never vanish inside it
        const inside = Math.abs(ctx.me.x - mouth.x) < 2.7 && Math.abs(ctx.me.z - (mouth.z - BACK)) < 1.3;
        head.scale.y += ((inside ? .16 : 1) - head.scale.y) * Math.min(1, dt * 10);
        let close = false;
        objs.forEach((o, i) => {
          const at = off(i), h = S[at], q = carrierOf(i), was = k.P[at];
          if (h === -1) {
            o.beam.show(false);
            if (was > 0) {
              o.g.visible = false; chew = 1.4; cheer(mouth.x, mouth.z, 'NOM!', HUES[i][1]);
              if (running) say(label, `Lovely. Now the ${colourOf(want())} one, please.`, GREEN);
            }
            o.g.visible = false; return;
          }
          o.g.visible = S[0] > 0;
          if (q) {
            o.g.position.set(q.x, q.y + 1.9 + Math.sin(k.clock * 9) * .07, q.z); o.g.rotation.z = Math.sin(k.clock * 11) * .18;
            if (i === craving && Math.hypot(q.x - mouth.x, q.z - mouth.z) < 7) close = true;
            if (was !== h) { ctx.floatText(q.x, q.y + 3.4, q.z, i === craving ? 'THE GOOD ONE!' : `the ${colourOf(i)} one`, HUES[i][1]); tone(500, 900, .12, 'square', .08); }
          } else {
            o.g.position.set(S[at + 1], ground(S[at + 1], S[at + 2]) + .35 + Math.sin(k.clock * 3 + i) * .08, S[at + 2]); o.g.rotation.z = 0; o.g.rotation.y = Math.sin(k.clock + i) * .4;
            if (was > 0 && h === 0) tone(400, 200, .12, 'square', .07);
          }
          o.beam.show(running && i === craving && !q); o.beam.move(o.g.position.x, ground(o.g.position.x, o.g.position.z), o.g.position.z);
        });
        if (k.rose(3)) { chew = 1; oops(mouth.x, mouth.z, 'BLEUGH!'); say(label, `PTOOEY! I said the ${colourOf(craving)} one!`, GREEN); }
        jaw.rotation.x = chew > 0 ? -Math.abs(Math.sin(k.clock * 14)) * .35 : close ? -.6 : -.14 - Math.max(0, Math.sin(k.clock * 1.6)) * .16;
        tongue.position.z = close ? .5 + Math.sin(k.clock * 8) * .12 : 0;
      },
      won() { say(label, 'BUUURP. Perfect. You good goblins.', GREEN); ctx.shake(.4); tone(90, 50, .9, 'sawtooth', .18); },
      hud() {
        const m = mine();
        return `${label} wants the ${colourOf(want())} ${what}: ${S[2]} of ${goal}${m !== undefined && m !== want() ? ' · wrong one! Emote to drop' : ''}`;
      },
      target() {
        if (mine() === want()) return mouth;
        const o = off(want());
        return S[o] > 0 ? mouth : { x: S[o + 1], z: S[o + 2] };
      }
    };
  });

  /* ================= PAINT: stomp out a masterpiece while a fussy mop cleans it up ================= */
  // S: 2 painted tiles (bits), 3..5 mop one x, z, dizzy, 6..8 mop two, 9..10 scrubbing
  const PICTURES = [
    ['the Soup Smiley', ['YYYYY', 'YKYKY', 'YYYYY', 'KYYYK', 'YKKKY'], 'hat'],
    ['the Great Mushroom', ['BRRRB', 'RWRRR', 'RRRWR', 'BBWBB', 'BWWWB']],
    ['the Goblin Heart', ['BRBRB', 'RRRRR', 'RRRRR', 'BRRRB', 'BBRBB']],
    ['the Royal Crown', ['BBBBB', 'YBYBY', 'YYYYY', 'YRYRY', 'YYYYY']],
    ['Grandma Gristle', ['BWWWB', 'GGGGG', 'GKGKG', 'BGGGB', 'BGWGB']]
  ];
  const INK = { Y: '#ffd23d', K: '#2a1a30', R: '#ff4d6a', W: '#fff6e8', B: '#4a8ae8', G: '#7fd04a' };
  const paintM = create('paint', 11, 'Masterpiece', 'Walk on tiles to paint them. Run into the mop to make it dizzy', (k, p) => {
    const { S } = k, W = 2.3, [title, rows] = PICTURES[k.R() * PICTURES.length | 0];
    const what = noun(p, 'tile'), goal = num(p.count, 25, 9, 25), own = tint(p.color, null);
    const tiles = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const x = k.middle.x + (c - 2) * W, z = k.middle.z + (r - 2) * W; tiles.push({ x, z, y: ground(x, z), ink: rows[r][c] === 'B' && own ? own : INK[rows[r][c]] }); }
    const has = i => Math.floor(S[2] / 2 ** i) % 2 === 1, painted = () => tiles.filter((t, i) => has(i)).length;
    const mops = () => (S[1] > 2 ? 2 : 1), homes = [{ x: k.middle.x - 7, z: k.middle.z - 6 }, { x: k.middle.x + 7, z: k.middle.z + 6 }];
    const objs = [], bots = [];
    return {
      build() {
        tiles.forEach(t => {
          const blank = model(k.root, (b, l) => { for (const [dx, dz, w, d] of [[0, -1, 2.1, .12], [0, 1, 2.1, .12], [-1, 0, .12, 2.1], [1, 0, .12, 2.1]]) l.box(t.x + dx * .99, t.y + .05, t.z + dz * .99, w, .05, d, '#c8c0d8'); l.box(t.x, t.y + .05, t.z, .34, .05, .34, t.ink); });
          const done = model(k.root, (b, l) => l.box(0, 0, 0, 2.1, .08, 2.1, t.ink, 'cloth'));
          done.position.set(t.x, t.y + .06, t.z); done.visible = false; objs.push({ blank, done, pop: 0 });
        });
        for (let n = 0; n < 2; n++) {
          const g = group(k.root);
          model(g, (b, l) => { b.box(0, .2, 0, 1.2, .4, .8, '#d8d0c0', 'fur'); for (let i = -2; i <= 2; i++) b.box(i * .26, .12, .46, .14, .3, .2, '#f0e8d8', 'fur'); b.box(0, .7, 0, .8, .7, .6, '#4a8ab8', 'metal'); b.box(0, 1.9, -.1, .16, 1.9, .16, '#8a5a2a', 'wood', -.1, 0, 0); eyes(b, l, .82, .31, .2, .11); for (const e of [-1, 1]) b.box(e * .2, 1.06, .34, .3, .08, .06, '#2a1a30', 'plain', 0, 0, e * .4); b.box(0, .54, .32, .3, .06, .03, '#2a1a30'); });
          g.visible = false; bots.push(g);
        }
      },
      start() { homes.forEach((h, n) => { S[3 + n * 3] = h.x; S[4 + n * 3] = h.z; }); k.spawnFoes(S[1], k.middle, 11, 26); },
      intro() { say('Sir Mopsalot', `You will paint NOTHING on MY clean floor!`, BLUE); },
      step(dt) {
        const list = alive();
        tiles.forEach((t, i) => { if (!has(i) && list.some(q => Math.abs(q.x - t.x) < 1.15 && Math.abs(q.z - t.z) < 1.15)) S[2] += 2 ** i; });
        const n = painted();
        if (n >= goal) { S[2] = 2 ** 25 - 1; return k.win(); }
        for (let m = 0; m < mops(); m++) {
          const o = 3 + m * 3; let x = S[o], z = S[o + 1];
          if (S[o + 2] > 0) { S[o + 2] = Math.max(0, S[o + 2] - dt); S[9 + m] = 0; continue; }
          if (near(x, z, 1.3).length) { S[o + 2] = 5; S[9 + m] = 0; continue; }
          if (n < 4) continue;
          let best = null, d = 1e9, at = -1;
          tiles.forEach((t, i) => { const e = Math.hypot(t.x - x, t.z - z) + (mops() > 1 && i % 2 !== m ? 3 : 0); if (has(i) && e < d) { d = e; best = t; at = i; } });
          if (!best) continue;
          const dx = best.x - x, dz = best.z - z, far = Math.hypot(dx, dz), speed = n > goal - 4 ? 1.2 : 2.3;
          if (far > .3) { const step = Math.min(far, speed * dt); x += dx / far * step; z += dz / far * step; S[9 + m] = 0; }
          else { S[9 + m] += dt; if (S[9 + m] >= .9) { S[2] -= 2 ** at; S[9 + m] = 0; } }
          S[o] = x; S[o + 1] = z;
        }
      },
      view(dt) {
        let fresh = 0;
        objs.forEach((o, i) => {
          const on = has(i), was = Math.floor(k.P[2] / 2 ** i) % 2 === 1, t = tiles[i];
          if (on && !was && S[0] < 2) { o.pop = .25; fresh++; sparkle(t.x, t.z, [t.ink, WHITE], 8, 3, .3); }
          if (!on && was) { ctx.floatText(t.x, t.y + 1.2, t.z, 'scrub!', BLUE); tone(300, 150, .15, 'sawtooth', .08); }
          o.pop = Math.max(0, o.pop - dt); o.done.visible = on; o.blank.visible = !on && S[0] > 0;
          o.done.scale.setScalar(1 + o.pop); o.done.position.y = t.y + .06 + o.pop * .6 + (S[0] === 2 ? Math.abs(Math.sin(k.clock * 5 - (i % 5) * .5 - (i / 5 | 0) * .5)) * .5 : 0);
        });
        if (fresh) tone(440 + painted() * 30, 440 + painted() * 30, .08, 'triangle', .1);
        bots.forEach((g, m) => {
          const o = 3 + m * 3; g.visible = m < mops() && S[0] === 1;
          if (!g.visible) return;
          const px = g.position.x, pz = g.position.z;
          k.glide(g, S[o], S[o + 1], dt, 9);
          const dizzy = S[o + 2] > 0, moving = Math.hypot(g.position.x - px, g.position.z - pz) > .005;
          g.rotation.y = dizzy ? g.rotation.y + dt * 11 : moving ? Math.atan2(S[o] - px, S[o + 1] - pz) : g.rotation.y + Math.sin(k.clock * 12) * (S[9 + m] > 0 ? dt * 5 : 0);
          g.position.y += dizzy ? .2 : moving ? Math.abs(Math.sin(k.clock * 9)) * .2 : 0;
          if (dizzy && k.P[o + 2] <= 0) { oops(S[o], S[o + 1], 'BONK!'); say('Sir Mopsalot', 'Ooooh. Three of everything. How filthy.', BLUE); }
        });
        if (S[0] === 1 && painted() >= 4 && !this.woke) { this.woke = true; ctx.callout('THE MOP WAKES!'); }
      },
      won() { ctx.callout(title.toUpperCase() + '!'); tiles.forEach((t, i) => { if (i % 3 === 0) ctx.fx.pillar(t.x, t.y, t.z, t.ink, .6, 7, 1); }); say('Sir Mopsalot', 'Hmph. It IS quite beautiful. I shall not mop it.', BLUE); },
      hud() { return `Light up the ${plural(what)}: ${Math.min(goal, painted())} of ${goal}${painted() >= 4 ? ' · bonk the mop!' : ''}`; },
      target() { return nearestMe(tiles.filter((t, i) => !has(i))); }
    };
  });

  /* ================= WHACK: moles in silly hats. Laugh at them and they stay to argue ================= */
  // S: 2 bonked, then per mole from 3: id, hole, time, next hole
  const whack = create('whack', 11, 'Mole Patrol', 'Bonk them before they move. LAUGH near one and it stays to argue', (k, p) => {
    const { S } = k, goal = () => num(p.count, 5, 1, 16) + (S[1] - 1), moles = () => (S[1] > 1 ? 2 : 1), DWELL = 5.5;
    const what = noun(p, 'mole'), colour = tint(p.color, PINK), jack = /jack|box/i.test(what);
    const holes = k.spots(8, 5, 0), mocked = [false, false];
    const hats = [], lines = ['My HAT! You bonked my good hat!', 'I pay taxes in this hole!', 'Tell my wife... the worms are in the pantry.', 'Bonk a mole, will you? RUDE.', 'I was THIS close to the carrot.', 'Fine! I did eat the turnip!'];
    const pick = (avoid, from) => {
      const fit = holes.map((h, i) => i).filter(i => !avoid.includes(i));
      const nice = fit.filter(i => { const d = Math.min(99, ...alive().map(q => Math.hypot(q.x - holes[i].x, q.z - holes[i].z))); return d > 4 && d < 15 && i !== from; });
      const list = nice.length ? nice : fit;
      return list[Math.random() * list.length | 0] ?? 0;
    };
    const taken = () => { const t = []; for (let m = 0; m < 2; m++) t.push(S[4 + m * 4], S[6 + m * 4]); return t; };
    let dirtT = 0;
    return {
      build() {
        holes.forEach(h => { const m = model(k.root, (b, l) => { for (let a = 0; a < 10; a++) { const t = a / 10 * TAU; b.box(Math.cos(t) * 1, .1, Math.sin(t) * 1, .7, .2 + (a % 2) * .1, .5, a % 2 ? '#7a5030' : '#8a6038', 'crack', 0, -t + 1.57, 0); } l.box(0, .03, 0, 1.3, .03, 1.3, '#160c10'); l.box(0, .032, 0, 1.3, .03, 1.3, '#160c10', 'plain', 0, .785, 0); }); m.position.set(h.x, h.y, h.z); });
        for (let m = 0; m < 2; m++) {
          const g = group(k.root);
          model(g, (b, l) => { if (m) { b.box(0, 0, 0, .9, .1, .9, '#e8c85a', 'cloth'); b.box(0, .2, 0, .5, .34, .5, '#e8c85a', 'cloth'); b.box(0, .1, 0, .53, .1, .53, RED); l.box(.24, .46, 0, .2, .2, .2, PINK); } else { b.box(0, 0, 0, .86, .1, .86, '#1a1424', 'cloth'); b.box(0, .34, 0, .54, .62, .54, '#1a1424', 'cloth'); b.box(0, .12, 0, .57, .14, .57, GOLD, 'metal'); } });
          const beam = k.beacon(k.root, colour, 3), box = group(k.root); box.visible = false;
          if (jack) model(box, (b, l) => { for (const [x, z, wd, d] of [[0, -.66, 1.5, .18], [0, .66, 1.5, .18], [-.66, 0, .18, 1.14], [.66, 0, .18, 1.14]]) { b.box(x, .34, z, wd, .68, d, colour, 'wood'); l.box(x, .72, z, wd, .08, d, GOLD); } b.box(.86, .34, 0, .28, .1, .1, '#c8ccd8', 'metal'); });
          g.visible = false; hats.push({ g, beam, box, pos: null });
        }
      },
      start() {
        for (let m = 0; m < moles(); m++) { const o = 3 + m * 4; S[o] = 0; S[o + 2] = .6 + m * 1.2; S[o + 3] = pick(taken(), -1); S[o + 1] = S[o + 3]; }
        k.spawnFoes(S[1], k.middle, 9, 24);
      },
      intro() { say(jack ? 'Jack' : 'Mayor Molesworth', jack ? 'SURPRISE! Surprise! Surprise! We never stop!' : 'This is MOLE land! We shall pop up wherever we please!', '#c89060'); },
      step(dt) {
        for (let m = 0; m < moles(); m++) {
          const o = 3 + m * 4, mob = byId(S[o]);
          if (S[o] && !mob) { S[2]++; S[o] = 0; S[o + 2] = 1.2; if (S[2] >= goal()) return k.win(); S[o + 3] = pick(taken(), S[o + 1]); continue; }
          if (!S[o]) {
            if ((S[o + 2] -= dt) > 0) continue;
            const h = holes[S[o + 3]], fresh = ctx.prop('mole', h.i, h.j, 'm:mole');
            if (!fresh) continue;
            S[o] = fresh.id; S[o + 1] = S[o + 3]; S[o + 2] = DWELL; S[o + 3] = pick(taken(), S[o + 1]); mocked[m] = false;
            continue;
          }
          if (!mocked[m] && emoting(mob.x, mob.z, 6, 3).length) { mocked[m] = true; S[o + 2] += 3; }
          if (near(mob.x, mob.z, 1.8).length) S[o + 2] = Math.max(S[o + 2], 1.6);     // no vanishing under a swing
          if ((S[o + 2] -= dt) <= 0) {                                   // tunnel over to the next mound
            const h = holes[S[o + 3]];
            mob.x = h.x; mob.z = h.z; if (mob.target) { mob.target.x = h.x; mob.target.z = h.z; }
            S[o + 1] = S[o + 3]; S[o + 2] = DWELL; S[o + 3] = pick(taken(), S[o + 1]); mocked[m] = false;
          }
        }
      },
      view(dt) {
        dirtT -= dt;
        const puff = dirtT <= 0; if (puff) dirtT = .15;
        hats.forEach((hat, m) => {
          const o = 3 + m * 4, used = m < moles() && S[0] === 1, mob = used ? byId(S[o]) : null;
          hat.g.visible = !!mob; hat.beam.show(!!mob); hat.box.visible = jack && !!mob;
          if (mob) {
            const x = mob.x, z = mob.z, y = ground(x, z), top = mob.target?.height ?? 1.4;
            hat.g.position.set(x, y + top + .15 + Math.abs(Math.sin(k.clock * 5 + m)) * .12, z); hat.g.rotation.z = Math.sin(k.clock * 3 + m * 2) * .15;
            hat.beam.move(x, y, z); hat.box.position.set(x, y, z); hat.pos = { x, z };
          }
          if (used && puff && S[o + 2] < 1.4) { const h = holes[S[o + 3]]; ctx.emit(h.x + Math.random() - .5, h.y + .2, h.z + Math.random() - .5, ['#8a6038', '#c89868'], { n: 3, speed: 1.2, up: 3, g: 9, life: .5, size: .16 }); }
          if (used && k.changed(o + 1) && k.P[0] === 1) { const a = holes[k.P[o + 1]], b = holes[S[o + 1]]; sparkle(a.x, a.z, ['#8a6038', '#c89868'], 16, 4, .3); sparkle(b.x, b.z, ['#8a6038', '#c89868'], 22, 6, .3); tone(200, 600, .14, 'triangle', .09); ctx.floatText(b.x, b.y + 2.6, b.z, 'POP!', WHITE); }
          if (used && S[o + 2] > k.P[o + 2] + 2.5 && !k.changed(o + 1) && S[o]) say(jack ? 'Jack' : 'Mole', 'What is so funny?! I will have you KNOW...', '#c89060');
        });
        if (k.rose(2)) {
          const h = hats.find((h, m) => h.pos && !byId(S[3 + m * 4]))?.pos ?? k.middle;
          cheer(h.x, h.z, 'BONK!'); say(jack ? 'Jack' : 'Mole', lines[(S[2] - 1) % lines.length], '#c89060');
        }
      },
      won() { say(jack ? 'Jack' : 'Mayor Molesworth', 'We surrender! Take the turnips! Spare the hats!', '#c89060'); },
      hud() { return `Bonk the ${plural(what)}: ${S[2]} of ${goal()} · LAUGH keeps one up`; },
      target() { const list = []; for (let m = 0; m < moles(); m++) { const mob = byId(S[3 + m * 4]); list.push(mob ?? holes[S[6 + m * 4]]); } return nearestMe(list); }
    };
  });

  /* ================= RACE: beat a very smug rival through every ring ================= */
  // S: 2 next gate, 3 snail distance, 4 countdown, 5 0 waiting 1 countdown 2 racing, 6 losses, 7 sulking, 8 taunt cooldown
  const race = create('race', 9, 'Snail Grand Prix', 'Touch the flag, then hit every gate first. LAUGH makes him sulk', (k, p) => {
    const { S } = k, label = word(p.name ?? p.label, 'Turbo Snail'), gates = num(p.count, 6, 3, 8), colour = tint(p.color, GOLD);
    const l_ = label.toLowerCase(), kind = /train|coach|cart|bus/.test(l_) ? 'train' : /crane|bird|goose|duck|honk/.test(l_) ? 'crane' : 'snail';
    const name = label.replace(/^the /i, '');
    const limit = num(p.seconds, 0, 0, 120);
    const all = k.spots(14, 4.5, 0);
    const startP = all.reduce((b, q) => (q.z > b.z ? q : b));
    const loop = k.shuffle(all.filter(q => q !== startP)).slice(0, gates).sort((a, b) => Math.atan2(a.x - k.middle.x, a.z - k.middle.z) - Math.atan2(b.x - k.middle.x, b.z - k.middle.z));
    let first = 0; loop.forEach((q, i) => { if (Math.hypot(q.x - startP.x, q.z - startP.z) < Math.hypot(loop[first].x - startP.x, loop[first].z - startP.z)) first = i; });
    const course = [...loop.slice(first), ...loop.slice(0, first)];
    const way = k.route([startP, ...course]);
    const objs = []; let flag, snail, shell, beam, zoom = 0;
    // the rival needs exactly `seconds` for the course, and tires a little after every win
    const speed = () => Math.max(1, (limit ? way.len / limit : 2.15 * (1 + .12 * (S[1] - 1))) * .86 ** S[6]);
    const snailAt = () => way.at(S[3]);
    return {
      build() {
        flag = model(k.root, (b, l) => { b.box(0, 1.5, 0, .18, 3, .18, '#8a5a2a', 'wood'); for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) l.box(.28 + x * .34, 2.8 - y * .3, 0, .34, .3, .08, (x + y) % 2 ? '#20182a' : WHITE); b.box(0, .12, 0, 1.6, .24, 1.6, '#8a8290', 'stone'); });
        flag.position.set(startP.x, startP.y, startP.z);
        course.forEach((q, i) => {
          const g = group(k.root, q.x, q.y, q.z);
          model(g, b => { for (const e of [-1.4, 1.4]) { b.box(e, 1.2, 0, .3, 2.4, .3, '#8a6038', 'bark'); b.box(e, 2.64, 0, .5, .4, .5, i === gates - 1 ? GOLD : RED, 'cloth'); } });
          const on = model(g, (b, l) => { l.box(0, 2.5, 0, 2.6, .34, .14, colour, 'cloth'); for (let n = 0; n <= i && n < 8; n++) l.box((n - i / 2) * .28, 2.5, .09, .14, .2, .04, WHITE); });
          const off = model(g, (b, l) => { b.box(0, 2.5, 0, 2.6, .34, .14, '#8a8496', 'cloth'); for (let n = 0; n <= i && n < 8; n++) l.box((n - i / 2) * .28, 2.5, .09, .14, .2, .04, WHITE); });
          const ring = k.hoop(g, 1.6, colour, .6);
          objs.push({ g, on, off, ring });
        });
        beam = k.beacon(k.root, colour, 4);
        snail = group(k.root); shell = group(snail, 0, 1, -.3);
        if (kind === 'train') {
          model(snail, (b, l) => { b.box(0, .7, .5, 1, .8, 1.5, colour, 'metal'); b.box(0, 1.34, -.6, 1.1, 1.4, .9, '#8a2a3a', 'wood'); b.box(0, 2.1, -.6, 1.3, .2, 1.1, '#3a2a4a', 'metal'); b.box(0, 1.34, .9, .34, .7, .34, '#2a2a34', 'metal'); b.box(0, 1.76, .9, .54, .2, .54, '#2a2a34', 'metal'); l.box(0, .76, 1.27, .5, .4, .04, '#fff2a8'); eyes(b, l, 1.36, -.13, .24, .14); for (const x of [-.54, .54]) for (const z of [-.6, .2, .9]) b.box(x, .28, z, .16, .52, .52, '#2a2a34', 'metal'); });
        } else if (kind === 'crane') {
          model(snail, (b, l) => { l.box(0, 1.2, 0, .7, .4, 1.4, '#fff6e8', 'cloth'); l.box(0, 1.7, .8, .18, 1, .18, '#fff6e8', 'cloth', .5, 0, 0); l.box(0, 2.14, 1.14, .24, .24, .5, '#fff6e8'); b.box(0, 2.1, 1.48, .1, .1, .3, '#ff6a2a'); l.box(0, 1.56, -.8, .3, .7, .1, '#fff6e8', 'cloth', -.6, 0, 0); eyes(b, l, 2.18, 1.4, .1, .05); for (const e of [-.2, .2]) b.box(e, .5, 0, .08, 1.1, .08, '#ff6a2a'); });
          model(shell, (b, l) => { for (const e of [-1, 1]) { l.box(e * .9, .4, .3, 1.3, .08, .8, '#ffe8f0', 'cloth', 0, 0, e * .25); l.box(e * 1.7, .66, .3, .5, .08, .5, colour, 'cloth', 0, 0, e * .4); } });
        } else {
        model(snail, (b, l) => { b.box(0, .24, .1, .8, .42, 2, '#c8e070', 'scale'); b.box(0, .7, .95, .66, .7, .5, '#d8f080', 'scale'); for (const e of [-1, 1]) { b.box(e * .24, 1.3, 1, .12, .6, .12, '#c8e070', 'plain', 0, 0, e * -.2); l.box(e * .34, 1.66, 1.02, .32, .32, .28, WHITE); l.box(e * .34, 1.66, 1.18, .14, .14, .04, '#20101a'); b.box(e * .34, 1.86, 1.1, .4, .1, .2, RED, 'metal'); } b.box(0, .62, 1.22, .4, .08, .04, '#4a6020'); });
        model(shell, (b, l) => { b.box(0, 0, 0, .7, 1.3, 1.3, '#d8702a', 'wood'); b.box(0, 0, 0, .76, 1, 1, '#e8a040', 'wood'); b.box(0, 0, 0, .82, .62, .62, '#c85a2a', 'wood'); b.box(0, 0, 0, .88, .26, .26, '#f0c060'); b.box(0, 0, 0, .72, 1.1, 1.1, '#d8702a', 'wood', .785, 0, 0); l.box(0, .72, 0, .16, .06, .9, WHITE); b.box(0, .95, -.5, .07, .8, .07, '#8a8a96', 'metal'); l.box(0, 1.25, -.72, .06, .3, .4, RED, 'cloth'); });
        }
        snail.position.set(startP.x + 1.6, startP.y, startP.z);
      },
      start() { k.spawnFoes(S[1], k.middle, 9, 24); },
      intro() { say(name, 'Race me? HA! Touch the flag and eat my dust, shorties.', '#c8e070'); },
      step(dt) {
        S[7] = Math.max(0, S[7] - dt); S[8] = Math.max(0, S[8] - dt);
        if (S[5] === 0) { if (near(startP.x, startP.z, 2).length && S[8] <= 0) { S[5] = 1; S[4] = 3; S[2] = 0; S[3] = 0; } return; }
        if (S[5] === 1) { S[4] -= dt; if (S[4] <= 0) { S[5] = 2; S[4] = 0; } return; }
        const gate = course[S[2]];
        if (gate && near(gate.x, gate.z, 1.9).length) { S[2]++; if (S[2] >= gates) return k.win(); }
        const q = snailAt();
        if (S[8] <= 0 && emoting(q.x, q.z, 6, 3).length) { S[7] = 2.5; S[8] = 9; }
        if (S[7] <= 0) S[3] = Math.min(way.len, S[3] + speed() * dt);
        if (S[3] >= way.len) { S[6]++; S[5] = 0; S[8] = 3; S[7] = 0; S[2] = 0; k.spawnFoes(1 + S[1], k.middle, 6, 20); }
      },
      view(dt) {
        if (S[0] === 0) return;
        const racing = S[5] === 2;
        objs.forEach((o, i) => {
          const passed = i < S[2] || S[0] === 2, next = i === S[2] && racing;
          o.on.visible = passed || next; o.off.visible = !o.on.visible; o.ring.visible = next;
          o.on.position.y = next ? Math.sin(k.clock * 7) * .15 : 0;
          if (next) o.ring.scale.setScalar(1 + Math.sin(k.clock * 6) * .12);
        });
        const target = racing ? course[Math.min(gates - 1, S[2])] : startP;
        beam.show(S[0] === 1); beam.move(target.x, target.y, target.z);
        const q = S[5] === 0 ? { x: startP.x + 1.6, z: startP.z, face: Math.PI } : snailAt(), px = snail.position.x, pz = snail.position.z;
        k.glide(snail, q.x, q.z, dt, 10);
        const moving = Math.hypot(snail.position.x - px, snail.position.z - pz) > .005;
        snail.rotation.y = q.face;
        shell.rotation.x = S[7] > 0 ? Math.sin(k.clock * 3) * .08 : moving ? Math.sin(k.clock * 16) * .14 : 0;
        snail.scale.y = S[7] > 0 ? .75 : 1;
        if (moving && (zoom -= dt) <= 0) { zoom = .1; ctx.emit(snail.position.x, snail.position.y + .2, snail.position.z, ['#d8ff90', '#ffffff'], { n: 2, speed: .6, up: .6, g: 2, life: .5, size: .12 }); }
        if (S[5] === 1 && (!k.P[4] || Math.ceil(S[4]) !== Math.ceil(k.P[4]))) { ctx.callout(String(Math.ceil(S[4]))); tone(440, 440, .18, 'square', .12); }
        if (racing && k.P[5] === 1) { ctx.callout('GO!'); tone(880, 880, .4, 'square', .13); }
        if (k.rose(2) && racing) { const g = course[S[2] - 1]; cheer(g.x, g.z, `GATE ${S[2]}!`, GREEN); }
        if (k.rose(7)) { ctx.floatText(q.x, ground(q.x, q.z) + 3, q.z, 'SULKING', PINK); say(name, 'Are you LAUGHING at me? I need a moment.', '#c8e070'); }
        if (k.rose(6)) { oops(q.x, q.z, 'BEATEN!'); ctx.callout('TOO SLOW! TRY AGAIN'); say(name, S[6] > 1 ? 'I am... slightly tired. Again? Fine. Go easy.' : 'HA! Too slow! Touch the flag if you dare.', '#c8e070'); }
      },
      won() { cheer(course[gates - 1].x, course[gates - 1].z, 'YOU WIN!'); say(name, 'Impossible! I had a pebble in my shoe! I HAVE NO SHOES!', '#c8e070'); },
      hud() { return S[5] === 0 ? `Touch the flag to race ${name}` : S[5] === 1 ? `Ready... ${Math.ceil(S[4])}` : `Race! Ring ${S[2] + 1} of ${gates}${S[7] > 0 ? ' · rival is sulking!' : ''}`; },
      target() { return S[5] === 2 ? course[S[2]] : startP; }
    };
  });

  return { hunt, nests, cages, champion, seal, survive, defend, collect, light, escort, deliver, paint: paintM, whack, race };
}
