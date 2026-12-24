// The ways from one place to the next. Nothing is a walk-into gateway: at camp every destination has its own
// contraption (a mine cart, a cannon, a raft ...) under a painted name board. A goblin walks up, presses the
// button, the whole party climbs aboard, a short skippable ride plays. The road floors leave the same way.
// createPortals(THREE, kit, {renderer, tone}) -> { build(mapId, spec, {x,y,z,yaw}, mapData?), viewOf, snapshot,
//   the departure (ride, board, step, pose, shot, state, apply), the buttons (ask, skip), place (name boards),
//   exitFor(mapId), dispose }
// The name boards and buttons are page text, not 3D textures: the 3D picture is drawn small and scaled up, which
// smeared any words painted into it.

const TAU = Math.PI * 2;
const W = 5, H = 6;                                   // the shape of the card's picture
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => k * k * (3 - 2 * k);
const hop = k => Math.sin(Math.PI * clamp(k, 0, 1));
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const RIDE_SECONDS = 3.8;
// a way for each of a fixed list of places, no two alike: a campaign's chapter keeps its ride however the yard is laid
export function waysFor(ids, taken = []) {
  const used = new Set(taken), out = {};
  for (const id of ids) used.add(out[id] = WAYS[id] && !used.has(WAYS[id]) ? WAYS[id] : SPARE.find(k => !used.has(k)) ?? SPARE[0]);
  return out;
}
const BOARD = .26;                                    // the share of a camp ride spent climbing aboard

// which way goes where; a second choice keeps two of a kind out of the yard at once
const WAYS = {
  birthday: 'balloon', kitchen: 'lift', sleeper: 'kite', choco: 'cart', toybox: 'spring', shrine: 'well', rave: 'treedoor', hive: 'wagon', carnival: 'cannon',
  sky_farm: 'beanstalk', sky_stalk: 'lift', sky_pastures: 'balloon', sky_works: 'cannon', sky_castle: 'catapult', sky_spire: 'kite',
  river_falls: 'raft', river_gorge: 'cart', river_market: 'lift', river_wheels: 'wagon', river_caves: 'well', river_sea: 'raft',
  shadow_roofs: 'kite', shadow_locks: 'raft', shadow_gala: 'wagon', shadow_archive: 'lift', shadow_citadel: 'catapult', shadow_mint: 'trapdoor',
  game_ladders: 'lift', game_marbles: 'cart', game_cards: 'spring', game_dice: 'cannon', game_orrery: 'balloon', game_table: 'trapdoor',
  leviathan: 'raft', cathedral: 'well', clock: 'lift', chess: 'catapult', library: 'trapdoor', lighthouse: 'raft', moon: 'cannon', blades: 'wagon',
  titanwalk: 'catapult', charge: 'sled', hoard: 'cart', hourglass: 'wagon', eyes: 'treedoor', boneyard: 'trapdoor', jelly: 'well', railway: 'cart',
  kites: 'kite', anvil: 'lift', origami: 'kite', mirror: 'raft', wedding: 'wagon', pinball: 'spring', mammoth: 'sled', stairs: 'treedoor', seed: 'beanstalk', volcano: 'balloon',
  boss_slimeking: 'trapdoor', boss_wyrm: 'kite', boss_colossus: 'lift', boss_titan: 'catapult', boss_voidking: 'well', boss_finale: 'cannon',
  boss_road_sky: 'balloon', boss_road_river: 'raft', boss_road_shadow: 'trapdoor', boss_road_parlour: 'spring', boss_grumbletooth: 'sled'
};
const SPARE = ['cart', 'wagon', 'lift', 'balloon', 'kite', 'raft', 'cannon', 'treedoor'];
// the sign's small line, the button, the height of the name board, and how far back the solid part sits
export const KINDS = {
  cart: { by: 'mine cart', go: 'Hop in the mine cart', top: 3.4, solid: [0, -.2, 1.3] },
  cannon: { by: 'cannon', go: 'Climb in the cannon', top: 4.2, solid: [0, -.4, 1.5] },
  raft: { by: 'raft', go: 'Board the raft', top: 3.9, solid: [0, -1.6, 2] },
  lift: { by: 'rope lift', go: 'Step on the rope lift', top: 4.6, solid: [0, -.5, 1.3] },
  trapdoor: { by: 'cellar trapdoor', go: 'Climb down the trapdoor', top: 3.1, solid: [0, -.3, 1.1] },
  kite: { by: 'kite', go: 'Grab the kite', top: 5.2, solid: [0, -1.2, 1.4] },
  treedoor: { by: 'the door in the tree', go: 'Go in the tree door', top: 4.9, solid: [0, -2, 1.9] },
  balloon: { by: 'balloon', go: 'Hop in the balloon', top: 3.5, solid: [0, -.3, 1.3] },
  wagon: { by: 'snail wagon', go: 'Jump on the wagon', top: 3.5, solid: [0, -.2, 1.5] },
  catapult: { by: 'catapult', go: 'Sit in the catapult', top: 4.2, solid: [0, -.8, 1.5] },
  sled: { by: 'sled', go: 'Jump on the sled', top: 3.2, solid: [0, -.4, 1.3] },
  spring: { by: 'jack-in-the-box', go: 'Sit on the spring', top: 3.6, solid: [0, -.3, 1.4] },
  well: { by: 'well bucket', go: 'Climb in the bucket', top: 4.8, solid: [0, -.3, 1.5] },
  beanstalk: { by: 'beanstalk', go: 'Stand on the leaf', top: 3.6, solid: [0, -.6, 1.3] }
};

