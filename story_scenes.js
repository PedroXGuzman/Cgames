// The story, seen (CONTRACT4_FLOW 5.1): a cutscene player over the real floor, the words of all 35 floors, an arrival and a
// payoff scene for each, the prologue, boss introductions, the ending and the three camp lessons.
//
//   const scenes = createStoryScenes({ THREE, kit, tone, parent });
//   scenes.arrive(id, stage, onEnd)   scenes.payoff(id, stage, onEnd)   scenes.play(sceneId, stage, onEnd)
//   each frame: scenes.update(dt); if (!scenes.camera(camera)) ...the game's own camera...
//
// stage = { scene, camera, anchors: { start, npc, door, mark? }, heightAt(x, z), chairs, act,
//           party?: [{ color, make?() -> goblin rig }], hide?: [Object3D], saga?, renderer?,
//           voters?() -> [peer], host?() -> bool, boss?: true, bossHeight? }
// While `scenes.active`, the game ignores input, freezes monsters and hides its own goblins (stand-ins act for them).
import { PEOPLE, CINES, MAP_IDS } from './saga.js';
import { folk as folkDefault, babble as babbleDefault } from './questkit.js';
import { createPortals } from './portals.js';
import * as ROAD from './roads.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { const t = clamp(k); return t * t * (3 - 2 * t); };
const back = k => { const t = clamp(k) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };     // overshoots, then settles
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* ================= the words (CONTRACT4_FLOW 4) ================= */
const W = (a, b, go, p1, p2) => ({ a, b, go, p1, p2 });
export const WORDS = {
  birthday: W('A hundred today, and something bit the wish off my cake!', 'Save her wish and maybe she\'ll come to supper.', 'There goes the wish candle! Down the cake, quick!', 'My wish! I wish to eat out. Put me down for one chair.', 'One chair! Gran! We got ONE!'),
  kitchen: W('The giant\'s away and my stove has sulked itself cold.', 'No stove, no supper. Let\'s wake her up.', 'Loose cheese! Lead it down into my stove!', 'She\'s warm! I\'ll bring my pots. And a chair.', 'Pots! We might actually do this.'),
  sleeper: W('His dreams went sour. If he rolls over, we\'re all flat.', 'Pop the bad ones. Very, very quietly.', 'Copper squeaks! Roll over it, or step when he snores.', 'Look, he\'s smiling. We\'ll come. He\'ll need a big chair.', 'A giant at supper. Gran needs a bigger pot.'),
  choco: W('The big tap\'s jammed open. We\'re drowning in brown!', 'Shut it off and they can come to supper.', 'Climb! Pull the plug at the top!', 'Tap\'s off! I\'ll bring pudding. LOTS of pudding.', 'Gran went very quiet when he said "pudding".'),
  toybox: W('Nobody comes to put us away. Or to play.', 'We\'ll play. Then you come to supper.', 'Marble race! All the way to the toy chest!', 'You played to the very end. We\'ll come.', 'Somebody left them waiting. That\'s rotten.'),
  shrine: W('The moon drifted off. I can\'t light supper without it.', 'Then we float up and tow it home.', 'Up through the lanterns! Burner up, vent down.', 'There she is. I\'ll hang her over your table.', 'A chair AND a lamp. That\'s a real supper.'),
  rave: W('A bite took the BASS. Nobody remembers how to dance!', 'Build the beat back and they\'ll play at supper.', 'On a pad! Hit it when the ring closes!', 'THAT\'S the drop! We\'re coming, and we\'re loud.', 'Supper with music. He might like that.'),
  hive: W('A bite opened the nursery. The baby\'s getting cold!', 'Get the little one warm. Nobody gets left out.', 'The cradle\'s rolling! Bonk any paw that grabs!', 'Snug. Her Majesty brings honey, and chairs. Plural.', '"Nobody gets left out." Gran used to say that.'),
  carnival: W('The rides won\'t stop! Something ate the off switch.', 'The strongman has a spare. Let\'s win it.', 'Bonk the ball over! First to five!', 'Clunk! Everybody off. We\'re all coming. Even Mudge.', 'Gran says bring your ogre. There\'s room.'),
  leviathan: W('We\'re in a tummy, and it\'s got the cramps!', 'Brisket went in first. I can hear her moaning.', 'Ride her breaths up and tickle the dangly bit!', 'AH-CHOO! Free! My crew will come, barrels and all.', 'And look what else she sneezed out.'),
  cathedral: W('Our supper bell is drowned. It can\'t call anyone.', 'If nobody hears it, nobody comes. Ring it!', 'Roll at the top of each swing. Bigger!', 'BONG! Hear that? The whole deep is coming.', 'Did anyone ring a supper bell for him?'),
  clock: W('A tooth got bitten off. It\'s been yesterday all week!', 'Supper can\'t happen if it\'s never tonight.', 'There goes the loose minute! Catch it!', 'Tick! It\'s today again. We\'ll be exactly on time.', 'Same day over and over. Waiting feels like that.'),
  chess: W('The King feeds our pawns to Mordax\'s waiters!', 'Not one more pawn. Let\'s stop him.', 'Two of you beside the King and he\'s beaten!', 'Checkmate! No pawn goes without. We\'ll all come.', '"Someone has to go without." Not at our table.'),
  library: W('Our cookery shelf is behind the Librarian\'s desk.', 'Gran\'s oldest recipe is on it. Sneak past him.', 'When he looks, hide among the wooden goblins!', 'It says "For one small guest at the door." We\'ll come.', 'Small? He wasn\'t always this big.'),
  lighthouse: W('The edge was thirty steps off. Now it\'s ten!', 'Light the lamp so guests can find the way.', 'She\'s tipping! Up the stairs! UP!', 'Lit! Every boat can see your table now. Mine too.', 'Gran says leave a light on for who\'s still out.'),
  moon: W('Little crooks are nibbling my moon! It\'s got a bite!', 'Herd them up. Gently. Hungry isn\'t wicked.', 'You\'re giants up here! Shoo them in the basket!', 'Oh. They\'re just hungry. Can they come too?', 'Gran says yes. Gran ALWAYS says yes now.'),
  blades: W('My hero went to fight the hungry one. He never came home.', 'We\'re not asking swords. We\'re asking chairs.', 'The great swords are falling! Run along them!', 'His note says "Take bread next time." I\'ll bring some.', 'Bread, not blades. I like your hero.'),
  titanwalk: W('My mountain is walking straight off the edge!', 'Turn it round and it can carry everyone to supper.', 'It\'s a SNAIL! Swing the lettuce!', 'Turned! It\'s headed your way. Hope you have lettuce.', 'We invited a mountain!'),
  charge: W('Thaw us and we fight. Don\'t, and we freeze. Lovely.', 'Settle it on the ice. Then sit together.', 'Stones to the rings! Bonk, then sweep!', 'One fire, two armies, one long bench. We\'ll come.', 'They forgot what the fight was for.'),
  hoard: W('She counts coins all night. It\'s how she feels safe.', 'Borrow a cart. Toss her a coin to count!', 'Go go go! Fling coins back and she stops!', 'She\'s coming! She wants a seat she can count from.', 'Everyone out here is scared of running out.'),
  hourglass: W('A worm is drinking the sand. When it\'s gone, time stops.', 'Pull him up, or supper is never.', 'Grab the rope! Pull on gold, not purple!', 'Tick tock. I\'ll bring the sunset.', 'He was only thirsty. Invite the worm?'),
  eyes: W('Nobody\'s slept since the bite. Something keeps WATCHING.', 'Let\'s go ask what it\'s waiting up for.', 'It\'s a HOUSE! Smack its ankles till it sits!', 'She was waiting up for someone. We\'ll all come.', 'Waiting up with the lights on. Like Gran should have.'),
  boneyard: W('Mordax\'s waiters are stealing god bones for one huge chair!', 'He wants the best seat, and no sharing.', 'Climb on his head! Punch those carts!', 'Bones saved. The old boy will come. Standing.', 'Mordax builds one chair. We\'re building a hundred.'),
  jelly: W('The Mother Bell is going out. Her babies are lost.', 'Nobody should wait in the dark. Light her up.', 'Bounce! Every new jelly sends her a spark!', 'She glows! We\'re coming, all of us. Small chairs.', 'Gran kept one small chair, you know.'),
  railway: W('The line\'s bitten through and the train won\'t stop!', 'It\'s full of guests! Get to the engine!', 'Along the roofs! Duck! Then hit the brake!', 'One wheel to spare. All change for supper!', 'A whole trainful. The table turns the corner now.'),
  kites: W('The wind stopped at the bite. We sit. We wait.', 'Pudding has waited long enough. Let\'s go.', 'Black knots are holding the wind! Fly in!', 'The wind will carry the smell of supper to him.', 'He\'ll smell it. He\'ll come.'),
  anvil: W('Gran\'s ladle won\'t do. He needs one barn sized.', 'Then forge it BIG. He gets a proper helping.', 'Hit it when it glows, between the hammers!', 'Now THAT is a ladle. I\'ll carry it over myself.', 'No more small portions.'),
  origami: W('The bites tore us, and now the valley\'s folding shut!', 'Get to the great crane. Everyone flies out.', 'Run! Hit the creases to open the way!', 'All safe. We\'ll come, and fold the napkins.', 'Napkins! It\'s a proper supper now.'),
  mirror: W('Our reflections keep everything we give away.', 'They\'re scared too. Beat them, then ask them in.', 'Race yourself! It copies you. Use that!', 'It\'ll come, if it gets its own chair.', 'Deal. Nobody should share with themselves.'),
  wedding: W('The groom\'s uncle never came. No uncle, no feast!', 'Stack up. We\'re the uncle now.', 'Walk in like a gentleman. Bow when they bow!', 'Married! Both families are coming, bones and all.', 'Two whole families. Budge up, everyone.'),
  pinball: W('The sign\'s dark. How will anyone find supper?', 'Then we light the biggest sign in the world.', 'Flippers! Hit every gem twice!', 'SUPPER HERE, ten goblins high. I\'m in.', 'He can\'t miss that.'),
  mammoth: W('Muffin\'s thawed. Your supper table hasn\'t!', 'The old Long Table. The one with room.', 'The table froze fast! Muffin will fling you!', 'One table, slightly chipped. We\'re staying.', 'It sat thirty little ones once. Gran said.'),
  stairs: W('This memory is stuck on a doorstep. I can\'t look.', 'I can. I want to know why he\'s so hungry.', 'The stairs turn at the bell. Stay on the landings.', 'He waited really well. Tell him it\'s time.', 'I\'ll tell him. He can sit by me.'),
  seed: W('Everyone\'s scared. I\'m NOT coming out.', 'Then we\'ll play until you aren\'t.', 'Skipping roots! Roll when they come round!', 'Hee! I grew! I\'ll drop fruit all along your table.', 'Pudding is going to love fruit.'),
  volcano: W('Mordax sits on my fire with your chairs round him!', 'Those chairs are promises. Get every one.', 'Waiters on the run! Knock the chairs free!', 'Chairs home, fire\'s mine. Light the supper fire!', 'Now for him. Budge up, Mordax.')
};
Object.assign(WORDS, ROAD.WORDS);                    // the road maps of Act II
export const FLOOR_IDS = Object.keys(WORDS);
export const actOf = id => { const i = MAP_IDS.indexOf(id); return i < 9 ? 1 : i < 33 ? 2 : i < 49 ? 3 : 4; };
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V'];

/* ================= voices and name colours ================= */
const VOICE = { Gran: [240, 8, 'triangle'], Nib: [900, 11, 'square'], Waiter: [160, 6, 'square'], Soot: [130, 7, 'sawtooth'], Mordax: [90, 5, 'sawtooth'], Brisket: [620, 13, 'sawtooth'] };
const INK = { Gran: '#ff9ad0', Nib: '#c4f04a', Waiter: '#cfd6ff', Soot: '#7fd8c0', Mordax: '#b98aff', Brisket: '#ff8a5a' };

/* ================= costumes ================= */
// a goblin is boxes on joints; each resident gets their own skin, coat, hat and sometimes something in hand
const B = (x, y, z, w, h, d, c, k = 'plain', rx = 0, ry = 0, rz = 0) => [x, y, z, w, h, d, c, k, rx, ry, rz];
const pair = f => [-1, 1].flatMap(s => [f(s)]);
const HAT = {
  party: c => [B(0, .3, 0, .42, .14, .42, c, 'cloth'), B(0, .43, 0, .3, .14, .3, '#fff0d8', 'cloth'), B(0, .56, 0, .18, .14, .18, c, 'cloth'), B(0, .68, 0, .12, .12, .12, '#ffd23d')],
  chef: () => [B(0, .32, 0, .5, .14, .46, '#f4f4f4', 'cloth'), B(0, .52, 0, .66, .3, .6, '#ffffff', 'cloth'), B(.18, .66, 0, .3, .18, .3, '#ffffff', 'cloth')],
  nightcap: c => [B(0, .3, 0, .66, .12, .58, '#fff0d8', 'cloth'), B(0, .44, -.03, .5, .18, .44, c, 'cloth'), B(.2, .57, -.06, .34, .16, .3, c, 'cloth', 0, 0, -.5), B(.44, .5, -.06, .16, .16, .16, '#ffffff', 'fur')],
  hard: () => [B(0, .3, 0, .68, .16, .6, '#ffc820', 'metal'), B(0, .44, 0, .44, .14, .42, '#ffc820', 'metal'), B(0, .28, .34, .5, .05, .14, '#e0a810', 'metal')],
  bow: c => [...pair(s => B(s * .2, .34, 0, .26, .2, .14, c, 'cloth', 0, 0, s * .4)), B(0, .32, 0, .12, .12, .16, '#ffffff')],
  lantern: () => [B(0, .28, 0, .7, .06, .62, '#8a2a2a', 'roof'), B(0, .36, 0, .5, .12, .44, '#c8603a', 'roof'), B(0, .47, 0, .2, .12, .2, '#ffd23d', 'metal'), B(0, -.3, .26, .24, .24, .05, '#f0f0f0', 'fur')],
  shroom: () => [B(0, .36, 0, 1.2, .2, 1.1, '#d83a8a', 'plain'), B(0, .53, 0, .86, .18, .8, '#e85aa0', 'plain'), ...[-.36, .04, .4].map((x, i) => B(x, .48 + i % 2 * .16, .3 - i * .2, .2, .05, .2, '#fff6e0'))],
  bee: () => [B(0, .3, 0, .66, .12, .58, '#2a2018', 'fur'), ...pair(s => B(s * .2, .52, 0, .06, .34, .06, '#2a2018', 'plain', 0, 0, -s * .35)), ...pair(s => B(s * .28, .72, 0, .14, .14, .14, '#ffd23d'))],
  ringmaster: () => [B(0, .29, 0, .76, .07, .68, '#2a1430'), B(0, .55, 0, .46, .46, .44, '#2a1430', 'cloth'), B(0, .38, .23, .48, .1, .03, '#ff5a8a'), B(0, -.14, .31, .34, .07, .05, '#3a1a10', 'fur')],
  captain: () => [B(0, .3, 0, .68, .14, .6, '#1c2a5a', 'cloth'), B(0, .42, -.03, .56, .12, .5, '#f4f4f4', 'cloth'), B(0, .32, .32, .16, .1, .03, '#ffd23d', 'metal'), B(0, .24, .34, .44, .05, .14, '#10182a')],
  veil: () => [B(0, .3, 0, .68, .14, .6, '#f4f8ff', 'cloth'), B(0, 0, -.32, .72, .6, .08, '#dce8ff', 'cloth'), B(0, .38, .29, .1, .12, .04, '#8ab8ff')],
  gear: () => [B(0, .34, 0, .5, .12, .46, '#8a6a3a', 'metal'), ...[0, 1, 2, 3, 4, 5].map(i => B(Math.cos(i * 1.047) * .28, .46, Math.sin(i * 1.047) * .14, .12, .16, .12, '#c8a060', 'metal')), B(0, .52, 0, .2, .2, .2, '#c8a060', 'metal', 0, .785)],
  pawn: () => [B(0, .32, 0, .5, .1, .46, '#f4f0e8'), B(0, .44, 0, .24, .16, .22, '#f4f0e8'), B(0, .6, 0, .32, .22, .3, '#f4f0e8', 'plain', 0, .785)],
  scholar: () => [B(0, .3, 0, .6, .12, .52, '#2a2440', 'cloth'), B(0, .4, 0, .9, .06, .8, '#2a2440', 'cloth', 0, .785), B(.34, .26, .1, .05, .32, .05, '#ffd23d'), ...pair(s => B(s * .14, .05, .31, .22, .2, .02, '#8a7040', 'metal')), ...pair(s => B(s * .14, .05, .322, .16, .14, .01, '#d8f0ff'))],
  keeper: () => [B(0, .3, 0, .66, .18, .58, '#d8a820', 'cloth'), B(0, .22, .36, .5, .05, .18, '#d8a820'), B(0, .22, -.34, .5, .05, .14, '#d8a820'), B(0, -.26, .25, .42, .2, .08, '#e8e8e8', 'fur')],
  comet: () => [B(0, .42, 0, .22, .22, .14, '#ffe27a', 'plain', 0, 0, .785), B(0, .42, 0, .36, .09, .1, '#ffe27a'), B(0, .42, 0, .09, .36, .1, '#ffe27a'), B(0, .28, 0, .66, .08, .58, '#4a3a8a', 'cloth')],
  squire: () => [B(0, .32, 0, .68, .18, .6, '#a8b0c8', 'metal'), B(0, .46, -.04, .1, .18, .34, '#ff5a5a', 'cloth'), B(0, .2, .3, .62, .06, .04, '#8890a8', 'metal')],
  alpine: () => [B(0, .29, 0, .78, .07, .66, '#3a7a3a', 'cloth'), B(0, .42, 0, .42, .24, .4, '#4a8a4a', 'cloth'), B(-.2, .56, 0, .07, .34, .07, '#ff5a3a', 'fur', 0, 0, .3)],
  sergeant: () => [B(0, .32, 0, .68, .18, .6, '#5a6a50', 'metal'), B(0, .44, 0, .46, .1, .42, '#5a6a50', 'metal'), ...pair(s => B(s * .36, .1, 0, .12, .24, .3, '#8a7a5a', 'fur'))],
  nervous: () => [B(0, .32, 0, .6, .14, .54, '#8a98b0', 'cloth'), ...pair(s => B(s * .14, .06, .31, .2, .18, .02, '#c8d8e8', 'metal')), ...pair(s => B(s * .14, .06, .322, .12, .1, .01, '#1a2030'))],
  turban: () => [B(0, .34, 0, .7, .18, .62, '#2a8a8a', 'cloth'), B(0, .48, 0, .52, .16, .46, '#3aa8a0', 'cloth'), B(0, .38, .32, .12, .14, .04, '#ffd23d', 'metal'), B(.1, .66, 0, .07, .24, .07, '#ff7a5a', 'fur', 0, 0, -.3)],
  owl: () => [B(0, .3, 0, .68, .14, .6, '#8a7a6a', 'fur'), ...pair(s => B(s * .26, .46, 0, .16, .22, .2, '#8a7a6a', 'fur', 0, 0, -s * .3)), ...pair(s => B(s * .14, .06, .29, .26, .26, .03, '#e8d8a0')), ...pair(s => B(s * .14, .06, .31, .1, .12, .02, '#2a1a10'))],
  miner: () => [B(0, .32, 0, .66, .18, .58, '#6a5a50', 'metal'), B(0, .36, .31, .18, .16, .08, '#fff2a8'), B(0, .46, 0, .4, .1, .4, '#6a5a50', 'metal')],
  diver: () => [B(0, .32, 0, .74, .16, .66, '#c89a40', 'metal'), ...pair(s => B(s * .36, 0, 0, .08, .56, .62, '#c89a40', 'metal')), B(0, .48, 0, .3, .18, .3, '#a87a2a', 'metal'), B(0, -.27, .28, .7, .08, .08, '#a87a2a', 'metal')],
  porter: () => [B(0, .34, 0, .56, .22, .52, '#b8422a', 'cloth'), B(0, .27, .3, .4, .05, .14, '#2a1a1a'), B(0, .37, .27, .14, .12, .03, '#ffd23d', 'metal')],
  monk: () => [B(0, .3, 0, .62, .1, .54, '#c89a70'), B(0, -.28, .2, .5, .1, .2, '#e07a20', 'cloth')],
  smith: () => [B(0, .32, 0, .66, .1, .58, '#2a3a3a', 'cloth'), B(0, .14, .3, .66, .08, .03, '#4a3a2a'), ...pair(s => B(s * .14, .2, .32, .18, .16, .04, '#8ae0d0', 'metal'))],
  paper: () => [B(0, .34, 0, .6, .1, .5, '#f4f8ff'), B(-.14, .46, 0, .34, .08, .46, '#e0e8ff', 'plain', 0, 0, .55), B(.14, .46, 0, .34, .08, .46, '#c8d8f8', 'plain', 0, 0, -.55)],
  mirror: () => [B(0, .34, 0, .6, .12, .5, '#d8f0ff', 'metal'), B(0, .5, 0, .34, .34, .05, '#f4ffff', 'metal', 0, 0, .785), B(0, .5, .03, .2, .2, .03, '#8ad8ff', 'plain', 0, 0, .785)],
  top: () => [B(0, .29, 0, .72, .07, .64, '#1a1428'), B(0, .5, 0, .42, .38, .4, '#1a1428', 'cloth'), B(0, .36, .21, .44, .08, .03, '#8a9aff'), B(-.14, .06, .32, .22, .22, .02, '#ffd23d', 'metal'), B(-.14, .06, .33, .15, .15, .01, '#d8f0ff')],
  visor: () => [B(0, .3, 0, .66, .1, .58, '#3a2a1a'), B(0, .24, .36, .66, .04, .24, '#3ac870'), B(0, -.14, .31, .3, .06, .04, '#2a1a10', 'fur')],
  hood: () => [B(0, .3, 0, .78, .18, .68, '#f0e4d0', 'fur'), B(0, .02, -.3, .78, .56, .14, '#c87a9a', 'fur'), ...pair(s => B(s * .36, .02, 0, .12, .52, .56, '#f0e4d0', 'fur'))],
  timer: () => [B(0, .28, 0, .42, .06, .42, '#c8a878', 'wood'), B(0, .38, 0, .28, .14, .28, '#cfe8ff'), B(0, .48, 0, .12, .08, .12, '#e8c070', 'sand'), B(0, .58, 0, .28, .14, .28, '#cfe8ff'), B(0, .68, 0, .42, .06, .42, '#c8a878', 'wood'), B(0, -.26, .25, .3, .26, .06, '#e8e8e8', 'fur')],
  sprout: () => [B(0, .34, 0, .08, .2, .08, '#4a8a34'), B(-.17, .48, 0, .32, .06, .2, '#8ae05a', 'leaf', 0, 0, -.35), B(.17, .48, 0, .32, .06, .2, '#6ac84a', 'leaf', 0, 0, .35)],
  ash: () => [B(0, .3, 0, .66, .14, .58, '#4a3a5a', 'cloth'), B(-.1, .46, 0, .28, .2, .28, '#c8c0d8', 'fur'), B(.14, .44, -.04, .22, .16, .22, '#a8a0c0', 'fur')]
};
// [hat, skin, coat, size, how they stand while telling you, how they celebrate]
const LOOK = {
  birthday: ['party', '#86e055', '#ff6aa8', 1, 'sad', 'cheer'], kitchen: ['chef', '#b0dc48', '#f4f4f4', 1.08, 'sad', 'cheer'], sleeper: ['nightcap', '#a8d8ff', '#5a78c8', .92, 'hush', 'nod'],
  choco: ['hard', '#c8965a', '#8a5a2a', 1.12, 'shock', 'cheer'], toybox: ['bow', '#f0d0a0', '#e84a3a', .86, 'sad', 'cheer'], shrine: ['lantern', '#86e055', '#c86a30', .95, 'think', 'bow'],
  rave: ['shroom', '#e8d8f0', '#8a3ac8', 1, 'sad', 'dance'], hive: ['bee', '#ffd86a', '#3a2a10', .9, 'shiver', 'cheer'], carnival: ['ringmaster', '#86e055', '#d83a5a', 1.08, 'shock', 'cheer'],
  leviathan: ['captain', '#8ad8a0', '#2a3a7a', 1.1, 'shiver', 'cheer'], cathedral: ['veil', '#8ac8c0', '#3a5a9a', 1, 'sad', 'bow'], clock: ['gear', '#d8b070', '#6a4a2a', .92, 'think', 'cheer'],
  chess: ['pawn', '#e8e0d0', '#c83a3a', .9, 'angry', 'cheer'], library: ['scholar', '#b0dc48', '#6a4a2a', 1, 'hush', 'nod'], lighthouse: ['keeper', '#86c8a0', '#8a3a9a', 1.05, 'shock', 'cheer'],
  moon: ['comet', '#c8a8ff', '#d8a020', 1, 'angry', 'cheer'], blades: ['squire', '#86e055', '#a83a5a', .88, 'sad', 'bow'], titanwalk: ['alpine', '#b0dc48', '#a87a3a', 1, 'shock', 'cheer'],
  charge: ['sergeant', '#a8e0c0', '#3a6a3a', 1.1, 'shiver', 'nod'], hoard: ['nervous', '#cfe8ff', '#5a6a8a', .9, 'shiver', 'cheer'], hourglass: ['turban', '#5ad8a0', '#c87a3a', 1.05, 'sad', 'bow'],
  eyes: ['owl', '#c8b890', '#6a6a7a', 1, 'shiver', 'nod'], boneyard: ['miner', '#b0a0d8', '#5a4a3a', 1.02, 'angry', 'cheer'], jelly: ['diver', '#8ad8ff', '#d8a040', 1.05, 'sad', 'cheer'],
  railway: ['porter', '#86e055', '#b8422a', 1, 'shock', 'cheer'], kites: ['monk', '#c8e08a', '#e07a20', 1, 'sit', 'bow'], anvil: ['smith', '#6ac8a0', '#4a3a3a', 1.18, 'think', 'cheer'],
  origami: ['paper', '#e8f0ff', '#5aa0e8', .92, 'shock', 'bow'], mirror: ['mirror', '#a8e8ff', '#3a8ab8', .95, 'sad', 'nod'], wedding: ['top', '#e8e4d0', '#2a2440', 1.05, 'shock', 'cheer'],
  pinball: ['visor', '#d8b05a', '#2a6a5a', 1, 'sad', 'cheer'], mammoth: ['hood', '#ffb0c8', '#8a5a7a', 1.15, 'cheer', 'cheer'], stairs: ['timer', '#d8c8a0', '#8a7a5a', 1, 'sad', 'nod'],
  seed: ['sprout', '#c8b890', '#8a6a3a', .7, 'shiver', 'cheer'], volcano: ['ash', '#b090e0', '#8a3a2a', 1.05, 'angry', 'cheer']
};

