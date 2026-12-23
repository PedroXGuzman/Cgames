// The quest director: a quest giver, Nib the stew-carrying goblin, three steps a floor and one ingredient at the end.
// The host advances the steps; guests follow state(). Dialogue, cheering and Nib run on every device.
import { SCENES } from './scenes.js';

const STEPS = 3, GOLD = '#ffc83d', NIB_HUE = '#a8ff6a';
const PARTY = ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a', '#c88aff', '#ffffff'];
const HARMLESS = ['nest', 'cage', 'mole'];                  // prop monsters nobody needs to hide from
// jobs that are thinking games: the floor's danger keeps its props off their patch
const PUZZLES = ['sequence', 'plates', 'push', 'lights', 'match', 'path', 'riddle', 'dance', 'herd', 'catcher', 'sneak', 'statues'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = v => v * v * (3 - 2 * v);
const list = v => Array.isArray(v) ? v.filter(Boolean) : v ? [v] : [];
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const seeded = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

// what Nib blurts out when things happen
const NIB = {
  start: ['New job! I have a good feeling. Mostly hunger.', 'Right, team. Faces serious. Ears up.', 'I will supervise. Loudly.'],
  kill: ['Nice bonk!', 'That one had it coming.', 'Do we put that in the stew? No? Fine.', 'Teamwork! I did the watching part.'],
  big: ['That is a LOT of creature. I will hold the pot.', 'Big one! Everybody be braver than me!'],
  bigDown: ['It fell over! It fell ALL the way over!', 'We are unstoppable. Well. You are.'],
  hurt: ['Ow! I felt that and it was not even me.', 'Mind the ears! You only get two.', 'Walk it off! Or roll it off!'],
  low: ['You look stewed. Find soup before you ARE soup.', 'Careful! I cannot carry you AND the pot.'],
  down: ['Goblin down! Protect the snoozer!', 'Nap time is over! Somebody poke them!'],
  back: ['Welcome back! Your ears look great.', 'They live! I never cried. It was stew steam.'],
  hide: ['Eek! I am behind you. Strategically.', 'Not the pot! Take the tall one!'],
  progress: ['That is the stuff! Keep going!', 'Yes! More of exactly that!', 'We are doing it. We are actually doing it!'],
  cheer: ['WE DID IT! Group hug later. Walk now.', 'Grandma is going to weep into the pot.', 'Best team. Smelliest team. Best team.'],
  point: ['This way! My nose never lies. Often.', 'Over here, slowpokes!', 'Psst. The job is that way.'],
  dance: ['TEAM DANCE! Nobody tell Grandma.', 'Look at us! Synchronised nonsense!'],
  late: ['You made it! We saved you the hard bit.', 'A late goblin! Grab a spoon and keep up.'],
  pot: ['Into the pot! It smells... ambitious.', 'Plop! Do not look at it too long.', 'The stew grows stronger. So does the smell.'],
  idle: ['My pot is warm and my back is sweaty.', 'If anyone asks, the stew is supposed to move.']
};

// hats, placed on a head 0.6 wide whose top is at y 0.25: [lit blocks, glowing blocks]
const HATS = {
  chef: () => [[[0, .3, 0, .5, .14, .46, '#f4f0e8', 'cloth'], [0, .48, 0, .42, .24, .4, '#ffffff', 'cloth'], [-.14, .62, .02, .3, .2, .3, '#ffffff', 'cloth'], [.15, .65, -.03, .32, .22, .32, '#f4f0e8', 'cloth']]],
  wizard: c => [[[0, .28, 0, .84, .07, .76, c, 'cloth'], [0, .4, 0, .48, .2, .44, c, 'cloth'], [.03, .58, -.02, .34, .2, .32, c, 'cloth'], [.09, .74, -.05, .22, .18, .2, c, 'cloth', 0, 0, -.3], [.2, .84, -.07, .12, .16, .12, c, 'cloth', 0, 0, -.8]], [[0, .34, .23, .5, .07, .02, GOLD], [-.08, .46, .23, .09, .09, .02, '#fff2a8', 'plain', 0, 0, .785]]],
  crown: () => [[[0, .3, 0, .56, .12, .5, '#e8b82a', 'metal']], [[-.22, .44, .21, .1, .18, .08, '#ffd23d'], [0, .48, .21, .1, .26, .08, '#ffd23d'], [.22, .44, .21, .1, .18, .08, '#ffd23d'], [-.22, .44, -.21, .1, .18, .08, '#ffd23d'], [.22, .44, -.21, .1, .18, .08, '#ffd23d'], [0, .31, .26, .1, .09, .03, '#ff3a6a']]],
  tophat: c => [[[0, .28, 0, .76, .07, .66, '#241c30', 'cloth'], [0, .56, 0, .44, .5, .4, '#241c30', 'cloth'], [0, .38, 0, .46, .1, .42, c, 'cloth']]],
  horns: () => [[[0, .29, 0, .66, .18, .58, '#8d8a99', 'metal'], [0, .42, 0, .4, .1, .36, '#a8a4b4', 'metal'], [-.4, .36, 0, .22, .13, .13, '#f4ecd8', 'bone', 0, 0, -.5], [.4, .36, 0, .22, .13, .13, '#f4ecd8', 'bone', 0, 0, .5], [-.52, .52, 0, .1, .22, .1, '#f4ecd8', 'bone', 0, 0, .3], [.52, .52, 0, .1, .22, .1, '#f4ecd8', 'bone', 0, 0, -.3]]],
  pirate: () => [[[0, .3, 0, .68, .13, .58, '#1c1824', 'cloth'], [0, .46, 0, .5, .2, .4, '#1c1824', 'cloth'], [-.38, .38, 0, .14, .2, .5, '#1c1824', 'cloth', 0, 0, .4], [.38, .38, 0, .14, .2, .5, '#1c1824', 'cloth', 0, 0, -.4]], [[0, .46, .21, .14, .12, .02, '#f4f0e8'], [0, .37, .3, .6, .04, .02, GOLD]]],
  flower: c => [[[0, .3, 0, .1, .16, .1, '#3a9a4a', 'leaf'], [.14, .36, 0, .24, .06, .16, '#4aba5a', 'leaf', 0, 0, .35], [-.2, .44, 0, .2, .2, .08, c, 'plain', 0, 0, .785], [-.2, .44, 0, .3, .1, .07, c], [-.2, .44, 0, .1, .3, .06, c]], [[-.2, .44, .05, .1, .1, .03, '#ffd23d']]],
  mushroom: () => [[[0, .34, 0, .92, .18, .84, '#d83a4a', 'plain'], [0, .5, 0, .66, .16, .6, '#d83a4a'], [0, .6, 0, .36, .08, .32, '#d83a4a']], [[-.24, .44, .31, .14, .1, .03, '#fff6f0'], [.2, .52, .31, .1, .1, .02, '#fff6f0'], [.3, .38, .43, .12, .08, .02, '#fff6f0'], [-.1, .65, 0, .12, .03, .12, '#fff6f0']]],
  hood: c => [[[0, .3, -.03, .68, .14, .64, c, 'cloth'], [-.34, .02, -.05, .1, .56, .56, c, 'cloth'], [.34, .02, -.05, .1, .56, .56, c, 'cloth'], [0, .02, -.3, .68, .56, .1, c, 'cloth'], [0, .42, -.18, .34, .18, .36, c, 'cloth', .5]]],
  party: c => [[[0, .32, 0, .4, .14, .38, c, 'cloth'], [0, .46, 0, .3, .14, .28, '#ffffff', 'cloth'], [0, .6, 0, .2, .14, .18, c, 'cloth'], [0, .72, 0, .1, .12, .1, '#ffffff', 'cloth']], [[0, .82, 0, .14, .14, .14, '#ffd23d']]],
  halo: () => [[], [[0, .56, -.24, .6, .07, .09, '#fff2a8'], [0, .56, .2, .6, .07, .09, '#fff2a8'], [-.27, .56, -.02, .09, .07, .4, '#fff2a8'], [.27, .56, -.02, .09, .07, .4, '#fff2a8']]],
  straw: c => [[[0, .27, 0, 1.06, .06, .96, '#e0c068', 'sand'], [0, .39, 0, .5, .2, .46, '#d8b458', 'sand'], [0, .33, 0, .52, .08, .48, c, 'cloth']]],
  miner: () => [[[0, .31, 0, .66, .2, .58, '#e8a82a', 'metal'], [0, .45, -.02, .46, .1, .42, '#f0bc3a', 'metal'], [0, .28, .3, .24, .14, .1, '#5a5468', 'metal']], [[0, .3, .36, .14, .1, .03, '#fff8c8']]],
  pot: () => [[[0, .33, 0, .66, .22, .58, '#9a98a8', 'metal'], [0, .47, 0, .7, .07, .62, '#c8c6d8', 'metal'], [0, .54, 0, .14, .09, .14, '#3a3644', 'metal'], [.48, .34, 0, .34, .07, .09, '#3a2a1c', 'wood', 0, 0, .12]]],
  beanie: c => [[[0, .31, 0, .66, .18, .58, c, 'cloth'], [0, .45, 0, .48, .12, .42, c, 'cloth'], [0, .25, .0, .68, .09, .6, '#f4f0e8', 'cloth'], [0, .57, 0, .18, .14, .18, '#f4f0e8', 'fur']]],
  propeller: c => [[[0, .31, 0, .64, .16, .56, c, 'cloth'], [0, .45, 0, .08, .14, .08, '#c8c6d8', 'metal']], [[-.2, .53, 0, .34, .04, .13, '#ff5a5a', 'plain', 0, .4], [.2, .53, 0, .34, .04, .13, '#5ad8ff', 'plain', 0, .4]]],
  nightcap: c => [[[0, .29, 0, .66, .12, .58, '#f4f0e8', 'cloth'], [0, .42, -.02, .5, .18, .44, c, 'cloth'], [.16, .55, -.04, .34, .16, .3, c, 'cloth', 0, 0, -.45], [.38, .52, -.05, .24, .13, .2, c, 'cloth', 0, 0, -1], [.5, .34, -.05, .17, .17, .17, '#ffffff', 'fur']]],
  bow: c => [[[-.2, .34, .08, .28, .2, .12, c, 'cloth', 0, 0, -.45], [.2, .34, .08, .28, .2, .12, c, 'cloth', 0, 0, .45], [0, .32, .09, .14, .14, .16, '#ffffff', 'cloth']]],
  bandana: c => [[[0, .24, 0, .64, .14, .56, c, 'cloth'], [0, .34, 0, .5, .08, .44, c, 'cloth'], [.36, .14, -.14, .12, .24, .08, c, 'cloth', 0, 0, .5]]],
  goggles: c => [[[0, .29, 0, .64, .1, .56, '#6a4a2a', 'cloth'], [-.15, .3, .29, .2, .17, .08, '#c8a85a', 'metal'], [.15, .3, .29, .2, .17, .08, '#c8a85a', 'metal']], [[-.15, .3, .34, .12, .1, .02, '#8ae8ff'], [.15, .3, .34, .12, .1, .02, '#8ae8ff']]],
  jester: c => [[[0, .31, 0, .64, .14, .56, c, 'cloth'], [-.3, .46, 0, .2, .3, .2, '#c83a8a', 'cloth', 0, 0, .7], [.3, .46, 0, .2, .3, .2, '#3a8ac8', 'cloth', 0, 0, -.7], [0, .5, -.05, .2, .28, .2, c, 'cloth']], [[-.45, .56, 0, .12, .12, .12, '#ffd23d'], [.45, .56, 0, .12, .12, .12, '#ffd23d'], [0, .7, -.05, .12, .12, .12, '#ffd23d']]],
  antlers: () => [[[-.24, .46, 0, .09, .44, .09, '#8a6038', 'wood', 0, 0, .3], [.24, .46, 0, .09, .44, .09, '#8a6038', 'wood', 0, 0, -.3], [-.42, .52, 0, .26, .08, .08, '#8a6038', 'wood', 0, 0, -.2], [.42, .52, 0, .26, .08, .08, '#8a6038', 'wood', 0, 0, .2], [-.3, .72, 0, .08, .2, .08, '#8a6038', 'wood'], [.3, .72, 0, .08, .2, .08, '#8a6038', 'wood']]]
};
// words a story may use for a hat
const HAT_WORDS = [[/night|sleep|santa|stocking/, 'nightcap'], [/chef|cook|bak|toque/, 'chef'], [/wizard|witch|point|mage|sorc/, 'wizard'], [/crown|king|queen|tiara|royal/, 'crown'], [/top ?hat|tophat|bowler|fancy|conductor/, 'tophat'], [/viking|horn|helm|knight/, 'horns'], [/antler|deer|twig|branch/, 'antlers'], [/pirate|captain|tricorn|sailor|admiral/, 'pirate'], [/flower|leaf|sprout|petal|blossom|wreath|garden/, 'flower'], [/mush|shroom|toadstool/, 'mushroom'], [/hood|cowl|monk|shawl|veil|scarf/, 'hood'], [/party|cone|dunce|paper/, 'party'], [/halo|angel|ghost/, 'halo'], [/straw|farm|fisher|sun|cowboy|brim/, 'straw'], [/miner|lamp|lantern|hard/, 'miner'], [/pot|pan|bucket|kettle|colander/, 'pot'], [/propel|spin/, 'propeller'], [/jester|fool|bell|clown/, 'jester'], [/goggle|aviator|pilot|diver|glass|monocle/, 'goggles'], [/bandan|band|turban|wrap/, 'bandana'], [/bow|ribbon/, 'bow'], [/beanie|bobble|wool|cap/, 'beanie']];
const hatFor = (name, seed) => { const s = String(name ?? '').toLowerCase(); return HAT_WORDS.find(w => w[0].test(s))?.[1] ?? Object.keys(HATS)[seed % Object.keys(HATS).length]; };

export function createQuest(ctx, missions, hazards, STORY) {
  const { THREE, kit } = ctx;
  const stage = typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;   // the 3D scene
  const hz = typeof hazards === 'function' ? hazards(ctx) : hazards;
  let q = null;                                     // everything about the current floor
  // an unseen speck that is always drawn, only to learn where the camera is
  const eye = new THREE.Vector3(1e4, 0, 0);
  const speck = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  speck.frustumCulled = false; speck.onBeforeRender = (renderer, scene, camera) => eye.copy(camera.position);

  const pick = a => a[Math.random() * a.length | 0];
  const emit = (x, y, z, c, o) => ctx.emit(x, y, z, c, o);
  const world = ([i, j]) => ({ x: ctx.toWorld(i), z: ctx.toWorld(j) });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const confetti = (x, y, z, n = 36) => emit(x, y, z, PARTY, { n, speed: 5, up: 5, g: 8, life: 1.3, size: .14 });
  const puff = (x, y, z) => { emit(x, y + .5, z, ['#ffffff', '#d8d0f0', '#a8ffb0'], { n: 22, speed: 2.6, up: 1.4, g: -.6, life: .7, size: .24 }); ctx.tone(300, 900, .16, 'sine', .07); };

  /* ---------- little goblins ---------- */
  function goblin({ skin, robe, trim, hat, hatColor, nib }) {
    const rig = kit.rig(), dark = '#' + new THREE.Color(skin).multiplyScalar(.6).getHexString();
    const body = rig.joint(undefined, 0, .6, 0), legs = [-.15, .15].map(x => rig.joint(body, x, -.2, 0));
    for (const l of legs) l.add([[0, -.17, 0, .2, .34, .23, '#4a3525', 'cloth'], [0, -.36, .04, .25, .1, .34, '#2e2018'], [0, -.28, 0, .22, .05, .26, '#6b4a2a']]);
    body.add([[0, .03, 0, .54, .46, .34, robe, 'cloth'], [0, -.16, 0, .57, .09, .37, '#3a2a1c'], [0, -.16, .2, .12, .09, .03, '#ffd23d', 'metal'], [0, .25, 0, .46, .08, .38, trim, 'cloth']]);
    if (!nib) body.add([[0, -.26, -.02, .6, .2, .4, robe, 'cloth'], [0, -.37, -.02, .64, .06, .44, trim, 'cloth'], [0, .05, .175, .08, .36, .02, trim, 'cloth']]);
    const head = rig.joint(body, 0, .52, 0), ears = [-1, 1].map(s => rig.joint(head, s * .29, .05, 0));
    head.add([[0, 0, 0, .6, .5, .52, skin], [0, -.07, .29, .14, .12, .12, dark], [-.14, .15, .27, .22, .05, .05, dark], [.14, .15, .27, .22, .05, .05, dark],
      [-.14, .05, .265, .16, .15, .04, '#fff6c8'], [.14, .05, .265, .16, .15, .04, '#fff6c8'], [-.12, .04, .285, .08, .1, .03, '#1a0f0f'], [.12, .04, .285, .08, .1, .03, '#1a0f0f'],
      [0, -.17, .262, .24, .035, .02, '#3a1a1a'], [-.09, -.15, .275, .055, .07, .03, '#fff6c8'], [.09, -.15, .275, .055, .07, .03, '#fff6c8']]);
    head.glow([[-.1, .08, .305, .035, .035, .01, '#ffffff'], [.14, .08, .305, .035, .035, .01, '#ffffff']]);
    const lids = rig.joint(head, 0, .05, .31); lids.add([[-.14, 0, 0, .17, .16, .02, skin], [.14, 0, 0, .17, .16, .02, skin]]); lids.visible = false;
    ears.forEach((e, k) => { const s = k ? 1 : -1, long = nib ? 1.35 : 1; e.add([[s * .14 * long, .01, 0, .28 * long, .14, .08, skin], [s * .3 * long, .07, 0, .1 * long, .1, .07, skin], [s * .12 * long, .01, .045, .18 * long, .06, .02, '#e8a0a0']]); if (k) e.glow([[.2 * long, -.09, .02, .06, .1, .06, '#ffd23d']]); });
    const [lit, lamp = []] = HATS[hat](hatColor); head.add(lit); head.glow(lamp);
    const arms = [-.36, .36].map(x => rig.joint(body, x, .2, 0));
    for (const a of arms) a.add([[0, -.1, 0, .18, .24, .2, robe, 'cloth'], [0, -.27, 0, .15, .14, .17, skin], [0, -.39, .01, .19, .13, .21, skin]]);
    return { rig, root: rig.root, body, head, ears, lids, legs, arms };
  }

  function makeGiver(who, seed) {
    const color = /^#[0-9a-f]{6}$/i.test(who.color) ? who.color : GOLD;
    const robe = '#' + new THREE.Color(color).lerp(new THREE.Color('#2a1c3a'), .42).getHexString();
    const f = goblin({ skin: ['#86e055', '#5ad878', '#b0dc48', '#6cd460'][seed % 4], robe, trim: color, hat: hatFor(who.hat, seed), hatColor: color });
    // a crooked staff with a glowing bauble, and a beard on some
    f.arms[1].add([[.02, -.14, .12, .07, 1.25, .07, '#8a5a2b', 'wood', 0, 0, -.05], [.06, .5, .12, .2, .07, .07, '#8a5a2b', 'wood', 0, 0, .5]]);
    f.arms[1].glow([[.13, .62, .12, .18, .18, .18, color, 'plain', .6, .785, .6]]);
    if (seed % 3 === 0) f.head.add([[0, -.27, .22, .42, .16, .12, '#e8e4f0', 'fur'], [0, -.4, .2, .28, .14, .1, '#e8e4f0', 'fur'], [0, -.5, .18, .12, .1, .08, '#e8e4f0', 'fur']]);
    f.rig.done();
    const mark = kit.builder(1), bang = new THREE.Group();
    mark.box(0, .16, 0, .17, .42, .12, '#ffd23d').box(0, -.2, 0, .17, .16, .12, '#ffd23d'); mark.mesh(bang, kit.MATS.glow);
    bang.position.y = 2.15; f.root.add(bang); f.root.scale.setScalar(1.08);
    return { ...f, bang, color, name: who.name || 'The Guide', x: 0, z: 0, face: 0, gait: 0, walk: 0, cheer: 0, talk: 0, wave: 0, near: false, emote: 0, emoteT: 0 };
  }

  function makeNib(stew) {
    const f = goblin({ skin: '#c4f04a', robe: '#7a4a9a', trim: '#ff8c32', hat: 'beanie', hatColor: '#e0454f', nib: true });
    // the Forever Stew pot, carried on his back
    f.body.add([[0, .08, -.42, .56, .46, .44, '#3a3644', 'metal'], [0, .08, -.42, .62, .26, .5, '#4a4658', 'metal'], [0, .34, -.42, .76, .07, .54, '#a8a4b8', 'metal'], [-.4, .24, -.42, .08, .14, .2, '#8d8a99', 'metal'], [.4, .24, -.42, .08, .14, .2, '#8d8a99', 'metal'],
      [-.2, .12, -.17, .08, .42, .05, '#6b4a2a'], [.2, .12, -.17, .08, .42, .05, '#6b4a2a'], [.34, .68, -.48, .07, .72, .07, '#c08a4c', 'wood', -.2, 0, -.4], [.48, 1.02, -.55, .18, .12, .16, '#c08a4c', 'wood', -.2, 0, -.4]]);
    f.body.glow([[0, .37, -.42, .5, .04, .38, '#8aff5a']]);
    const bits = [];
    for (let k = 0; k < 8; k++) { const b = f.rig.joint(f.body, Math.sin(k * 2.4) * .16, .4, -.42 + Math.cos(k * 2.4) * .12); b.glow([[0, 0, 0, .1, .09, .1, PARTY[k % PARTY.length], 'plain', 0, k]]); b.visible = k < stew; bits.push(b); }
    f.arms[1].add([[0, -.42, .2, .06, .06, .42, '#a8743c', 'wood'], [0, -.42, .46, .17, .07, .2, '#c08a4c', 'wood']]);
    f.rig.done(); f.root.scale.setScalar(.74);
    return { ...f, bits, stew, x: 0, z: 0, face: 0, gait: 0, walk: 0, cheer: 0, talk: 0, emote: 0, emoteT: 0, cower: 0, point: 0, stuck: 0 };
  }

  // one pose for both of them
  function pose(f, dt, t) {
    const b = Math.sin(t * 9), breathe = Math.sin(t * 2.6 + f.x) * .02, swing = Math.sin(f.gait) * .85 * f.walk;
    f.cheer -= dt; f.talk -= dt; f.emoteT -= dt;
    let lift = 0, y = .6 + Math.abs(Math.cos(f.gait)) * .08 * f.walk + breathe, al = -swing * .9, ar = swing * .4 - .2, zl = -.08, zr = .08, lean = f.walk * .14, nod = 0, tilt = Math.sin(t * .7 + f.x) * .06, spin = 0;
    const emote = f.emoteT > 0 ? f.emote : 0;
    if (f.cheer > 0) { lift = Math.abs(Math.sin(t * 8)) * .45; al = ar = -2.9; zl = -.35 - b * .25; zr = .35 + b * .25; nod = -.25; }
    else if (f.cower > 0) { y -= .13 - Math.sin(t * 34) * .012; al = ar = -2.5; zl = .35; zr = -.35; lean = .35; nod = .15; }
    else if (emote === 1) { spin = t * 7; al = -2.6 - b * .5; ar = -2.6 + b * .5; zl = -.3; zr = .3; y += Math.abs(b) * .2; }
    else if (emote === 2 || f.wave > 0) { ar = -.2; zr = 2.5 + b * .5; }
    else if (emote === 3) { lean = -.25 + Math.abs(b) * .25; nod = -.4 + b * .15; al = ar = -1; zl = .5; zr = -.5; }
    else if (emote === 4) { y += Math.abs(b) * .2; al = ar = -2.9; zl = b * .4; zr = -b * .4; tilt = b * .2; }
    else if (f.point > 0) { ar = -1.6; zr = 0; lift = Math.abs(Math.sin(t * 6)) * .18; }
    else if (f.talk > 0) { al = -.7 + Math.sin(t * 7) * .3; zl = -.3; nod = Math.sin(t * 9) * .12; }
    f.wave -= dt;
    f.body.position.y = y; f.body.rotation.x = lean;
    f.legs[0].rotation.x = swing; f.legs[1].rotation.x = -swing;
    f.arms[0].rotation.set(al, 0, zl); f.arms[1].rotation.set(ar, 0, zr);
    f.head.rotation.set(nod - lean * .5, 0, tilt);
    f.ears.forEach((e, k) => e.rotation.z = (k ? 1 : -1) * (Math.sin(t * 3 + k) * .07 + (f.cower > 0 ? -.45 : f.cheer > 0 ? .3 : 0) + Math.abs(Math.cos(f.gait)) * .12 * f.walk));
    f.lids.visible = Math.sin(t * 1.1 + f.x * 3) > .985 || emote === 3 || f.cheer > 0 && b > .3;
    f.root.position.set(f.x, ctx.heightAt(f.x, f.z) + lift, f.z); f.root.rotation.y = f.face + spin;
  }

  /* ---------- what goes in the pot ---------- */
  function makeIngredient(name, color) {
    const s = name.toLowerCase(), g = new THREE.Group(), lit = kit.builder(2), lamp = kit.builder(2), own = [];
    const c = PARTY[hash(name) % 5], B = (...a) => lit.box(...a), G = (...a) => lamp.box(...a);
    const gem = (x, y, z, w, col) => { G(x, y, z, w, w * .62, w * .62, col); G(x, y, z, w * .62, w, w * .62, col); G(x, y, z, w * .62, w * .62, w, col); };
    if (/dumpling|bun\b/.test(s)) { G(0, -.1, 0, .62, .28, .5, '#fff0d8'); G(0, .1, 0, .46, .2, .38, '#fff0d8'); for (let k = -2; k <= 2; k++) G(k * .08, .23 - Math.abs(k) * .025, 0, .06, .14, .2, '#f0d8b0', 'plain', 0, 0, -k * .2); for (const x of [-.13, .13]) { G(x, -.05, .26, .07, .07, .02, '#3a2a2a'); G(x * 1.8, -.13, .26, .09, .05, .02, '#ff8a9a'); } }
    else if (/worm|grub|slug/.test(s)) { for (let k = 0; k < 5; k++) G(-.34 + k * .16, -.12 + Math.sin(k * 1.6) * .1, 0, .22, .22, .22, k % 2 ? '#8aff6a' : '#5ada5a'); G(.4, .04, 0, .3, .3, .28, '#8aff6a'); for (const x of [.33, .47]) { G(x, .08, .16, .11, .11, .02, '#ffffff'); G(x, .08, .175, .05, .06, .01, '#141018'); } B(.4, .08, .19, .3, .025, .02, '#3a2a1a', 'metal'); }
    else if (/choc|nugget|truffle|fudge/.test(s)) { gem(0, 0, 0, .5, '#a85a2a'); B(.14, .14, .08, .26, .22, .24, '#8a4a1e', 'plain', 0, .5, .4); for (const x of [-1, 1]) { G(x * .12, .02, .27, .1, .08, .02, '#fff6e0'); G(x * .11, .01, .285, .045, .05, .01, '#2a0a0a'); G(x * .13, .1, .29, .17, .045, .02, '#2a0a0a', 'plain', 0, 0, x * .45); } G(0, -.13, .27, .18, .05, .02, '#2a0a0a'); }
    else if (/noodle|pasta|spaghetti/.test(s)) { for (let k = 0; k < 13; k++) G(Math.sin(k * .9) * .2, -.42 + k * .07, Math.cos(k * .9) * .08, .17, .1, .14, k % 3 ? '#ffe08a' : '#fff0b8'); G(.18, .5, 0, .2, .1, .14, '#fff0b8'); }
    else if (/pepper|chil/.test(s)) { G(0, .1, 0, .34, .26, .3, '#ff2a1a'); G(.03, -.12, 0, .26, .24, .24, '#ff3a1a'); G(.1, -.31, 0, .18, .2, .17, '#ff2a1a', 'plain', 0, 0, .5); G(.22, -.4, 0, .14, .1, .1, '#e01a10', 'plain', 0, 0, .4); G(-.01, .27, 0, .28, .09, .26, '#4aba3a'); G(-.04, .39, 0, .08, .2, .08, '#4aba3a', 'plain', 0, 0, .4); G(-.09, .14, .16, .07, .16, .02, '#ffb0a0'); }
    else if (/floss|candy/.test(s)) { B(0, -.3, 0, .07, .52, .07, '#f4ecd8', 'wood'); gem(0, .14, 0, .46, '#ff8ad8'); gem(-.19, .06, .06, .28, '#ffb0e8'); gem(.2, .1, .02, .3, '#ff6ac8'); gem(.04, .34, 0, .28, '#ffc0ee'); }
    else if (/sword|rust|blade/.test(s)) { G(0, .06, 0, .22, .62, .07, '#c8c8d8', 'crack', 0, 0, .5); G(-.2, .42, 0, .14, .14, .06, '#e8e8f8', 'plain', 0, 0, 1.285); G(.14, -.2, 0, .5, .1, .12, '#c8a85a', 'metal', 0, 0, .5); G(.21, -.33, 0, .1, .22, .1, '#8a4a2a', 'cloth', 0, 0, .5); for (const [x, y] of [[-.04, .12], [.05, -.04], [-.12, .3]]) G(x, y, .05, .13, .11, .02, '#d8601a'); }
    else if (/\bshell\b|conch/.test(s)) { for (let k = 0; k < 9; k++) { const a = k * .95, r = .36 - k * .037, w = .34 - k * .028; G(Math.cos(a) * r * .8 - .04, Math.sin(a) * r * .8 - .02, k * .012, w, w, w * .8, k % 2 ? '#ffb8c8' : '#ffe8d8', 'plain', 0, 0, a); } for (let k = 0; k < 3; k++) G(.46 + k * .1, .04, 0, .045, .18 + k * .13, .045, '#8affea'); }
    else if (/egg/.test(s)) { gem(0, 0, 0, .56, '#fff0d0'); gem(0, .12, 0, .42, '#fff0d0'); for (const [x, y] of [[-.14, .08], [.16, -.1], [.05, .25]]) G(x, y, .28, .1, .09, .03, c); }
    else if (/feather|quill|plume/.test(s)) { B(0, -.05, 0, .05, .8, .05, '#f4ecd8', 'bone', 0, 0, -.35); for (let k = 0; k < 6; k++) for (const side of [-1, 1]) G(-.14 + k * .065 + side * (.13 - k * .012), -.24 + k * .11 - side * .04, 0, .2 - k * .015, .09, .03, k % 2 ? '#ffffff' : c, 'plain', 0, 0, side * .5 - .35); }
    else if (/tooth|fang|bone|claw|tusk|horn|nail/.test(s)) { G(0, .12, 0, .42, .28, .24, '#fff6e0', 'bone'); G(-.12, -.12, 0, .14, .28, .16, '#f4e8c8', 'bone', 0, 0, -.2); G(.12, -.12, 0, .14, .28, .16, '#e4d4ac', 'bone', 0, 0, .2); G(-.09, .18, .14, .08, .08, .02, '#ffffff'); }
    else if (/\beyes?\b|eyeball/.test(s)) { gem(0, 0, 0, .56, '#fff6f0'); G(0, 0, .29, .25, .25, .04, c); G(0, 0, .32, .12, .12, .03, '#140a14'); G(.05, .06, .34, .05, .05, .02, '#ffffff'); }
    else if (/pearl|marble|gumball|\bball|orb|bubble|jawbreak/.test(s)) { gem(0, 0, 0, .52, c); G(-.12, .14, .27, .1, .1, .03, '#ffffff'); }
    else if (/mush|shroom|spore|toadstool|glow.?cap/.test(s)) { B(0, -.16, 0, .2, .34, .2, '#f4ecd8'); G(0, .08, 0, .66, .16, .66, c); G(0, .22, 0, .44, .14, .44, c); G(-.15, .17, .34, .1, .08, .02, '#ffffff'); G(.14, .3, .2, .09, .03, .09, '#ffffff'); }
    else if (/cake|crumb|pie|biscuit|cookie|bread|toast|pancake|waffle/.test(s)) { B(0, -.14, 0, .6, .18, .44, '#d8a060', 'sand'); B(0, .02, 0, .6, .14, .44, '#ff8ab8', 'plain'); B(0, .16, 0, .6, .14, .44, '#d8a060', 'sand'); G(0, .27, 0, .64, .09, .48, '#fff6f0'); G(.08, .4, 0, .15, .15, .15, '#ff3a5a'); }
    else if (/cheese|moon/.test(s)) { G(0, -.08, 0, .66, .3, .42, '#ffd23d'); G(.12, .14, 0, .42, .16, .42, '#ffe88a'); for (const [x, y] of [[-.18, -.06], [.1, -.14], [.18, .1]]) B(x, y, .215, .11, .11, .02, '#b8861a'); }
    else if (/flame|ember|spark|fire|lava|coal|cinder/.test(s)) { gem(0, -.1, 0, .42, '#ff5a1f'); gem(.02, .12, 0, .3, '#ffb02e'); gem(-.03, .3, 0, .17, '#ffe08a'); B(0, -.34, 0, .42, .08, .42, '#3a2a2a', 'stone'); }
    else if (/\bice\b|frozen|snow|frost|icicle|glacier|crystal|shard|gem|salt|sugar/.test(s)) { gem(0, 0, 0, .34, '#bff2ff'); for (let k = 0; k < 6; k++) { const a = k * 1.047; G(Math.cos(a) * .24, Math.sin(a) * .24, 0, .34, .08, .08, k % 2 ? '#8ad8ff' : '#ffffff', 'plain', 0, 0, a); } }
    else if (/star|wish|sparkle|glimmer|twinkle/.test(s)) { for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 1.5708; G(Math.cos(a) * .2, Math.sin(a) * .2, 0, .36, .14, .12, '#ffd23d', 'plain', 0, 0, a); G(Math.cos(a) * .38, Math.sin(a) * .38, 0, .12, .07, .08, '#fff2a8', 'plain', 0, 0, a); } gem(0, 0, 0, .26, '#fff8d0'); G(-.07, .03, .14, .04, .08, .02, '#3a2a1a'); G(.07, .03, .14, .04, .08, .02, '#3a2a1a'); }
    else if (/gear|spring|cog|bolt|\bkey|coin|\bring\b|\bbell\b|medal|button|spoon|wind.?up|jackpot/.test(s)) { for (let k = 0; k < 8; k++) { const a = k * .785; B(Math.cos(a) * .24, Math.sin(a) * .24, 0, .2, .2, .12, '#e8b82a', 'metal', 0, 0, a); } G(0, 0, 0, .18, .18, .16, c); }
    else if (/page|paper|recipe|letter|scroll|map|note|origami|ticket|fold/.test(s)) { B(0, 0, 0, .52, .66, .05, '#f4ecd8', 'cloth', 0, 0, .12); for (let k = 0; k < 5; k++) G(-.02 - k * .016, .2 - k * .11, .04, .34 - (k % 2) * .08, .035, .01, '#6a4a8a', 'plain', 0, 0, .12); G(.14, -.24, .05, .14, .14, .03, '#e0303a', 'plain', 0, 0, .9); }
    else if (/leaf|root|sapling|seed|acorn|petal|flower|herb|bud|sprout|moss|weed|vine/.test(s)) { B(0, -.14, 0, .08, .4, .08, '#3a9a4a', 'leaf'); G(-.18, .06, 0, .38, .2, .08, '#5ada5a', 'leaf', 0, 0, -.6); G(.18, .16, 0, .38, .2, .08, '#8aff6a', 'leaf', 0, 0, .6); gem(0, .3, 0, .2, c); B(0, -.36, 0, .3, .14, .26, '#6a4228', 'fur'); }
    else if (/sock|boot|shoe|mitten|glove|hat\b/.test(s)) { B(-.06, .12, 0, .28, .48, .24, c, 'cloth'); B(.08, -.2, 0, .54, .24, .24, c, 'cloth'); for (const y of [.22, .06]) G(-.06, y, 0, .3, .06, .26, '#ffffff'); B(-.06, .39, 0, .32, .09, .28, '#f4f0e8', 'cloth'); }
    else if (/hair|whisker|beard|lint|fluff|fur|yarn|wool|dust|cobweb|silk|tuft/.test(s)) { gem(0, 0, 0, .46, c); for (let k = 0; k < 14; k++) { const a = k * 2.4, y = (k % 5 - 2) * .1; G(Math.cos(a) * .27, y, Math.sin(a) * .27, .16, .035, .035, '#ffffff', 'plain', 0, -a, y * 3); } }
    else {                                                         // anything else travels in a jar
      const inside = /sand|grain/.test(s) ? '#e8c870' : /honey|jam|jelly|syrup|butter|gold/.test(s) ? '#ffb000' : /slime|snot|sneeze|burp|goo|ooze|bile|acid/.test(s) ? '#8aff5a' : /\btear|\bsea\b|water|\brain\b|\bdew\b|wave|tide|soup/.test(s) ? (/soup/.test(s) ? '#ff8a3a' : '#4ad8ff') : /night|dream|shadow|snore|sleep|breath|sigh|yawn|echo|laugh|song|soul/.test(s) ? '#c88aff' : c;
      G(0, -.1, 0, .36, .34, .36, inside); G(-.08, .1, .02, .13, .09, .13, inside); G(.09, .15, -.05, .09, .09, .09, '#ffffff');
      if (/blink|wink/.test(s)) for (const [x, y] of [[-.08, -.14], [.09, .02]]) { G(x, y, .19, .15, .13, .02, '#ffffff'); G(x, y - .01, .205, .06, .07, .01, '#201428'); }
      if (/snore|sleep|yawn/.test(s)) for (let k = 0; k < 3; k++) { const x = .34 + k * .17, y = .3 + k * .2, w = .12 + k * .04; G(x, y + w / 2, 0, w, .035, .04, '#ffffff'); G(x, y - w / 2, 0, w, .035, .04, '#ffffff'); G(x, y, 0, .035, w * 1.2, .04, '#ffffff', 'plain', 0, 0, -.75); }
      if (/laugh|giggle|honk/.test(s)) { for (const x of [-.09, .09]) G(x, -.04, .19, .08, .04, .02, '#2a1a30'); G(0, -.17, .19, .22, .09, .02, '#2a1a30'); G(0, -.19, .2, .12, .04, .01, '#ff7a9a'); }
      if (/burp|gas|fizz/.test(s)) for (const [x, y, w] of [[.3, .4, .12], [.42, .56, .17], [.3, .72, .09]]) G(x, y, 0, w, w, w, '#b8ff8a');
      B(0, .34, 0, .34, .08, .34, '#c8c6d8', 'metal'); B(0, .42, 0, .26, .1, .26, '#a8743c', 'wood'); B(0, -.33, 0, .5, .06, .5, '#c8c6d8', 'metal');
      const glass = new THREE.Mesh(new THREE.BoxGeometry(.5, .6, .5), new THREE.MeshBasicMaterial({ color: '#cdefff', transparent: true, opacity: .22, depthWrite: false })); own.push(glass.material); g.add(glass);
    }
    lit.mesh(g); lamp.mesh(g, kit.MATS.glow);
    const halo = new THREE.Mesh(new THREE.RingGeometry(.55, .7, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    own.push(halo.material); g.add(halo);
    return { g, halo, own };
  }
  function dropIngredient() {
    const me = ctx.me, ing = makeIngredient(q.story.ingredient, q.giver.color);
    const [dx, dz] = [[0, -2.4], [2.2, -1], [-2.2, -1], [0, 2]].find(([a, b]) => !ctx.solid(ctx.toCell(me.x + a), ctx.toCell(me.z + b))) ?? [0, 0];
    const x = me.x + dx, z = me.z + dz, y = ctx.heightAt(x, z);
    ing.g.position.set(x, y, z); stage.add(ing.g);
    q.prize = { ...ing, x, y, z, t: 0, fly: 0 };
    ctx.fx?.pillar(x, y, z, q.giver.color, 1.5, 12, 1.4); [523, 659, 784, 1046, 1318].forEach((f, i) => ctx.tone(f, f * 1.01, .22, 'triangle', .1, i * .1));
  }
  function removePrize() { const p = q.prize; if (!p) return; stage.remove(p.g); p.g.traverse(o => o.geometry?.dispose()); p.own.forEach(m => m.dispose()); q.prize = null; }
  function stepPrize(dt, t) {
    const p = q.prize; if (!p) return;
    p.t += dt; const nib = q.nib, me = ctx.me;
    p.g.rotation.y = t * 2.2; p.halo.rotation.set(Math.sin(t * 2) * .5, -p.g.rotation.y, 0);
    if (!p.fly) {
      const rise = ease(Math.min(1, p.t / 1.1));
      p.g.position.set(p.x, p.y + .2 + rise * 1.7 + Math.sin(t * 3) * .08, p.z); p.g.scale.setScalar(.3 + rise * .9);
      if (Math.random() < dt * 24) emit(p.x + (Math.random() - .5), p.g.position.y - .3, p.z + (Math.random() - .5), ['#fff2a8', '#ffffff'], { n: 1, speed: .3, up: 1.2, g: -.5, life: .8, size: .1 });
      if (p.t > 4.5 || p.t > 1.2 && dist(me, p) < 1.3) { p.fly = .001; p.from = p.g.position.clone(); ctx.tone(500, 1400, .5, 'sine', .1); }
    } else {                                                       // up, over and into Nib's pot
      p.fly = Math.min(1, p.fly + dt * 1.1);
      const k = ease(p.fly), to = { x: nib.x - Math.sin(nib.face) * .32, y: nib.root.position.y + .85, z: nib.z - Math.cos(nib.face) * .32 };
      p.g.position.set(p.from.x + (to.x - p.from.x) * k, p.from.y + (to.y - p.from.y) * k + Math.sin(k * Math.PI) * 1.8, p.from.z + (to.z - p.from.z) * k);
      p.g.scale.setScalar(1.2 - k * .9);
      emit(p.g.position.x, p.g.position.y, p.g.position.z, PARTY, { n: 1, speed: .4, up: .2, g: 0, life: .5, size: .1 });
      if (p.fly >= 1) {
        emit(to.x, to.y, to.z, ['#8aff5a', '#d8ffb0', '#ffffff'], { n: 40, speed: 3, up: 4, g: 9, life: .8, size: .13 });
        ctx.ring(nib.x, ctx.heightAt(nib.x, nib.z), nib.z, '#8aff5a', 2.2, .5);
        ctx.floatText(to.x, to.y + .8, to.z, '+ ' + q.story.ingredient, GOLD);
        ctx.tone(220, 80, .25, 'sine', .14); ctx.tone(700, 1100, .18, 'square', .06, .2);
        if (nib.stew < nib.bits.length) nib.bits[nib.stew++].visible = true;
        removePrize(); nib.cheer = 2; chat('pot', 0, -1);
      }
    }
  }

  /* ---------- talking ---------- */
  function say(who, text, color) {
    if (!text) return;
    const long = 1.3 + text.length * .045;
    q.quietAt = Math.max(q.quietAt, q.t) + long;
    if (who === 'Nib') { q.nib.talk = Math.min(2.5, long); q.lastNib = q.t; ctx.tone(900, 1400, .07, 'square', .04); ctx.tone(1200, 800, .08, 'square', .04, .09); }
    else if (who === q.giver.name) q.giver.talk = Math.max(0, q.quietAt - q.t);
    ctx.say(who, text, color);
  }
  // story lines may name their speaker ("Nib: ...") or be {who, text}; otherwise the giver says them
  function tell(lines, who = q.giver.name, color = q.giver.color) {
    for (const line of list(lines)) {
      let name = line.who ?? who, text = line.text ?? String(line);
      const m = /^([^:]{2,28}):\s+(.+)$/.exec(text);
      if (m && (m[1] === 'Nib' || m[1] === q.giver.name || /grandma|gristle/i.test(m[1]))) [, name, text] = m;
      say(name, text, name === 'Nib' ? NIB_HUE : /grandma|gristle/i.test(name) ? '#ff9ad0' : color);
    }
  }
  // Nib only pipes up in a gap, and never repeats a subject too soon (gap below 0: say it regardless)
  function chat(kind, again = 14, gap = 6, lines = NIB[kind]) {
    if (!q || !lines?.length) return false;
    if (gap >= 0 && (q.t < q.quietAt || q.t - q.lastNib < gap || q.t < (q.cool[kind] ?? 0))) return false;
    q.cool[kind] = q.t + again;
    let fresh = lines.filter(l => !q.used.has(l));                 // no repeats until he runs out
    if (!fresh.length) { lines.forEach(l => q.used.delete(l)); fresh = lines; }
    const line = pick(fresh); q.used.add(line);
    tell(line, 'Nib', NIB_HUE);
    return true;
  }

  /* ---------- where the giver stands ---------- */
  function openCell(ci, cj, offsets) {
    const keys = q.layout.areas.flatMap(a => [a.middle, ...(a.points ?? []), ...(a.slots ?? [])].filter(Boolean));
    for (const spare of [false, true]) for (const [a, b] of offsets) {
      const i = ci + a, j = cj + b;
      if (!ctx.solid(i, j) && (spare || keys.every(k => Math.hypot(k[0] - i, k[1] - j) > 1.6))) return [i, j];
    }
    return [ci, cj];
  }
  const sides = (xs, ys) => ys.flatMap(y => xs.flatMap(x => [[-x, y], [x, y]]));
  function giverSpot(k) {
    const L = q.layout;
    if (k >= STEPS) return openCell(L.exit[0], L.exit[1], sides([4, 3, 5, 6], [1, 2, 0]));      // beside the portal, never in front
    if (!k) return openCell(L.start[0], L.start[1], sides([3, 4, 2, 5], [-2, -3, -1, 0]));
    const gate = L.gates[k - 1];
    return gate ? openCell(gate.i, gate.j, sides([3, 4, 2, 5, 1], [-3, -4, -2, -5])) : openCell(...L.areas[k].middle, sides([4, 3, 5], [4, 3, 5]));
  }
  function moveGiver(k, quiet) {
    const g = q.giver, p = world(giverSpot(k));
    if (!quiet) puff(g.x, ctx.heightAt(g.x, g.z), g.z);
    g.x = p.x; g.z = p.z; g.face = 0; g.near = false;
    if (!quiet) puff(g.x, ctx.heightAt(g.x, g.z), g.z);
  }

  /* ---------- steps ---------- */
  // a plain "gather round" job, so a missing or broken mission can never trap the team
  function huddle(area) {
    const at = world(area.middle), g = new THREE.Group(), b = kit.builder(1.4);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; b.box(Math.sin(a) * 2.2, .06, Math.cos(a) * 2.2, .5, .1, .3, k % 2 ? '#ffd23d' : '#fff2a8', 'plain', 0, a); }
    b.mesh(g, kit.MATS.glow);
    let held = 0, shown = false;
    return {
      setup() { g.position.set(at.x, ctx.heightAt(at.x, at.z), at.z); stage.add(g); shown = true; },
      update(dt) { g.rotation.y += dt * (held ? 1.2 : .2); if (ctx.isHost()) held = clamp(held + (ctx.party().some(p => p.alive && dist(p, at) < 2.6) ? dt : 0), 0, 4); },
      state: () => [Math.round(held * 10) / 10], apply(s) { held = s[0] ?? held; },
      done: () => held >= 4, hud: () => `Gather in the ring ${Math.round(held / 4 * 100)}%`, target: () => at,
      dispose() { if (shown) stage.remove(g); g.traverse(o => o.geometry?.dispose()); }
    };
  }
  const attempt = (fn, fallback) => { try { return fn(); } catch (e) { if (!q.warned) { q.warned = true; console.warn('quest mission', e); } return fallback; } };
  function retire() { if (q.mission) { q.leaving.push({ m: q.mission, t: 3.5 }); q.mission = null; } }
  function fallBack(e) {                                             // swap a broken mission for the huddle
    console.warn('quest mission failed', e);
    attempt(() => q.mission?.dispose());
    q.mission = huddle(q.layout.areas[q.area]); q.mission.setup(); q.broken = true;
  }
  function begin() {
    const k = q.area, def = q.story.steps[k] ?? {}, area = q.layout.areas[k];
    q.begun = true; q.age = 0; q.wonFor = 0; q.lastHud = ''; q.count = 0; q.changed = q.t; q.broken = false;
    try {
      const make = missions[def.type];
      q.mission = make ? make(def.params ?? {}, area, seeded(q.seeds[k])) : huddle(area);
      q.mission.setup();
    } catch (e) { fallBack(e); }
    if (def.title) ctx.banner(def.title, def.hint ?? '', GOLD);
    tell(def.say);
    q.giver.cheer = 0;
    ctx.tone(392, 392, .14, 'square', .07); ctx.tone(587, 587, .22, 'square', .07, .14);
  }
  function stopHazards() { if (q.hazards) { q.hazards = false; attempt(() => hz.stop()); } }
  function celebrate(k) {
    const at = world(q.layout.areas[k].middle), y = ctx.heightAt(at.x, at.z);
    ctx.callout(k >= STEPS - 1 ? 'QUEST COMPLETE!' : 'HUZZAH! STEP ' + (k + 1) + ' DONE');
    ctx.fx?.pillar(at.x, y, at.z, GOLD, 1.6, 14, 1.2); ctx.ring(at.x, y, at.z, GOLD, 5, .7); confetti(at.x, y + 1.5, at.z, 60);
    for (const p of ctx.party()) if (p.alive) { confetti(p.x, (p.y ?? 0) + 2, p.z); ctx.ring(p.x, p.y ?? 0, p.z, '#8aff8a', 2, .5); }
    [523, 659, 784, 659, 784, 1046].forEach((f, i) => ctx.tone(f, f, .15, 'square', .08, i * .1));
    q.giver.cheer = 3.2; q.nib.cheer = 3.2; q.party = 3;
  }
  function finish(quiet) {
    if (quiet) { moveGiver(STEPS, true); return; }
    q.moveIn = 2.2;
    tell(q.story.outro);
    q.prizeIn = 1.4;
  }
  // move to the next step; 'seen' is false when a late device is only catching up
  function advance(seen) {
    const k = q.area, def = q.story.steps[k] ?? {};
    if (seen) { celebrate(k); tell(def.done); chat('cheer', 0, -1); }
    if (q.layout.gates[k]) ctx.openWay(k, !seen);
    retire(); stopHazards();
    q.area = k + 1; q.begun = false; q.stepT = 0; q.moveIn = 0;
    if (q.area >= STEPS) finish(!seen);
    else if (seen) q.moveIn = 2.4;
    else moveGiver(q.area, true);
  }
  // the host starts a later step once someone has walked into its area
  function arrived() {
    const k = q.area;
    if (q.stepT < 2.4) return false;
    if (!k) return true;
    const gate = q.layout.gates[k - 1], line = gate ? gate.z ?? ctx.toWorld(gate.j) : null, mid = world(q.layout.areas[k].middle);
    return q.stepT > 45 || ctx.party().some(p => p.alive && (line !== null && p.z < line - 1.6 || dist(p, mid) < 9));
  }

  /* ---------- Nib and the giver ---------- */
  function goalPoint() {
    if (q.area >= STEPS) return world(q.layout.exit);
    if (!q.begun) return world(q.layout.areas[q.area].middle);
    const p = attempt(() => q.mission.target(), null);
    return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null;
  }
  function walkNib(dt, t) {
    const n = q.nib, me = ctx.me, open = (x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
    const gap = Math.hypot(n.x - me.x, n.z - me.z);
    q.idle = Math.hypot(me.x - q.meX, me.z - q.meZ) > dt * .8 ? 0 : q.idle + dt; q.meX = me.x; q.meZ = me.z;
    // at your shoulder, never between you and the camera
    let gx = me.x + 1.5 * n.side, gz = me.z + .1;
    if (!open(gx, gz)) { if (open(me.x - 1.5 * n.side, gz)) n.side *= -1; else gz = me.z - 1.2; gx = me.x + 1.5 * n.side; if (!open(gx, gz)) gx = me.x; }
    let threat = null, near = 4.2;
    for (const m of q.mobs) { const d = Math.hypot(m.x - me.x, m.z - me.z); if (d < near && !HARMLESS.includes(m.type)) { near = d; threat = m; } }
    n.cower -= dt; n.point = 0;
    if (threat) {                                                  // hide on the far side of you
      const ax = me.x - threat.x, az = me.z - threat.z, d = Math.hypot(ax, az) || 1;
      if (open(me.x + ax / d * 1.3, me.z + az / d * 1.3)) { gx = me.x + ax / d * 1.3; gz = me.z + az / d * 1.3; }
      if (near < 3) { if (n.cower < -5) chat('hide', 40); n.cower = .6; }
    } else if (q.idle > 5) {                                       // you stopped: trot ahead and point the way
      const to = goalPoint(), d = to && dist(to, me);
      if (d > 7) { const x = me.x + (to.x - me.x) / d * 2.8, z = me.z + (to.z - me.z) / d * 2.8; if (open(x, z)) { gx = x; gz = z; if (Math.hypot(n.x - gx, n.z - gz) < .5) { n.point = 1; n.face = turnTo(n.face, Math.atan2(to.x - n.x, to.z - n.z), dt * 10); if (q.idle > 7) chat('point', 30); } } }
    }
    const dx = gx - n.x, dz = gz - n.z, d = Math.hypot(dx, dz);
    let moved = 0;
    if (d > .25) {
      const step = Math.min(d, clamp(d * 3.2, 1.5, 9) * dt), nx = n.x + dx / d * step, nz = n.z + dz / d * step;
      if (open(nx, n.z)) { moved += Math.abs(nx - n.x); n.x = nx; }
      if (open(n.x, nz)) { moved += Math.abs(nz - n.z); n.z = nz; }
      if (moved > step * .3) n.face = turnTo(n.face, Math.atan2(dx, dz), dt * 12);
    } else if (!n.point) n.face = turnTo(n.face, Math.atan2(me.x - n.x, me.z - n.z) * .6, dt * 4);
    n.walk += ((d > .35 && moved > 0 ? 1 : 0) - n.walk) * Math.min(1, dt * 10); n.gait += dt * 13 * n.walk;
    n.stuck = d > 2.5 && moved < dt * .6 ? n.stuck + dt : 0;
    if (gap > 15 || n.stuck > 1.5) { puff(n.x, ctx.heightAt(n.x, n.z), n.z); n.x = gx; n.z = gz; n.stuck = 0; puff(n.x, ctx.heightAt(n.x, n.z), n.z); }
  }
  function stepGiver(dt, t) {
    const g = q.giver;
    if (q.moveIn > 0 && (q.moveIn -= dt) <= 0) moveGiver(q.area);
    let who = null, near = 10;
    for (const p of ctx.party()) if (p.alive) { const d = dist(p, g); if (d < near) { near = d; who = p; } }
    g.face = turnTo(g.face, who ? Math.atan2(who.x - g.x, who.z - g.z) : 0, dt * 5);
    g.cower = q.mobs.some(m => !HARMLESS.includes(m.type) && Math.hypot(m.x - g.x, m.z - g.z) < 4) ? 1 : 0;
    if (near < 5.5 && !g.near) { g.near = true; g.wave = 1.6; } else if (near > 8) g.near = false;
    // walk right up to them and they repeat the job
    if (near < 2.3 && q.t > q.quietAt && q.t > (q.cool.remind ?? 0)) {
      q.cool.remind = q.t + 14;
      const hint = q.area >= STEPS ? 'The portal is open! Off you pop. I shall stir.' : q.story.steps[q.area]?.hint;
      tell(hint);
    }
    if (who?.emote === 2 && near < 8 && g.emoteT <= 0) { g.emote = 2; g.emoteT = 2; }
    g.bang.visible = g.talk > 0 || q.moveIn <= 0 && !q.begun && q.area < STEPS;
    g.bang.position.y = 2.15 + Math.sin(t * 5) * .12; g.bang.rotation.y = t * 2.5;
    pose(g, dt, t);
  }

  /* ---------- noticing what happens ---------- */
  function react(dt) {
    const me = ctx.me, party = ctx.party(), n = q.nib;
    q.mobs = ctx.mobs().filter(m => !m.dead);
    // monsters that vanished were beaten
    const ids = new Map(q.mobs.map(m => [m.id, m.type]));
    let lost = 0, big = false;
    for (const [id, type] of q.ids) if (!ids.has(id)) { lost++; if (type === 'brute') big = true; }
    if (big) { if (chat('bigDown', 5, -1)) n.cheer = 2; }
    else if (lost && Math.random() < .3 && chat('kill', 22)) n.cheer = .9;
    if (q.mobs.some(m => m.type === 'brute' && !q.ids.has(m.id))) chat('big', 30, -1);
    q.ids = ids;
    if (me.dead <= 0 && me.hp < q.hp - 4) {
      if (q.t > (q.cool.flinch ?? 0)) { q.cool.flinch = q.t + 4; n.cower = Math.max(n.cower, .5); ctx.floatText(n.x, ctx.heightAt(n.x, n.z) + 1.5, n.z, 'EEP!', NIB_HUE); ctx.tone(1300, 700, .1, 'square', .05); }
      chat(me.hp < 35 ? 'low' : 'hurt', me.hp < 35 ? 20 : 30, me.hp < 35 ? 0 : 2);
    }
    q.hp = me.hp;
    const down = party.filter(p => !p.alive).length;
    if (down > q.down) chat('down', 12, party.length > 1 ? -1 : 6);
    else if (down < q.down) chat('back', 20);
    q.down = down;
    if (party.length > q.size && q.t > (q.cool.join ?? 3)) { q.cool.join = q.t + 30; say(q.giver.name, 'More goblins! Splendid. The job just got easier. Probably.', q.giver.color); n.cheer = 2; }
    q.size = party.length;
    // Nib copies the nearest goblin who is emoting
    const who = party.find(p => p.alive && p.emote > 0 && dist(p, n) < 7);
    if (who && n.emoteT <= .1) { n.emote = who.emote; n.emoteT = 1.2; }
    const alive = party.filter(p => p.alive);
    if (alive.length && alive.every(p => p.emote === 1) && dist(alive[0], n) < 8 && q.t > (q.cool.jig ?? 0)) {
      q.cool.jig = q.t + 25; chat('dance', 25, -1); q.party = 2.5; q.giver.emote = 1; q.giver.emoteT = 2.5;
      [523, 784, 659, 1046].forEach((f, i) => ctx.tone(f, f, .12, 'triangle', .09, i * .13));
    }
    if (q.party > 0) { q.party -= dt; if (Math.random() < dt * 9) { const p = pick(alive.length ? alive : [me]); confetti(p.x + (Math.random() - .5) * 3, (p.y ?? 0) + 3, p.z + (Math.random() - .5) * 3, 10); } }
    // progress on the job, or a nudge when it stalls
    if (q.begun && q.area < STEPS) {
      const hud = String(attempt(() => q.mission.hud(), '') ?? '');
      if (hud !== q.lastHud) {
        const count = +(/(\d+)\s*(?:of|\/)\s*\d+/.exec(hud)?.[1] ?? 0);
        if (count > q.count) { n.cheer = .9; q.giver.cheer = 1; chat('progress', 16); ctx.tone(660, 990, .12, 'triangle', .08); }
        q.count = count; q.lastHud = hud; q.changed = q.t;
      }
      const hint = q.story.steps[q.area]?.hint;
      if (hint && q.t - q.changed > 45 && q.t > q.quietAt) { q.changed = q.t; say('Nib', 'Psst. ' + hint, NIB_HUE); }
    }
    if (q.t - q.lastNib > q.idleGap && !q.mobs.some(m => !HARMLESS.includes(m.type) && Math.hypot(m.x - me.x, m.z - me.z) < 9)) {
      if (chat('idle', 0, 6, q.chatter)) q.idleGap = 26 + Math.random() * 18;
    }
  }

  /* ---------- public ---------- */
  function dispose() {
    if (!q) return;
    stopHazards(); removePrize();
    for (const m of [q.mission, ...q.leaving.map(l => l.m)]) if (m) attempt(() => m.dispose());
    for (const f of [q.giver, q.nib]) { stage.remove(f.root); kit.dispose(f.root); }
    stage.remove(speck);
    q = null;
  }
  function storyFor(key, goal) {
    const s = STORY?.floors?.[key];
    const spare = [{ type: 'collect', title: 'Gather supplies' }, { type: 'sequence', title: 'Crack the pattern' }, { type: goal[0] ?? 'hunt', title: goal[1] ?? 'Clear the way', hint: goal[2] }];
    return { ingredient: 'Mystery Morsel', giver: { name: 'Old Fennick', color: GOLD, hat: 'chef' }, intro: ['Grandma needs one more thing from this place. Lend me your paws!'], outro: ['Into the pot with it. Splendid work, goblins!'], ...s, steps: spare.map((d, k) => s?.steps?.[k] ?? d) };
  }
  // progress: nothing for a fresh floor, or the host's state() when joining one already under way
  function start(sceneKey, layout, R, progress) {
    dispose();
    const place = SCENES.find(s => s.key === sceneKey) ?? (typeof ctx.scene === 'function' ? ctx.scene() : null);
    const story = storyFor(sceneKey, place?.goal ?? []), seed = hash(sceneKey), floor = ctx.floor?.() ?? 1;
    const nib = STORY?.nib, chatter = Array.isArray(nib) ? nib : Object.values(nib ?? {}).flat().filter(l => typeof l === 'string');
    q = {
      story, layout, danger: place?.hazard, area: 0, begun: false, mission: null, leaving: [], hazards: false, broken: false, warned: false,
      seeds: Array.from({ length: STEPS }, () => R() * 4294967296 >>> 0),
      t: 0, stepT: 0, age: 0, quietAt: 0, lastNib: 0, idleGap: 22, cool: {}, used: new Set(), chatter: chatter.length ? chatter : NIB.idle,
      moveIn: 0, prizeIn: 0, prize: null, party: 0, ids: new Map(), mobs: [], hp: ctx.me.hp, down: 0, size: ctx.party().length,
      lastHud: '', count: 0, changed: 0, idle: 0, meX: ctx.me.x, meZ: ctx.me.z,
      giver: makeGiver(story.giver ?? {}, seed), nib: makeNib(clamp(floor - 1, 0, 7))
    };
    stage.add(q.giver.root, q.nib.root, speck);
    const at = world(layout.start);
    Object.assign(q.nib, { side: 1, x: at.x + 1.4, z: at.z, face: 0 });
    moveGiver(0, true);
    const from = clamp(Math.floor(typeof progress === 'number' ? progress : progress?.a ?? 0), 0, STEPS);
    if (from > 0 || progress?.m?.[0] === 1) {                      // joining late: no speeches, just catch up
      while (q.area < from) advance(false);
      q.nib.x = ctx.me.x + 1.4; q.nib.z = ctx.me.z;
      chat('late', 0, -1);
      if (progress?.m) apply(progress);
      return;
    }
    if (floor === 1) tell(STORY?.prologue, 'Grandma Gristle', '#ff9ad0');
    tell(story.intro);
    pose(q.giver, 0, 0); pose(q.nib, 0, 0);
  }

  function update(dt) {
    if (!q) return;
    q.t += dt; q.stepT += dt; q.age += dt;
    const host = ctx.isHost();
    if (host && q.area < STEPS && !q.begun && arrived()) { begin(); chat('start', 40); }
    if (q.begun) {
      try { q.mission.update(dt); } catch (e) { if (!q.broken) fallBack(e); }
      const won = attempt(() => q.mission.done(), false);
      if (won) { stopHazards(); q.wonFor += dt; }                       // the job is done: the danger stops at once
      // the host moves on a moment later, so that guests get to see the winning move
      if (host && won && q.age > 1.5 && q.wonFor > .5) advance(true);
    }
    // the floor's danger joins in for the second and third steps, after a moment to read the job
    const spec = q.danger;
    if (hz && spec && q.begun && q.area >= 1 && !q.hazards && !q.wonFor && q.age > 4) {
      q.hazards = true;
      attempt(() => hz.start(spec, { ...q.layout.areas[q.area], quiet: PUZZLES.includes(q.story.steps[q.area]?.type) }));
    }
    if (q.hazards) attempt(() => hz.update(dt));
    for (let k = q.leaving.length - 1; k >= 0; k--) if ((q.leaving[k].t -= dt) <= 0) attempt(() => q.leaving.splice(k, 1)[0].m.dispose());
    if (q.prizeIn > 0 && (q.prizeIn -= dt) <= 0) dropIngredient();
    react(dt);
    walkNib(dt, q.t); pose(q.nib, dt, q.t);
    const me = ctx.me, inHead = Math.hypot(eye.x - me.x, eye.z - me.z) < .6 && eye.y - me.y < 3.5;      // first person
    q.nib.root.visible = !inHead || Math.hypot(q.nib.x - me.x, q.nib.z - me.z) > 2.6;
    stepGiver(dt, q.t);
    stepPrize(dt, q.t);
    // the pot bubbles
    const n = q.nib;
    if (Math.random() < dt * 4) emit(n.x - Math.sin(n.face) * .32, n.root.position.y + .85, n.z - Math.cos(n.face) * .32, ['#8aff5a', '#d8ffb0'], { n: 1, speed: .2, up: .8, g: -.6, life: .8, size: .08 });
  }

  const list0 = a => Array.from(a ?? []).slice(0, 24).map(v => Number.isFinite(v) ? v : 0);
  // a: step (3 = all done). m: empty until the step starts, then 1 followed by the mission's numbers
  function state() {
    if (!q) return { a: 0, m: [] };
    const nums = q.begun ? attempt(() => q.mission.state(), []) : null;
    return { a: q.area, m: nums ? [1, ...list0(nums)] : [] };
  }
  function apply(s) {
    if (!q || !s || !Number.isInteger(s.a) || s.a < q.area || s.a > STEPS) return;
    while (q.area < s.a) advance(s.a === q.area + 1 && (q.begun || q.t > 5));   // silent when only catching up
    if (q.area >= STEPS || !Array.isArray(s.m) || s.m[0] !== 1) return;
    if (!q.begun) begin();
    if (!q.broken) try { q.mission.apply(list0(s.m.slice(1))); } catch (e) { fallBack(e); }
  }

  function hud() {
    if (!q) return '';
    if (q.area >= STEPS) return `Got the ${q.story.ingredient}! Find the portal`;
    const head = `${q.area + 1}/${STEPS}`, title = q.story.steps[q.area]?.title ?? '';
    if (!q.begun) return q.area ? `${head} · Head north to the next job` : `${head} · ${title}`;
    const more = attempt(() => q.mission.hud(), '');
    return [head, title, more].filter(Boolean).join(' · ');
  }

  return {
    start, update, state, apply, hud, dispose,
    target: () => q ? goalPoint() : null,
    frozen: () => !!(q?.hazards && attempt(() => hz.frozen?.(), false)),
    done: () => !!q && q.area >= STEPS,
    ingredient: () => q?.story.ingredient ?? '',
    area: () => q?.area ?? 0
  };
}