/* ================= the contraptions ================= */
// Each is built round its own middle, boarded from +z. It gives the seat, and for k 0..1 (the ride) where the
// riders have got to from it, moving its own parts to match. Local units; `side` is the way out of the camp.
const WOOD = '#8a5a3a', PALE = '#b8864a', DARK = '#4a2e1e', IRON = '#5a586a', ROPE = '#d8c090', STONE = '#8a8098', CREAM = '#f4ecd8', HOLE = '#0e0a12';
const MAKE = {
  cart(c) {
    c.still(b => {
      for (let i = 0; i < 10; i++) b.box(0, .05, 1.3 - i * .66, 2.9, .1, .3, DARK, 'wood');
      for (const s of [-1, 1]) {
        b.box(s * 1.1, .14, -1.8, .14, .12, 6.6, IRON, 'metal');
        for (let i = 0; i < 4; i++) b.box(s * (2.35 + i * .12), .6 + i * .5, -5.3, 1.5 - i * .2, 1.2, 2.2 - i * .3, i % 2 ? STONE : '#766e88', 'stone');
        b.box(s * 1.72, 1.3, -4.5, .3, 2.6, .35, WOOD, 'wood');
      }
      b.box(0, 2.75, -4.5, 4.1, .35, .45, WOOD, 'wood'); b.box(0, 3.25, -5.3, 4.4, .7, 2, STONE, 'stone'); b.box(0, 3.8, -5.3, 2.8, .5, 1.6, '#766e88', 'stone');
      b.box(0, 1.3, -5.7, 3.2, 2.6, .2, HOLE);
    });
    const cart = c.part((b, l) => {
      b.box(0, .5, 0, 3, .16, 1.6, WOOD, 'wood');
      for (const s of [-1, 1]) { b.box(0, .92, s * .78, 3.1, .72, .12, c.color, 'metal'); b.box(0, 1.3, s * .78, 3.2, .1, .18, IRON, 'metal'); b.box(s * 1.52, .92, 0, .12, .72, 1.6, c.color, 'metal'); }
      for (const x of [-1.1, 1.1]) for (const z of [-.55, .55]) { b.box(x, .34, z, .18, .44, .44, IRON, 'metal'); b.box(x, .34, z, .18, .44, .44, IRON, 'metal', .785); }
      l.box(1.35, 1.55, .78, .22, .3, .22, '#ffc860');
    });
    return { seat: [0, .55, 0], move(k) { const d = -6.2 * k * k; cart.position.set(0, k > 0 ? Math.abs(Math.sin(k * 40)) * .06 : 0, d); cart.visible = d > -5.1; return { dz: d, hide: d < -4.9 }; }, boom: [.02, 90] };
  },
  cannon(c) {
    const A = .95, dy = Math.sin(A), dz = -Math.cos(A);
    c.still(b => { for (const s of [-1, 1]) { b.box(s * 1.25, .75, .1, .28, 1.5, 1.5, WOOD, 'wood'); b.box(s * 1.25, .75, .1, .3, 1.5, 1.5, WOOD, 'wood', .785); b.box(s * 1.42, .75, .1, .1, .4, .4, IRON, 'metal'); b.box(s * .9, .35, .9, .3, .5, 1.4, DARK, 'wood'); } });
    const barrel = c.part((b, l) => {
      for (let i = 0; i < 4; i++) { const u = i * .72; b.box(0, 1 + dy * u, dz * u, 1.7 - i * .14, 1.7 - i * .14, .74, i % 2 ? '#4a4860' : IRON, 'metal', A); }
      b.box(0, 1 + dy * 2.75, dz * 2.75, 1.75, 1.75, .24, c.color, 'metal', A); b.box(0, 1 + dy * 2.89, dz * 2.89, 1.1, 1.1, .06, HOLE, 'plain', A);
      b.box(0, 1.95, .35, .08, .5, .08, ROPE, 'cloth', -.4); l.box(0, 2.22, .46, .16, .16, .16, '#ffb02e');
    });
    const muzzle = [0, 1 + dy * 3, dz * 3];
    return {
      seat: muzzle, boom: [.28, 60],
      move(k, t, dt) {
        const q = clamp((k - .28) / .72, 0, 1), kick = k >= .28 ? Math.max(0, 1 - (k - .28) * 5) : 0;
        barrel.position.set(0, -kick * .25, kick * .5);
        if (k > 0 && k < .28 && Math.random() < dt * 30) c.puff(0, 2.22, .46, ['#ffd23d', '#ff8a2a'], 1, .1, 1.5, .1, .4);
        if (c.cue(.28, k)) c.puff(...muzzle, ['#e8e4f0', '#b8b4c4', '#ffb347'], 34, 1.6, 2, .5, 1);
        return { dy: q * 9 - q * q * 5, dz: -q * 10, flip: q * 12, scale: 1 - q * .5, hide: k < .28 || q > .95 };
      }
    };
  },
  raft(c) {
    c.still(b => {
      b.box(0, .03, -3.1, 5.6, .06, 7, '#3a8ab8', 'scale');
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { b.box(s * 2.95, .14, .2 - i, .45, .28 + (i % 3) * .06, .9, STONE, 'stone'); if (i % 3 === 1) for (let j = 0; j < 3; j++) b.box(s * (3.3 + j * .14), .55, .2 - i + j * .2, .07, 1.1 - j * .2, .07, '#6a9a4a', 'leaf'); }
      for (const s of [-1, 1]) { b.box(s * 2, .55, .7, .24, 1.1, .24, DARK, 'bark'); b.box(s * 2, 1.15, .7, .34, .12, .34, ROPE, 'cloth'); }
    });
    const raft = c.part(b => {
      for (let i = -2; i <= 2; i++) { b.box(i * .62, .25, -.2, .58, .36, 2.4, i % 2 ? WOOD : PALE, 'bark'); }
      for (const z of [.7, -1.1]) b.box(0, .46, z, 3.2, .08, .16, ROPE, 'cloth');
      b.box(0, 1.9, -1.15, .16, 3, .16, DARK, 'wood'); b.box(0, 3.1, -1.1, 2.4, .1, .1, DARK, 'wood');
      for (let i = 0; i < 5; i++) b.box(-.96 + i * .48, 2.3, -1.04, .48, 1.55, .06, i % 2 ? CREAM : c.color, 'cloth', -.12);
    });
    return { seat: [0, .45, .1], boom: [.02, 220], move(k, t, dt) { const d = -6 * ease(k), y = Math.sin(t * 2.4) * .06; raft.position.set(0, y, d); raft.rotation.z = Math.sin(t * 1.7) * .03; raft.visible = k < .93; if (k > 0 && k < .9 && Math.random() < dt * 26) c.puff((Math.random() - .5) * 3, .2, d + 1, ['#bfe8ff', '#ffffff'], 1, .4, 1, .14, .6); return { dy: y, dz: d, hide: k > .9 }; } };
  },
  lift(c) {
    c.still(b => {
      for (const x of [-1.9, 1.9]) for (const z of [-1.3, .9]) { b.box(x, 3.6, z, .26, 7.2, .26, WOOD, 'wood'); b.box(x, .15, z, .55, .3, .55, STONE, 'stone'); }
      for (const z of [-1.3, .9]) b.box(0, 7.2, z, 4.3, .26, .26, DARK, 'wood');
      for (const x of [-1.9, 1.9]) { b.box(x, 7.2, -.2, .26, .26, 2.4, DARK, 'wood'); b.box(x, 3.4, -.2, .12, .12, 2.9, DARK, 'wood', .9); }
      b.box(0, 7.55, -.2, .3, .7, .7, IRON, 'metal'); b.box(0, 7.55, -.2, .32, .7, .7, IRON, 'metal', .785); b.box(0, 7.25, -.2, 4.1, .16, .2, DARK, 'wood');
    });
    const deck = c.part(b => {
      b.box(0, .16, -.1, 3.2, .2, 2, PALE, 'wood');
      for (const x of [-1.55, 1.55]) { b.box(x, .8, -1.05, .12, 1.1, .12, DARK, 'wood'); b.box(x, .8, .85, .12, 1.1, .12, DARK, 'wood'); b.box(x, 1.3, -.1, .1, .1, 2, c.color, 'wood'); }
      b.box(0, 1.3, -1.05, 3.2, .1, .1, c.color, 'wood');
    });
    const ropes = c.part(b => { for (const x of [-1.55, 1.55]) for (const z of [-1.05, .85]) b.box(x * .99, -.5, z, .07, 1, .07, ROPE, 'cloth'); });
    const sack = c.part(b => { b.box(0, 0, 0, .8, .9, .8, '#b89a6a', 'cloth'); b.box(0, .55, 0, .4, .25, .4, ROPE, 'cloth'); b.box(0, 3.4, 0, .06, 5.6, .06, ROPE, 'cloth'); });
    return { seat: [0, .26, -.1], boom: [.02, 140], move(k) { const y = 6 * ease(k); deck.position.y = y; ropes.position.y = 7.2; ropes.scale.y = Math.max(.05, 7.2 - y - .2); sack.position.set(2.45, 6 - y * .85, -.2); return { dy: y }; } };
  },
  trapdoor(c) {
    c.still((b, l) => {
      b.box(0, .03, -.1, 3.2, .05, 2.2, HOLE);
      for (const s of [-1, 1]) { b.box(s * 1.75, .17, -.1, .35, .34, 2.7, STONE, 'stone'); b.box(0, .17, -.1 + s * 1.2, 3.2, .34, .35, STONE, 'stone'); b.box(s * .34, .5, -.95, .1, .9, .1, PALE, 'wood', -.3); b.box(s * 2.2, .9, -1.2, .14, 1.8, .14, DARK, 'wood'); l.box(s * 2.2, 1.95, -1.2, .34, .34, .34, '#ffc860'); }
      for (let i = 0; i < 2; i++) b.box(0, .34 + i * .3, -.92 - i * .09, .7, .08, .08, PALE, 'wood');
    });
    const leaves = [-1, 1].map(s => c.part(b => { b.box(-s * .76, .06, 0, 1.52, .14, 2.05, WOOD, 'wood'); for (const z of [-.6, .6]) b.box(-s * .76, .15, z, 1.52, .06, .2, IRON, 'metal'); b.box(-s * 1.34, .2, 0, .16, .08, .4, c.color, 'metal'); }, [s * 1.54, .32, -.1]));
    return { seat: [0, .06, -.1], boom: [.02, 120], move(k, t, dt, b) { const open = ease(clamp(b * 1.5, 0, 1)) * (1 - ease(clamp((k - .72) / .2, 0, 1))); leaves.forEach((g, i) => { g.rotation.z = (i ? -1 : 1) * open * 1.95; }); const d = -2.6 * ease(clamp(k / .65, 0, 1)); if (c.cue(.92, k)) c.puff(0, .4, -.1, ['#c8b098', '#a89078'], 14, 2.4, 1, .25, .8); return { dy: d, hide: d < -1.7 }; } };
  },
  kite(c) {
    c.still(b => {
      for (let i = 0; i < 5; i++) b.box(0, .12 + i * .2, -.9 - i * .55, 2.4, .14, .6, i % 2 ? WOOD : PALE, 'wood', -.3);
      for (const s of [-1, 1]) { b.box(s * 1.5, .55, -2.9, .2, 1.3, .2, DARK, 'wood'); b.box(s * 2, .5, .4, .16, 1, .16, DARK, 'wood'); b.box(s * 2, 1.05, .4, .3, .3, .3, ROPE, 'cloth'); }
    });
    const kite = c.part(b => {
      for (let i = -4; i <= 4; i++) { const w = 3.9 * (1 - Math.abs(i + (i < 0 ? -.3 : 0)) / 4.8), y = 3.2 + i * .34; b.box(-w / 4, y, -.9 - i * .14, w / 2, .35, .08, i > 0 ? c.color : CREAM, 'cloth', -.4); b.box(w / 4, y, -.9 - i * .14, w / 2, .35, .08, i > 0 ? CREAM : c.color, 'cloth', -.4); }
      b.box(0, 3.2, -.82, .1, 3, .1, DARK, 'wood', -.4); b.box(0, 3.2, -.84, 3.6, .1, .1, DARK, 'wood');
      for (const x of [-1.4, 1.4]) b.box(x * .85, 2.15, -.45, .05, 2.1, .05, ROPE, 'cloth', .25, 0, x * .12);
      b.box(0, 1.15, -.15, 2.9, .12, .12, WOOD, 'wood');
      for (let i = 1; i < 6; i++) b.box(Math.sin(i * 1.3) * .3, 1.7 - i * .16, -.8 - i * .35, .5, .14, .14, i % 2 ? c.color : '#ffd23d', 'cloth', 0, 0, i);
    });
    return { seat: [0, .15, 0], boom: [.04, 260], move(k, t) { const q = Math.pow(k, 1.6), d = -9 * q, y = 8 * q + (k > 0 ? Math.sin(t * 6) * .2 * k : Math.sin(t * 1.6) * .05), x = Math.sin(k * 7) * .8 * k; kite.position.set(x, y, d); kite.rotation.z = Math.sin(t * 2.2) * .05; return { dx: x, dy: y + (k > 0 ? .5 * Math.min(1, k * 6) : 0), dz: d, flip: k > 0 ? Math.sin(t * 5) * .2 : 0 }; } };
  },
  treedoor(c) {
    c.still((b, l) => {
      for (const s of [-1, 1]) { b.box(s * 1.85, 2.3, -1.6, 1.2, 4.6, 2.4, '#6a4428', 'bark'); b.box(s * 2.5, .3, -.7, 1, .6, 1.4, '#5a3820', 'bark', 0, s * .5); l.box(s * 1.5, 2.3, -.3, .26, .34, .2, '#ffc860'); }
      b.box(0, 4.3, -1.6, 4.2, 1.6, 2.4, '#6a4428', 'bark'); b.box(0, 1.8, -2.6, 2.6, 3.6, .3, HOLE); b.box(0, 3.42, -.55, 2.8, .4, .4, '#8a5a34', 'wood');
      b.box(0, .07, .1, 2.7, .14, 1, STONE, 'stone');
    });
    const crown = c.part(b => { for (const [x, y, z, s] of [[0, 6.4, -1.8, 3.6], [-2.3, 5.6, -1.6, 2.2], [2.3, 5.7, -1.7, 2.3], [.4, 7.8, -2, 2.2], [-1.2, 5.3, -.8, 1.4]]) b.box(x, y, z, s, s * .7, s * .8, x > 0 ? '#4a8a3a' : '#5a9a44', 'leaf'); });
    const door = c.part(b => { b.box(1.2, 1.55, 0, 2.4, 3.1, .18, c.color, 'wood'); b.box(1.2, 3.2, 0, 1.6, .25, .17, c.color, 'wood'); for (const y of [.6, 2.5]) b.box(1.05, y, .11, 2.1, .14, .06, IRON, 'metal'); b.box(2.05, 1.5, .16, .22, .22, .14, '#ffd23d', 'metal'); }, [-1.2, .1, -.5]);
    return { seat: [0, 0, .2], boom: [.66, 70], move(k, t, dt, b) { const open = ease(clamp(b * 1.4, 0, 1)) * (1 - ease(clamp((k - .5) / .16, 0, 1))); door.rotation.y = -1.9 * open; const d = -2.2 * clamp(k / .48, 0, 1); crown.position.x = k > .66 && k < .9 ? Math.sin(t * 40) * .12 : 0; if (c.cue(.68, k)) c.puff(0, 5.4, -.6, ['#8ae05a', '#d8ff8a'], 22, 3.6, -1, .2, 1.3); return { dz: d, dy: k > 0 && k < .48 ? Math.abs(Math.sin(k * 40)) * .12 : 0, hide: k > .46 }; } };
  },
  balloon(c) {
    c.still(b => { for (const x of [-2.1, 2.1]) for (const z of [-1.3, 1]) { b.box(x, .25, z, .6, .5, .6, '#b89a6a', 'cloth'); b.box(x, .56, z, .3, .14, .3, ROPE, 'cloth'); } });
    const rig = c.part((b, l) => {
      b.box(0, .12, -.1, 3, .2, 1.9, WOOD, 'wood');
      for (const s of [-1, 1]) { b.box(0, .6, -.1 + s * .95, 3.1, .85, .14, PALE, 'sand'); b.box(s * 1.52, .6, -.1, .14, .85, 1.9, PALE, 'sand'); b.box(0, 1.07, -.1 + s * .95, 3.2, .1, .2, DARK, 'wood'); }
      for (const x of [-1.4, 1.4]) for (const z of [-.95, .75]) b.box(x * .9, 2.45, z * .9, .06, 2.8, .06, ROPE, 'cloth', 0, 0, x * -.07);
      [[3.95, 2.4, .5], [4.65, 3.6, .9], [5.65, 4.3, 1.1], [6.65, 3.8, .9], [7.35, 2.4, .5]].forEach(([y, w, h], i) => { for (let j = 0; j < 5; j++) b.box(-w / 2 + w / 10 + j * w / 5, y, -.2, w / 5, h, w * .8, j % 2 ? CREAM : c.color, 'cloth'); });
      b.box(0, 3.25, -.1, .7, .2, .7, IRON, 'metal'); l.box(0, 3.45, -.1, .34, .34, .34, '#ffc860');
    });
    return { seat: [0, .22, -.1], boom: [.02, 110], move(k, t, dt) { const q = Math.pow(k, 1.7), y = 10 * q + Math.sin(t * 1.5) * .05, x = Math.sin(k * 5) * .7 * k, d = -4 * k * k; rig.position.set(x, y, d); if (k > 0 && Math.random() < dt * 30) c.puff(x, y + 3.6, d - .1, ['#ffd23d', '#ff8a2a'], 1, .3, 2, .2, .35); return { dx: x, dy: y, dz: d }; } };
  },
  wagon(c) {
    const s = c.side;
    c.still(b => { for (let i = -2; i < 9; i++) for (const z of [-.95, .65]) b.box(s * i * 1.1, .03, z, .8, .05, .26, '#8a6a4a', 'sand'); });
    const rig = c.part((b, l) => {
      b.box(0, .75, -.15, 3.3, .2, 1.8, WOOD, 'wood');
      for (const z of [-1.05, .75]) b.box(0, 1.1, z, 3.3, .55, .12, c.color, 'wood');
      b.box(-s * 1.65, 1.1, -.15, .12, .55, 1.8, c.color, 'wood'); b.box(0, .93, -.15, 3, .2, 1.6, '#e0c060', 'fur');
      for (const x of [-1.15, 1.15]) for (const z of [-1.2, .9]) { b.box(x, .5, z, 1, 1, .18, DARK, 'wood'); b.box(x, .5, z, 1, 1, .2, DARK, 'wood', 0, 0, .785); b.box(x, .5, z, .3, .3, .26, IRON, 'metal'); }
      b.box(s * 2.1, .7, -.15, .9, .1, .1, DARK, 'wood');
      b.box(s * 3.2, .35, -.15, 1.7, .5, .8, '#e8b880', 'scale'); b.box(s * 3.9, .9, -.15, .65, 1, .7, '#e8b880', 'scale');
      for (const [w, y] of [[1.5, 1.05], [1.05, 1.72]]) b.box(s * 2.95, y, -.15, w, w * .62, w * .8, '#b8603a', 'roof');
      for (const z of [-.38, .08]) { b.box(s * 4.05, 1.65, z, .1, .55, .1, '#e8b880'); b.box(s * 4.05, 1.98, z, .26, .26, .26, '#fff6e0'); b.box(s * 4.19, 1.98, z, .04, .12, .12, '#1a1030'); }
    });
    return { seat: [0, 1.02, -.15], spin: s * Math.PI / 2 - Math.PI, boom: [.02, 160], move(k, t) { const d = s * 11 * Math.pow(k, 1.5), y = k > 0 ? Math.abs(Math.sin(k * 30)) * .14 : 0; rig.position.set(d, y, 0); return { dx: d, dy: y }; } };
  },
  catapult(c) {
    c.still(b => {
      for (const s of [-1, 1]) { b.box(s * 1.75, .3, -.6, .4, .4, 3.4, WOOD, 'wood'); b.box(s * 1.75, 1.2, -.9, .3, 1.8, .34, WOOD, 'wood'); b.box(s * 1.75, 1.05, -.2, .2, 1.9, .24, DARK, 'wood', .7); for (const z of [.7, -2]) { b.box(s * 2.02, .45, z, .2, .9, .9, DARK, 'wood'); b.box(s * 2.02, .45, z, .22, .9, .9, DARK, 'wood', .785); } }
      b.box(0, 1.95, -.9, 3.9, .24, .24, IRON, 'metal');
    });
    const arm = c.part(b => {
      b.box(0, -.55, 1, .34, .28, 2.9, PALE, 'wood', .53);
      b.box(0, -1.22, 1.7, 2.8, .14, 1.3, WOOD, 'wood'); for (const x of [-1.42, 1.42]) b.box(x, -1.02, 1.7, .12, .4, 1.3, c.color, 'wood'); b.box(0, -1.02, 1.02, 2.8, .4, .12, c.color, 'wood');
      b.box(0, .5, -.95, 1.6, 1.1, 1, IRON, 'metal'); b.box(0, .2, -.45, .3, .24, 1.1, PALE, 'wood', .53);
    }, [0, 1.85, -.9]);
    return { seat: [0, .72, .8], boom: [.3, 80], move(k) { const wind = ease(clamp(k / .26, 0, 1)) * (k < .3 ? 1 : 0), fling = ease(clamp((k - .3) / .1, 0, 1)); arm.rotation.x = wind * .06 - fling * 1.9; const q = clamp((k - .3) / .7, 0, 1); return { dy: q * 10 - q * q * 6, dz: -q * 12, flip: q * 11, scale: 1 - q * .45, hide: q > .95 }; } };
  },
  sled(c) {
    c.still((b, l) => {
      b.box(0, .2, -.1, 3.4, .4, 2.2, '#eef4ff', 'snow');
      for (let i = 0; i < 9; i++) { b.box(0, .16 - Math.min(i, 4) * .025, -1.6 - i * .75, 3, .2, .8, i % 2 ? '#dce8ff' : '#eef4ff', 'snow'); for (const s of [-1, 1]) b.box(s * 1.85, .4, -1.6 - i * .75, .7, .5 + (i % 3) * .14, .8, '#f8fcff', 'snow'); }
      for (const s of [-1, 1]) { b.box(s * 2.2, 1, .6, .16, 2, .16, DARK, 'wood'); l.box(s * 2.2, 2.15, .6, .3, .3, .3, '#bfe8ff'); }
    });
    const sled = c.part(b => {
      for (const s of [-1, 1]) { b.box(s * 1.25, .5, -.1, .16, .12, 2.1, IRON, 'metal'); b.box(s * 1.25, .72, -1.2, .16, .4, .16, IRON, 'metal', .6); for (const z of [-.7, .5]) b.box(s * 1.25, .68, z, .12, .3, .12, WOOD, 'wood'); }
      for (let i = 0; i < 4; i++) b.box(0, .86, -.75 + i * .42, 3, .12, .34, i % 2 ? c.color : PALE, 'wood');
      b.box(0, 1.2, -1.15, 2.6, .5, .12, c.color, 'wood', -.35);
    });
    return { seat: [0, .95, -.05], boom: [.04, 320], move(k, t, dt) { const d = -11 * k * k, y = -.3 * Math.min(1, k * 4); sled.position.set(0, y, d); sled.visible = k < .93; if (k > .05 && k < .9 && Math.random() < dt * 40) c.puff((Math.random() - .5) * 2.6, .5, d + 1.2, ['#ffffff', '#dce8ff'], 1, .5, 2, .22, .7); return { dy: y, dz: d, hide: k > .9 }; } };
  },
  spring(c) {
    c.still((b, l) => {
      b.box(0, .4, -.1, 3.4, .8, 2.4, c.color, 'wood');
      for (const s of [-1, 1]) for (const z of [-1.3, 1.1]) b.box(s * 1.7, .42, z, .22, .9, .22, '#ffd23d', 'metal');
      for (const x of [-1, 0, 1]) { b.box(x, .42, 1.11, .42, .42, .04, CREAM, 'plain', 0, 0, .785); }
      l.box(0, .42, 1.14, .16, .16, .04, '#ff3b5c');
    });
    const coil = c.part(b => { for (let i = 0; i < 7; i++) b.box((i % 2 ? .18 : -.18), .08 + i * .14, -.1, 1.5, .08, .8, IRON, 'metal', 0, i * .5, (i % 2 ? .12 : -.12)); }, [0, .8, 0]);
    const lid = c.part(b => { b.box(0, 0, -.1, 3.1, .18, 2.1, PALE, 'wood'); b.box(0, .11, -.1, 2.5, .06, 1.6, c.color, 'cloth'); });
    const crank = c.part(b => { b.box(.2, 0, 0, .4, .14, .14, IRON, 'metal'); b.box(.4, .3, 0, .14, .7, .14, IRON, 'metal'); b.box(.56, .62, 0, .4, .2, .2, '#ff3b5c', 'wood'); }, [1.72, .45, -.1]);
    return { seat: [0, 1.95, -.1], boom: [.36, 500], move(k, t, dt, b) { const press = ease(clamp(k / .34, 0, 1)), go = clamp((k - .36) / .08, 0, 1), len = k < .36 ? 1 - press * .65 : .35 + go * 2.2 + (go >= 1 ? Math.sin(t * 22) * .25 : 0); coil.scale.y = len; lid.position.y = .8 + len * 1.06; crank.rotation.x = b > 0 && k < .36 ? t * 9 : 0; const q = clamp((k - .36) / .64, 0, 1); return { dy: k < .36 ? -press * .68 : len * 1.06 - 1.06 + q * 12 - q * q * 3, flip: q * 9, scale: 1 - q * .4, hide: q > .9 }; } };
  },
  well(c) {
    c.still(b => {
      b.box(0, .03, -.1, 3, .05, 2.2, HOLE);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(Math.sin(a) * 1.85, .3, -.1 + Math.cos(a) * 1.45, .72, .6 + (i % 2) * .08, .5, i % 2 ? STONE : '#766e88', 'brick', 0, a); }
      for (const s of [-1, 1]) b.box(s * 2.05, 2, -.1, .24, 4, .24, WOOD, 'wood');
      for (let i = 0; i < 3; i++) b.box(0, 4.1 + i * .28, -.1, 5 - i * 1.3, .3, 2.2 - i * .4, i % 2 ? '#a84a58' : '#c05a62', 'roof');
      b.box(0, 3.55, -.1, 4.1, .3, .3, DARK, 'wood');
    });
    const bucket = c.part(b => {
      b.box(0, .14, -.1, 2.9, .2, 1.7, WOOD, 'wood');
      for (const s of [-1, 1]) { b.box(0, .5, -.1 + s * .85, 3, .7, .14, PALE, 'wood'); b.box(s * 1.45, .5, -.1, .14, .7, 1.7, PALE, 'wood'); b.box(0, .66, -.1 + s * .87, 3.06, .1, .16, IRON, 'metal'); b.box(s * 1.4, 1.5, -.1, .1, 1.5, .1, IRON, 'metal', 0, 0, s * .75); }
    });
    const rope = c.part(b => b.box(0, -.5, -.1, .1, 1, .1, ROPE, 'cloth'), [0, 3.5, 0]);
    return { seat: [0, .24, -.1], boom: [.02, 150], move(k) { const y = -3.4 * Math.pow(k, 1.4); bucket.position.y = y; rope.scale.y = Math.max(.1, 3.5 - y - 2); return { dy: y, hide: y < -1.6 }; } };
  },
  beanstalk(c) {
    c.still(b => {
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.sin(a) * 1.5, .14, -1.3 + Math.cos(a) * 1.1, .8, .3 + (i % 3) * .06, .6, i % 2 ? '#5c3f2a' : '#6a4a30', 'sand', 0, a); }
      for (const s of [-1, 1]) b.box(s * 1.9, .5, -.9, 1.3, .14, .7, '#5ab844', 'leaf', 0, s * .4, s * .35);
    });
    const stalk = c.part(b => { for (let i = 0; i < 14; i++) { const a = i * .7; b.box(Math.cos(a) * .28, .3 + i * .55, -1.6 + Math.sin(a) * .28, .7, .75, .7, i % 2 ? '#4a9a34' : '#2a6a2a', 'bark', 0, a); if (i % 3 === 2) b.box(Math.cos(a) * 1, .3 + i * .55, -1.6 + Math.sin(a), 1.1, .12, .55, '#6ac850', 'leaf', 0, -a, .3); } });
    const leaf = c.part(b => { [[1.4, -.95], [2.6, -.45], [3.4, .05], [3.2, .55], [2.2, 1]].forEach(([w, z], i) => b.box(0, .2, z - .1, w, .16, .55, i % 2 ? '#6ac850' : '#5ab844', 'leaf')); b.box(0, .3, -.3, .14, .08, 2.6, '#d8ff8a', 'leaf'); });
    return { seat: [0, .32, 0], boom: [.02, 190], move(k, t, dt) { const y = 9 * ease(k), x = Math.sin(k * 7) * .35 * k; leaf.position.set(x, y, 0); stalk.scale.y = .42 + y / 8.2; if (k > 0 && Math.random() < dt * 12) c.puff(x, y, -1, ['#8ae05a', '#d8ff8a'], 1, 2, -1, .16, .8); return { dx: x, dy: y }; } };
  }
};