Object.assign(LOOK, ROAD.LOOK);

function goblinParts(skin, robe, extra = {}) {
  return {
    legs: [B(0, -.17, 0, .2, .34, .23, '#4a3525', 'cloth'), B(0, -.36, .05, .25, .1, .34, '#2e2018')],
    body: [B(0, .03, 0, .56, .46, .36, robe, 'cloth'), B(0, -.18, 0, .59, .09, .38, '#3a2a1c'), B(0, .26, 0, .48, .08, .4, '#fff0d8', 'cloth'), ...extra.body ?? []],
    head: [B(0, 0, 0, .6, .5, .52, skin), B(0, -.07, .29, .14, .12, .12, extra.nose ?? '#4a8a34'), ...pair(s => B(s * .43, .06, 0, .28, .13, .09, skin)), ...pair(s => B(s * .57, .12, 0, .1, .09, .07, skin)), ...extra.head ?? []],
    eyes: [...pair(s => B(s * .14, 0, 0, .16, .15, .03, '#fff6c8')), ...pair(s => B(s * .12, -.01, .02, .08, .1, .02, '#1a0f0f'))],
    armL: [B(0, -.1, 0, .18, .24, .2, robe, 'cloth'), B(0, -.3, 0, .15, .2, .17, skin), ...extra.armL ?? []],
    armR: [B(0, -.1, 0, .18, .24, .2, robe, 'cloth'), B(0, -.3, 0, .15, .2, .17, skin), ...extra.armR ?? []],
    glow: extra.glow
  };
}
const NIB = () => goblinParts('#c4f04a', '#7a4a9a', {
  body: [B(0, .1, -.34, .52, .42, .34, '#3a3644', 'metal'), B(0, .1, -.34, .58, .24, .4, '#4a4658', 'metal'), B(0, .34, -.34, .66, .07, .44, '#a8a4b8', 'metal'), ...pair(s => B(s * .2, .12, -.17, .08, .4, .05, '#6b4a2a'))],
  head: [B(0, .29, 0, .66, .16, .56, '#e0454f', 'cloth'), B(0, .41, 0, .4, .12, .36, '#e0454f', 'cloth'), B(0, .51, 0, .12, .1, .12, '#fff0d0')],
  glow: [[0, .39, -.34, .42, .04, .26, '#8aff5a']]
});
const GRAN = () => goblinParts('#7ac86a', '#b0508a', {
  body: [B(0, -.14, 0, .76, .5, .56, '#8a3a70', 'cloth'), B(0, -.1, .29, .42, .48, .04, '#f4ecd8', 'cloth'), B(0, .24, 0, .7, .18, .5, '#ff9ad0', 'cloth')],
  head: [B(0, .28, 0, .68, .14, .56, '#e8e4f0', 'fur'), B(0, .44, -.06, .34, .24, .32, '#e8e4f0', 'fur'), B(0, .5, -.06, .5, .05, .05, '#c08a4c', 'wood', 0, 0, .5), ...pair(s => B(s * .14, .09, .305, .2, .03, .02, '#ffd23d'))],
  armR: [B(0, -.4, .18, .08, .08, .5, '#c08a4c', 'wood'), B(0, -.4, .48, .22, .12, .2, '#c08a4c', 'wood')]
});

/* ================= what is wrong, and what you put right ================= */
// Each floor has one small thing beside the resident that SHOWS the trouble and then shows it mended.
// v(x,y,z,w,h,d,colour,pattern,rx,ry,rz) lit block, g(...) glowing block; `ok` picks the mended state.
const stool = v => { v(0, .72, 0, 1.3, .12, .9, '#8a5a3a', 'wood'); for (const x of [-.5, .5]) for (const z of [-.3, .3]) v(x, .34, z, .14, .68, .14, '#6a4228', 'wood'); };
const flame = (g, x, y, z, s = 1) => { g(x, y, z, .16 * s, .26 * s, .16 * s, '#ff8a2a', 'plain', 0, .785); g(x, y + .16 * s, z, .1 * s, .18 * s, .1 * s, '#ffd23d'); };
const chairAt = (v, x, y, z, s = 1, ry = 0) => {
  const c = Math.cos(ry), n = Math.sin(ry), put = (px, py, pz, w, h, d, col, k) => v(x + (px * c + pz * n) * s, y + py * s, z + (-px * n + pz * c) * s, w * s, h * s, d * s, col, k, 0, ry);
  put(0, .52, 0, .72, .1, .66, '#a8743c', 'wood'); put(0, 1.02, -.3, .72, 1, .1, '#a8743c', 'wood'); put(0, 1.56, -.3, .84, .14, .14, '#e8c060', 'metal');
  for (const px of [-.28, .28]) for (const pz of [-.25, .25]) put(px, .26, pz, .11, .52, .11, '#6a4a2a', 'wood');
};
const THING = {
  birthday: (v, g, ok) => { stool(v); v(0, 1.0, 0, 1, .44, .7, '#ff8ab8', 'cloth'); v(0, 1.26, 0, 1.08, .1, .76, '#fff6f0', 'snow'); if (ok) v(.36, 1.0, .2, .3, .44, .32, '#ff8ab8', 'cloth'); else { v(.5, 1.12, .34, .3, .36, .2, '#8a3a50'); } v(0, 1.5, 0, .1, .42, .1, '#5ad8ff'); if (ok) flame(g, 0, 1.86, 0, 1.3); else v(0, 1.74, 0, .03, .08, .03, '#2a2020'); },
  kitchen: (v, g, ok) => { v(0, .55, 0, 1.3, 1.1, .9, ok ? '#5a5468' : '#8890a8', 'metal'); v(0, 1.16, 0, 1.44, .12, 1.02, '#a8a4b8', 'metal'); v(0, .5, .46, .8, .56, .04, '#14101c'); v(.42, 1.55, -.3, .22, .8, .22, '#4a4658', 'metal'); v(-.2, 1.42, 0, .62, .4, .62, '#c86a3a', 'metal'); if (ok) { g(0, .46, .49, .66, .3, .03, '#ff8a2a'); flame(g, -.18, .6, .5, 1.1); flame(g, .2, .56, .5, .9); g(-.2, 1.65, 0, .5, .05, .5, '#8aff5a'); } else { v(-.2, 1.66, 0, .5, .06, .5, '#cfe8ff', 'snow'); for (const x of [-.4, 0, .34]) v(x, .92, .47, .1, .3, .05, '#e8f8ff', 'snow'); } },
  sleeper: (v, g, ok) => { v(0, .2, 0, 1.3, .4, .9, '#f4f0ff', 'cloth'); v(-.35, .5, 0, .5, .3, .7, '#c8d8ff', 'cloth'); const c = ok ? '#ffb0e0' : '#5a3a7a'; for (const [x, y, s] of [[-.4, 1.25, .34], [.3, 1.6, .46], [.55, .95, .24]]) { g(x, y, 0, s, s * .6, s * .6, c); g(x, y, 0, s * .6, s, s * .6, c); if (ok) g(x + s * .2, y + s * .2, s * .4, s * .16, s * .16, .04, '#ffffff'); else { for (const q of [-1, 1]) g(x + q * s * .2, y + .03, s * .34, s * .16, s * .08, .04, '#c8ff4a'); g(x, y - s * .2, s * .34, s * .4, s * .06, .04, '#c8ff4a'); } } },
  choco: (v, g, ok) => { v(-.35, 1.0, -.2, .3, 2, .3, '#c8ccd8', 'metal'); v(0, 2.05, -.2, 1, .3, .3, '#c8ccd8', 'metal'); v(.4, 1.85, -.2, .3, .3, .3, '#c8ccd8', 'metal'); v(-.35, 2.32, -.2, .14, .3, .14, '#a8a4b8', 'metal'); v(-.35, 2.5, -.2, .7, .1, .14, '#e84a3a', 'metal', 0, ok ? 1.57 : 0); v(.4, .18, -.2, 1, .36, .9, '#8a5a3a', 'wood'); v(.4, .38, -.2, .86, .06, .76, '#6a3018'); if (ok) for (const [x, z] of [[.2, 0], [.55, -.35], [.62, .05]]) v(x, .48, z, .2, .16, .2, '#ffffff', 'cloth'); else { v(.4, 1.05, -.2, .24, 1.35, .24, '#8a4a2a'); v(.4, .42, .3, 1.3, .08, .5, '#7a3a1a'); v(-.3, .05, .5, .8, .05, .7, '#6a3018'); } },
  toybox: (v, g, ok) => { v(.75, .3, -.3, .9, .6, .7, '#d84a4a', 'wood'); v(.75, .66, -.62, .94, .1, .66, '#e86a5a', 'wood', -.9); const toy = (x, c, fur) => { const lay = ok ? 0 : 1.35; const y = ok ? .42 : .18; v(x, y, .1, .36, ok ? .5 : .28, ok ? .28 : .5, c, fur); v(x + (ok ? 0 : .05), ok ? .84 : .24, ok ? .1 : .5, .34, .32, .3, c, fur, lay * .3); for (const s of [-1, 1]) v(x + s * .14, ok ? 1.06 : .42, ok ? .1 : .52, .12, .12, .1, c, fur); if (ok) for (const s of [-1, 1]) { v(x + s * .28, .62, .1, .1, .34, .12, c, fur, 0, 0, s * 1.1); g(x + s * .08, .88, .26, .06, .06, .02, '#ffffff'); } }; toy(-.55, '#c89a60', 'fur'); toy(.05, '#5aa8ff', 'cloth'); if (!ok) for (const x of [-.6, 0, .5]) v(x, .02, .45, .5, .03, .4, '#9a929a', 'sand'); },
  shrine: (v, g, ok) => { v(0, 1.3, -.2, .12, 2.6, .12, '#8a2a2a', 'wood'); v(.4, 2.55, -.2, .9, .1, .1, '#8a2a2a', 'wood'); v(.8, 2.35, -.2, .03, .3, .03, '#e8d8c0'); v(.8, 2.12, -.2, .34, .1, .34, '#3a2a2a'); if (ok) { g(.8, 1.72, -.2, .76, .48, .48, '#fff2c8'); g(.8, 1.72, -.2, .48, .76, .48, '#fff2c8'); g(.68, 1.84, .07, .16, .14, .02, '#e8d090'); g(.92, 1.6, .07, .1, .1, .02, '#e8d090'); } else { g(.8, 1.9, -.2, .2, .26, .2, '#5a4a40'); v(.8, 1.62, -.2, .3, .06, .3, '#3a2a2a'); } },
  rave: (v, g, ok) => { v(0, .8, 0, 1.1, 1.6, .6, '#2a1c3a', 'wood'); for (const [y, s] of [[1.12, .46], [.46, .62]]) { v(0, y, .32, s, s, .06, '#14101c', 'metal', 0, 0, .785); if (ok) g(0, y, .37, s * .55, s * .55, .04, y > 1 ? '#5affd8' : '#ff5ad8', 'plain', 0, 0, .785); else v(0, y, .37, s * .4, s * .4, .04, '#4a4658', 'metal', 0, 0, .785); } if (ok) for (const x of [-.8, .8]) for (let i = 0; i < 4; i++) g(x, .2 + i * .28, .1, .2, .16, .1, ['#5affd8', '#ffd23d', '#ff8a5a', '#ff5ad8'][i]); else { v(.1, 1.72, 0, .5, .08, .1, '#8a86a0', 'plain', 0, 0, .5); v(-.12, 1.72, 0, .5, .08, .1, '#8a86a0', 'plain', 0, 0, -.5); } },
  hive: (v, g, ok) => { for (let i = 0; i < 6; i++) { const a = i * 1.047; v(Math.cos(a) * .72, .85 + Math.sin(a) * .72, -.25, .66, .16, .3, '#e8a820', 'sand', 0, 0, a + 1.57); } v(0, .18, 0, .9, .3, .6, '#a86a20', 'wood'); v(0, .52, 0, .5, .4, .42, '#ffd23d', 'fur'); v(0, .52, 0, .54, .12, .46, '#2a2018', 'fur'); v(0, .9, .06, .4, .34, .36, '#ffe08a'); for (const s of [-1, 1]) { g(s * .09, .92, .25, .07, ok ? .02 : .09, .02, '#2a1a10'); v(s * .34, .72, -.1, .3, .22, .04, '#e8f8ff', 'plain', 0, 0, s * .5); } if (ok) { v(0, .44, .08, .74, .34, .56, '#ff8ab8', 'cloth'); g(0, 1.55, -.25, .3, .3, .06, '#fff2a8', 'plain', 0, 0, .785); } else for (const x of [-.24, .3]) v(x, 1.14, .12, .06, .2, .06, '#e8f8ff', 'snow'); },
  carnival: (v, g, ok) => { v(0, .7, -.25, .2, 1.4, .2, '#8a2a4a', 'metal'); for (const s of [-1, 1]) v(s * .4, .3, -.25, .14, .8, .14, '#8a2a4a', 'metal', 0, 0, s * .5); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; v(Math.cos(a) * .45, 1.6 + Math.sin(a) * .45, -.2, .9, .07, .07, '#e8e0f0', 'metal', 0, 0, a); g(Math.cos(a) * .92, 1.6 + Math.sin(a) * .92, -.2, .2, .2, .12, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff6a'][i % 4]); } v(.85, .5, .35, .34, 1, .34, '#4a4658', 'metal'); v(.85, ok ? .88 : 1.15, .55, .1, .5, .1, ok ? '#8aff6a' : '#ff4a4a', 'metal', ok ? 1.1 : -.5); if (!ok) g(.85, 1.06, .53, .14, .14, .14, '#ffd23d'); },
  leviathan: (v, g, ok) => { v(-.3, .45, 0, .7, .9, .7, '#8a5a2a', 'wood'); v(-.3, .45, 0, .78, .1, .78, '#a8a4b8', 'metal'); v(.45, .12, .25, .72, .12, .72, '#a8b0c8', 'metal', 0, .5); v(.45, .24, .25, .2, .14, .2, '#6a7088', 'metal'); v(.6, .5, -.3, .08, 1.1, .08, '#8a5a2b', 'wood', 0, 0, -.7); if (ok) { for (const [x, y] of [[-.9, 1.3], [.2, 1.7], [1, 1.1]]) g(x, y, .2, .22, .22, .12, '#c8f0ff'); g(-.3, 1.05, 0, .3, .3, .3, '#ffe27a', 'plain', 0, .785); } else { v(-.3, .96, 0, .5, .1, .5, '#8ac83a'); g(.2, .08, .5, 1.3, .03, .8, '#b8ff4a'); } },
  cathedral: (v, g, ok) => { const y = ok ? 1.3 : .5, r = ok ? 0 : 1.25; if (ok) { for (const s of [-1, 1]) v(s * .85, 1.1, -.2, .2, 2.2, .2, '#2a5a6a', 'stone'); v(0, 2.2, -.2, 1.9, .2, .2, '#2a5a6a', 'stone'); v(0, 1.98, -.2, .1, .3, .1, '#8a86a0', 'metal'); } v(0, y + .34, 0, .56, .26, .56, '#e8c050', 'metal', 0, 0, r); v(0, y + (ok ? .06 : .3), 0, .78, .34, .78, '#e8c050', 'metal', 0, 0, r); v(ok ? 0 : -.34, ok ? y - .2 : y + .2, 0, ok ? 1.04 : .22, ok ? .18 : 1.04, 1.04, '#c8a040', 'metal', 0, 0, ok ? 0 : -.32); if (!ok) { v(.5, .1, .3, 1.2, .2, .6, '#2a6a5a', 'leaf'); for (const [x, yy] of [[.3, 1.3], [.5, 1.7], [.2, 2.1]]) g(x, yy, 0, .1, .1, .1, '#c8f0ff'); } },
  clock: (v, g, ok) => { for (const r of [0, .524, 1.047]) v(0, 1.35, -.1, 1.42, 1.42, .24 - r * .01, '#c8a060', 'metal', 0, 0, r); for (const r of [0, .524, 1.047]) g(0, 1.35, .04 + r * .004, 1.08, 1.08, .02, '#fff6e0', 'plain', 0, 0, r); for (let i = 0; i < 12; i++) { if (!ok && (i === 1 || i === 2)) continue; const a = i / 12 * TAU; v(Math.sin(a) * .54, 1.35 + Math.cos(a) * .54, .08, .07, .2, .04, '#8a3a2a', 'plain', 0, 0, -a); } const hand = (a, len, wide) => v(Math.sin(a) * len / 2, 1.35 + Math.cos(a) * len / 2, .1, wide, len, .03, '#2a1a10', 'plain', 0, 0, -a); hand(ok ? 0 : -1.9, .5, .09); hand(ok ? 2.1 : 2.9, .34, .13); g(0, 1.35, .13, .12, .12, .02, '#e84a3a'); v(0, .3, -.1, .3, .6, .2, '#8a6a3a', 'wood'); if (!ok) { g(.62, .2, .5, .5, .08, .08, '#ff7a3a', 'plain', 0, .4); g(.82, .2, .41, .14, .16, .14, '#ff7a3a', 'plain', 0, .4); } },
  chess: (v, g, ok) => { const c = '#f4f0e8'; v(0, .14, 0, .8, .24, .8, c, 'stone'); v(0, .5, 0, .46, .5, .46, c, 'stone'); v(0, .8, 0, .66, .12, .66, c, 'stone'); v(0, 1.08, 0, .48, .44, .48, c, 'stone', 0, .785); for (const s of [-1, 1]) g(s * .11, ok ? 1.12 : 1.06, .35, .09, ok ? .04 : .11, .03, '#2a1a20'); if (ok) { g(0, 1.45, 0, .42, .1, .42, '#ffd23d'); for (const x of [-.16, 0, .16]) g(x, 1.56, 0, .08, .16, .08, '#ffd23d'); } else { for (let i = 0; i < 3; i++) v(0, .36 + i * .26, 0, .74, .09, .74, '#8a5a2a', 'cloth', 0, i * .5); g(.34, 1.2, .2, .08, .2, .06, '#8ac8ff'); } },
  library: (v, g, ok) => { v(0, 1.0, -.25, 1.6, 2, .2, '#6a4228', 'wood'); for (const y of [.1, .72, 1.34, 1.96]) v(0, y, 0, 1.7, .12, .56, '#8a5a3a', 'wood'); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { if (!ok && r === 1 && i > 0 && i < 5) continue; v(-.62 + i * .25, .42 + r * .62, .02, .18, .44 + (i * r % 3) * .03, .36, ['#c84a4a', '#4a7ac8', '#5a9a5a', '#c89a3a'][(i + r) % 4], 'cloth'); } if (ok) { g(0, 1.04, .3, .5, .56, .08, '#ffe8a0'); v(0, 1.04, .36, .06, .36, .03, '#8a5a3a'); v(0, 1.2, .36, .18, .14, .03, '#8a5a3a'); } else v(.1, .2, .5, .3, .08, .4, '#c84a4a', 'cloth', 0, .5); },
  lighthouse: (v, g, ok) => { for (let i = 0; i < 4; i++) v(0, .25 + i * .42, 0, .8 - i * .12, .42, .8 - i * .12, i % 2 ? '#e84a4a' : '#f4f4f4', 'brick'); v(0, 1.9, 0, .7, .1, .7, '#3a2a3a', 'metal'); for (const s of [-1, 1]) for (const t of [-1, 1]) v(s * .24, 2.12, t * .24, .07, .36, .07, '#3a2a3a'); v(0, 2.36, 0, .66, .12, .66, '#e84a4a', 'roof'); if (ok) { g(0, 2.12, 0, .36, .32, .36, '#fff2a8'); for (let i = 1; i < 6; i++) g(.2 + i * .22, 2.2 + i * .14, -.1, .14, .1, .1, '#fff2a8', 'plain', 0, 0, .57); } else v(0, 2.12, 0, .3, .28, .3, '#2a2a3a'); },
  moon: (v, g, ok) => { const c = '#e8e4d0'; v(0, .7, 0, 1.3, .9, .7, c, 'stone'); v(0, .7, 0, .9, 1.3, .7, c, 'stone'); v(-.25, .9, .36, .22, .2, .04, '#b8b4a0'); v(.2, .5, .36, .3, .26, .04, '#b8b4a0'); if (!ok) { v(.5, 1.12, .02, .42, .42, .74, '#1a1030', 'plain', 0, 0, .5); v(.62, .86, .02, .3, .3, .74, '#1a1030'); } const crook = (x, y) => { v(x, y, .5, .3, .26, .26, '#8a7ab8', 'fur'); for (const s of [-1, 1]) { g(x + s * .08, y + .04, .64, .07, .07, .02, '#ffffff'); v(x + s * .13, y + .18, .5, .08, .12, .06, '#8a7ab8'); } }; if (ok) { crook(-.62, .14); crook(.62, .14); v(0, .14, .62, .34, .2, .24, '#e8c890', 'sand'); } else { crook(.42, 1.42); crook(-.66, .14); for (const [x, y] of [[.85, .55], [.95, .2]]) v(x, y, .3, .1, .1, .1, c); } },
  blades: (v, g, ok) => { v(0, 1.0, 0, .26, 1.8, .08, '#b8c0d8', 'metal'); g(0, 1.0, .05, .05, 1.5, .02, '#8ac8ff'); v(0, 1.94, 0, .9, .16, .2, '#c8a85a', 'metal'); v(0, 2.2, 0, .16, .4, .16, '#6a2a2a', 'cloth'); v(0, .08, 0, .9, .16, .6, '#6a6478', 'stone'); v(.3, 1.98, .02, .5, .3, .44, '#a8b0c8', 'metal', 0, 0, -.35); if (ok) { v(-.4, .34, .35, .6, .34, .4, '#d89a50', 'sand'); for (const x of [-.55, -.38, -.22]) v(x, .52, .35, .06, .04, .36, '#b87a30'); v(0, 1.3, .1, .4, .48, .03, '#fff6e0'); for (const y of [1.42, 1.3, 1.18]) v(0, y, .125, .26, .03, .01, '#5a4a3a'); } },
  titanwalk: (v, g, ok) => { v(-.4, .55, 0, .08, 1.3, .08, '#8a5a2b', 'wood', 0, 0, .35); v(0, 1.2, 0, 1.2, .08, .08, '#8a5a2b', 'wood', 0, 0, .25); v(.55, ok ? 1.1 : .9, 0, .03, .5, .03, '#e8d8c0'); for (const [dx, dy, s] of [[0, 0, .6], [-.2, .14, .4], [.22, -.1, .42]]) v(.55 + dx, (ok ? .72 : .5) + dy, .02 * s, s, s * .66, s * .7, '#8ae05a', 'leaf', 0, s); v(-.9, .25, -.2, .8, .5, .7, '#8a8a9a', 'stone'); v(-.9, .58, -.2, .6, .24, .5, '#6ac84a', 'leaf'); if (ok) g(.1, 1.7, 0, .24, .24, .08, '#ff7ab0', 'plain', 0, 0, .785); },
  charge: (v, g, ok) => { for (const [x, c] of [[-.95, '#c83a3a'], [.95, '#3a6ac8']]) { v(x, 1.0, -.2, .1, 2, .1, '#8a5a2b', 'wood'); v(x - Math.sign(x) * .3, 1.7, -.2, .56, .4, .05, c, 'cloth'); if (!ok) v(x, .5, -.2, .5, 1, .4, '#c8ecff', 'snow'); } for (let i = 0; i < 3; i++) v(0, .1, .1, .9, .16, .18, '#6a4228', 'bark', 0, i * 1.05); if (ok) { flame(g, 0, .42, .1, 2); flame(g, -.2, .3, .24); flame(g, .2, .3, 0); v(0, .28, .85, 1.5, .14, .3, '#a8743c', 'wood'); } else v(0, .28, .1, .6, .34, .5, '#e8f8ff', 'snow'); },
  hoard: (v, g, ok) => { for (let i = 0; i < 22; i++) { const a = i * 2.4, r = .1 + (i % 5) * .13; v(Math.cos(a) * r, .05 + (4 - i % 5) * .09, Math.sin(a) * r * .7, .24, .07, .24, i % 3 ? '#ffc830' : '#e8a818', 'metal', 0, a); } if (ok) { chairAt(v, -.95, 0, 0, .8, .4); for (let i = 0; i < 5; i++) v(.75, .05 + i * .08, .3, .26, .06, .26, '#ffc830', 'metal', 0, i * .4); } else for (const [x, y] of [[-.3, .9], [.2, 1.25], [.45, .75]]) g(x, y, 0, .2, .2, .04, '#ffe27a', 'plain', 0, x * 3); },
  hourglass: (v, g, ok) => { for (const y of [.1, 2.1]) v(0, y, 0, 1.1, .16, 1.1, '#c8a060', 'wood'); for (const s of [-1, 1]) v(s * .46, 1.1, 0, .08, 1.9, .08, '#c8a060', 'wood'); for (const [y, w] of [[.38, .76], [.72, .5], [1.1, .16], [1.48, .5], [1.82, .76]]) v(0, y, -.14, w, .34, .1, '#cfe8ff', 'metal'); v(0, .34, 0, .6, .24, .5, '#e8c070', 'sand'); if (ok) { v(0, 1.62, 0, .46, .3, .4, '#e8c070', 'sand'); g(0, 1.1, 0, .07, .7, .07, '#ffd86a'); v(0, 2.3, 0, .3, .26, .3, '#8a5a3a', 'bark'); } else { v(0, 1.4, 0, .18, .14, .18, '#e8c070', 'sand'); for (let i = 0; i < 5; i++) v(.3 + Math.sin(i * 1.2) * .12, 2.2 + i * .14 - i * i * .03, .1 + i * .1, .3 - i * .03, .26, .26, '#c87a8a', 'scale'); for (const s of [-1, 1]) g(.4 + s * .08, 2.3, .6, .06, .08, .03, '#ffffff'); } },
  eyes: (v, g, ok) => { v(0, 1.0, -.2, 1.3, 1.0, .9, '#5a4a3a', 'wood'); for (let i = 0; i < 3; i++) v(0, 1.62 + i * .22, -.2, 1.5 - i * .46, .24, 1.1, '#3a2a40', 'roof'); for (const s of [-1, 1]) { v(s * .35, .3, -.2, .14, .6, .14, '#c89a40', 'scale', 0, 0, ok ? s * 1.1 : 0); v(s * (ok ? .62 : .35), .04, -.05, .4, .09, .46, '#c89a40', 'scale'); g(s * .3, 1.1, .28, .34, ok ? .08 : .32, .03, '#ffe86a'); if (!ok) g(s * .28, 1.08, .3, .1, .14, .02, '#2a1a10'); } if (ok) g(0, .72, .28, .3, .24, .03, '#ffb060'); },
  boneyard: (v, g, ok) => { const bone = '#e8e0c8'; v(0, .42, 0, 1.3, .3, .8, '#4a2a5a', 'wood'); for (const s of [-1, 1]) for (const t of [-1, 1]) v(s * .5, .2, t * .42, .34, .34, .1, '#2a1a2a', 'metal', 0, 0, .785); if (ok) { v(0, .72, 0, .5, .3, .5, '#8a5ad0', 'cloth'); for (const x of [-.75, .75]) { v(x, .06, .5, .7, .12, .16, bone, 'bone', 0, .5 * Math.sign(x)); } g(0, 1.3, 0, .24, .24, .24, '#c8a8ff', 'plain', .785, .785); } else { for (let i = 0; i < 5; i++) v(-.4 + i * .2, .68 + i % 2 * .12, i % 3 * .12 - .1, .13, .13, .9, bone, 'bone', .2 * i, .4 - i * .2); v(.1, 1.08, 0, .5, .4, .45, bone, 'bone'); for (const s of [-1, 1]) v(.1 + s * .12, 1.12, .24, .12, .12, .03, '#1a1020'); } },
  jelly: (v, g, ok) => { const c = ok ? '#c8f8ff' : '#2a4a7a', d = ok ? '#ff9ae0' : '#3a3a6a'; g(0, 1.8, 0, .9, .34, .9, c); g(0, 1.5, 0, 1.2, .34, 1.2, c); g(0, 1.28, 0, 1.3, .12, 1.3, d); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; for (let k = 0; k < 3; k++) g(Math.cos(a) * .42 + Math.sin(k + i) * .08, 1.05 - k * .26, Math.sin(a) * .42, .08, .24, .08, d); } if (ok) for (const [x, y] of [[-1, .8], [1, 1.1], [.7, .4]]) { g(x, y, .2, .26, .16, .26, '#ffb0e8'); g(x, y - .16, .2, .05, .14, .05, '#ffb0e8'); } for (const s of [-1, 1]) g(s * .18, 1.54, .62, .12, ok ? .14 : .03, .02, '#1a2040'); },
  railway: (v, g, ok) => { for (let i = -3; i <= 3; i++) if (i < 2) v(i * .34, .06, 0, .2, .1, .9, '#6a4228', 'wood'); for (const z of [-.28, .28]) v(-.3, .15, z, 1.9, .08, .08, '#a8a4b8', 'metal'); if (!ok) for (const z of [-.28, .28]) v(.82, .04, z, .5, .08, .08, '#a8a4b8', 'metal', 0, 0, -.5); const x = ok ? -.2 : .45; v(x, .6, 0, .9, .56, .6, '#3a6a5a', 'metal', 0, 0, ok ? 0 : -.14); v(x - .28, 1.05, 0, .4, .4, .56, '#b8422a', 'wood', 0, 0, ok ? 0 : -.14); v(x + .26, 1.02, 0, .2, .34, .2, '#2a2a3a', 'metal'); for (const s of [-.3, .3]) v(x + s, .34, .32, .28, .28, .06, '#2a1a1a', 'metal', 0, 0, .785); g(x + .47, .66, 0, .04, .2, .2, '#fff2a8'); if (ok) for (const y of [1.45, 1.7]) g(x + .26, y, 0, .2, .14, .2, '#f4f4f4'); else for (const y of [.3, .2]) g(x + .5, y, .4, .2, .06, .06, '#ffd23d'); },
  kites: (v, g, ok) => { v(-.6, .6, 0, .1, 1.2, .1, '#8a5a2b', 'wood'); const x = ok ? .5 : .1, y = ok ? 2.4 : .3, r = ok ? .785 : 1.3; v(x, y, 0, .74, .74, .05, '#ff5a5a', 'cloth', 0, 0, r); v(x, y, .03, .07, 1, .03, '#ffd23d', 'plain', 0, 0, r + .785); v(x, y, .03, 1, .07, .03, '#ffd23d', 'plain', 0, 0, r + .785); for (let i = 1; i < 5; i++) v(x - (ok ? i * .12 : -i * .22), y - (ok ? .5 + i * .24 : .2), .05, .18, .1, .03, i % 2 ? '#ffd23d' : '#5ad8ff', 'cloth', 0, 0, i); for (let i = 0; i < 6; i++) v(-.6 + (x + .6) * i / 6, 1.2 + (y - 1.2) * i / 6 - (ok ? 0 : Math.sin(i / 6 * 3.14) * .5), 0, .03, .03, .03, '#f4ecd8'); },
  anvil: (v, g, ok) => { v(0, .3, 0, .7, .5, .6, '#3a3a4a', 'metal'); v(0, .66, 0, 1.3, .22, .66, '#5a5a6a', 'metal'); if (ok) { v(0, 1.25, -.1, .2, .2, .2, '#c8a060', 'wood'); v(.55, 1.6, -.1, 1.6, .2, .2, '#c8a060', 'wood', 0, 0, .5); v(-.5, 1.0, -.1, 1, .56, .9, '#ffc850', 'metal'); g(-.5, 1.3, -.1, .8, .05, .7, '#8aff5a'); g(.6, 2.3, 0, .2, .2, .08, '#ffd23d', 'plain', 0, 0, .785); } else { v(.14, .84, 0, .5, .07, .07, '#c8a060', 'wood', 0, .4); v(-.18, .86, .13, .2, .12, .2, '#c8a060', 'wood'); v(.9, .08, .4, .7, .16, .4, '#4a3a3a', 'sand'); } },
  origami: (v, g, ok) => { const a = '#f4f8ff', b = '#c8d8f8'; if (ok) { v(0, .9, 0, .7, .36, .36, a); v(.5, 1.2, 0, .14, .8, .14, a, 'plain', 0, 0, -.6); v(.78, 1.54, 0, .34, .14, .14, b, 'plain', 0, 0, .3); v(-.55, 1.15, 0, .14, .8, .14, a, 'plain', 0, 0, .7); for (const s of [-1, 1]) v(0, 1.22, s * .5, .6, .06, .9, b, 'plain', s * -.55); v(0, .35, 0, .06, .6, .06, '#8a86a0'); g(0, 1.9, 0, .18, .18, .06, '#ff7ab0', 'plain', 0, 0, .785); } else { for (const s of [-1, 1]) v(s * .5, .65, 0, 1.3, .07, .9, s < 0 ? a : b, 'plain', 0, 0, -s * 1.15); v(0, .08, 0, .9, .1, .9, b); v(.1, .24, .1, .26, .22, .26, a, 'plain', .5, .7, .3); } },
  mirror: (v, g, ok) => { v(0, 1.2, -.15, 1.2, 1.9, .14, '#c8a85a', 'metal'); g(0, 1.2, -.05, .96, 1.66, .03, '#a8e0f8'); v(0, .12, -.15, 1.4, .24, .5, '#8a7a50', 'metal'); v(-.2, 1.7, .01, .07, .5, .01, '#ffffff', 'plain', 0, 0, -.6); if (ok) { chairAt(v, -.72, 0, .55, .62, .6); chairAt(v, .72, 0, .55, .62, -.6); g(0, 1.25, .02, .3, .3, .02, '#ff8ab8', 'plain', 0, 0, .785); } else { v(0, .9, .01, .4, .8, .02, '#1a1030'); v(0, 1.48, .01, .46, .4, .02, '#1a1030'); for (const s of [-1, 1]) { v(s * .32, 1.52, .01, .2, .1, .02, '#1a1030'); g(s * .11, 1.5, .03, .09, .05, .01, '#ff5a5a'); } } },
  wedding: (v, g, ok) => { v(0, .62, 0, 1.6, .12, .9, '#f4ecd8', 'cloth'); for (const s of [-1, 1]) v(s * .65, .28, 0, .14, .56, .7, '#8a6a4a', 'wood'); if (ok) { [[.8, .3], [.56, .28], [.34, .26]].reduce((y, [w, h]) => { v(0, y + h / 2, 0, w, h, w, '#fff6f8', 'snow'); v(0, y + h, 0, w + .05, .05, w + .05, '#ff8ac8'); return y + h; }, .68); g(0, 1.66, 0, .2, .2, .1, '#ff5a8a', 'plain', 0, 0, .785); } else { v(0, .72, .1, .6, .05, .6, '#e8e8f8', 'metal'); v(.45, .74, .1, .06, .04, .5, '#c8ccd8', 'metal'); v(-.45, .74, .1, .06, .04, .5, '#c8ccd8', 'metal'); } chairAt(v, 0, 0, -.75, .9); },
  pinball: (v, g, ok) => { v(0, 1.5, -.15, 2.2, .8, .16, '#2a1c3a', 'metal'); for (const s of [-1, 1]) v(s * .8, .6, -.15, .14, 1.2, .14, '#4a3a5a', 'metal'); const c = ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff6a', '#d890ff', '#ff8a3a']; for (let i = 0; i < 6; i++) { const x = -.85 + i * .34; const on = ok; (on ? g : v)(x, 1.5, -.03, .2, .42, .05, on ? c[i] : '#4a4458'); (on ? g : v)(x, 1.5, 0, .09, .14, .03, on ? '#ffffff' : '#2a2438'); (on ? g : v)(x, 2.02, -.1, .12, .12, .12, on ? c[(i + 2) % 6] : '#3a3448'); } },
  mammoth: (v, g, ok) => { v(0, .75, 0, 2.2, .14, .8, '#8a5a3a', 'wood'); v(0, .84, 0, 2.0, .05, .3, '#d84a5a', 'cloth'); for (const x of [-.95, .95]) for (const z of [-.3, .3]) v(x, .34, z, .14, .68, .14, '#6a4228', 'wood'); v(.95, .9, 0, .3, .1, .5, '#5a3a2a', 'bark'); if (ok) { for (let i = 0; i < 6; i++) v(1.2 + i * .18, .8 - i * .08, .3, .2, .06, .06, '#e8d8a0', 'cloth', 0, 0, -.4); for (const x of [-.6, 0, .6]) { v(x, .98, 0, .24, .14, .24, '#e89a5a'); g(x, 1.07, 0, .16, .03, .16, '#8aff5a'); } } else for (const [x, s] of [[-.6, .7], [.5, .5]]) v(x, 1.0, 0, s, .4, .6, '#c8ecff', 'snow'); },
  stairs: (v, g, ok) => { v(0, .1, .2, 1.9, .2, 1, '#9a8a90', 'stone'); v(0, .3, -.1, 1.4, .2, .6, '#8a7a80', 'stone'); v(0, 1.35, -.45, 1.1, 1.9, .14, '#5a3420', 'wood'); for (const s of [-1, 1]) v(s * .66, 1.4, -.45, .18, 2.1, .2, '#c8a060', 'metal'); v(0, 2.45, -.45, 1.5, .18, .2, '#c8a060', 'metal'); if (ok) g(.02, 1.35, -.36, .5, 1.8, .03, '#ffd88a'); else g(0, .42, -.36, .9, .04, .03, '#ffcf6a'); v(.45, .32, .38, .4, .14, .4, '#e89a5a', 'sand'); if (ok) { g(.45, .41, .38, .3, .04, .3, '#8aff5a'); g(.45, .62, .38, .08, .16, .08, '#eaffd8'); } v(-.5, .42, .3, .12, .06, .3, '#c8ccd8', 'metal', 0, .5); },
  seed: (v, g, ok) => { v(0, .24, 0, .8, .48, .8, '#c86a3a', 'sand'); v(0, .52, 0, .94, .12, .94, '#d8784a', 'sand'); v(0, .6, 0, .7, .05, .7, '#4a3020', 'sand'); if (ok) { v(0, 1.3, 0, .16, 1.4, .16, '#8a5a2b', 'bark'); for (const [x, y, s] of [[0, 2.15, .9], [-.45, 1.85, .6], [.45, 1.9, .6]]) v(x, y, 0, s, s * .7, s * .8, '#6ac84a', 'leaf', 0, x); for (const [x, y] of [[-.55, 1.65], [.4, 1.62], [.1, 1.9]]) g(x, y, .42, .18, .2, .16, '#ff5a7a'); } else { v(0, .74, 0, .34, .26, .34, '#8a6a3a', 'bone'); for (const s of [-1, 1]) g(s * .08, .76, .18, .06, .08, .02, '#fff6c8'); for (let i = 0; i < 4; i++) v(Math.sin(i * 1.57) * .42, .72, Math.cos(i * 1.57) * .42, .22, .08, .22, '#4a7a3a', 'leaf', 0, i); } },
  volcano: (v, g, ok) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; v(Math.cos(a) * .85, .14, Math.sin(a) * .65, .42, .28, .42, '#4a3a4a', 'stone', 0, a); } for (let i = 0; i < 3; i++) v(0, .12, 0, 1.2, .16, .2, '#3a2018', 'bark', 0, i * 1.05); if (ok) { flame(g, 0, .7, 0, 4); flame(g, -.4, .42, .2, 2.4); flame(g, .4, .42, -.1, 2.4); flame(g, .1, .36, .4, 1.6); } else { g(0, .24, 0, .6, .07, .5, '#8a2a1a'); chairAt(v, -.1, .2, 0, .8, .3); chairAt(v, .2, 1.02, -.1, .6, -.5); chairAt(v, -.1, 1.55, 0, .45, 1.2); } }
};
Object.assign(THING, ROAD.THING);
const QUAKE = ['sleeper', 'leviathan', 'lighthouse', 'titanwalk', 'origami', 'volcano', 'charge'];
// the sparks each thing gives off: [colours, trouble rate, mended rate, height]
const AIR = {
  birthday: [['#ffd23d', '#ff8ab8', '#5ad8ff'], 0, 14, 1.9], kitchen: [['#e8f8ff', '#ff8a2a'], 4, 16, 1.4], sleeper: [['#c8ff4a', '#ffb0e0'], 5, 6, 1.4], choco: [['#8a4a2a', '#c07a40'], 14, 3, .5],
  rave: [['#5affd8', '#ff5ad8', '#ffd23d'], 0, 18, 1.8], carnival: [['#ffd23d', '#ffffff'], 16, 3, 1.6], leviathan: [['#b8ff4a', '#c8f0ff'], 6, 14, .8], cathedral: [['#c8f0ff', '#ffd23d'], 4, 12, 1.6],
  lighthouse: [['#fff2a8', '#ffffff'], 0, 10, 2.1], volcano: [['#ff8a2a', '#ffd23d', '#ff4a2a'], 3, 30, .8], charge: [['#e8f8ff', '#ff8a2a'], 6, 14, .6], jelly: [['#8ad8ff', '#ff9ae0'], 1, 14, 1.4],
  eyes: [['#ffe86a'], 2, 4, 1.4], clock: [['#ffd27a', '#ff7a3a'], 8, 4, 1.3], railway: [['#ffd23d', '#f4f4f4'], 14, 6, .4], hoard: [['#ffe27a', '#ffffff'], 8, 4, .8]
};
Object.assign(AIR, ROAD.AIR);