export function createPortals(THREE, kit, { renderer = null, tone, maps } = {}) {
  const views = new Map(), gates = new Set();

  /* ---------- a little picture of a place, for the card on the tablecloth ---------- */
  function makeView(mapId, spec, map) {
    const key = mapId + (spec?.view ? ':spec' : map ? ':map' : ':plain');     // a stand-in never hides the real view
    let v = views.get(key);
    if (v) return v;
    const colors = spec?.colors ?? ['#8ad0ff', '#ffd23d', '#6a4a9a'];
    const scene = new THREE.Scene(), boxes = [], anims = [], own = [];
    let sky = [colors[2] ?? '#2a2050', colors[0]];
    const lit = kit.builder(1.2), glow = kit.builder(1.2);
    const record = (x, y, z, w, h, d, color, lamp) => boxes.push({ x, y, z, w, h, d, color, lamp });
    const api = {
      sky(top, horizon) { sky = [top, horizon ?? top]; },
      box(x, y, z, w, h, d, c, kind = 'plain', rx = 0, ry = 0, rz = 0) { record(x, y, z, w, h, d, c, false); lit.box(x, y, z, w, h, d, c, kind, rx, ry, rz); return api; },
      glow(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) { record(x, y, z, w, h, d, c, true); glow.box(x, y, z, w, h, d, c, 'plain', rx, ry, rz); return api; },
      part(build) {
        const g = new THREE.Group(); scene.add(g);
        const b = kit.builder(1.2), l = kit.builder(1.2);
        build(b, l); b.mesh(g, kit.MATS.body); l.mesh(g, kit.MATS.glow);
        return g;
      },
      anim(f) { anims.push(f); }
    };
    try { (spec?.view ?? fromMap(map, colors))(api); } catch (e) { console.warn('portal view', mapId, e); }
    lit.mesh(scene, kit.MATS.body); glow.mesh(scene, kit.MATS.glow);
    v = { scene, boxes, anims, own, sky, rt: null, camera: null, flat: null, texture: null, drawn: false, t: 0 };
    views.set(key, v);
    if (renderer) {
      // a sky that fades from the horizon up
      const geo = new THREE.PlaneGeometry(120, 90, 1, 6), pos = geo.attributes.position, col = [], a = new THREE.Color(sky[1]), b = new THREE.Color(sky[0]), c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { c.copy(a).lerp(b, clamp((pos.getY(i) + 8) / 34, 0, 1)); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false }), back = new THREE.Mesh(geo, mat);
      back.position.set(0, 14, -22); back.renderOrder = -10; scene.add(back); own.push(geo, mat);
      scene.background = new THREE.Color(sky[0]);
      scene.add(new THREE.HemisphereLight('#ffffff', '#6a5a80', 2.1));
      const sun = new THREE.DirectionalLight('#fff0d0', 1.5); sun.position.set(6, 14, 10); scene.add(sun);
      v.rt = new THREE.WebGLRenderTarget(96, 128, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
      v.rt.texture.colorSpace = THREE.SRGBColorSpace;
      v.camera = new THREE.PerspectiveCamera(42, W / H, 1, 90);
      v.texture = v.rt.texture;
    }
    return v;
  }

  // no view given: a model of the map's own floors, or rolling hills in the gate's colours
  function fromMap(map, colors) {
    return v => {
      const data = map ?? null;
      if (data?.pieces?.length) {
        v.sky(data.theme?.sky?.[0] ?? colors[2], data.theme?.sky?.[1] ?? colors[0]);
        const list = data.pieces.map(p => {
          if (p.k === 'ramp') return { x: (p.a[0] + p.b[0]) / 2, y: (p.a[1] + p.b[1]) / 2, z: (p.a[2] + p.b[2]) / 2, w: Math.max(p.w, Math.abs(p.a[0] - p.b[0])), d: Math.max(p.w, Math.abs(p.a[2] - p.b[2])) };
          if (p.k === 'path') return null;
          const r = p.r ?? 0;
          return { x: p.x, y: p.y ?? p.y1 ?? 0, z: p.z, w: p.w ?? r * 2, d: p.d ?? r * 2 };
        }).filter(q => q && Number.isFinite(q.x + q.y + q.z + q.w + q.d));
        if (list.length) {
          const xs = list.map(q => q.x), ys = list.map(q => q.y), zs = list.map(q => q.z);
          const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, y0 = Math.min(...ys);
          const s = 20 / Math.max(20, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
          const top = data.palette?.top ?? colors[0], side = data.palette?.side ?? colors[2];
          for (const q of list.slice(0, 90)) {
            const x = (q.x - mx) * s, y = 5 + (q.y - y0) * s * 1.2, z = (q.z - mz) * s;
            v.box(x, y, z, Math.max(.8, q.w * s), .5, Math.max(.8, q.d * s), top);
            v.box(x, y - 1.6, z, Math.max(.5, q.w * s * .5), 2.8, Math.max(.5, q.d * s * .5), side, 'stone');
          }
          return;
        }
      }
      v.sky(colors[2] ?? '#2a2050', colors[0]);
      for (let i = 0; i < 26; i++) {
        const h = hash(i + colors.join()), x = -14 + (i % 9) * 3.5 + (h % 17) / 8, row = i / 9 | 0, height = 3 + (h >> 4) % 9 - row;
        v.box(x, height / 2 - row, 3 - row * 6, 3.6, Math.max(1.5, height), 3, i % 3 ? colors[2] : colors[1], 'stone');
        v.box(x, height - row, 3 - row * 6, 3.8, .5, 3.2, colors[0]);
      }
      v.glow(5, 22, -10, 4, 4, .4, colors[1]); v.glow(5, 22, -9.8, 5, 2.6, .2, colors[1]);
      const motes = [...Array(14).keys()].map(i => v.part((b, l) => l.box(0, 0, 0, .35, .35, .35, i % 2 ? colors[0] : colors[1])));
      v.anim((dt, t) => motes.forEach((m, i) => m.position.set(Math.sin(i * 2.3 + t * .3) * 10, (i * 2.1 + t * 1.4) % 26, Math.cos(i * 1.7) * 6 + 2)));
    };
  }

  // one frame of the little world; `side` is where you stand, so the view shifts like a window
  function draw(v, t, side = 0) {
    if (!renderer || !v.rt) return;
    const dt = clamp(t - v.t, 0, .2); v.t = t;
    for (const f of v.anims) f(dt, t);
    v.camera.position.set(Math.sin(t * .22) * 3.5 + side * 1.6, 14 + Math.sin(t * .17) * 2.2, 36);
    v.camera.lookAt(side * .2, 12.5, 0);
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(v.rt); renderer.render(v.scene, v.camera);
    renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clear;
    v.drawn = true;
  }

  /* ---------- one contraption, standing somewhere ---------- */
  const bit = new THREE.BoxGeometry(1, 1, 1), bitMats = new Map();
  const bitMat = c => bitMats.get(c) ?? bitMats.set(c, new THREE.MeshBasicMaterial({ color: c })).get(c);
  function contraption(kind, color, side) {
    const group = new THREE.Group(), bits = [];
    let last = -1;
    const fill = (parent, fn) => { const b = kit.builder(1.5), l = kit.builder(1.5); fn(b, l); b.mesh(parent, kit.MATS.body); l.mesh(parent, kit.MATS.glow); return parent; };
    const c = {
      color, side,
      still(fn) { const g = new THREE.Group(); group.add(g); return fill(g, fn); },
      part(fn, at = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...at); group.add(g); return fill(g, fn); },
      cue: (at, k) => last < at && k >= at,
      // little cubes of smoke, spray and leaves: the contraption's own, so they show at camp as well as on a floor
      puff(x, y, z, colors, n = 8, spread = .6, up = 1, size = .2, life = .8) {
        for (let i = 0; i < n && bits.filter(p => p.life > 0).length < 70; i++) {
          let p = bits.find(p => p.life <= 0);
          if (!p) { p = { m: new THREE.Mesh(bit), life: 0 }; group.add(p.m); bits.push(p); }
          p.m.material = bitMat(colors[(Math.random() * colors.length) | 0]);
          p.m.position.set(x + (Math.random() - .5) * spread, y + (Math.random() - .5) * spread * .4, z + (Math.random() - .5) * spread); p.m.visible = true;
          p.life = p.max = life * (.6 + Math.random() * .7); p.size = size * (.6 + Math.random() * .8);
          p.v = [(Math.random() - .5) * spread * 1.6, up * (.5 + Math.random()), (Math.random() - .5) * spread * 1.6];
        }
      }
    };
    const made = MAKE[kind](c);
    const B = made.seat;
    return {
      group, made, puff: c.puff,
      // k: the ride 0..1; b: the climb aboard 0..1. Returns where the riders are from the middle.
      run(k, b, t, dt) {
        const m = made.move(k, t, dt, b) ?? {};
        if (made.boom && c.cue(made.boom[0], k) && k > 0) { const f = made.boom[1]; tone?.(f, f * .5, .7, 'sawtooth', .13); tone?.(f * 2, f * 3, .35, 'triangle', .07, .05); }
        last = k;
        for (const p of bits) if (p.life > 0) {
          p.life -= dt;
          p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt;
          p.m.scale.setScalar(p.size * clamp(p.life / p.max * 1.6, 0, 1)); p.m.visible = p.life > 0;
        }
        return { x: B[0] + (m.dx ?? 0), y: B[1] + (m.dy ?? 0), z: B[2] + (m.dz ?? 0), flip: m.flip ?? 0, scale: m.scale ?? 1, hide: !!m.hide, spin: made.spin ?? 0 };
      }
    };
  }
  // the pose of a rider: a hop from where it stood into the seat, then wherever the contraption takes it
  function rider(at, b, from) {
    if (b >= 1) return at;
    const k = ease(clamp(b, 0, 1));
    return { x: from[0] + (at.x - from[0]) * k, y: from[1] + (at.y - from[1]) * k + hop(k) * 1.3, z: from[2] + (at.z - from[2]) * k, flip: 0, spin: k > .7 ? at.spin : 0, scale: 1, hide: false };
  }

  /* ---------- a place to leave camp from ---------- */
  function build(mapId, spec = {}, { x = 0, y = 0, z = 0, yaw = 0 } = {}) {
    const boss = String(mapId).startsWith('boss_');
    const color = (boss ? '#c8384a' : spec.colors?.[0]) ?? '#c8874a', name = spec.name ?? mapId;
    const used = new Set([...gates].map(g => g.kind));
    let kind = KINDS[spec.way] ? spec.way : WAYS[mapId] ?? SPARE[hash(mapId) % SPARE.length];
    if (used.has(kind)) kind = SPARE.find(k => !used.has(k)) ?? kind;
    const K = KINDS[kind], C = contraption(kind, color, x < 0 ? -1 : 1);
    const group = C.group; group.position.set(x, y, z); group.rotation.y = yaw;
    // the boarding deck, and arrows on it in the place's own colour
    const b = kit.builder(1.5), l = kit.builder(1.5);
    for (let i = 0; i < 5; i++) b.box(0, .04, 1.55 + i * .46, 3.8, .08, .42, i % 2 ? '#a87a4a' : '#97693e', 'wood');
    const marks = new THREE.Group(), mb = kit.builder(1.5); group.add(marks);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) mb.box(s * .24, .09, 3.1 - i * .5, .6, .03, .16, color, 'plain', 0, s * .6);
    mb.mesh(marks, kit.MATS.body); marks.visible = false;
    // the post that carries the name board
    for (const s of [-1, 1]) b.box(s * 2.15, .55, 3.5, .18, 1.1, .18, '#5a3a24', 'wood');
    b.mesh(group, kit.MATS.body); l.mesh(group, kit.MATS.glow);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const world = (lx, ly, lz) => ({ x: x + lx * cos + lz * sin, y: y + ly, z: z - lx * sin + lz * cos });
    const local = p => { const dx = p.x - x, dz = p.z - z; return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }; };
    const spot = world(0, 0, 2.6);
    let open = 0, t = 0;
    const gate = {
      group, kind, id: mapId, boss, name, way: K.by, go: K.go, label: { name, line: spec.line ?? '' }, dist: Infinity, spot, sign: world(0, K.top, 1.2), tag: null,
      // the way is ready: the arrows show on the deck, with a puff the first time (the story's first film lights one)
      open(f = 1) {
        const was = open; open = clamp(f, 0, 1); marks.visible = open > .02;
        if (was < .02 && open >= .02) { C.puff(0, 2.4, .6, [color, '#ffd23d', '#fff6e0'], 30, 3, 2, .26, 1.2); tone?.(220, 440, .6, 'triangle', .08); }
      },
      // close enough for the button: on the deck, or right up against the thing
      near(me) { if (!me) return false; const p = local(me); return Math.abs(p.x) < 3 && p.z > -1.5 && p.z < 4.6; },
      entered(me) { return gate.near(me); },
      // nobody walks through the contraption
      block(me) {
        const [sx, sz, r] = K.solid, c = world(sx, 0, sz), dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz);
        if (d < r && d > .001) { me.x = c.x + dx / d * r; me.z = c.z + dz / d * r; }
      },
      // where goblin i of n is, u of the way through the departure (world)
      seat(i, n, u, from) {
        const k = clamp((u - BOARD) / (1 - BOARD), 0, 1), bb = clamp((u - i * .03) / (BOARD - .05), 0, 1), at = C.run(k, clamp(u / BOARD, 0, 1), t, 0), aside = (i - (n - 1) / 2) * .66 * at.scale;
        const f = from ? local(from) : { x: (i - (n - 1) / 2) * .9, z: 2.6 };
        const p = rider({ ...at, x: at.x + aside }, bb, [f.x, 0, f.z]), w = world(p.x, p.y, p.z);
        return { x: w.x, y: w.y, z: w.z, spin: p.spin + yaw, flip: p.flip, scale: p.scale, hide: p.hide };
      },
      // the camera's place u of the way through: close on the contraption, following it a little
      view(u) {
        const k = clamp((u - BOARD) / (1 - BOARD), 0, 1), at = C.run(k, clamp(u / BOARD, 0, 1), t, 0), w = world(clamp(at.x, -7, 7) * .55, 0, clamp(at.z, -8, 3) * .5);
        const lift = clamp(at.y, -1, 9) * .45;
        return { look: [w.x, y + 1.7 + lift, w.z], pos: [w.x, y + 6.6 + lift * .6, w.z + 11.5] };
      },
      animate(u, dt) { t += dt; C.run(u < 0 ? 0 : clamp((u - BOARD) / (1 - BOARD), 0, 1), u < 0 ? 0 : clamp(u / BOARD, 0, 1), t, dt); },
      update(dt, time, camera, me) {
        const p = me ? local(me) : null;
        gate.dist = p ? Math.hypot(p.x, p.z - 2) : Infinity;
        gate.animate(P.ride?.id === mapId ? clamp(P.ride.t / RIDE_SECONDS, 0, 1) : -1, dt);
      },
      camera() { return null; },
      redraw() {},
      dispose() {
        gates.delete(gate); gate.tag?.remove(); gate.tag = null;
        group.parent?.remove(group);
        group.traverse(o => o.geometry !== bit && o.geometry?.dispose());
      }
    };
    gates.add(gate);
    return gate;
  }

  /* ---------- the way off a road floor: the same contraptions, standing on the exit ---------- */
  function exitFor(mapId) {
    const kind = WAYS[mapId] ?? 'lift', K = KINDS[kind];
    return {
      name: 'The ' + K.by.replace(/^the /, '').replace(/^./, c => c.toUpperCase()), hint: K.go, radius: 2.4, seconds: 3.2, ask: { big: K.go, small: 'and ride on' },
      build(x, y, z) {
        const C = contraption(kind, '#c8874a', 1), group = C.group; group.position.set(x, y, z);
        const lamps = new THREE.Group(), posts = kit.builder(1.5), dark = kit.builder(1.5), lit = kit.builder(1.5);
        for (const s of [-1, 1]) { posts.box(s * 2.7, .8, 1.6, .2, 1.6, .2, '#5a3a24', 'wood'); dark.box(s * 2.7, 1.75, 1.6, .4, .4, .4, '#4a4458', 'metal'); lit.box(s * 2.7, 1.75, 1.6, .46, .46, .46, '#ffd86a'); }
        posts.mesh(group, kit.MATS.body); const off = dark.mesh(group, kit.MATS.body); lit.mesh(lamps, kit.MATS.glow); group.add(lamps); lamps.visible = false;
        let t = 0, u = -1, held = 0, opened = false;
        const k = () => u < 0 ? 0 : clamp((u - .2) / .8, 0, 1);
        return {
          group,
          open() { if (opened) return; opened = true; lamps.visible = true; off.visible = false; C.puff(0, 1, 0, ['#ffd86a', '#fff8d8'], 30, 4, 2, .22, 1.1); [392, 523, 659, 784].forEach((f, i) => tone?.(f, f, .35, 'triangle', .1, i * .09)); },
          update(dt) {
            t += dt;
            if (held > 0) held -= dt; else u = -1;
            C.run(k(), u < 0 ? 0 : clamp(u / .2, 0, 1), t, dt);
          },
          ride(v) {
            u = clamp(v, 0, 1); held = .5;
            const p = rider(C.run(k(), clamp(u / .2, 0, 1), t, 0), u / .2, [0, 0, 0]);
            return { dx: p.x, dy: p.y - .12, dz: p.z, spin: p.spin, flip: p.flip, scale: p.scale, hide: p.hide };
          },
          dispose() { group.parent?.remove(group); group.traverse(o => o.geometry !== bit && o.geometry?.dispose()); }
        };
      }
    };
  }

  // a cellar hatch on its own (the way down to the temple)
  function hatch(x, y, z) {
    const C = contraption('trapdoor', '#3a6ab8', 1); C.group.position.set(x, y, z); C.group.scale.setScalar(.75);
    let t = 0;
    return { group: C.group, update(dt) { t += dt; C.run(0, 0, t, dt); } };
  }

  /* ---------- the departure: one party, one ride. The host says when it starts and ends ---------- */
  const P = {
    ride: null,                                       // { id, t }
    gate: id => [...gates].find(g => g.id === id) ?? null,
    nearest: me => [...gates].filter(g => g.near(me)).sort((a, b) => a.dist - b.dist)[0] ?? null,
    depart(id) { if (P.ride || !P.gate(id)) return false; P.ride = { id, t: 0 }; return true; },
    skip() { if (P.ride) P.ride.t = RIDE_SECONDS; },
    // true once the ride has played out: only the host acts on it
    step(dt) { const r = P.ride; if (!r) return false; r.t = Math.min(RIDE_SECONDS, r.t + dt); P.fade(clamp((r.t / RIDE_SECONDS - .86) / .12, 0, 1)); return r.t >= RIDE_SECONDS; },
    end() { P.ride = null; },
    state: () => P.ride ? [P.ride.id, Math.round(P.ride.t * 10) / 10] : 0,
    apply(a) {
      if (!Array.isArray(a) || typeof a[0] !== 'string' || !Number.isFinite(a[1])) { P.ride = null; return; }
      if (P.ride?.id !== a[0]) P.ride = { id: a[0], t: clamp(a[1], 0, RIDE_SECONDS) };
    },
    pose(i, n, from) { const r = P.ride, g = r && P.gate(r.id); return g ? g.seat(i, n, r.t / RIDE_SECONDS, from) : null; },
    // eases from the camp's own camera [pos, look] to the ride's
    shot(pos, look) {
      const r = P.ride, g = r && P.gate(r.id); if (!g) return null;
      const u = r.t / RIDE_SECONDS, v = g.view(u), k = ease(clamp(u / .28, 0, 1)), mix = (a, b) => a.map((n, i) => n + (b[i] - n) * k);
      return [mix(pos, v.pos), mix(look, v.look)];
    }
  };

  /* ---------- the page text over it all: name boards, one big button, the skip, the dip to black ---------- */
  let dom = null;
  const CSS = `
.dep{position:fixed;inset:0;pointer-events:none;overflow:hidden;font-family:var(--ui,"Nunito",ui-rounded,system-ui,sans-serif)}
.dep-tags{position:fixed;inset:0;z-index:2}
.dep-ui{position:fixed;inset:0;z-index:6}
body.menu .dep,body.intro .dep,body.lg-scene .dep{visibility:hidden}
.dep-board{position:absolute;left:0;top:0;transform-origin:50% 100%;text-align:center;white-space:nowrap;line-height:1.15;color:#fff6e0;
  background:repeating-linear-gradient(#8a5a30 0 9px,#7c4f29 9px 10px);border:2px solid #3a2210;border-radius:5px;box-shadow:0 0 0 2px #b8864a inset,0 3px 0 rgba(0,0,0,.45);padding:4px 10px 3px}
.dep-board b{display:block;font-weight:900;font-size:clamp(12px,3.4vmin,19px)}
.dep-board i{display:block;font-style:normal;font-weight:800;font-size:clamp(10px,2.5vmin,13px);color:#ffe2a8}
.dep-board.boss{background:repeating-linear-gradient(#8a2a30 0 9px,#7a2228 9px 10px);border-color:#2a0a10;box-shadow:0 0 0 2px #d8626a inset,0 3px 0 rgba(0,0,0,.45)}
.dep-board[data-side="-1"] b::before{content:'\\25C0  '}
.dep-board[data-side="1"] b::after{content:'  \\25B6'}
.dep-board.near{box-shadow:0 0 0 3px #ffe27a inset,0 3px 0 rgba(0,0,0,.45)}
.dep-plate{position:absolute;left:0;top:0;white-space:nowrap;font-weight:900;font-size:clamp(12px,3.4vmin,18px);line-height:1.2;background:#140c1e;border:2px solid;border-radius:5px;padding:4px 10px;box-shadow:0 3px 0 rgba(0,0,0,.45)}
.dep-plate[hidden]{display:none}
.dep-go,.dep-skip{position:absolute;pointer-events:auto;touch-action:manipulation;font:inherit;cursor:pointer;color:#2a1800;border:3px solid #3a2210;border-radius:14px;background:linear-gradient(#ffd95e,#e39a10);box-shadow:0 4px 0 #3a2210}
.dep-go{left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);max-width:min(56vw,420px);padding:9px 20px;line-height:1.2}
.dep-go b{display:block;font-weight:900;font-size:clamp(16px,4.2vmin,23px)}
.dep-go i{display:block;font-style:normal;font-weight:800;font-size:clamp(12px,3vmin,15px)}
.dep-skip{left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);padding:8px 22px;font-weight:900;font-size:clamp(14px,3.6vmin,18px)}
.dep-fade{position:absolute;inset:0;background:#07040e;opacity:0}
@media (orientation:portrait){.dep-go,.dep-skip{bottom:calc(env(safe-area-inset-bottom,0px) + 200px);max-width:88vw}}`;
  function page() {
    if (dom || typeof document === 'undefined' || !document.body) return dom;
    const make = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };
    const style = make('style', '', document.head); style.textContent = CSS;
    const tags = make('div', 'dep dep-tags', document.body), top = make('div', 'dep dep-ui', document.body);
    const fade = make('div', 'dep-fade', top), go = make('button', 'dep-go', top), skip = make('button', 'dep-skip', top);
    go.type = skip.type = 'button'; go.hidden = skip.hidden = true; skip.textContent = 'Skip ride';
    const big = make('b', '', go), small = make('i', '', go);
    dom = { style, tags, top, fade, go, big, small, skip, act: null, past: null, dark: 0 };
    for (const [el, fn] of [[go, () => dom.act?.()], [skip, () => dom.past?.()]]) {
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fn(); } });
    }
    return dom;
  }
  // ask(big, small, act) shows the big button; ask() takes it away
  P.ask = (big, small, act) => {
    if (!big && !dom) return;
    const d = page(); if (!d) return;
    d.go.hidden = !big; d.act = act ?? null;
    if (big) { if (d.big.textContent !== big) d.big.textContent = big; const s = small ?? ''; if (d.small.textContent !== s) d.small.textContent = s; }
  };
  P.offerSkip = fn => { if (!fn && !dom) return; const d = page(); if (d) { d.skip.hidden = !fn; d.past = fn ?? null; } };
  P.fade = k => { if (!k && !dom) return; const d = page(); if (d && d.dark !== k) { d.dark = k; d.fade.style.opacity = k; } };
  // after arriving, the black lifts by itself
  P.settle = dt => { if (dom && !P.ride && dom.dark > 0) P.fade(Math.max(0, dom.dark - dt * 2.2)); };
  // the name boards, over their contraptions, kept on the screen and off each other
  const at = new THREE.Vector3();
  P.place = (show, camera, W_, H_) => {
    if (!show) { for (const g of gates) if (g.tag) g.tag.hidden = true; return; }
    const d = page(); if (!d) return;
    const laid = [];
    for (const g of [...gates].sort((a, b) => b.sign.z - a.sign.z)) {
      if (!g.tag) {
        g.tag = document.createElement('div'); g.tag.className = 'dep-board' + (g.boss ? ' boss' : '');
        const b = document.createElement('b'), i = document.createElement('i'); b.textContent = g.name; i.textContent = (g.boss ? 'Big fight \u00b7 by ' : 'by ') + g.way;
        g.tag.append(b, i); d.tags.appendChild(g.tag);
      }
      at.set(g.sign.x, g.sign.y, g.sign.z).project(camera);
      const px = (at.x + 1) / 2 * W_, py = (1 - at.y) / 2 * H_;
      // one that is off to the side (a tall phone sees only the middle of the yard) is pinned to that edge
      const side = px < 0 ? -1 : px > W_ ? 1 : 0;
      g.tag.hidden = !(at.z < 1);
      if (g.tag.hidden) continue;
      g.tag.classList.toggle('near', g.dist < 2.6);
      if (g.tag.dataset.side !== String(side)) g.tag.dataset.side = side;
      const w = g.tag.offsetWidth, h = g.tag.offsetHeight;
      let x = clamp(px - w / 2, 4, Math.max(4, W_ - w - 4)), y = clamp(py - h, 4, Math.max(4, (side ? H_ * .56 : H_) - h - 4));
      if (y < 110 && x + w > W_ - 112) x = Math.max(4, W_ - 112 - w);     // clear of the corner buttons
      for (const o of laid) if (x < o.x + o.w + 4 && x + w + 4 > o.x && y < o.y + o.h + 4 && y + h + 4 > o.y) y = Math.max(4, o.y - h - 5);
      laid.push({ x, y, w, h });
      g.tag.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    }
  };
  P.hideUI = () => { P.ride = null; P.ask(); P.offerSkip(); P.fade(0); P.place(false); };
  // a painted board over a shut barrier on a floor: page text too, kept whole on the screen
  P.plate = () => {
    let el = null, text = '', color = '';
    return {
      write(t, c) { text = t; color = c; if (el) { el.textContent = text; el.style.color = color; el.style.borderColor = color; } },
      // at: the world point it hangs from; without one (too far, or a scene is playing) it goes away
      put(point, camera, W_, H_) {
        const d = point ? page() : dom;
        if (!d) return;
        if (point) at.set(point.x, point.y, point.z).project(camera);
        const px = (at.x + 1) / 2 * W_, py = (1 - at.y) / 2 * H_;
        const show = !!point && at.z < 1 && px > -40 && px < W_ + 40 && py > -H_ * .6 && py < H_;      // a tall door's board is held below the top edge
        if (!show) { if (el) el.hidden = true; return; }
        if (!el) { el = document.createElement('div'); el.className = 'dep-plate'; d.tags.appendChild(el); this.write(text, color); }
        el.hidden = false;
        const w = el.offsetWidth, h = el.offsetHeight;
        el.style.transform = `translate(${Math.round(clamp(px - w / 2, 6, Math.max(6, W_ - w - 6)))}px,${Math.round(clamp(py - h / 2, 66, Math.max(66, H_ - h - 96)))}px)`;
      },
      remove() { el?.remove(); el = null; }
    };
  };

  Object.assign(P, {
    build, exitFor, hatch,
    viewOf(mapId, spec, mapData) {
      const v = makeView(mapId, spec, mapData ?? maps?.[mapId]);
      if (!v.drawn) draw(v, 0);
      return v.texture;
    },
    // the same view as a still picture on a 2D canvas, for a card in the page
    snapshot(mapId, spec, canvas, mapData) {
      if (!renderer || !canvas) return false;
      const v = makeView(mapId, spec, mapData ?? maps?.[mapId]), w = 96, h = 128, px = new Uint8Array(w * h * 4);
      draw(v, v.t + .05);
      renderer.readRenderTargetPixels(v.rt, 0, 0, w, h, px);
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d'), img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // GL rows run upward
      g.putImageData(img, 0, 0);
      return true;
    },
    dispose() {
      for (const g of [...gates]) g.dispose();
      for (const v of views.values()) { v.scene.traverse(o => o.geometry?.dispose()); for (const o of v.own) o.dispose(); v.rt?.dispose(); }
      views.clear(); bit.dispose(); for (const m of bitMats.values()) m.dispose();
      dom?.tags.remove(); dom?.top.remove(); dom?.style.remove(); dom = null; P.ride = null;
    }
  });
  return P;
}