/* ================= bosses, for the moment before the fight ================= */
// a stand-in shown only while the scene talks (the real one arrives with its own entrance)
const BOSS_FORM = {
  slimeking: { h: 4.2, c: ['#a0622a', '#ffd23d', '#8aff5a'], build: (v, g) => { v(0, 1.0, 0, 4.2, 2, 3.4, '#a0622a', 'sand'); v(0, 2.3, 0, 3.2, 1.2, 2.6, '#b8742e', 'sand'); v(0, 3.1, 0, 2, .7, 1.7, '#c8843a', 'sand'); for (const x of [-1.8, 1.6]) v(x, .3, 1.2, 1.2, .6, 1.2, '#8a5220', 'sand'); for (const s of [-1, 1]) { g(s * .66, 2.5, 1.34, .7, .56, .05, '#fff6c8'); g(s * .58, 2.44, 1.4, .26, .32, .05, '#2a1000'); v(s * .66, 2.92, 1.34, .9, .18, .2, '#6a3a10', 'sand', 0, 0, s * .28); } v(0, 1.5, 1.72, 1.6, .5, .08, '#3a1800'); for (const x of [-.5, .1, .55]) v(x, 1.7, 1.78, .24, .22, .06, '#ffe8b0'); v(.6, 4.2, 0, .24, 1.9, .24, '#c08a4c', 'wood', 0, 0, -.5); v(1.1, 5.1, 0, 1.1, .5, 1, '#c08a4c', 'wood'); g(1.1, 5.38, 0, .9, .06, .8, '#8aff5a'); for (const [x, y] of [[-1.5, 2.5], [1.7, 1.9], [-.6, 3.6]]) g(x, y, 1, .34, .34, .34, '#8aff5a'); } },
  wyrm: { h: 5.4, c: ['#c8f0ff', '#ffffff', '#6ab8ff'], build: (v, g) => { for (let i = 0; i < 9; i++) { const a = i * .75, y = .5 + i * .5, r = 1.7 - i * .15, s = 1.5 - i * .06; v(Math.sin(a) * r, y, Math.cos(a) * r - .6, s, s * .7, s, '#8ac8e8', 'scale', 0, a); v(Math.sin(a) * r, y + s * .4, Math.cos(a) * r - .6, .3, .5, .3, '#e8f8ff', 'snow', 0, a); } v(0, 5.0, .6, 1.8, 1.2, 1.9, '#9ad8f8', 'scale'); v(0, 4.3, 1.2, 1.4, .35, 1.4, '#5a98c8', 'scale', .35); for (const s of [-1, 1]) { v(s * .75, 5.9, .1, .3, 1.1, .3, '#f4ffff', 'bone', -.5, 0, -s * .35); g(s * .5, 5.2, 1.58, .42, .26, .05, '#e8ffff'); g(s * .46, 5.18, 1.62, .14, .2, .05, '#1a3a6a'); } for (const x of [-.5, -.2, .2, .5]) v(x, 4.5, 1.56, .14, .3, .1, '#ffffff', 'bone'); } },
  colossus: { h: 6, c: ['#f4f0ff', '#cfd6ff', '#ff5a8a'], build: (v, g) => { for (const s of [-1, 1]) v(s * .5, 1.2, 0, .55, 2.4, .6, '#14101c', 'cloth'); v(0, 3.3, 0, 1.9, 2, 1.1, '#2a2438', 'cloth'); v(0, 2.8, .58, 1.3, 2.4, .08, '#08060c', 'cloth'); g(0, 4.1, .6, .7, .34, .04, '#f4f0ff'); g(0, 4.1, .64, .14, .18, .04, '#1a1020'); v(0, 5.0, 0, 1.1, 1.2, 1, '#c8c0d8'); v(0, 5.72, 0, 1.2, .3, 1.1, '#14101c'); for (const s of [-1, 1]) { g(s * .26, 5.1, .52, .24, .07, .03, '#2a1a3a'); v(s * 1.3, 3.3, .2, .34, 2, .34, '#2a2438', 'cloth', -.35, 0, s * .18); v(s * 1.5, 2.2, .6, .4, .4, .4, '#f4f0ff'); } v(1.7, 2.45, .75, 1.5, .12, 1.1, '#c8ccd8', 'metal'); for (let i = 0; i < 4; i++) chairAt(v, 1.7, 2.5 + i * .72, .75, .62, i * .7); } },
  titan: { h: 6, c: ['#ff8a2a', '#ffd23d', '#ff4a2a'], build: (v, g) => { for (const s of [-1, 1]) { v(s * .75, .9, 0, .9, 1.8, 1, '#2a1a1a', 'crack'); v(s * 1.9, 2.7, .1, .8, 2.2, .9, '#3a2222', 'crack', 0, 0, s * .2); v(s * 2.2, 1.5, .3, 1.1, .9, 1.1, '#2a1a1a', 'crack'); g(s * 2.2, 1.5, .87, .6, .14, .04, '#ff8a2a'); v(s * 1.2, 5.6, 0, .5, 1.1, .5, '#1a1010', 'crack', 0, 0, -s * .5); } v(0, 3.0, 0, 2.8, 2.4, 1.7, '#3a2222', 'crack'); for (const [x, y, w, a] of [[-.5, 3.4, .14, .5], [.4, 2.8, .12, -.7], [0, 2.3, .12, .2], [.7, 3.6, .1, .9]]) g(x, y, .87, w, 1.1, .04, '#ff7a1a', 'plain', 0, 0, a); v(0, 4.85, .15, 1.6, 1.3, 1.4, '#2a1a1a', 'crack'); for (const s of [-1, 1]) g(s * .38, 5.0, .87, .44, .2, .04, '#ffd23d', 'plain', 0, 0, s * .25); g(0, 4.5, .87, .9, .2, .04, '#ff5a1a'); for (const x of [-.45, 0, .45]) { g(x, 5.9, 0, .34, .7, .34, '#ff8a2a', 'plain', 0, .785); g(x, 6.4, 0, .18, .4, .18, '#ffd23d'); } } },
  voidking: { h: 4.8, c: ['#c890ff', '#4a2478', '#ff5ad8'], build: (v, g) => { v(0, 1.0, 0, 2.2, 2, 1.4, '#2a1448', 'cloth'); v(0, 2.4, 0, 1.6, 1, 1, '#3a1c60', 'cloth'); v(0, 3.0, -.4, 2.8, .45, .5, '#4a2478', 'cloth'); for (const s of [-1, 1]) { v(s * 1.5, 3.3, -.4, .35, .9, .35, '#4a2478', 'cloth', 0, 0, -s * .3); v(s * 1.25, 1.9, .3, .4, 1.4, .45, '#2a1448', 'cloth', -.4, 0, s * .25); v(s * 1.42, 1.15, .65, .34, .34, .34, '#8a78b0'); } v(0, 3.6, .05, 1.1, 1.05, 1, '#8a78b0'); v(0, 4.2, .05, 1.25, .22, 1.1, '#1a0c30', 'metal'); for (const x of [-.48, -.16, .16, .48]) g(x, 4.55 + (Math.abs(x) < .3 ? .14 : 0), .05, .16, .5 + (Math.abs(x) < .3 ? .26 : 0), .16, '#c890ff'); for (const s of [-1, 1]) g(s * .26, 3.68, .57, .3, .14, .04, '#ff5ad8'); v(0, 3.2, .56, .6, .07, .04, '#2a1030'); v(0, 2.85, .45, .38, .5, .2, '#d8d0e8', 'fur'); g(0, 2.3, .53, .3, .46, .04, '#c890ff'); for (let i = 0; i < 3; i++) chairAt(v, -2.3, i * .9, -.3, .8, i * .8); } },
  finale: { h: 9, c: ['#b8a0d8', '#fff2a8', '#8a70a8'], build: (v, g) => { for (const [y, w, h] of [[1.6, 9, 3.2], [4.2, 8, 2.4], [6.3, 6.6, 2], [7.9, 4.6, 1.4]]) v(0, y, 0, w, h, 3.4, '#2a1c4a', 'fur'); for (const s of [-1, 1]) { v(s * 3.4, 9.2, 0, 1.3, 2, 1, '#2a1c4a', 'fur', 0, 0, -s * .25); g(s * 1.9, 6.0, 1.74, 1.7, 1.7, .08, '#fff2a8'); g(s * 1.65, 5.75, 1.82, .8, 1.0, .08, '#1a0830'); g(s * 1.4, 6.2, 1.88, .28, .28, .06, '#ffffff'); v(s * 5.2, 1.0, 1.4, 1.8, 1.4, 1.6, '#4a3470', 'fur'); } g(0, 3.0, 1.75, 5.6, 1.3, .08, '#12041c'); for (let i = -4; i <= 4; i++) if (i !== 1) { g(i * .62, 3.44, 1.82, .44, .46, .06, '#fff0d8'); if (i % 2) g(i * .62, 2.56, 1.82, .4, .34, .06, '#fff0d8'); } } }
};
const BOSS_NAME = { slimeking: 'The Spilled Stew', wyrm: 'The Cold Wyrm', colossus: 'The Headwaiter', titan: 'The Fire Titan', voidking: 'Mordax', finale: 'Old Bottomless' };
// gate -> [speaker, line, speaker, line]
const BOSS_LINES = {
  slimeking: ['Gran', 'That is my STEW. Get my ladle out of it.', 'Nib', 'The soup I spilled grew ideas.'],
  wyrm: ['Nib', 'It is cold like an empty kitchen.', 'Gran', 'Then warm it up, sprouts.'],
  colossus: ['Waiter', 'This table is closed.', 'Nib', 'Mordax\'s headwaiter. He has OUR chairs.'],
  titan: ['Soot', 'He thinks the fire is his.', 'Gran', 'Ask him nicely. Then hard.'],
  voidking: ['Mordax', 'Someone always goes without. Shall it be you?', 'Nib', 'Budge up.'],
  finale: ['Gran', 'Nobody swings in anger. He is hungry, not wicked.', 'Gran', 'Feed him a beating.']
};

/* ================= the camp scenes (on the saga's own camp set) ================= */
const CS = (set, a, b, look, dur, who, line, act, sfx = '') => ({ set, cam: [a, b], look, dur, who, line, do: act, sfx });
const CAMP = {
  camp_plan: [
    CS('camp', [2.6, 3, 2], [5.2, 3.6, -1.5], [10, 5.4, -23], 5.4, 'Gran', 'See that bite in the hill? Something huge is HUNGRY.', 'dawnBite', 'bite'),
    CS('table', [-6, 4.6, 12.6], [-1.6, 3.2, 10.8], [0, 1.2, 4.6], 5, 'Gran', 'One kitchen can\'t fill him. So we ask the neighbours to supper.', 'askRound', 'chime'),
    CS('camp', [-2.5, 3.6, 6.5], [-6.5, 3, 4.5], [-11.6, 2.8, -2.6], 5, 'Gran', 'Every friend who says yes brings a chair. First: a birthday.', 'setOff:shadow', 'fanfare')
  ],
  a3_in_alt: [
    CS('camp', [-4, 3, 2], [-2, 2.6, 0], [-1, 1.2, -5], 5, 'Gran', 'All those chairs, and still he grows. Those are bite marks.', 'granPoints', 'sad'),
    CS('camp', [0, 5, 4], [0, 9, 12], [6, 6, -34], 4.6, '', '', 'bitesAll', 'bite'),
    CS('camp', [3, 2.6, .5], [2.4, 2.2, -.4], [.6, 1.1, -4.6], 4.4, 'Nib', 'Then we ask further. Even inside things.', 'ask', 'chime')
  ],
  ending: [
    CS('camp', [-14, 7, 18], [4, 9, 20], [4, 3, -14], 6, 'Nib', 'Look, Gran. The bites are growing back.', 'hillsBack', 'fanfare'),
    CS('table', [1.6, 2.8, 11.4], [.2, 2.3, 10], [.4, 1.1, 6.2], 4.8, 'Nib', 'He fell asleep in the chair. He still has my pot.', 'puddingSleeps'),
    CS('table', [5.4, 2.8, 9.8], [4.2, 2.5, 9], [2.6, 1.2, 6], 5, 'Mordax', 'I am not sulking. I am drying.', 'washingUp', 'clang'),
    CS('camp', [3.4, 2.3, -.8], [2.6, 2, -1.8], [1, 1.1, -4.4], 4.6, 'Brisket', 'He can have my seat. I shall stand. Heroically.', 'nibOffers'),
    CS('table', [0, 5, 16], [0, 8, 21], [0, 1, 5], 6, 'Gran', 'Same time tomorrow. ALL of you.', 'allCheer', 'chime')
  ]
};
export const SCENES = {
  prologue: { camp: true }, camp_plan: { camp: true }, a3_in_alt: { camp: true }, ending: { camp: true },
  boss_slimeking: { boss: 'slimeking' }, boss_wyrm: { boss: 'wyrm' }, boss_colossus: { boss: 'colossus' }, boss_titan: { boss: 'titan' }, boss_voidking: { boss: 'voidking' }, boss_finale: { boss: 'finale' }
};
const SCENE_IDS = Object.keys(SCENES);
// the saga's own player runs these after a boss, so it has to know them before any scene has been asked for
for (const id of ['camp_plan', 'a3_in_alt']) CINES[id] = { id, shots: CAMP[id] };

/* ================= the page over the picture ================= */
const CSS = `
.lgc{position:fixed;inset:0;z-index:8;pointer-events:none;overflow:hidden;color:#fff6e0;font:700 14px var(--ui,"Nunito",ui-rounded,system-ui,sans-serif);
  --st:env(safe-area-inset-top,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--sl:env(safe-area-inset-left,0px);--fd:var(--display,"Lilita One",ui-rounded,system-ui,sans-serif)}
.lgc[hidden],.lgc [hidden]{display:none!important}
.lgc *{box-sizing:border-box;margin:0;padding:0}
.lgc-tap{position:absolute;inset:0;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none}
.lgc-bar{position:absolute;left:0;right:0;background:#07040e;transition:transform .35s cubic-bezier(.2,.8,.3,1)}
.lgc-top{top:0}
.lgc-low{bottom:0;border-top:3px solid var(--c,#6a5896);display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;
  padding:3px calc(var(--sr) + 96px) calc(var(--sb) + 3px) calc(var(--sl) + 96px)}
.lgc.off .lgc-top{transform:translateY(-101%)}
.lgc.off .lgc-low{transform:translateY(101%)}
.lgc-low b{font:400 16px/1.2 var(--fd);color:var(--c,#ffd23d);letter-spacing:.02em}
.lgc-low p{font-size:clamp(14px,4.2vmin,21px);line-height:1.28;max-width:660px;text-wrap:balance}
.lgc-low p i{font-style:normal;visibility:hidden}
.lgc-card{display:flex;flex-direction:column;align-items:center;gap:1px;animation:lgc-in .5s cubic-bezier(.2,.9,.3,1.3) both}
.lgc-card small{font:400 13px/1.2 var(--fd);letter-spacing:.18em;color:#b8a8e8}
.lgc-card strong{font:400 clamp(22px,7.2vmin,34px)/1.05 var(--fd);color:#ffd98a;text-shadow:0 3px 0 #3a1c4a}
.lgc-card em{font-style:normal;font-size:12px;color:#d8ccea}
.lgc-plus{font:400 14px/1 var(--fd);color:#1a0c00;background:linear-gradient(#fff08a,#ffa412);border-radius:99px;padding:3px 10px 4px;margin-bottom:2px;animation:lgc-in .5s cubic-bezier(.2,.9,.3,1.5) both}
@keyframes lgc-in{from{opacity:0;transform:translateY(12px) scale(.82)}to{opacity:1;transform:none}}
.lgc-skip{position:absolute;right:calc(var(--sr) + 8px);bottom:calc(var(--sb) + 8px);pointer-events:auto;touch-action:manipulation;cursor:pointer;overflow:hidden;
  font:800 12px/1 var(--ui,system-ui,sans-serif);color:#fff6e0;border:3px solid #0a0712;border-radius:12px;background:#40306c;box-shadow:0 3px 0 #120b24;min-width:66px;min-height:38px;padding:4px 10px}
.lgc-skip i{position:absolute;left:0;bottom:0;height:4px;width:0;background:#ffd23d}
.lgc-prompt{position:absolute;left:50%;top:calc(var(--st) + 56px);transform:translateX(-50%);white-space:nowrap;font:400 24px/1 var(--fd);color:#2a1600;background:linear-gradient(#fff08a,#ffa412);
  border:3px solid #0a0712;border-radius:99px;padding:8px 20px 10px;box-shadow:0 4px 0 #120b24;animation:lgc-bob 1s ease-in-out infinite alternate}
@keyframes lgc-bob{to{margin-top:6px}}
@media (orientation:portrait){ .lgc-low{justify-content:flex-start;padding:8px calc(var(--sr) + 14px) calc(var(--sb) + 52px) calc(var(--sl) + 14px)} }
`;

/* ================= the player ================= */
export function createStoryScenes({ THREE, kit, tone, parent, folk = folkDefault, babble = babbleDefault, storage, stage: stageFor } = {}) {
  parent ??= typeof document !== 'undefined' ? document.body : null;
  if (storage === undefined) try { storage = globalThis.localStorage; } catch {}
  const S = {};
  let run = null, ui = null, ended = { code: 0, skipped: 0 };

  /* ---------- page ---------- */
  const el = (tag, cls, at, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; at?.appendChild(e); return e; };
  function dom() {
    if (ui || !parent || typeof document === 'undefined') return ui;
    const style = el('style', '', document.head, CSS), root = el('div', 'lgc off', parent);
    root.hidden = true;
    const tap = el('div', 'lgc-tap', root), top = el('div', 'lgc-bar lgc-top', root), low = el('div', 'lgc-bar lgc-low', root), skip = el('button', 'lgc-skip', root, 'Skip'), fill = el('i', '', skip);
    const prompt = el('div', 'lgc-prompt', parent); prompt.hidden = true; prompt.style.zIndex = 6; prompt.style.position = 'fixed';
    let held = null;
    tap.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); held = { at: performance.now(), id: e.pointerId }; });
    const up = e => { if (!held || e.pointerId !== held.id) return; const long = performance.now() - held.at; held = null; e.preventDefault(); if (long < 500) S.next(); };
    tap.addEventListener('pointerup', up);
    tap.addEventListener('pointercancel', () => { held = null; });
    tap.addEventListener('contextmenu', e => e.preventDefault());
    skip.addEventListener('click', e => { e.stopPropagation(); S.skip(); });
    ui = { style, root, tap, top, low, skip, fill, prompt, hold: () => held ? (performance.now() - held.at) / 900 : 0, release: () => { held = null; } };
    return ui;
  }
  const onKey = e => {
    if (!run || run.delegate || e.repeat) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); S.skip(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); S.next(); }
  };
  if (typeof addEventListener === 'function') addEventListener('keydown', onKey, true);

  /* ---------- sound ---------- */
  function sfx(kind) {
    const t = (f0, f1, d, w = 'square', v = .08, at = 0) => tone?.(f0, f1, d, w, v, at);
    if (kind === 'chime') [523, 784, 1046].forEach((f, i) => t(f, f, .5, 'triangle', .07, i * .14));
    else if (kind === 'fanfare') [392, 523, 659, 784].forEach((f, i) => t(f, f, .26, 'square', .07, i * .12));
    else if (kind === 'mend') { [330, 415, 494, 659, 831].forEach((f, i) => t(f, f * 1.01, .34, 'triangle', .09, i * .07)); t(90, 45, .5, 'sawtooth', .12); }
    else if (kind === 'sad') [392, 330, 262].forEach((f, i) => t(f, f * .98, .55, 'triangle', .06, i * .34));
    else if (kind === 'boom') { t(120, 30, .6, 'sawtooth', .18); t(70, 30, .8, 'square', .1); }
    else if (kind === 'roar') { t(140, 60, 1.1, 'sawtooth', .16); t(95, 45, 1.2, 'square', .09, .1); t(60, 30, 1, 'sawtooth', .12, .3); }
    else if (kind === 'pop') t(420, 900, .09, 'square', .06);
    else if (kind === 'hop') t(260, 420, .08, 'triangle', .05);
    else if (kind === 'clang') { t(900, 300, .25, 'square', .09); t(1350, 500, .2, 'square', .05, .06); }
    else if (kind === 'whoosh') t(180, 640, .35, 'sine', .07);
  }

  /* ---------- little cubes: confetti, dust, sparks ---------- */
  function makeSparks(scene, max = 360) {
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshBasicMaterial({ color: '#ffffff' }), mesh = new THREE.InstancedMesh(geo, mat, max), d = new THREE.Object3D(), col = new THREE.Color(), list = [];
    mesh.frustumCulled = false; mesh.userData.scene = true; mesh.count = 0;
    for (let i = 0; i < max; i++) { d.scale.setScalar(0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col); }
    scene.add(mesh);
    return {
      add(x, y, z, colors, { n = 1, spread = .1, v = [0, 0, 0], jit = .5, g = 0, life = 1.4, size = .1 } = {}) {
        for (let k = 0; k < n && list.length < max; k++) {
          const r = () => Math.random() * 2 - 1;
          list.push({ x: x + r() * spread, y: y + r() * spread, z: z + r() * spread, vx: v[0] + r() * jit, vy: v[1] + r() * jit, vz: v[2] + r() * jit, g, t: 0, life: life * (.7 + Math.random() * .6), size, c: Array.isArray(colors) ? colors[Math.random() * colors.length | 0] : colors });
        }
      },
      step(dt) {
        let i = 0;
        for (let k = list.length - 1; k >= 0; k--) { const p = list[k]; p.t += dt; if (p.t > p.life) { list.splice(k, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
        for (const p of list) { d.position.set(p.x, p.y, p.z); d.scale.setScalar(p.size * (1 - (p.t / p.life) ** 3)); d.rotation.set(p.t * 3, p.t * 2, 0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col.set(p.c)); i++; }
        mesh.count = i; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
      dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose?.(); }
    };
  }
  function model(scene, build) {
    const g = new THREE.Group(), lit = kit.builder(1.6), glow = kit.builder(1.6);
    build((...a) => lit.box(...a), (x, y, z, w, h, d, c, kind, rx, ry, rz) => glow.box(x, y, z, w, h, d, c, kind, rx, ry, rz));
    lit.mesh(g, kit.MATS.body); glow.mesh(g, kit.MATS.glow);
    g.userData.scene = true; scene.add(g);
    return g;
  }
  const scrap = g => { if (!g) return; g.parent?.remove(g); g.traverse(o => o.geometry?.dispose()); };

  /* ---------- actors ---------- */
  function goblinActor(scene, parts) {
    const rig = kit.rig(), body = rig.joint(undefined, 0, .6, 0);
    const legL = rig.joint(body, -.15, -.2, 0), legR = rig.joint(body, .15, -.2, 0);
    for (const l of [legL, legR]) l.add(parts.legs);
    body.add(parts.body);
    if (parts.glow) body.glow(parts.glow);
    const head = rig.joint(body, 0, .52, 0); head.add(parts.head);
    const eyes = rig.joint(head, 0, .05, .265); eyes.glow(parts.eyes);
    const mouth = rig.joint(head, 0, -.17, .266); mouth.add([B(0, 0, 0, .24, .04, .02, '#3a1a1a')]);
    const armL = rig.joint(body, -.36, .2, 0), armR = rig.joint(body, .36, .2, 0);
    armL.add(parts.armL); armR.add(parts.armR);
    rig.done();
    rig.root.userData.scene = true; scene.add(rig.root);
    // the same soft blot the game puts under its goblins
    const geo = new THREE.CircleGeometry(.44, 14), mat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .36, depthWrite: false }), shadow = new THREE.Mesh(geo, mat);
    shadow.rotation.x = -Math.PI / 2; shadow.userData.scene = true; scene.add(shadow);
    return { shadow, root: rig.root, body: body.g, head: head.g, armL: armL.g, armR: armR.g, legL: legL.g, legR: legR.g, eyes: eyes.g, mouth: mouth.g, remove: () => { scrap(rig.root); scrap(shadow); mat.dispose(); } };
  }
  // the life in an actor: where they stand, what they look at, how they feel
  function actor(rig, { x = 0, y = 0, z = 0, yaw = 0, size = 1, name = '' } = {}) {
    const a = {
      rig, name, x, y, z, yaw, size, mood: 'idle', since: 0, face: null, eyesOn: null, path: null, talking: false, icon: null, iconT: 0, visible: true, lift: 0,
      seed: Math.random() * 9,
      set(mood) { if (a.mood !== mood) { a.mood = mood; a.since = 0; } },
      arrive() { const p = a.path; if (p) { a.place({ x: p.x1, y: p.y1, z: p.z1 }); if (p.then) a.set(p.then); } },
      place(p, yaw_) { a.x = p.x; a.y = p.y; a.z = p.z; a.path = null; if (yaw_ !== undefined) a.yaw = yaw_; },
      go(p, dur, { hop = 0, instant = false, then } = {}) { if (instant || dur <= 0) { a.place(p); if (then) a.set(then); return; } a.path = { x0: a.x, y0: a.y, z0: a.z, x1: p.x, y1: p.y, z1: p.z, t: 0, dur, hop, then }; },
      at: () => a.path ? { x: a.path.x1, y: a.path.y1, z: a.path.z1 } : { x: a.x, y: a.y, z: a.z },
      pop(scene, kind) {
        scrap(a.icon); a.iconT = 0;
        const bits = { '!': ['..##..', '..##..', '..##..', '..##..', '......', '..##..'], '?': ['.####.', '##..##', '...##.', '..##..', '......', '..##..'], heart: ['.#..#.', '######', '######', '.####.', '..##..', '......'], note: ['...##.', '...#.#', '...#..', '.###..', '####..', '.##...'] }[kind];
        const col = { '!': '#ffd23d', '?': '#8ae8ff', heart: '#ff6a9a', note: '#c4f04a' }[kind];
        a.icon = model(scene, (v, g) => bits.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') { g((i - 2.5) * .075, (2.5 - j) * .075, .01, .078, .078, .06, col); v((i - 2.5) * .075 + .02, (2.5 - j) * .075 - .02, -.03, .08, .08, .04, '#1a0c20'); } })));
      },
      update(dt, t) {
        const r = a.rig;
        a.since += dt;
        let walking = false, hopY = 0, stride = 0;
        if (a.path) {
          const p = a.path; p.t += dt;
          const u = clamp(p.t / p.dur), dx = p.x1 - p.x0, dz = p.z1 - p.z0, len = Math.hypot(dx, dz);
          a.x = lerp(p.x0, p.x1, u); a.z = lerp(p.z0, p.z1, u); a.y = lerp(p.y0, p.y1, u);
          if (p.hop) { const n = Math.max(1, Math.round(len / 1.3)); hopY = Math.abs(Math.sin(u * n * Math.PI)) * p.hop; }
          if (len > .05) { a.yaw += turn(a.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 14); walking = true; stride = Math.sin(p.t * Math.min(13, 5 + len / p.dur * 2.4)); }
          if (u >= 1) { const then = p.then; a.path = null; if (then) a.set(then); }
        }
        if (!walking && a.face) { const f = a.face.at?.() ?? a.face; a.yaw += turn(a.yaw, Math.atan2(f.x - a.x, f.z - a.z)) * (1 - Math.exp(-7 * dt)); }
        // the pose this mood wants, eased into so nothing snaps
        const s = a.since, w = t * 1 + a.seed, P = { y: Math.sin(w * 2.4) * .012, lean: 0, roll: 0, nod: 0, tilt: Math.sin(w * .7) * .05, look: 0, lx: 0, lz: -.1, rx: 0, rz: .1, ll: 0, rl: 0 };
        const m = walking ? 'walk' : a.mood;
        if (m === 'walk') { P.lx = stride * .9; P.rx = -stride * .9; P.ll = -stride * .85; P.rl = stride * .85; P.lean = .12; P.y = Math.abs(stride) * .07; }
        else if (m === 'cheer') { const j = Math.abs(Math.sin(w * 7.5)); P.lx = P.rx = -2.85; P.lz = -.45 - j * .25; P.rz = .45 + j * .25; P.y = j * .34; P.nod = -.22; P.ll = -j * .5; P.rl = j * .2; }
        else if (m === 'dance') { const j = Math.sin(w * 8); P.lx = j > 0 ? -2.6 : -.4; P.rx = j > 0 ? -.4 : -2.6; P.lz = -.5; P.rz = .5; P.y = Math.abs(j) * .18; P.roll = j * .18; P.ll = j * .5; P.rl = -j * .5; }
        else if (m === 'sad') { P.y = -.07; P.lean = .18; P.nod = .34; P.lx = P.rx = .08; P.lz = -.02; P.rz = .02; }
        else if (m === 'shock') { const q = Math.min(1, s * 5); P.lx = P.rx = -2.3 * q; P.lz = -1.1; P.rz = 1.1; P.lean = -.2; P.nod = -.2; P.y = s < .45 ? Math.sin(s / .45 * Math.PI) * .45 : Math.abs(Math.sin(w * 13)) * .05; }
        else if (m === 'point') { P.rx = -1.62 - Math.sin(w * 9) * .07; P.rz = .05; P.lx = .25; P.lz = -.3; P.lean = .08; }
        else if (m === 'think') { P.rx = -2.1; P.rz = -.75; P.lx = -.3; P.lz = .5; P.tilt = .2; P.nod = .08; }
        else if (m === 'wave') { P.rz = 2.5 + Math.sin(w * 11) * .45; P.rx = -.2; P.y = Math.abs(Math.sin(w * 5.5)) * .09; }
        else if (m === 'shiver') { const j = Math.sin(t * 46) * .035; P.lx = -1.15; P.rx = -1.15; P.lz = .55; P.rz = -.55; P.lean = .14; P.roll = j; P.nod = .14; P.y = -.04; }
        else if (m === 'hush') { P.rx = -2.0; P.rz = -.62; P.lean = .24; P.nod = .05; P.y = -.08; P.lx = -.4; P.lz = -.55; }
        else if (m === 'angry') { const j = Math.sin(w * 10); P.lx = -1.2 - j * .5; P.rx = -1.2 + j * .5; P.lz = -.35; P.rz = .35; P.lean = .12; P.y = Math.max(0, j) * .08; P.rl = Math.max(0, j) * -.6; P.tilt = j * .08; }
        else if (m === 'nod') { P.nod = Math.max(0, Math.sin(w * 8)) * .34; P.lx = P.rx = -.2; }
        else if (m === 'bow') { const q = Math.sin(Math.min(1, s / 1.4) * Math.PI); P.lean = q * .72; P.nod = q * .2; P.rx = -q * .9; P.rz = -q * .5; P.lz = -.4; }
        else if (m === 'sit') { P.y = -.2; P.ll = P.rl = -1.45; P.nod = .12; P.lx = P.rx = -.5; }
        else if (m === 'ready') { P.lean = .2; P.y = -.07 + Math.abs(Math.sin(w * 6)) * .04; P.rx = -1.3; P.rz = .35; P.lx = -.5; P.lz = -.55; P.ll = -.35; P.rl = .4; }
        else if (m === 'carry') { P.lx = P.rx = -2.95; P.lz = -.14; P.rz = .14; P.nod = -.1; P.y = Math.abs(Math.sin(w * 6)) * .08; }
        else if (m === 'look') { P.tilt = Math.sin(w * 2.6) * .14; P.look = Math.sin(w * 1.8) * .55; }
        if (a.talking && !walking && ['idle', 'look', 'sad', 'think'].includes(m)) { const g = Math.sin(w * 6.5); P.lx = -.55 - Math.max(0, g) * .65; P.rx = -.55 - Math.max(0, -g) * .65; P.lz = -.4; P.rz = .4; P.nod += Math.sin(w * 11) * .07; }
        const k = 1 - Math.exp(-(walking ? 22 : 13) * dt), c = a.cur ??= { ...P };
        for (const key in P) c[key] += (P[key] - c[key]) * k;
        // turning the head toward whoever matters
        let look = c.look, pitch = 0;
        if (a.eyesOn && !walking) {
          const f = a.eyesOn.at?.() ?? a.eyesOn, d = turn(a.yaw, Math.atan2(f.x - a.x, f.z - a.z));
          if (Math.abs(d) < 2.4) { look += clamp(d, -.85, .85); pitch = clamp(-Math.atan2((f.y ?? a.y) + .9 - (a.y + 1.1 * a.size), Math.hypot(f.x - a.x, f.z - a.z) || 1), -.4, .4); }
        }
        a.head_ = a.head_ ?? { y: 0, x: 0 };
        a.head_.y += (look - a.head_.y) * (1 - Math.exp(-8 * dt)); a.head_.x += (pitch - a.head_.x) * (1 - Math.exp(-8 * dt));
        r.root.visible = a.visible;
        if (r.shadow) { r.shadow.visible = a.visible; r.shadow.position.set(a.x, a.y + .035, a.z); r.shadow.scale.setScalar(a.size * (1 - Math.min(.5, hopY + a.lift))); }
        r.root.position.set(a.x, a.y + hopY + a.lift, a.z); r.root.rotation.set(0, a.yaw, 0); r.root.scale.setScalar(a.size);
        r.body.position.y = .6 + c.y; r.body.rotation.set(c.lean, 0, c.roll);
        r.head.rotation.set(c.nod + a.head_.x, a.head_.y, c.tilt);
        r.armL.rotation.set(c.lx, 0, c.lz); r.armR.rotation.set(c.rx, 0, c.rz);
        r.legL.rotation.x = c.ll; r.legR.rotation.x = c.rl;
        if (r.mouth) r.mouth.scale.y = a.talking ? 1 + Math.abs(Math.sin(t * 17 + a.seed)) * 3.4 : m === 'shock' || m === 'cheer' ? 3.5 : 1;
        if (r.eyes) r.eyes.scale.y = (t + a.seed * 1.7) % 3.3 < .11 ? .12 : m === 'shock' ? 1.35 : m === 'angry' ? .65 : 1;
        if (a.icon) {
          a.iconT += dt;
          const up = back(a.iconT * 3.4);
          a.icon.position.set(a.x, a.y + a.lift + (1.95 + (a.tall ?? 0)) * a.size + Math.sin(t * 5) * .04, a.z); a.icon.scale.setScalar(Math.max(.01, up)); a.icon.rotation.y = a.camYaw ?? 0;
          if (a.iconT > 1.5) { scrap(a.icon); a.icon = null; }
        }
      },
      dispose() { scrap(a.icon); a.icon = null; a.rig.remove(); }
    };
    return a;
  }
  function resident(scene, id) {
    const [hat, skin, coat, size] = LOOK[id];
    const rig = goblinActor(scene, goblinParts(skin, coat, { head: HAT[hat](PEOPLE[id].color), nose: shadeHex(skin, .6) }));
    const a = actor(rig, { size: size * 1.06, name: PEOPLE[id].npc });
    a.tall = .25;
    return a;
  }
  const shadeHex = (c, f) => '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(c.slice(i, i + 2), 16) * f, 0, 255)).toString(16).padStart(2, '0')).join('');

  /* ---------- the stage: ground, walls, and a clear line to every face ---------- */
  function survey(stage, centre, reach) {
    const tris = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), box = new THREE.Box3(), mid = new THREE.Vector3(centre.x, centre.y, centre.z);
    stage.scene.updateMatrixWorld(true);
    const zone = new THREE.Box3(new THREE.Vector3(centre.x - reach, centre.y - 1, centre.z - reach), new THREE.Vector3(centre.x + reach, centre.y + 14, centre.z + reach));
    const skip = o => !o.visible || o.userData.scene || o.isInstancedMesh || o.isSprite || o.isPoints || (stage.hide ?? []).includes(o);
    const walk = o => {
      if (skip(o)) return;
      for (const child of o.children) walk(child);
      const geo = o.geometry, mat = o.material;
      if (!o.isMesh || !geo?.attributes.position || !mat || mat.transparent || mat.side === THREE.BackSide) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      box.copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
      if (!box.intersectsBox(zone)) return;
      const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
      for (let i = 0; i + 2 < n && tris.length < 9 * 60000; i += 3) {
        a.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(o.matrixWorld);
        const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z), y1 = Math.max(a.y, b.y, c.y);
        if (x1 < zone.min.x || x0 > zone.max.x || z1 < zone.min.z || z0 > zone.max.z || y1 < centre.y + .35) continue;
        tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
    };
    walk(stage.scene);
    const T = new Float32Array(tris);
    // is anything between p and q?
    const blocked = (p, q) => {
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, len = Math.hypot(dx, dy, dz);
      if (len < .01) return false;
      const ux = dx / len, uy = dy / len, uz = dz / len;
      const lx = Math.min(p.x, q.x), hx = Math.max(p.x, q.x), ly = Math.min(p.y, q.y), hy = Math.max(p.y, q.y), lz = Math.min(p.z, q.z), hz = Math.max(p.z, q.z);
      for (let i = 0; i < T.length; i += 9) {
        if (Math.min(T[i], T[i + 3], T[i + 6]) > hx || Math.max(T[i], T[i + 3], T[i + 6]) < lx || Math.min(T[i + 2], T[i + 5], T[i + 8]) > hz || Math.max(T[i + 2], T[i + 5], T[i + 8]) < lz || Math.min(T[i + 1], T[i + 4], T[i + 7]) > hy || Math.max(T[i + 1], T[i + 4], T[i + 7]) < ly) continue;
        const e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2], e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2];
        const hx_ = uy * e2z - uz * e2y, hy_ = uz * e2x - ux * e2z, hz_ = ux * e2y - uy * e2x, det = e1x * hx_ + e1y * hy_ + e1z * hz_;
        if (Math.abs(det) < 1e-7) continue;
        const f = 1 / det, sx = p.x - T[i], sy = p.y - T[i + 1], sz = p.z - T[i + 2], u = f * (sx * hx_ + sy * hy_ + sz * hz_);
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, vv = f * (ux * qx + uy * qy + uz * qz);
        if (vv < 0 || u + vv > 1) continue;
        const d = f * (e2x * qx + e2y * qy + e2z * qz);
        if (d > .15 && d < len - .25) return true;
      }
      return false;
    };
    return { blocked, count: T.length / 9 };
  }

  /* ---------- the director ---------- */
  function setStage(stage) {
    const A = stage.anchors ?? {};
    const height = (x, z, near) => { const h = stage.heightAt?.(x, z); return Number.isFinite(h) && Math.abs(h - near) < 1.6 ? h : near; };
    const fix = (p, fallback) => ({ x: p?.x ?? fallback.x, y: p?.y ?? fallback.y, z: p?.z ?? fallback.z });
    const start = fix(A.start, { x: 0, y: 0, z: 0 }), door = fix(A.door, { x: start.x, y: start.y, z: start.z - 20 });
    let fx = door.x - start.x, fz = door.z - start.z; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L;
    const npc = fix(A.npc, { x: start.x + fx * 6, y: start.y, z: start.z + fz * 6 });
    const R = { stage, start, door, npc, mark: A.mark && fix(A.mark, npc), fx, fz, rx: -fz, rz: fx, height };
    // (right, toward the door) from a point, standing on the ground, pulled in if a wall or a drop is in the way
    R.spot = (from, right, ahead) => {
      for (const k of [1, .7, .45, .2]) {
        const x = from.x + (R.rx * right + R.fx * ahead) * k, z = from.z + (R.rz * right + R.fz * ahead) * k, h = stage.heightAt?.(x, z);
        if (Number.isFinite(h) && Math.abs(h - from.y) > 1.1) continue;
        const y = Number.isFinite(h) ? h : from.y;
        if (k > .2 && R.land?.blocked({ x: from.x, y: from.y + .8, z: from.z }, { x, y: y + .8, z })) continue;
        return { x, y, z };
      }
      return { x: from.x, y: from.y, z: from.z };
    };
    R.yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
    return R;
  }

  /* ---------- camera moves ---------- */
  const VIEW = () => {
    const h = parent?.clientHeight || 390, w = parent?.clientWidth || 844, tall = h > w;
    const top = tall ? .07 : .055, low = tall ? clamp(170 / h, .16, .24) : clamp(80 / h, .1, .23);
    return { top, low, tall, aspect: w / h, fov: tall ? 50 : 38 };
  };
  // yaw 0 looks from the start toward the door; positive swings the camera to the stage's right. pitch tips it down.
  const viewDir = (R, yaw, pitch) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), x = -R.fx * c + R.rx * s, z = -R.fz * c + R.rz * s;     // from the subject out to the camera
    return { x: x * Math.cos(pitch), y: Math.sin(pitch), z: z * Math.cos(pitch) };
  };
  // the camera that holds every point inside the clear strip between the bars
  function fit(points, out, view, { fillX = .84, fillY = .9, min = 3 } = {}) {
    const lo = { x: 1e9, y: 1e9, z: 1e9 }, hi = { x: -1e9, y: -1e9, z: -1e9 };
    for (const p of points) for (const k of ['x', 'y', 'z']) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const c = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2, z: (lo.z + hi.z) / 2 };
    const f = { x: -out.x, y: -out.y, z: -out.z }, rl = Math.hypot(f.z, f.x) || 1, r = { x: -f.z / rl, y: 0, z: f.x / rl }, u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
    const tv = Math.tan(view.fov * Math.PI / 360), th = tv * view.aspect, sy = (1 - view.top - view.low) * fillY;
    let d = min;
    for (const p of points) {
      const vx = p.x - c.x, vy = p.y - c.y, vz = p.z - c.z, depth = vx * f.x + vy * f.y + vz * f.z;
      d = Math.max(d, Math.abs(vx * r.x + vz * r.z) / (th * fillX) - depth, Math.abs(vx * u.x + vy * u.y + vz * u.z) / (tv * sy) - depth);
    }
    return { look: c, d };
  }
  // a shot: frame these things from about here; if a wall is in the way, find another side
  function frame(R, spec) {
    const view = VIEW(), pts = spec.points(), faces = spec.faces?.() ?? pts;
    let best = null;
    for (const [dy, dp] of [[0, 0], [.35, 0], [-.35, 0], [0, .2], [.7, .08], [-.7, .08], [.35, .3], [-.35, .3], [0, .45], [1.1, .25], [-1.1, .25], [0, .75]]) {
      const yaw = (spec.yaw ?? 0) + dy, pitch = clamp((spec.pitch ?? .2) + dp + (view.tall ? .1 : 0), .03, 1.2), out = viewDir(R, yaw, pitch), f = fit(pts, out, view, view.tall ? { ...spec, fillX: .96 } : spec);
      const pos = { x: f.look.x + out.x * f.d, y: f.look.y + out.y * f.d, z: f.look.z + out.z * f.d };
      const floor = R.stage.heightAt?.(pos.x, pos.z);
      let bad = Number.isFinite(floor) && pos.y < floor + .5 ? 2 : 0;
      if (R.land) for (const p of faces) if (R.land.blocked(p, pos)) bad++;
      if (!best || bad < best.bad) best = { bad, yaw, pitch, look: f.look, d: f.d };
      if (!bad) break;
    }
    R.bad = Math.max(R.bad ?? 0, best.bad);
    return best;
  }
  const poseOf = (R, f, k = 1, dyaw = 0) => {
    const out = viewDir(R, f.yaw + dyaw, f.pitch);
    return { pos: { x: f.look.x + out.x * f.d * k, y: f.look.y + out.y * f.d * k, z: f.look.z + out.z * f.d * k }, look: f.look };
  };
  const mixPose = (a, b, k) => ({ pos: { x: lerp(a.pos.x, b.pos.x, k), y: lerp(a.pos.y, b.pos.y, k), z: lerp(a.pos.z, b.pos.z, k) }, look: { x: lerp(a.look.x, b.look.x, k), y: lerp(a.look.y, b.look.y, k), z: lerp(a.look.z, b.look.z, k) } });
  // head, feet and elbow room of an actor where they are about to stand
  const body = (a, tall = 1.75) => { const p = a.at(), s = a.size; return [{ x: p.x, y: p.y + .02, z: p.z }, { x: p.x, y: p.y + (tall + (a.tall ?? 0)) * s, z: p.z }, { x: p.x - .5 * s, y: p.y + .8, z: p.z }, { x: p.x + .5 * s, y: p.y + .8, z: p.z }]; };
  const headOf = a => { const p = a.at(); return { x: p.x, y: p.y + 1.15 * a.size, z: p.z }; };
  const box = (p, w, h) => [{ x: p.x - w, y: p.y, z: p.z }, { x: p.x + w, y: p.y, z: p.z }, { x: p.x, y: p.y + h, z: p.z }];
  // a shot that drifts from one framing to another
  const move = (A, Bz = {}) => R => {
    const a = frame(R, A), b = Bz.points || Bz.yaw !== undefined || Bz.pitch !== undefined ? frame(R, { ...A, ...Bz }) : a;
    return u => { const k = ease(u); return mixPose(poseOf(R, a, A.from ?? 1.08), poseOf(R, b, A.to ?? .94, A.orbit ?? 0), k); };
  };

  /* ---------- who is in the scene ---------- */
  function troupe(R, { party = true, nib = true } = {}) {
    const stage = R.stage, scene = stage.scene, all = [], add = a => (all.push(a), a);
    const list = party ? (stage.party?.length ? stage.party.slice(0, 4) : [{ color: '#4fd45a' }]) : [];
    const goblins = list.map((m, i) => {
      let rig = null;
      try { rig = m.make?.(); } catch (e) { console.warn('stand-in', e); }
      if (rig) { rig.root.userData.scene = true; if (rig.shadow) rig.shadow.userData.scene = true; }
      rig ??= goblinActor(scene, goblinParts(m.color ?? '#4fd45a', shadeHex(m.color ?? '#4fd45a', .5), { nose: shadeHex(m.color ?? '#4fd45a', .55) }));
      return add(actor(rig, { name: 'goblin' + i }));
    });
    const N = nib ? add(actor(goblinActor(scene, NIB()), { size: .84, name: 'Nib' })) : null;
    return { all, goblins, nib: N, add };
  }

  /* ---------- the two scenes of every floor ---------- */
  // Seen from the start side: the team stands stage left, the resident in the middle, their trouble stage right.
  // Nobody is ever stood between the lens and a face.
  // (a phone held upright is narrow: the same stage, squeezed sideways and stacked in depth)
  const marks = (R, n) => VIEW().tall ? {
    thing: R.spot(R.npc, 1.15, .35),
    goblins: Array.from({ length: n }, (_, i) => R.spot(R.npc, -1.45 - (i % 2) * .5, -1.2 - i * .75)),
    nib: R.spot(R.npc, -.8, -.55)
  } : {
    thing: R.spot(R.npc, 1.85, -.45),
    goblins: Array.from({ length: n }, (_, i) => R.spot(R.npc, -1.75 - i * .92, -.75 + (i % 2) * .7)),
    nib: R.spot(R.npc, -.85, -1.75)
  };
  // how tall a thing stands, so no shot crops its top
  const tallness = (g, floor) => { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); return Number.isFinite(b.max.y) ? clamp(b.max.y - floor + .12, 1.8, 4) : 2.6; };
  const vignette = (R, at, id, ok) => {
    const g = model(R.stage.scene, (v, gl) => THING[id](v, gl, ok));
    g.position.set(at.x, at.y, at.z); g.rotation.y = R.yawTo(at, R.start) * .6; g.scale.setScalar(1.3);
    return g;
  };
  function arrival(R, id) {
    const w = WORDS[id], P = PEOPLE[id], [, , , , moodA] = LOOK[id], stage = R.stage;
    const cast = troupe(R), who = cast.add(resident(stage.scene, id)), { goblins, nib } = cast;
    const home = R.npc, M_ = marks(R, goblins.length), thingAt = M_.thing;
    const thing = vignette(R, thingAt, id, false), thingH = tallness(thing, thingAt.y);
    who.place(home, R.yawTo(home, R.start)); who.set('wave');
    const rank = M_.goblins, nibAt = M_.nib, nibEnd = R.spot(home, -.2, -1.9);
    const party = R.spot(home, -1.6, -1.4), viewer = R.spot(home, .3, -5);
    goblins.forEach((g, i) => { g.place(R.spot(rank[i], -2.6, -2.2 - i * .4), R.yawTo(rank[i], home)); g.go(rank[i], 2.3 + i * .18, { hop: .3 }); g.eyesOn = who; g.face = who; });
    nib.place(R.spot(nibAt, -2.8, -2), R.yawTo(nibAt, home)); nib.go(nibAt, 2.5, { hop: .16 }); nib.eyesOn = who; nib.face = who;
    who.eyesOn = goblins[0]; who.face = goblins[0];
    const thingBox = () => box(thingAt, .95, thingH);
    const sight = { x: R.door.x + R.fx * 24, y: R.door.y + 7, z: R.door.z + R.fz * 24 };
    const air = AIR[id], quakes = QUAKE.includes(id);
    let jolt = 9, clock = 0;
    return {
      cast, mood: moodA,
      tick(dt, t, fxs) {
        clock = t; jolt += dt;
        if (air && air[1] && Math.random() < dt * air[1]) fxs.add(thingAt.x, thingAt.y + air[3], thingAt.z, air[0], { spread: .45, v: [0, .6, 0], jit: .5, g: 1.2, life: 1, size: .08 });
        const k = jolt < .9 ? 1 - jolt / .9 : 0;
        thing.rotation.z = Math.sin(jolt * 34) * .11 * k;
        if (jolt < .08) fxs.add(thingAt.x, thingAt.y + .2, thingAt.z, ['#c8b098', '#fff6e0'], { n: 4, spread: .7, v: [0, 1.2, 0], jit: 1.4, g: 4, life: .7, size: .13 });
      },
      shake: () => quakes && run && run.i === 1 && Math.sin(clock * 2.1) > .3 ? .07 : 0,
      dispose() { scrap(thing); },
      shots: [
        {   // where are we: a crane down over the floor, the far sight, and somebody waving
          dur: 2.9, card: { small: 'ACT ' + ROMAN[stage.act ?? actOf(id)], big: P.name, sub: (stage.sub || 'Ask them to supper') + '  ·  ' + (!stage.chairs ? 'no chairs yet' : stage.chairs === 1 ? '1 chair so far' : stage.chairs + ' chairs so far') }, sfx: 'chime',
          cam: () => {
            const up = (p, h) => ({ x: p.x, y: p.y + h, z: p.z });
            const eye = (back_, h, side = 0) => up({ x: R.start.x - R.fx * back_ + R.rx * side, y: R.start.y, z: R.start.z - R.fz * back_ + R.rz * side }, h);
            const a = { pos: eye(9, 13, 3), look: { x: lerp(home.x, sight.x, .62), y: lerp(home.y, sight.y, .55), z: lerp(home.z, sight.z, .62) } };
            const b = { pos: eye(3.5, 4.4, -.5), look: { x: lerp(home.x, sight.x, .08), y: home.y + 1.5, z: lerp(home.z, sight.z, .08) } };
            // indoors the usual crane can start behind a wall, or stare into one: find the way round that has a view
            const mix = (p, q, k) => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k) });
            const open = (pos, look) => !R.land?.blocked(up(home, 1.4), pos) && !R.land?.blocked(pos, mix(pos, look, Math.min(1, 16 / (Math.hypot(look.x - pos.x, look.y - pos.y, look.z - pos.z) || 1))));
            if (!open(a.pos, a.look)) search: for (const [back_, h] of [[9, 11], [6, 7], [3.5, 4.5]]) for (const turn of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
              const c = Math.cos(turn), s = Math.sin(turn), dx = R.fx * c - R.fz * s, dz = R.fz * c + R.fx * s;
              const pos = { x: home.x - dx * back_, y: home.y + h, z: home.z - dz * back_ }, look = { x: home.x + dx * 12, y: home.y + 1, z: home.z + dz * 12 };
              if (open(pos, look)) { a.pos = pos; a.look = look; break search; }
            }
            if (R.land?.blocked(up(home, 1.4), b.pos)) b.pos = up(b.pos, 3);
            return u => mixPose(a, b, ease(u));
          }
        },
        {   // the trouble, told by the one who has it
          who: P.npc, line: w.a, dur: 3.9, speaker: who,
          cam: move({ points: () => [...body(who), ...thingBox(), ...goblins.slice(0, 2).flatMap(g => [headOf(g)])], faces: () => [headOf(who), { x: thingAt.x, y: thingAt.y + 1.2, z: thingAt.z }, { x: thingAt.x, y: thingAt.y + .6, z: thingAt.z }, headOf(goblins[0])], yaw: .1, pitch: .16, from: 1.08, to: .92, orbit: -.12, min: 4.2 }),
          cues: [
            [0, () => { who.set('talk'); who.face = party; }],
            [1.15, q => { if (!q) { jolt = 0; sfx('whoosh'); } who.set(moodA); who.face = { x: lerp(thingAt.x, viewer.x, .6), z: lerp(thingAt.z, viewer.z, .6) }; who.eyesOn = { x: thingAt.x, y: thingAt.y + .4, z: thingAt.z }; goblins.forEach(g => { g.eyesOn = { x: thingAt.x, y: thingAt.y + .3, z: thingAt.z }; }); nib.eyesOn = goblins[0].eyesOn; }],
            [1.5, q => { if (!q) { goblins[0].pop(stage.scene, '!'); goblins[0].set('shock'); sfx('pop'); } }],
            [2.3, () => { goblins[0].set('idle'); who.eyesOn = goblins[0]; who.face = party; }]
          ]
        },
        {   // what Nib makes of it, and the way on
          who: 'Nib', line: w.b, dur: 4, speaker: nib,
          cam: R2 => {
            const a = frame(R2, { points: () => [...body(nib), headOf(goblins[0])], faces: () => [headOf(nib)], yaw: .5, pitch: .1, min: 3.2, fillY: .86 });
            const door = { x: R.door.x, y: R.door.y + 1.6, z: R.door.z };
            const b = frame(R2, { points: () => [...body(nib), ...goblins.flatMap(g => body(g)), ...box(R2.spot(home, -.6, 3.6), .6, 2)], faces: () => [headOf(nib), headOf(goblins[0])], yaw: .06, pitch: .3, min: 6 });
            const B_ = poseOf(R2, b, 1);
            B_.look = { x: lerp(B_.look.x, door.x, .05), y: B_.look.y, z: lerp(B_.look.z, door.z, .05) };
            const B2 = poseOf(R2, b, .86);
            B2.look = B_.look;
            // a clean cut to the team turning for the door, never a swing through somebody's back
            return u => u < .56 ? poseOf(R2, a, lerp(1.08, .94, ease(u / .56))) : mixPose(B_, B2, ease((u - .56) / .44));
          },
          cues: [
            [0, q => { who.set('idle'); who.eyesOn = nib; who.face = nib; nib.face = viewer; nib.eyesOn = goblins[0]; nib.set('talk'); goblins.forEach(g => { g.face = nib; g.eyesOn = nib; }); if (!q) sfx('hop'); }],
            [1.9, q => { nib.go(nibEnd, .5, { hop: .25, instant: q, then: 'point' }); }],
            [2.45, q => { nib.face = R.door; nib.eyesOn = null; goblins.forEach((g, i) => { g.face = R.door; g.eyesOn = null; g.set('ready'); }); if (!q) { sfx('whoosh'); goblins[0].pop(stage.scene, '!'); } }],
            [2.8, () => { who.set('wave'); who.face = goblins[0]; who.eyesOn = goblins[0]; }]
          ]
        }
      ]
    };
  }
  function payoff(R, id) {
    const w = WORDS[id], P = PEOPLE[id], stage = R.stage, mood = LOOK[id][5];
    const cast = troupe(R), who = cast.add(resident(stage.scene, id)), { goblins, nib } = cast;
    const home = R.npc, M_ = marks(R, goblins.length), thingAt = M_.thing;
    const sorry = vignette(R, thingAt, id, false), mended = vignette(R, thingAt, id, true); mended.visible = false;
    const rank = M_.goblins, nibAt = M_.nib, viewer = R.spot(home, .2, -5);
    const thingH = Math.max(tallness(sorry, thingAt.y), tallness(mended, thingAt.y));
    goblins.forEach((g, i) => { g.place(rank[i], R.yawTo(rank[i], thingAt)); g.face = thingAt; g.eyesOn = thingAt; });
    nib.place(nibAt, R.yawTo(nibAt, thingAt)); nib.face = thingAt; nib.eyesOn = thingAt;
    who.place(home, R.yawTo(home, thingAt)); who.face = thingAt; who.eyesOn = thingAt;
    const chair = model(stage.scene, v => chairAt(v, 0, 0, 0, 1)); chair.visible = false;
    const stepOut = R.spot(home, -.05, -.7);
    let lifted = -1, change = -1, pulse = 0;
    const air = AIR[id];
    const mend = quiet => {
      sorry.visible = false; mended.visible = true; change = quiet ? 9 : 0;
    };
    const confetti = ['#ff5a7a', '#ffd23d', '#6ae8ff', '#8aff6a', '#d890ff', P.color];
    return {
      cast,
      tick(dt, t, fxs) {
        if (change >= 0) {
          if (change === 0) { fxs.add(thingAt.x, thingAt.y + 1, thingAt.z, confetti, { n: 70, spread: .4, v: [0, 3.5, 0], jit: 3.2, g: 7, life: 1.5, size: .12 }); sfx('mend'); }
          change += dt;
          mended.scale.setScalar(1.3 * (change < .6 ? Math.max(.01, back(change / .6)) : 1));
          if (air && air[2] && Math.random() < dt * air[2]) fxs.add(thingAt.x, thingAt.y + air[3], thingAt.z, air[0], { spread: .4, v: [0, .9, 0], jit: .5, g: 1, life: 1.1, size: .09 });
          if (Math.random() < dt * 22) fxs.add(home.x + (Math.random() - .5) * 7, home.y + 3.6 + Math.random(), home.z + (Math.random() - .5) * 4, confetti, { v: [0, -1.1, 0], jit: .5, g: .6, life: 2.4, size: .08 });
        }
        if (lifted >= 0) {
          lifted += dt;
          const up = back(lifted / .45), p = who.at();
          chair.visible = true; chair.position.set(who.x, who.y + lerp(0, 1.5 * who.size, up) + (who.cur?.y ?? 0), who.z); chair.rotation.set(0, who.yaw + .5, Math.sin(t * 6) * .07); chair.scale.setScalar(.92);
        }
      },
      dispose() { scrap(sorry); scrap(mended); scrap(chair); },
      shots: [
        {   // the change: watch it happen
          who: P.npc, line: w.p1, dur: 4.3, speaker: who, typeAt: 1,
          cam: R2 => {
            const a = frame(R2, { points: () => box(thingAt, 1.3, thingH), faces: () => [{ x: thingAt.x, y: thingAt.y + 1.2, z: thingAt.z }], yaw: .3, pitch: .2, min: 3.4 });
            const b = frame(R2, { points: () => [...body(who), ...box(thingAt, .95, thingH), ...goblins.slice(0, 2).flatMap(g => body(g))], faces: () => [headOf(who), { x: thingAt.x, y: thingAt.y + 1.2, z: thingAt.z }, headOf(goblins[0])], yaw: -.08, pitch: .18, min: 4.4 });
            return u => u < .24 ? poseOf(R2, a, lerp(1.08, .96, u / .24)) : mixPose(poseOf(R2, a, .96), poseOf(R2, b, lerp(1, .93, clamp((u - .5) * 2)), .1 * u), ease((u - .24) / .22));
          },
          cues: [
            [.55, q => mend(q)],
            [.75, q => { goblins.forEach((g, i) => { g.set('cheer'); if (!q && !i) g.pop(stage.scene, 'heart'); }); nib.set('cheer'); who.set('shock'); }],
            [1.5, () => { who.set(mood); who.face = viewer; who.eyesOn = goblins[0]; }],
            [2.6, () => { goblins.forEach(g => { g.face = who; g.eyesOn = who; g.set('nod'); }); nib.set('idle'); nib.face = who; nib.eyesOn = who; }]
          ]
        },
        {   // and they are coming: the chair goes up
          who: 'Nib', line: w.p2, dur: 3.9, speaker: nib, plus: stage.again ? '' : stage.chairs === undefined ? '+1 chair' : '+1 chair  ·  ' + (stage.chairs + 1) + ' at the table', sfx: 'fanfare',
          cam: move({ points: () => [...body(who, 2.85), ...body(nib, 1.7)], faces: () => [headOf(who), headOf(nib)], yaw: .16, pitch: .24, from: 1.04, to: .92, orbit: -.18, min: 3.6, fillY: .98 }),
          cues: [
            [0, q => { who.go(stepOut, .55, { hop: .2, instant: q, then: 'carry' }); who.face = viewer; who.eyesOn = null; lifted = q ? 9 : 0; if (!q) sfx('pop'); }],
            [.15, q => { nib.face = viewer; nib.eyesOn = goblins[0]; nib.go(R.spot(stepOut, -.95, -.45), .5, { hop: .35, instant: q, then: 'cheer' }); }],
            [.3, () => { goblins.forEach((g, i) => { g.face = who; g.eyesOn = who; g.set(i % 2 ? 'dance' : 'cheer'); }); }],
            [2.2, q => { if (!q) nib.pop(stage.scene, 'heart'); }]
          ]
        }
      ]
    };
  }

  /* ---------- before a boss ---------- */
  function bossScene(R, gate) {
    const stage = R.stage, F = BOSS_FORM[gate], [who1, line1, who2, line2] = BOSS_LINES[gate];
    const at = R.mark ?? (stage.anchors?.door ? R.door : R.spot(R.start, 0, 11));
    const height = stage.boss ? stage.bossHeight ?? F.h : F.h;
    const cast = troupe(R), { goblins, nib } = cast;
    let gran = null;
    const needGran = who1 === 'Gran' || who2 === 'Gran';
    const near = R.spot(at, 0, -Math.min(8, Math.max(5.5, height * 1.1)));       // where the team pulls up
    if (needGran) { gran = cast.add(actor(goblinActor(stage.scene, GRAN()), { size: 1.02, name: 'Gran' })); gran.tall = .15; }
    let soot = null;
    if (who1 === 'Soot') { soot = cast.add(resident(stage.scene, 'anvil')); }
    const form = stage.boss ? null : model(stage.scene, F.build);
    if (form) { form.position.set(at.x, at.y - F.h - 1, at.z); form.rotation.y = R.yawTo(at, near); }
    const rank = goblins.map((g, i) => R.spot(near, .55 + i * .95 - (goblins.length - 1) * .2, -.3 - i % 2 * .5));
    goblins.forEach((g, i) => { g.place(R.spot(rank[i], 0, -3.6 - i * .4), R.yawTo(rank[i], at)); g.go(rank[i], 1.6 + i * .15, { hop: .22 }); g.face = at; g.eyesOn = { x: at.x, y: at.y + height * .6, z: at.z }; });
    const nibAt = R.spot(near, -1.15, -.1), granAt = R.spot(near, -2.25, -.55);
    nib.place(R.spot(nibAt, -.5, -3.8), R.yawTo(nibAt, at)); nib.go(nibAt, 1.7, { hop: .16 }); nib.face = at; nib.eyesOn = { x: at.x, y: at.y + height * .6, z: at.z };
    if (gran) { gran.place(R.spot(granAt, -1.4, -3.5), R.yawTo(granAt, at)); gran.go(granAt, 2, { hop: .1 }); gran.face = at; }
    if (soot) { const p = R.spot(near, -2.25, -.4); soot.place(p, R.yawTo(p, at)); soot.face = at; }
    const voices = { Gran: gran, Nib: nib, Soot: soot };
    const bossHead = () => ({ x: at.x, y: at.y + height * .72, z: at.z });
    const bossBox = () => [{ x: at.x - height * .45, y: at.y, z: at.z }, { x: at.x + height * .45, y: at.y, z: at.z }, { x: at.x, y: at.y + height * 1.12, z: at.z }];
    let rise = -1, roar = 9, shake = 0;
    const bossSpeaks = !voices[who1];
    const speakerShot = (name) => {
      const a = voices[name];
      // framed where they will be standing once they have stepped up
      const there = a && { at: () => step(a), size: a.size, tall: a.tall };
      if (!a) return move({ points: () => [...box({ x: at.x, y: at.y + height * .45, z: at.z }, height * .34, height * .62), headOf(goblins[0])], faces: () => [bossHead()], yaw: .22, pitch: .05, from: 1.04, to: .9, min: 4.5 });
      // from the boss's side: the speaker has stepped up, the team at their back
      // side on: the speaker out in front, their team behind them, the monster off to the right
      return move({ points: () => [...body(there), headOf(goblins[0]), ...box({ x: there.at().x + R.fx * 1.6, y: there.at().y, z: there.at().z + R.fz * 1.6 }, .2, 1.6)], faces: () => [headOf(there)], yaw: -1.22, pitch: .13, from: 1.08, to: .94, min: 3.4 });
    };
    const posts = new Map([[nib, nibAt], [gran, granAt], [soot, soot && { x: soot.x, y: soot.y, z: soot.z }]]);
    const step = a => R.spot(posts.get(a), a === nib ? -.1 : .35, 1.7);
    const talkCues = (name, q) => {
      const a = voices[name];
      for (const x of [nib, gran, soot]) if (x && x !== a) { x.set('idle'); x.go(posts.get(x), .4, { instant: q }); x.face = at; }
      if (a) { a.go(step(a), .4, { hop: .12, instant: q, then: 'talk' }); a.face = { x: a.x - R.rx * 4 + R.fx * 1.6, z: a.z - R.rz * 4 + R.fz * 1.6 }; a.eyesOn = goblins[0]; goblins.forEach(g => { g.eyesOn = a; }); }
      else goblins.forEach(g => { g.eyesOn = bossHead(); });
    };
    return {
      cast,
      tick(dt, t, fxs) {
        if (rise >= 0) {
          rise += dt;
          const k = back(clamp(rise / 1.5));
          if (form) { form.position.y = at.y - (F.h + 1) * (1 - k); form.position.x = at.x + (rise < 1.4 ? Math.sin(t * 44) * .12 : 0); form.rotation.z = Math.sin(t * 1.3) * .025; const sq = roar < .7 ? Math.sin(roar / .7 * Math.PI) * .12 : Math.sin(t * 2.4) * .018; form.scale.set(1 + sq, 1 - sq * .6, 1 + sq); }
          if (rise < 1.4) fxs.add(at.x, at.y + .1, at.z, F.c, { n: 3, spread: height * .4, v: [0, 3.2, 0], jit: 3, g: 8, life: 1.1, size: .2 });
          if (Math.random() < dt * 14) fxs.add(at.x, at.y + Math.random() * height, at.z + 1, F.c, { spread: height * .3, v: [0, 1.1, 0], jit: .5, g: 0, life: 1.4, size: .14 });
        }
        roar += dt;
      },
      shake: () => (rise >= 0 && rise < 1.5 ? .16 * (1 - rise / 1.5) : 0) + (roar < .8 ? .09 * (1 - roar / .8) : 0),
      dispose() { scrap(form); },
      shots: [
        {   // it comes up out of the floor
          dur: 2.8, card: { small: gate === 'finale' ? 'THE LAST SUPPER' : 'SOMETHING BIG', big: BOSS_NAME[gate], sub: '' },
          cam: R2 => {
            const wide = frame(R2, { points: () => [...bossBox(), ...goblins.map(g => headOf(g)), { ...goblins[0].at() }], faces: () => [bossHead()], yaw: .12, pitch: .15, min: 7 });
            const low = frame(R2, { points: () => [...bossBox(), headOf(goblins[0])], faces: () => [bossHead()], yaw: -.3, pitch: .06, min: 6 });
            return u => mixPose(poseOf(R2, wide, lerp(1.06, 1, u)), poseOf(R2, low, .96), ease((u - .2) / .8));
          },
          cues: [
            [.35, q => { rise = q ? 9 : 0; if (!q) sfx('roar'); }],
            [.8, q => { goblins.forEach((g, i) => { g.set('shock'); if (!q && !i) { g.pop(stage.scene, '!'); sfx('pop'); } }); nib.set('shock'); gran?.set('angry'); }],
            [2.2, () => { goblins.forEach(g => g.set('idle')); nib.set('idle'); gran?.set('idle'); }]
          ]
        },
        { who: who1, line: line1, dur: 3.8, speaker: voices[who1], cam: speakerShot(who1), cues: [[0, q => talkCues(who1, q)], [.1, q => { if (bossSpeaks && !q) { roar = 0; sfx('boom'); } }]] },
        {
          who: who2, line: line2, dur: 3.8, speaker: voices[who2], cam: R2 => {
            const talk = speakerShot(who2)(R2);
            const last = frame(R2, { points: () => [...bossBox(), ...goblins.flatMap(g => body(g))], faces: () => [bossHead(), headOf(goblins[0])], yaw: -.08, pitch: .2, min: 6 });
            return u => u < .55 ? talk(u / .55) : mixPose(talk(1), poseOf(R2, last, lerp(1.04, .96, (u - .55) / .45)), ease((u - .55) / .2));
          },
          cues: [
            [0, q => talkCues(who2, q)],
            [2.1, q => { goblins.forEach(g => { g.face = at; g.eyesOn = bossHead(); g.set('ready'); g.go(R.spot(g.at(), 0, .7), .35, { hop: .25, instant: q, then: 'ready' }); }); nib.face = at; nib.set('ready'); if (gran) { gran.face = at; gran.set('point'); } if (!q) { roar = 0; sfx('roar'); } }]
          ]
        }
      ]
    };
  }
  // a camp scene without a camp set to play it on: Gran and Nib simply say it where you stand
  function plainTalk(R, shots) {
    const cast = troupe(R), { goblins, nib } = cast;
    const gran = cast.add(actor(goblinActor(R.stage.scene, GRAN()), { size: 1.02, name: 'Gran' }));
    const at = R.npc;
    gran.place(R.spot(at, .5, 0), R.yawTo(at, R.start)); nib.place(R.spot(at, -.9, -.4), R.yawTo(at, R.start));
    goblins.forEach((g, i) => { const p = R.spot(at, -.4 + i * .95, -2.6 - i % 2 * .4); g.place(p, R.yawTo(p, at)); g.face = gran; g.eyesOn = gran; });
    return {
      cast, dispose() {},
      shots: shots.filter(s => s.line).map((s, i) => {
        const a = s.who === 'Nib' ? nib : gran;
        return { who: s.who, line: s.line, dur: s.dur, speaker: a, cam: move({ points: () => [...body(gran), ...body(nib), headOf(goblins[0])], faces: () => [headOf(a)], yaw: i % 2 ? .4 : -.4, pitch: .16, min: 4 }), cues: [[0, () => { gran.set(a === gran ? 'talk' : 'idle'); nib.set(a === nib ? 'talk' : 'idle'); }]] };
      })
    };
  }

  /* ---------- running a scene ---------- */
  // 'tale' scenes come from the campaign being played (tales.js): S.book = { code(id), id(code), build(id) }
  const codeOf = (kind, id) => kind === 'tale' ? S.book?.code(id) ?? 0 : kind === 'arrive' ? 1000 + FLOOR_IDS.indexOf(id) : kind === 'payoff' ? 2000 + FLOOR_IDS.indexOf(id) : 3000 + SCENE_IDS.indexOf(id);
  const fromCode = c => c >= 5000 ? { kind: 'tale', id: S.book?.id(c) ?? null } : c >= 3000 ? { kind: 'play', id: SCENE_IDS[c - 3000] } : c >= 2000 ? { kind: 'payoff', id: FLOOR_IDS[c - 2000] } : { kind: 'arrive', id: FLOOR_IDS[c - 1000] };

  function begin(kind, id, stage, onEnd, build) {
    if (run) S.finish(true);
    const R = setStage(stage);
    let made;
    try {
      // learn the walls first, so nobody is stood inside one and the camera never looks through one
      const c = R.mark ?? R.npc;
      R.land = survey(stage, c, stage.reach ?? 17);
      made = build(R, S.tools);
    } catch (e) { console.warn('scene', kind, id, e); onEnd?.(); return false; }
    const hidden = (stage.hide ?? []).filter(o => o?.visible);
    for (const o of hidden) o.visible = false;
    run = { kind, id, code: codeOf(kind, id), R, made, onEnd, i: -1, t: 0, clock: 0, votes: new Set(), myVote: false, fx: makeSparks(stage.scene), hidden, typed: -1, poses: new Map(), stop: null, lens: null, hold: false };
    const u = dom();
    if (u) { u.root.hidden = false; u.release(); requestAnimationFrame?.(() => requestAnimationFrame?.(() => u.root.classList.remove('off'))); }
    if (typeof document !== 'undefined') document.body.classList.add('lg-scene');
    startShot(0);
    return true;
  }
  const shotNow = () => run.made.shots[run.i];
  const typeAt = s => s.typeAt ?? (s.line ? .25 : 0);
  const shotTime = s => s.line ? Math.max(s.dur, typeAt(s) + s.line.length / 34 + 1.5) : s.dur;
  function cuesUpTo(t, quiet) {
    const s = shotNow();
    for (; run.cue < (s.cues?.length ?? 0) && s.cues[run.cue][0] <= t; run.cue++) s.cues[run.cue][1](quiet);
  }
  function startShot(i) {
    // anything skipped over still happens, silently, so the stage is as it should be
    while (run.i >= 0 && run.i < i) { cuesUpTo(1e9, true); for (const a of run.made.cast.all) a.arrive(); run.i++; run.cue = 0; }
    run.i = i; run.cue = 0; run.t = 0; run.typed = -1; run.hold = false;
    for (const a of run.made.cast.all) a.talking = false;
    run.stop?.(); run.stop = null;
    const s = shotNow();
    run.cam = null; run.R.bad = 0;
    if (s.sfx) sfx(s.sfx);
    cuesUpTo(0, false);
    const u = ui;
    if (u) {
      u.low.replaceChildren();
      u.low.style.setProperty('--c', s.who ? s.ink ?? INK[s.who] ?? PEOPLE[run.id]?.color ?? '#ffd98a' : '#6a5896');
      if (s.card) { const c = el('div', 'lgc-card', u.low); el('small', '', c, s.card.small); el('strong', '', c, s.card.big); el('em', '', c, s.card.sub); }
      else { if (s.plus) el('span', 'lgc-plus', u.low, s.plus); if (s.who) el('b', '', u.low, s.who); run.words = el('p', '', u.low); }
      if (!s.line) run.words = null;
    }
  }
  function speak(s) {
    if (run.stop || !s.line) return;
    const vo = s.vo ?? VOICE[s.who] ?? PEOPLE[run.id]?.vo ?? [500, 10, 'square'];
    run.stop = babble(tone, vo, s.line) || (() => {});
  }

  S.finish = (silent = false, skipped = false) => {
    const r = run;
    if (!r) return;
    run = null;
    r.stop?.();
    if (r.delegate) { r.cleanup?.(); }
    else {
      r.made.dispose?.();
      for (const a of r.made.cast.all) a.dispose();
      r.fx.dispose();
      for (const o of r.hidden) o.visible = true;
      if (r.lens) { const c = r.lens.camera; c.fov = r.lens.fov; c.clearViewOffset(); c.updateProjectionMatrix(); }
      if (kit.see && r.see) kit.see.on.value = 0;
    }
    if (ui) { ui.root.classList.add('off'); ui.root.hidden = true; ui.low.replaceChildren(); ui.release(); ui.fill.style.width = '0'; ui.skip.firstChild.textContent = 'Skip'; }
    if (typeof document !== 'undefined') document.body.classList.remove('lg-scene');
    ended = { code: r.code, skipped: skipped ? 1 : 0 };
    if (!silent) r.onEnd?.();
  };

  /* ---------- the doors in ---------- */
  S.arrive = (id, stage, onEnd) => WORDS[id] ? begin('arrive', id, stage, onEnd, R => arrival(R, id)) : (onEnd?.(), false);
  S.payoff = (id, stage, onEnd) => WORDS[id] ? begin('payoff', id, stage, onEnd, R => payoff(R, id)) : (onEnd?.(), false);
  S.tale = (id, stage, onEnd) => {
    const build = stage && S.book?.build(id);
    return build ? begin('tale', id, stage, onEnd, build) : (onEnd?.(), false);
  };
  // what a campaign's scenes are built from
  S.tools = { actor, goblinActor, goblinParts, model, resident, troupe, marks, frame, poseOf, body, headOf, box, ease, back, sfx, VIEW, PEOPLE };
  S.book = null;
  S.play = (sceneId, stage, onEnd) => {
    if (sceneId === 'prologue') {
      const saga = stage.saga;
      if (!saga) return S.play('camp_plan', stage, onEnd);
      return delegate('prologue', stage, onEnd, ['spill', 'camp_plan']);
    }
    const def = SCENES[sceneId];
    if (!def) return onEnd?.(), false;
    if (def.boss) return begin('play', sceneId, stage, onEnd, R => bossScene(R, def.boss));
    if (stage.saga) return delegate(sceneId, stage, onEnd, [sceneId]);
    return begin('play', sceneId, stage, onEnd, R => plainTalk(R, CAMP[sceneId]));
  };
  // camp scenes are acted by the saga's own player on the saga's own camp
  function delegate(sceneId, stage, onEnd, list) {
    if (run) S.finish(true);
    for (const id of list) if (CAMP[id]) CINES[id] = { id, shots: CAMP[id] };
    const saga = stage.saga, me = { kind: 'play', id: sceneId, stage, code: codeOf('play', sceneId), delegate: saga, list, at: 0, onEnd, votes: new Set(), myVote: false, gate: null, borrowed: false };
    // the gate that lights for "First: a birthday."
    me.dropGate = () => { if (me.gate) { if (me.borrowed) me.gate.open(1); else me.gate.dispose(); me.gate = null; } };
    me.cleanup = () => { me.dropGate(); me.portals?.dispose(); if (saga.cine.active) { me.closing = true; saga.cine.skip(); } };
    run = me;
    const next = () => {
      if (run !== me || me.closing) return;
      if (me.at >= list.length) return S.finish(false);
      saga.cine.play(list[me.at++], next);
    };
    next();
    return true;
  }

  /* ---------- every frame ---------- */
  S.update = dt => {
    const r = run;
    if (!r) return;
    dt = Math.min(.1, Math.max(0, dt || 0));
    if (r.delegate) {
      const saga = r.delegate;
      r.t = (r.t ?? 0) + dt;
      if (saga.cine.id === 'camp_plan') {
        if (!r.gate && THREE && kit) {
          const standing = saga.camp.gates?.().find(g => g.id === 'birthday');
          if (standing) { r.gate = standing.gate; r.borrowed = true; }
          else {
            r.portals ??= createPortals(THREE, kit, { tone });
            r.gate = r.portals.build('birthday', { name: PEOPLE.birthday.name, colors: [PEOPLE.birthday.color, '#ffd23d', '#3a2a6a'] }, { x: -12.5, y: 0, z: -2.5, yaw: .6 });
            saga.camp.scene.add(r.gate.group);
          }
          r.lit = 0;
        }
        if (r.gate) { if (saga.cine.shot === 2) r.lit += dt; r.gate.open(clamp((r.lit - .8) / 1.2)); r.gate.update(dt, r.t, saga.camp.camera, null); }
      } else r.dropGate();
      return;
    }
    r.clock += dt; r.t += dt;
    let s = shotNow();
    const dur = shotTime(s);
    // a guest never runs ahead of the host: it holds on the end of the shot until the host moves on
    if (r.hold && isHost(r)) r.hold = false;                                 // the host left: this device turns the pages now
    if (r.t >= dur) {
      if (r.hold) r.t = dur;
      else if (r.i + 1 < r.made.shots.length) { startShot(r.i + 1); s = shotNow(); }
      else { S.finish(false); return; }
    }
    cuesUpTo(r.t, false);
    const typed = s.line ? clamp(Math.floor((r.t - typeAt(s)) * 34), 0, s.line.length) : 0;
    if (s.line && r.t >= typeAt(s)) speak(s);
    if (s.speaker) s.speaker.talking = !!s.line && r.t >= typeAt(s) && typed < s.line.length;
    if (run.words && typed !== r.typed) {
      r.typed = typed;
      const rest = document.createElement('i'); rest.textContent = s.line.slice(typed);
      run.words.replaceChildren(s.line.slice(0, typed), rest);
    }
    for (const a of r.made.cast.all) a.update(dt, r.clock);
    r.made.tick?.(dt, r.clock, r.fx);
    r.fx.step(dt);
    if (ui) {
      const k = ui.hold();
      ui.fill.style.width = clamp(k) * 100 + '%';
      if (k >= 1) { ui.release(); S.skip(); }
    }
    // votes may be complete because a mate left
    if (run === r && r.myVote && isHost(r)) tally();
  };

  /* ---------- the camera ---------- */
  S.camera = camera => {
    const r = run;
    if (!r || r.delegate) return false;
    const s = shotNow(), view = VIEW();
    if (!r.lens) r.lens = { camera, fov: camera.fov };
    camera.fov = view.fov;
    const H = 1000, Wd = H * view.aspect;
    camera.aspect = view.aspect;
    camera.setViewOffset(Wd, H, 0, (view.low - view.top) / 2 * H, Wd, H);
    camera.updateProjectionMatrix();
    for (const o of r.hidden) o.visible = false;             // the game shows its goblins afresh each frame
    r.cam ??= s.cam(r.R);
    const dur = shotTime(s), p = r.cam(clamp(r.t / dur));
    const drift = Math.sin(r.clock * .9) * .02, shake = r.made.shake?.() ?? 0;
    camera.position.set(p.pos.x + drift + (Math.random() - .5) * shake, p.pos.y + Math.sin(r.clock * 1.3) * .012 + (Math.random() - .5) * shake, p.pos.z + (Math.random() - .5) * shake);
    camera.lookAt(p.look.x, p.look.y, p.look.z);
    camera.updateMatrixWorld();
    for (const a of r.made.cast.all) a.camYaw = Math.atan2(camera.position.x - a.x, camera.position.z - a.z);
    // anything still between the lens and the actors melts away, as it does in play
    if (kit.see) { r.see = true; kit.see.on.value = r.R.bad ? 1 : 0; kit.see.eye.value.copy(camera.position); kit.see.focus.value.set(p.look.x, p.look.y, p.look.z); }
    return true;
  };

  /* ---------- advance, skip, and staying in step ---------- */
  const isHost = r => (r.R?.stage ?? r.stage)?.host?.() ?? S.host?.() ?? true;
  const voters = r => (r.R?.stage ?? r.stage)?.voters?.() ?? S.voters?.() ?? [];
  S.next = () => {
    const r = run;
    if (!r) return;
    if (r.delegate) return r.delegate.cine.next();
    const s = shotNow();
    if (s.line) {
      const full = typeAt(s) + s.line.length / 34;
      if (r.t < full) { cuesUpTo(full, false); r.t = full; S.update(0); return; }        // first tap: the whole line at once
    }
    if (!isHost(r) || r.hold) return;                                        // only the host turns the page
    if (r.i + 1 < r.made.shots.length) startShot(r.i + 1); else S.finish(false);
  };
  function tally() {
    const r = run;
    if (!r) return;
    const mates = voters(r), have = mates.filter(p => r.votes.has(p)).length + (r.myVote ? 1 : 0);
    if (ui) ui.skip.firstChild.textContent = mates.length && have ? `Skip ${have}/${mates.length + 1}` : 'Skip';
    if (r.myVote && mates.every(p => r.votes.has(p))) { if (r.delegate) { r.closing = true; r.delegate.cine.skip(); } if (run === r) S.finish(false, true); }
  }
  S.skip = () => { if (!run) return; run.myVote = true; if (ui) ui.skip.firstChild.textContent = 'Waiting…'; if (isHost(run)) tally(); };
  S.vote = peer => { if (!run) return; run.votes.add(peer); tally(); };
  Object.defineProperties(S, {
    active: { get: () => !!run }, id: { get: () => run?.id ?? null }, kind: { get: () => run?.kind ?? null },
    shot: { get: () => !run ? -1 : run.delegate ? run.delegate.cine.shot : run.i },
    myVote: { get: () => !!run?.myVote },            // guests send this; the host answers with vote(peer)
    hidesParty: { get: () => !!run && !run.delegate }
  });
  // [which scene, which shot (-1: it has ended), skipped]
  S.state = () => run ? [run.code, run.delegate ? (run.at - 1) * 10 + run.delegate.cine.shot : run.i, 0] : [ended.code, -1, ended.skipped];
  S.apply = arr => {
    if (!Array.isArray(arr) || !arr[0]) return null;
    const [code, shot, skipped] = arr, want = fromCode(code);
    if (!want.id) return null;
    if (shot < 0) { if (run?.code === code) { if (run.delegate) run.delegate.cine.skip(); if (run?.code === code) S.finish(false, !!skipped); } return { ...want, over: true }; }
    if (run?.code !== code && ended.code !== code && stageFor) { const st = stageFor(want); if (st) S[want.kind](want.id, st); }
    if (run?.code !== code) return { ...want, shot };
    run.hold = false;
    if (run.delegate) { let guard = 12; while (guard-- && run?.code === code && (run.at - 1) * 10 + run.delegate.cine.shot < shot) run.delegate.cine.next(); return { ...want, shot }; }
    if (shot > run.i && shot < run.made.shots.length) startShot(shot);
    if (!isHost(run)) run.hold = shot <= run.i;                                // never ahead of the host: wait on its page
    return { ...want, shot };
  };

  /* ---------- the resident, waiting on the floor through the calm ---------- */
  // team(): the goblins, so they can turn to whoever is nearest, wave and say their piece; ground(x, z): the floor,
  // so they only potter over to their broken thing when there is something to stand on; say(name, line, color).
  S.npc = (id, at, { scene, face, solved = false, team, ground, say } = {}) => {
    if (!LOOK[id] || !scene) return null;
    const a = resident(scene, id);
    const home = { x: at.x, y: at.y, z: at.z }, homeYaw = face ? Math.atan2(face.x - at.x, face.z - at.z) : 0;
    a.place(at, homeYaw);
    const thing = model(scene, (v, g) => THING[id](v, g, solved));
    // set down exactly where the arrival scene had it: `face` is the way the team came from
    let fx = 0, fz = -1;
    if (face) { const L = Math.hypot(at.x - face.x, at.z - face.z) || 1; fx = (at.x - face.x) / L; fz = (at.z - face.z) / L; }
    thing.position.set(at.x - fz * 1.85 - fx * .45, at.y, at.z + fx * 1.85 - fz * .45);
    if (face) thing.rotation.y = Math.atan2(face.x - thing.position.x, face.z - thing.position.z) * .6;
    thing.scale.setScalar(1.3);
    const [, , , , mood0, joy] = LOOK[id];
    // once said, the payoff scene has only just said thank you, so nothing is called then
    return S.keeper(a, thing, at, { face, solved, team, ground, say }, { name: PEOPLE[id].npc, color: PEOPLE[id].color, vo: PEOPLE[id].vo, line: solved ? '' : WORDS[id]?.go, mood0, joy });
  };
  // somebody waiting on a floor: they notice the team, call out once, and otherwise potter between their spot and their
  // thing (beside them; it may be missing). who: { name, color, vo, line, mood0, joy }
  S.keeper = (a, thing, at, { face, solved = false, team, ground, say } = {}, who = {}) => {
    const home = { x: at.x, y: at.y, z: at.z }, homeYaw = face ? Math.atan2(face.x - at.x, face.z - at.z) : 0;
    const spot = thing?.position ?? { x: at.x + Math.cos(homeYaw) * 1.85, y: at.y, z: at.z - Math.sin(homeYaw) * 1.85 };
    // half way to their thing: where they go to fuss over it
    const tx = spot.x - at.x, tz = spot.z - at.z, tl = Math.hypot(tx, tz) || 1;
    const work = { x: at.x + tx / tl * .9, y: at.y, z: at.z + tz / tl * .9 };
    const h = ground?.(work.x, work.z), canWalk = !ground || Number.isFinite(h) && Math.abs(h - at.y) < .2;
    const { mood0 = 'think', joy = 'cheer' } = who, seed = a.seed * 3;
    let last = null, close = false, greetT = 9, quiet = null, hushed = false, going = '';
    const go = (to, name) => { if (going === name) return; going = name; if (canWalk && Math.hypot(to.x - a.x, to.z - a.z) > .1) a.go(to, Math.hypot(to.x - a.x, to.z - a.z) / 1.3); };
    return {
      root: a.rig.root, actor: a, thing,
      pose(t, mood) {
        const dt = last === null ? .016 : clamp(t - last, 0, .1); last = t;
        let near = null, d = 8;
        for (const q of team?.() ?? []) { const e = Math.hypot(q.x - a.x, q.z - a.z); if (e < d && Math.abs((q.y ?? a.y) - a.y) < 2.5) { near = q; d = e; } }
        if (!close && d < 4.2) { close = true; greetT = 0; }
        else if (close && d > 6) close = false;
        greetT += dt;
        let m = 'idle', talking = false;
        if (near && d < 6) {                                   // somebody is here: stop, turn, and keep watching them
          if (a.path) a.place({ x: a.x, y: a.y, z: a.z });
          going = '';
          a.face = near; a.eyesOn = near;
          if (close && greetT < 1.3) m = 'wave';
          else if (close) {
            const line = who.line;
            if (!hushed && line) { hushed = true; say?.(who.name, line, who.color); try { quiet = babble(tone, who.vo, line); } catch {} }
            talking = !!line && greetT < 4.6;
            // once said, they fidget the way they are: worried, waving you on, or dancing for joy
            if (!talking) { const beat = (greetT + seed) % 9; m = solved ? (beat < 2.5 ? joy : 'idle') : beat < 1.8 ? 'point' : beat > 5 && beat < 7 ? mood0 : 'idle'; if (m === 'point') a.face = work; }
          }
        } else {                                               // nobody about: their own round, on the wall clock
          const beat = (Date.now() / 1000 + (who.name?.length ?? 0)) % 18;
          a.eyesOn = near;
          if (beat < 8) { go(work, 'work'); a.face = spot; m = solved ? (beat > 5 ? joy : 'nod') : beat < 3.5 ? mood0 : beat < 6 ? 'think' : 'point'; }
          else { go(home, 'home'); a.face = face ?? { x: a.x + Math.sin(homeYaw), z: a.z + Math.cos(homeYaw) }; m = beat < 13 ? 'look' : beat < 15.5 ? (solved ? 'wave' : 'sad') : 'idle'; }
        }
        a.talking = talking;
        a.set(mood ?? m);
        a.update(dt, t);
      },
      dispose() { quiet?.(); a.dispose(); scrap(thing); }
    };
  };

  /* ---------- three lessons in camp ---------- */
  let school = null;
  const taught = () => { try { return !!storage?.getItem('lg-taught'); } catch { return false; } };
  S.lesson = (dt, { me, swung = false, rolled = false, stage, words = s => s } = {}) => {
    if (!school) {
      if (taught() || !stage?.scene) return { step: 'done', prompt: '', at: null };
      const A = stage.anchors ?? {}, gran = A.gran ?? { x: -6.2, y: 0, z: -1 }, pot = A.pot ?? { x: -3.2, y: 0, z: -1.4 }, puddle = A.puddle ?? { x: -10.1, y: 0, z: -.7 };
      const scene = stage.scene;
      const potG = model(scene, (v, g) => { v(0, .3, 0, .66, .54, .66, '#3a3644', 'metal'); v(0, .3, 0, .74, .3, .74, '#4a4658', 'metal'); v(0, .6, 0, .82, .08, .82, '#a8a4b8', 'metal'); g(0, .66, 0, .52, .04, .52, '#8aff5a'); });
      potG.position.set(pot.x, pot.y + .28, pot.z); potG.rotation.z = 1.57;
      const pool = model(scene, (v, g) => { for (let i = -3; i <= 3; i++) { g(Math.sin(i * 2.1) * .2, .05 + (i & 1) * .006, i * .55, 1.9 - Math.abs(i) * .16, .06, .62, i & 1 ? '#8aff5a' : '#6ae84a'); } for (const [x, z] of [[.3, -.8], [-.4, .5], [.2, 1.4]]) g(x, .12, z, .2, .12, .2, '#d8ffb0'); });
      pool.position.set(puddle.x, puddle.y, puddle.z); pool.rotation.y = Math.atan2(-(gran.z - puddle.z), gran.x - puddle.x);
      const mark = model(scene, (v, g) => { g(0, .34, 0, .26, .5, .16, '#ffd23d'); for (const s of [-1, 1]) g(s * .17, .08, 0, .17, .46, .16, '#ffd23d', 'plain', 0, 0, -s * .75); });
      mark.scale.setScalar(1.9);                                                      // and a ring on the ground under it
      const hoop = model(scene, (v, g) => { for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; g(Math.sin(a) * 1.05, .06, Math.cos(a) * 1.05, .34, .05, .13, '#ffd23d', 'plain', 0, a); } });
      const u = dom();
      school = { step: 'move', t: 0, gran, pot, puddle, potG, pool, mark, hoop, fails: 0, up: -1, inside: false, fx: makeSparks(scene, 80), u };
    }
    const L = school;
    L.t += dt;
    let push = null, say = null;
    const near = (p, r) => me && Math.hypot(me.x - p.x, me.z - p.z) < r;
    if (L.step === 'move' && near(L.gran, 2)) { L.step = 'swing'; sfx('chime'); say = ['Gran', 'Nib dropped his pot. Give it a bonk, it stands right up.']; L.fx.add(L.gran.x, L.gran.y + 1.6, L.gran.z, ['#ffd23d', '#ffffff'], { n: 24, jit: 2.4, g: 4, size: .1 }); }
    else if (L.step === 'swing' && swung && near(L.pot, 2.2)) { L.step = 'roll'; L.up = 0; say = ['Gran', 'Stew on the path! Press ROLL to tumble over it.']; sfx('clang'); L.fx.add(L.pot.x, L.pot.y + .8, L.pot.z, ['#8aff5a', '#ffd23d', '#ffffff'], { n: 30, v: [0, 2, 0], jit: 2.6, g: 6, size: .12 }); }
    else if (L.step === 'roll' && me) {
      const inside = near(L.puddle, 1.15) || (Math.abs(me.x - L.puddle.x) < 1 && Math.abs(me.z - L.puddle.z) < 1.9);
      if (inside && rolled) L.over = true;
      if (inside && !L.over) {                                                // walking in only slides you back
        if (!L.inside) { L.inside = true; L.fails++; L.from = Math.sign(me.x - L.puddle.x) || 1; sfx('sad'); if (L.fails >= 3) say = ['Nib', 'Press ROLL!']; }
        push = { x: L.from * 6, z: 0 };
      } else L.inside = false;
      if (L.over && !inside) { L.step = 'done'; sfx('fanfare'); try { storage?.setItem('lg-taught', '1'); } catch {} }
    }
    if (L.up >= 0) { L.up += dt; const k = back(clamp(L.up / .5)); L.potG.rotation.z = 1.57 * (1 - k); L.potG.position.y = L.pot.y + .28 * (1 - k) + Math.sin(clamp(L.up / .5) * Math.PI) * .7; }
    const target = L.step === 'move' ? L.gran : L.step === 'swing' ? L.pot : L.step === 'roll' ? L.puddle : null;
    L.mark.visible = !!target;
    if (target) { L.mark.position.set(target.x, (target.y ?? 0) + (L.step === 'move' ? 2.35 : 1.2) + Math.abs(Math.sin(L.t * 4)) * .35, target.z); L.mark.rotation.y = L.t * 2.4; }
    L.hoop.visible = !!target;
    if (target) { L.hoop.position.set(target.x, target.y ?? 0, target.z); L.hoop.scale.setScalar(1 + Math.sin(L.t * 5) * .12); }
    L.fx.step(dt);
    const prompt = words({ move: 'Walk to Gran', swing: 'Bonk the pot', roll: 'Roll the puddle', done: '' }[L.step]);
    if (L.u) { L.u.prompt.hidden = !prompt || !!run; if (L.u.prompt.textContent !== prompt) L.u.prompt.textContent = prompt; }
    const out = { step: L.step, prompt, at: target, push, say };
    if (L.step === 'done' && (L.done = (L.done ?? 0) + dt) > 1.5) S.lessonEnd();
    return out;
  };
  S.lessonEnd = () => {
    if (!school) return;
    for (const g of [school.potG, school.pool, school.mark, school.hoop]) scrap(g);
    school.fx.dispose();
    if (school.u) school.u.prompt.hidden = true;
    school = null;
  };

  S.dispose = () => {
    S.finish(true);
    S.lessonEnd();
    ui?.root.remove(); ui?.prompt.remove(); ui?.style.remove(); ui = null;
    if (typeof removeEventListener === 'function') removeEventListener('keydown', onKey, true);
  };
  return S;
}
