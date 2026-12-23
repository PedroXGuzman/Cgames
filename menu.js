// The main menu: a goblin camp on a cliff edge with every story standing on the skyline.
// createMenu(THREE, opts) -> { show, hide, visible, update(dt,t), render(renderer), resize(w,h), setRoom(text),
//   setWaiting(n), setParty([{name,color,look}]), dispose }. Own THREE scene and camera, DOM buttons on top.
// opts: { kit, parent, nick, share, colors, colorNames, looks:[{title,list}], look, color,
//   goblin(colorIndex, look) -> {root, pose(t,emote), dispose?, legL?, legR?} (legs let them sit),
//   campaigns:[{id,name,tagline,blurb,palette,landmark,chapters}], floors:[{key,name}], arenas:[{name,blurb}],
//   progress() -> {id:{chapter,endings,done}}, tone, onPlay({mode,campaign,chapter,floor,arena}), onLook(look,color),
//   onKeys, hour? (fixes the sky's clock, for tests) }

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const pick = list => list[Math.random() * list.length | 0];
const SEATS = [-138, 126, -74, 74];                        // degrees round the fire: you first, then the party

/* ---------- title font (5 x 7) ---------- */
const FONT = {
  L: ['1....', '1....', '1....', '1....', '1....', '1....', '11111'],
  O: ['.111.', '11.11', '1...1', '1...1', '1...1', '11.11', '.111.'],
  T: ['11111', '11111', '..1..', '..1..', '..1..', '..1..', '..1..'],
  G: ['.1111', '11...', '1....', '1..11', '1...1', '11..1', '.111.'],
  B: ['1111.', '1...1', '1...1', '1111.', '1...1', '1...1', '1111.'],
  I: ['111', '.1.', '.1.', '.1.', '.1.', '.1.', '111'],
  N: ['1...1', '11..1', '11..1', '1.1.1', '1..11', '1..11', '1...1'],
  S: ['.1111', '11...', '1....', '.111.', '....1', '...11', '1111.']
};

/* ---------- the five landmarks: where they stand, what to frame, where their chapter lamps hang ---------- */
const PLACES = {
  beanstalk: { wide: [-34, -66, 1], tall: [-16, -88, .72, -6], cy: 13, hw: 9.5, hh: 25,
    lamps: [[-3.4, -5, 3], [3.6, 0, 3], [-3.8, 5.5, 3], [3.6, 11, 3], [-4.6, 18.5, 6.6], [0, 28.5, 4.5]] },
  egg: { wide: [-19, -55, .95], tall: [-13, -55, .56, -10], cy: 5.5, hw: 9.5, hh: 13,
    lamps: [[-6.6, -5, 7.6], [5, -1.5, 7.4], [-5.2, 2.5, 6.8], [5.4, 5.5, 5.4], [-5, 10, 2.5], [0, 16.6, 1]] },
  pot: { wide: [-1, -76, 1], tall: [1, -104, .8, -7], cy: 2, hw: 10.5, hh: 13,
    lamps: [[-8, -8, 6], [7.5, -5, 6.5], [-8.6, -.5, 4], [8.6, 2.5, 3.5], [-6, 8.2, 3], [0, 12.5, -2]] },
  keyhole: { wide: [19, -59, .95], tall: [17, -84, .66, -5], cy: 9, hw: 9.5, hh: 17,
    lamps: [[-7, -4, 5.5], [6.6, -1, 5.5], [-5, 3.5, 4.6], [5, 8, 4.4], [-4.4, 14, 4], [0, 24.5, 1]] },
  board: { wide: [38, -66, 1], tall: [12, -53, .48, -9], cy: 3, hw: 10.5, hh: 12.5,
    lamps: [[-6, -9, 2.5], [2.6, -5, 2.5], [-6.8, -.5, 7], [6.8, -.5, 7], [-7.4, 3.6, -3], [0, 13.5, 0]] }
};

/* ---------- little pixel emblems for the story buttons ---------- */
const EMBLEMS = {
  beanstalk: [['.....ww.....', '...wwwwww...', '..wpppwwww..', '.....g......', '...ll.g.....', '....llgg....', '......g.ll..', '......ggll..', '.....gg.....', '.ll..g......', '..llgg......', '.....ggg....'], { w: '#ffffff', p: '#c9a0ff', g: '#3fbf52', l: '#8cf06a' }],
  egg: [['.....cc.....', '....cccc....', '...cctccc...', '..ccccccpc..', '..cpcccccc..', '.cccccctccc.', '.cctccccccc.', '.ccccpccccc.', '..cccccctc..', '.bnnnnnnnnb.', 'bbbnnnnnnbbb', 'uu.uuuuuu.uu'], { c: '#fff0d0', t: '#3fd0c0', p: '#ff8ab0', n: '#c08040', b: '#8a5a2b', u: '#4aa8ff' }],
  keyhole: [['....vvvv....', '..vvvvvvvv..', '.vvvyyyyvvv.', '.vvyyyyyyvv.', '.vvyyyyyyvv.', '.vvvyyyyvvv.', '.vvvvyyvvvv.', '.vvvyyyyvvv.', '.vvvyyyyvvv.', '.vvyyyyyyvv.', '.vvvvvvvvvv.', 'vvvvvvvvvvvv'], { v: '#5b3f9a', y: '#ffe27a' }],
  board: [['...rr.......', '..rrrr..ww..', '...rr..wkwk.', '...rr..wwww.', '..rrrr.wkwk.', '.rrrrrr.ww..', 'gggggggggggg', 'gwkwkwkwkwkg', 'gkwkwkwkwkwg', 'gggggggggggg', '.....kk.....', '.....ww.....'], { r: '#ff4d6d', w: '#fff6e0', k: '#6a3fa0', g: '#ffc83d' }],
  pot: [['...s...s....', '..s...s..n..', '...s...s.n..', '..........n.', 'iiiiiiiiiiii', 'ioogooooogoi', '.iiiiiiiiii.', 'iiiiiiiiiiii', '.iiiiiiiiii.', '..iiiiiiii..', '.f.ff..ff.f.', 'ffyffyyffyff'], { s: '#dfe8ff', n: '#c08040', i: '#4a4a62', o: '#ff9a2a', g: '#8cf06a', f: '#ff5a1a', y: '#ffd23d' }]
};

/* ---------- sky by the clock: [hour, top, horizon, cloud, ambient, ambientI, light, lightI, stars, fire] ---------- */
const DAY = [
  [0, '#070822', '#35286c', '#5a4a90', '#988ee6', 2.3, '#b0c4ff', 1.35, 1, 1.25],
  [5, '#0e1038', '#4a3478', '#685090', '#988ce0', 2.2, '#bcb4ff', 1.2, .8, 1.2],
  [6.5, '#3b4ea8', '#ffab8c', '#ffd0c4', '#c0a8d8', 1.9, '#ffc48c', 1.5, .15, .9],
  [9, '#2f7ee0', '#bde8ff', '#ffffff', '#c8d8f8', 2.15, '#fff2d0', 1.8, 0, .7],
  [16, '#2f74d8', '#cfe6ff', '#fff6ee', '#ccd4f0', 2.1, '#ffeac0', 1.8, 0, .7],
  [18.5, '#33246c', '#ff7c4e', '#ff9c8c', '#b090d0', 1.8, '#ff9a52', 1.7, .3, 1.05],
  [20.5, '#0c0d32', '#4a2c74', '#6a4a90', '#988ee4', 2.3, '#b0c4ff', 1.35, .9, 1.25],
  [24, '#070822', '#35286c', '#5a4a90', '#988ee6', 2.3, '#b0c4ff', 1.35, 1, 1.25]
];

const CSS = `
.lgm{position:fixed;inset:0;z-index:6;pointer-events:none;overflow:hidden;color:#fff6e0;font:800 14px var(--ui,"Nunito",ui-rounded,system-ui,sans-serif);
  --st:env(safe-area-inset-top,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--sl:env(safe-area-inset-left,0px);--fd:var(--display,"Lilita One",ui-rounded,system-ui,sans-serif);text-align:center}
.lgm[hidden],.lgm [hidden]{display:none!important}
.lgm *{box-sizing:border-box;margin:0;padding:0}
.lgm button,.lgm select{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;pointer-events:auto}
.lgm :focus-visible{outline:3px solid #7ee0ff;outline-offset:2px}
.lgm-touch{position:absolute;inset:0;pointer-events:auto;touch-action:none}
.lgm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.lgm-btn{border:3px solid #0a0712;border-radius:13px;background:linear-gradient(#6c55a8,#40306c);box-shadow:inset 0 2px 0 rgba(255,255,255,.22),0 4px 0 #120b24;min-height:42px;padding:5px 8px;line-height:1.15;text-shadow:0 1px 0 #120b24}
.lgm-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #120b24}
.lgm .lgm-play{display:block;width:100%;min-height:58px;padding:5px 12px 7px;border:3px solid #0a0712;border-radius:18px;background:linear-gradient(#fff08a 0,#ffd23d 45%,#ffa412);color:#2a1600;font:400 27px/1 var(--fd);letter-spacing:1px;text-shadow:0 1px 0 #fff3a8;box-shadow:inset 0 2px 0 #fff8c8,0 5px 0 #a96b00,0 9px 0 #0a0712}
.lgm .lgm-play small{display:block;margin-top:3px;font:900 11.5px/1.2 var(--ui,"Nunito",system-ui,sans-serif);letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lgm .lgm-play:active{transform:translateY(5px);box-shadow:0 1px 0 #a96b00,0 4px 0 #0a0712}
.lgm-shine{animation:lgm-shine 2.6s ease-in-out infinite}
@keyframes lgm-shine{0%,70%,100%{filter:none;scale:1}80%{filter:brightness(1.18);scale:1.035}}
.lgm-home{position:absolute;display:flex;flex-direction:column;gap:9px;left:50%;translate:-50% 0;bottom:calc(var(--sb) + 8px);width:min(100% - 20px,370px);transition:opacity .25s,transform .3s}
.lgm-join{background:linear-gradient(#5cf29a,#1f9e62)!important;color:#06240f;text-shadow:none;animation:lgm-shine 1.4s infinite}
.lgm-row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:4px}
.lgm-row .lgm-btn{font-size:13px}
.lgm .lgm-slot input,.lgm .lgm-slot #nick{display:block;width:100%;margin:0;pointer-events:auto;font:800 16px var(--ui,system-ui);background:rgba(10,7,18,.82);color:#fff6e0;border:2px solid #6a5896;border-radius:12px;padding:6px 10px;text-align:center;user-select:text;-webkit-user-select:text;touch-action:auto}
.lgm-foot{display:flex;align-items:center;justify-content:center;gap:8px;min-height:18px}
.lgm-room{font-size:11.5px;line-height:1.35;color:#e8dcff;text-shadow:0 1px 3px #000,0 0 6px #000}
.lgm-foot claude-share{pointer-events:auto;display:flex;margin:0}
.lgm-keys{font-size:11px;min-height:28px!important;padding:2px 10px!important;white-space:nowrap}
.lgm-panel{position:absolute;display:flex;flex-direction:column;pointer-events:auto;background:linear-gradient(rgba(46,33,78,.94),rgba(17,11,32,.96));border:3px solid #0a0712;box-shadow:0 0 0 2px #7a66ac inset,0 0 36px rgba(0,0,0,.55);transition:transform .34s cubic-bezier(.2,1.15,.35,1),visibility .34s}
.lgm-head{display:flex;gap:6px;padding:8px 10px 4px}
.lgm-head .lgm-back{width:44px;flex:none;font:400 24px/1 var(--fd)}
.lgm-tabs{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#0a0712;border-radius:13px;padding:3px}
.lgm-tabs button{border:0;border-radius:10px;background:none;color:#b7a9da;min-height:36px}
.lgm-tabs button[aria-selected=true]{background:linear-gradient(#8a72c8,#5d4894);color:#fff;box-shadow:inset 0 2px 0 rgba(255,255,255,.25)}
.lgm-body{flex:1;min-height:0;overflow:auto;padding:6px 10px 8px;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.lgm-end{padding:4px 12px calc(var(--sb) + 13px)}
.lgm-end .lgm-play{min-height:52px;font-size:25px}
.lgm-camps{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.lgm-camps button{position:relative;border:3px solid #0a0712;border-radius:12px;background:linear-gradient(var(--a),var(--b));padding:4px 1px 3px;min-width:0}
.lgm-camps canvas{width:36px;height:36px;image-rendering:pixelated;display:block;margin:0 auto;filter:drop-shadow(0 2px 0 rgba(0,0,0,.55))}
.lgm-camps span{display:block;font:900 10px/1.1 var(--ui,system-ui);text-shadow:0 1px 2px #000,0 0 3px #000;white-space:nowrap;overflow:hidden}
.lgm-camps button[aria-pressed=true]{border-color:#fff;box-shadow:0 0 12px var(--c);transform:translateY(-2px)}
.lgm-camps i{position:absolute;right:-4px;top:-6px;font:normal 15px/1 var(--fd);color:#ffd23d;text-shadow:0 1px 0 #000,0 0 3px #000}
.lgm h2{font:400 21px/1.1 var(--fd);color:var(--c,#ffc83d);margin-top:9px;text-shadow:0 2px 0 #0a0712}
.lgm-tagline{font-size:12.5px;line-height:1.3;margin-top:2px}
.lgm-blurb{font-size:11.5px;line-height:1.35;color:#c4b6e8;margin-top:3px}
.lgm-prog{font-size:11px;color:#ffd97a;margin-top:4px}
.lgm-chapters{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px}
.lgm-chapters button{display:flex;align-items:center;gap:6px;text-align:left;font-size:12px;min-height:40px;padding:3px 6px}
.lgm-chapters b{flex:none;width:22px;height:22px;border-radius:7px;background:#0a0712;display:grid;place-items:center;font:400 14px var(--fd);color:#ffd23d}
.lgm-chapters span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.1}
.lgm-chapters button[aria-pressed=true]{background:linear-gradient(#ffdf6a,#e9950c);color:#2a1600;text-shadow:none}
.lgm-chapters button:disabled{opacity:.45;cursor:default}
.lgm-swatches{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
.lgm-swatches button{aspect-ratio:1;max-height:46px;width:100%;border-radius:10px;border:3px solid #0a0712;box-shadow:inset 0 3px 0 rgba(255,255,255,.3),inset 0 -4px 0 rgba(0,0,0,.25)}
.lgm-swatches button[aria-pressed=true]{border-color:#fff;transform:scale(1.14)}
.lgm-looks{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:8px}
.lgm-pick{display:flex;align-items:center;justify-content:space-between;background:rgba(10,7,18,.65);border-radius:12px;padding:3px;min-width:0}
.lgm-pick span{font-size:12px;line-height:1.15;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.lgm-pick small{display:block;font-size:9px;color:#b7a9da;text-transform:uppercase}
.lgm-pick button{flex:none;width:36px;height:36px;border:0;border-radius:9px;background:#5d4894;font-size:21px;line-height:1}
.lgm-surprise{width:100%;margin-top:9px!important}
.lgm-body .lgm-slot{margin-top:9px}
.lgm-modes{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:2px}
.lgm-modes button{min-height:58px;text-align:center;background:linear-gradient(160deg,var(--a),var(--b))}
.lgm-modes b{display:block;font:400 18px/1.1 var(--fd)}
.lgm-modes small{display:block;font-size:10.5px;line-height:1.2;margin-top:2px}
.lgm-modes button[aria-pressed=true]{border-color:#fff;box-shadow:0 0 14px rgba(255,255,255,.55)}
.lgm-detail{margin-top:10px;font-size:12px;line-height:1.4;color:#e8dcff}
.lgm-detail select{display:block;width:100%;margin-top:6px;font:800 15px var(--ui,system-ui);background:#0a0712;border:2px solid #6a5896;border-radius:11px;padding:8px}
.lgm-arenas{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:6px}
.lgm-arenas button{font-size:12px}
.lgm-arenas small{display:block;font-size:10px;color:#d4c8f4;line-height:1.2}
.lgm-arenas button[aria-pressed=true]{background:linear-gradient(#ffdf6a,#e9950c);color:#2a1600;text-shadow:none}
.lgm-arenas button[aria-pressed=true] small{color:#3a2400}
.lgm-tags{position:absolute;inset:0;pointer-events:none}
.lgm-tag{position:absolute;left:0;top:0;translate:-50% -100%;white-space:nowrap;font:400 14px var(--fd);text-shadow:0 2px 0 #0a0712,0 0 4px #000}
.lgm-say{background:#fff6e0;color:#1c1230;text-shadow:none;border:3px solid #0a0712;border-radius:10px;padding:1px 7px;font-size:13px;animation:lgm-pop .25s cubic-bezier(.2,1.7,.4,1)}
@keyframes lgm-pop{from{scale:.3;opacity:0}}
.lgm-skip{position:absolute;left:0;right:0;bottom:calc(var(--sb) + 14px);font-size:12px;letter-spacing:2px;color:#fff6e0;text-shadow:0 0 6px #000;opacity:.8}
.lgm-fade{position:absolute;inset:0;background:#05030c;pointer-events:none;opacity:0}
/* tall screens: sheet at the bottom */
.lgm.is-tall .lgm-panel{left:0;right:0;bottom:0;height:56%;border-radius:22px 22px 0 0;border-width:3px 0 0;margin:0 auto}
.lgm.is-tall.is-home .lgm-panel{transform:translateY(105%);visibility:hidden}
/* wide screens: panel at the side */
.lgm.is-wide .lgm-panel{top:0;bottom:0;right:0;width:min(400px,50%);padding-right:var(--sr);border-width:0 0 0 3px;border-radius:20px 0 0 20px}
.lgm.is-wide .lgm-head{padding-top:calc(var(--st) + 7px)}
.lgm.is-wide.is-home .lgm-panel{transform:translateX(105%);visibility:hidden}
.lgm:not(.is-home) .lgm-home,.lgm.is-intro .lgm-home{opacity:0;visibility:hidden;transform:translateY(20px)}
/* short and wide: a phone on its side */
@media (max-height:700px){.lgm.is-tall .lgm-blurb{display:none}.lgm.is-tall .lgm-panel{height:59%}.lgm.is-tall h2{margin-top:6px}}
.lgm.is-short .lgm-home{left:auto;right:calc(var(--sr) + 10px);translate:none;top:var(--st);bottom:var(--sb);width:min(262px,42%);justify-content:center;gap:8px}
.lgm.is-short .lgm-row .lgm-btn{font-size:12px;padding:3px 2px}
.lgm.is-short .lgm-play{min-height:54px}
.lgm.is-short .lgm-head{padding-bottom:2px}
.lgm.is-short .lgm-body{padding-top:4px}
.lgm.is-short .lgm-end{padding-top:2px;padding-bottom:calc(var(--sb) + 10px)}
.lgm.is-short .lgm-end .lgm-play{min-height:46px;font-size:22px}
.lgm.is-short h2{font-size:17px;margin-top:5px}
.lgm.is-short .lgm-blurb{display:none}
.lgm.is-short .lgm-camps canvas{width:28px;height:28px}
.lgm.is-short .lgm-chapters button{min-height:36px}
.lgm.is-short .lgm-swatches button{max-height:34px}
.lgm.is-short .lgm-looks{margin-top:6px}
.lgm.is-short .lgm-pick button{width:32px;height:32px}
.lgm.is-short .lgm-modes button{min-height:50px}
/* tablets and desktops */
.lgm.is-big .lgm-home{width:430px;bottom:calc(var(--sb) + 22px)}
.lgm.is-big.is-wide .lgm-home{display:grid;grid-template-columns:1fr 1fr;width:min(780px,92%);gap:9px 14px;align-items:center;bottom:calc(var(--sb) + 8px)}
.lgm.is-big.is-wide .lgm-join,.lgm.is-big.is-wide .lgm-foot{grid-column:1/-1}
.lgm.is-big.is-wide .lgm-row{margin:0}
.lgm.is-big .lgm-play{font-size:34px;min-height:72px}
.lgm.is-big .lgm-play small{font-size:14px}
.lgm.is-big .lgm-row .lgm-btn{font-size:16px;min-height:50px}
.lgm.is-big .lgm-room{font-size:13px}
.lgm.is-big.is-wide .lgm-panel{width:440px}
.lgm.is-big.is-tall .lgm-panel{height:47%;max-width:640px;border-width:3px 3px 0}
.lgm.is-big .lgm-body{padding:8px 18px}
.lgm.is-big .lgm-camps canvas{width:48px;height:48px}
.lgm.is-big .lgm-camps span{font-size:12px}
.lgm.is-big h2{font-size:28px}
.lgm.is-big .lgm-tagline{font-size:15px}
.lgm.is-big .lgm-blurb{font-size:13px}
.lgm.is-big .lgm-chapters button{min-height:50px;font-size:14px}
.lgm.is-big .lgm-pick span{font-size:15px}
.lgm.is-big .lgm-pick button{width:44px;height:44px}
.lgm.is-big .lgm-modes button{min-height:76px}
.lgm.is-big .lgm-detail{font-size:14px}
@media (prefers-reduced-motion:reduce){.lgm *{animation:none!important;transition:none!important}}
`;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (cls, text, onclick) => { const b = el('button', cls, text); b.type = 'button'; if (onclick) b.onclick = onclick; return b; };

export function createMenu(THREE, opts) {
  const { kit, parent = document.body, nick = null, share = null, colors, colorNames = [], looks = [], goblin,
    campaigns = [], floors = [], arenas = [], progress = () => ({}), tone = () => {}, onPlay = () => {}, onLook = () => {}, onKeys = null } = opts;
  const look = [...(opts.look ?? [0, 0, 0, 0, 0, 0])];
  let color = opts.color ?? 0;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .1, 900);
  scene.fog = new THREE.Fog('#35286c', 45, 230);
  scene.add(camera);
  const rnd = seeded(20931), rr = (a, b) => a + rnd() * (b - a);
  const ownGeo = [], ownMat = [];
  const own = m => (ownMat.push(m), m), geo = g => (ownGeo.push(g), g);
  let boxCount = 0;

  /* ---------- building blocks ---------- */
  function model(fn, dense = .8, parentObj = scene, litMat = kit.MATS.body, glowMat = kit.MATS.glow) {
    const g = new THREE.Group(), b = kit.builder(dense), l = kit.builder(dense);
    fn(b, l);
    boxCount += b.size + l.size;
    for (const [bb, mat] of [[b, litMat], [l, glowMat]]) { const m = bb.mesh(g, mat); if (m) ownGeo.push(m.geometry); }
    parentObj.add(g);
    return g;
  }
  // a roundish slab: three crossed boxes, tops a hair apart so they never flicker
  function disc(b, x, y, z, r, h, c, kind = 'plain') {
    b.box(x, y, z, r * 2, h, r * 1.1, c, kind);
    b.box(x, y - .012, z, r * 1.1, h, r * 2, c, kind);
    b.box(x, y - .024, z, r * 1.56, h, r * 1.56, c, kind, 0, Math.PI / 4);
  }
  function ring(b, x, y, z, r, n, w, h, d, c, kind = 'plain', turn = 0) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + turn; b.box(x + Math.sin(a) * r, y, z + Math.cos(a) * r, w, h, d, typeof c === 'function' ? c(i) : c, kind, 0, a); }
  }
  // stepped pyramid roof
  function roof(b, x, y, z, w, h, c, steps = 4, kind = 'roof') {
    for (let i = 0; i < steps; i++) { const s = w * (1 - i / steps); b.box(x, y + (i + .5) * h / steps, z, s, h / steps + .02, s, c, kind); }
  }

  /* ---------- the sky: banded, dithered, with sun or moon, stars and night ribbons ---------- */
  const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(.3, .3, -1).normalize() }, stars: { value: 0 }, time: { value: 0 }, moon: { value: 1 } };
  const sky = new THREE.Mesh(geo(new THREE.SphereGeometry(520, 24, 16)), own(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, hor, low, sun, sunDir; uniform float stars, time, moon; varying vec3 vD;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vD);
        vec2 c = mod(floor(gl_FragCoord.xy), 4.0);
        float dith = mod(c.x * 2.0 + c.y * 3.0, 4.0) * 0.25 + mod(c.x + c.y * 2.0, 4.0) * 0.0625 - 0.47;
        float k = clamp((d.y - 0.01) * 2.3, 0.0, 1.0);
        k = floor(k * 16.0 + 0.5 + dith * 0.9) / 16.0;
        vec3 col = mix(hor, top, pow(k, 0.75));
        if (d.y < 0.0) col = mix(hor, low, clamp(floor(-d.y * 40.0 + dith) / 8.0, 0.0, 1.0));
        float a = max(0.0, dot(d, sunDir));
        col += sun * (pow(a, 60.0) * 0.3 + pow(a, 7.0) * 0.1);
        vec3 cell = normalize(floor(d * 120.0) + 0.5);
        float disc = dot(cell, sunDir);
        if (disc > 0.99905 && !(moon > 0.5 && dot(cell, normalize(sunDir + vec3(0.03, 0.02, 0.0))) > 0.99915)) col = mix(sun, vec3(1.0), 0.6);
        if (stars > 0.0 && d.y > 0.03) {
          vec3 s = floor(d * 105.0); float r = hash(s);
          if (r > 0.992) col += vec3(stars * (0.55 + 0.45 * sin(time * 2.2 + r * 900.0))) * clamp(d.y * 7.0, 0.0, 1.0);
          float wob = 0.05 * sin(d.x * 7.0 + time * 0.22) + 0.025 * sin(d.x * 19.0 - time * 0.15);
          float band = d.y - 0.27 - wob;
          if (band > 0.0 && band < 0.1) col += vec3(0.08, 0.34, 0.3) * stars * floor((1.0 - band / 0.1) * 4.0 + dith) / 4.0 * (0.6 + 0.4 * sin(d.x * 31.0 + time * 0.5));
        }
        gl_FragColor = vec4(col, 1.0);
      }`
  })));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  const hemi = new THREE.HemisphereLight('#8a80d8', '#4a3a58', 1.6), sunLight = new THREE.DirectionalLight('#ffd9a0', 1.4);
  sunLight.position.set(-4, 8, 6);
  const fireLight = new THREE.PointLight('#ff9a3c', 9, 17, 1.25);
  fireLight.position.set(0, 1.15, 0);
  const keyLight = new THREE.PointLight('#fff0d8', 0, 9, 1.2);        // lights whoever is on the turntable
  scene.add(hemi, sunLight, fireLight, keyLight);

  /* ---------- far mountains, sea of cloud, drifting clouds ---------- */
  const mountainMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const snowMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  model((b, l) => {
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * TAU + rr(-.04, .04), r = rr(290, 330), h = rr(20, 62), w = rr(30, 52), x = Math.sin(a) * r, z = Math.cos(a) * r;
      for (let s = 0; s < 5; s++) b.box(x, -34 + h * (s + .5) / 5, z, w * (1 - s * .18), h / 5 + .3, w * (1 - s * .18), '#ffffff', 'plain', 0, a);
      if (h > 40) l.box(x, -34 + h * 1.03, z, w * .14, h * .07, w * .14, '#ffffff', 'plain', 0, a);
    }
  }, .02, scene, mountainMat, snowMat);
  const seaMat = own(new THREE.MeshBasicMaterial({ color: '#4a3c80' }));
  const sea = new THREE.Mesh(geo(new THREE.BoxGeometry(1100, 2, 1100)), seaMat);
  sea.position.y = -21; scene.add(sea);
  const cube = geo(new THREE.BoxGeometry(1, 1, 1));
  const dummy = new THREE.Object3D();
  const cloudMat = own(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#000000' }));
  function cloudField(list) {                               // [x, y, z, size] -> one instanced mesh of puffs
    const parts = [];
    for (const [x, y, z, s] of list) {
      parts.push([x, y, z, s * 2.4, s * .55, s * 1.4]);
      for (let k = 0; k < 4; k++) { const w = s * rr(.6, 1.35); parts.push([x + rr(-1, 1) * s, y + rr(.15, .55) * s, z + rr(-.6, .6) * s, w, w * rr(.4, .62), w * rr(.6, .95)]); }
    }
    const m = new THREE.InstancedMesh(cube, cloudMat, parts.length);
    parts.forEach(([x, y, z, w, h, d], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(w, h, d); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.computeBoundingSphere();
    boxCount += parts.length; scene.add(m);
    return m;
  }
  const clouds = cloudField(Array.from({ length: 120 }, (_, i) => {       // the sea of cloud, then a few high ones
    const a = i * 2.39996, r = 13 + Math.sqrt(i / 120) * 175;
    return [Math.sin(a) * r, -18.6 + rr(-.9, .9), Math.cos(a) * r - 25, rr(4.5, 11)];
  }).concat([[-95, 34, -170, 9], [-48, 46, -190, 6], [22, 52, -185, 7], [66, 30, -160, 10], [110, 44, -140, 8], [-130, 20, -80, 9], [125, 18, -60, 8]]));

  /* ---------- the cliff the camp sits on ---------- */
  const EDGE = -4.9;                                        // north edge of the camp
  model(b => {
    const grass = ['#5f9a4a', '#56904a', '#679f48'];
    const slabs = [[0, 2.2, 15.4, 12.4], [0, -3.4, 12.4, 2.6], [-8.4, 3, 3.4, 9], [8.4, 3.4, 3.4, 8.6], [0, 11, 21, 6], [0, 20, 30, 12]];
    slabs.forEach(([x, z, w, d], i) => b.box(x, -.3 - i * .006, z, w, .6, d, grass[i % 3], 'fur'));
    for (let x = -6; x <= 6; x += 1.3) b.box(x + rr(-.2, .2), -.14, EDGE + rr(.05, .3), rr(.9, 1.5), .3, rr(.3, .7), grass[rnd() * 3 | 0], 'leaf');
    // rock strata stepping down into the clouds, never a gap
    const rock = ['#7a6480', '#66526e', '#54415c', '#44344e', '#382a42'];
    for (let s = 0; s < 11; s++) {
      const y = -.6 - s * 2 - 1, inset = s * .18, c = rock[Math.min(4, s >> 1)];
      b.box(0, y, 8.6 - inset / 2, 19.6 - s * .7, 2.04, 26.8 - inset, c, 'stone');
      for (let x = -9; x <= 9; x += 2.25) b.box(x * (1 - s * .025) + rr(-.3, .3), y + rr(-.3, .3), EDGE + .05 + rr(-.35, .45) + inset * .4, rr(1.5, 2.5), rr(1.4, 2.4), rr(.8, 1.7), rock[Math.min(4, (s >> 1) + (rnd() < .4 ? 1 : 0))], rnd() < .3 ? 'crack' : 'stone');
      if (s % 3 === 1) for (let k = 0; k < 4; k++) b.box(rr(-8, 8), y + 1, EDGE + rr(-.1, .5), rr(.6, 1.6), .18, .7, '#4f7f48', 'leaf');
    }
    // beaten earth round the fire and a path down to the front
    disc(b, 0, -.02, .05, 2.5, .08, '#9a7a52', 'sand');
    disc(b, -.3, -.035, 2.9, 1.25, .08, '#92734e', 'sand');
    disc(b, .25, -.05, 4.9, 1.4, .08, '#8a6c4a', 'sand');
    disc(b, -.2, -.065, 7, 1.5, .08, '#846646', 'sand');
    // fence of rope along the drop
    for (let x = -5.6; x <= 5.7; x += 1.6) {
      if (Math.abs(x) < .9) continue;                        // the view through the middle stays open
      b.box(x, .34, EDGE + .35, .17, .72, .17, '#7a5030', 'wood', 0, rr(-.3, .3), rr(-.06, .06)); b.box(x, .73, EDGE + .35, .24, .1, .24, '#5a3a24', 'wood');
      if (Math.abs(x + .8) > 1.1 && x + 1.6 < 5.8) b.box(x + .8, .52, EDGE + .35, 1.5, .06, .06, '#d8b878', 'cloth', 0, 0, rr(-.02, .02));
    }
    // flowers and tufts only round the rim
    const bloom = ['#ff7ad1', '#ffd23d', '#e8f0ff', '#ff5a6e', '#7ad8ff'];
    const tufts = [[-5.3, -4.2], [-4.2, -4.4], [-2, -4.5], [1.7, -4.45], [3.9, -4.3], [5.5, -3.9], [-7.2, -.6], [-7.6, 2.6], [-6.8, 5], [7.3, 1.6], [7.7, 4.4], [6.6, 6.4], [-5.2, 7.2], [4.6, 7.6]];
    for (const [x, z] of tufts) for (let k = 0; k < 5; k++) {
      const px = x + rr(-.45, .45), pz = z + rr(-.35, .35), h = rr(.12, .3);
      b.box(px, h / 2, pz, .07, h, .07, '#8ac45a', 'leaf');
      if (k < 2) b.box(px, h + .05, pz, .13, .11, .13, bloom[(k + tufts.length + (x * 3 | 0) + 40) % 5]);
    }
  }, .75);

  /* ---------- the camp itself ---------- */
  const DAIS_YAW = -.62, DAIS = [-3.55, .3, 2.45], HATCH = [3.35, 0, 2.75], ARENA = [-4.9, 0, -2.3], DUMMY = [4.3, 0, .9];
  model((b, l) => {
    // campfire: stone ring and a tepee of logs
    ring(b, 0, .11, 0, .72, 11, .34, .26, .25, i => i % 2 ? '#8d8794' : '#6f6978', 'stone');
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; b.box(Math.sin(a) * .27, .3, Math.cos(a) * .27, .15, .15, .72, '#5a3420', 'bark', .62, a); l.box(Math.sin(a) * .08, .42, Math.cos(a) * .08, .11, .11, .2, '#ff8a2a', 'crack', .62, a); }
    l.box(0, .09, 0, .72, .09, .72, '#ff6a1a', 'crack');
    // log seats
    for (const deg of SEATS) {
      const a = deg * Math.PI / 180, x = Math.sin(a) * 2.2, z = Math.cos(a) * 2.2;
      b.box(x, .17, z, 1.04, .34, .42, '#6b4326', 'bark', 0, a);
      for (const s of [-1, 1]) { b.box(x + Math.cos(a) * s * .53, .17, z - Math.sin(a) * s * .53, .05, .28, .34, '#d8a868', 'wood', 0, a); }
    }
    // the turntable: a ring of old stones with little runes and two lamp posts
    disc(b, DAIS[0], .09, DAIS[2], 1.02, .18, '#6f6888', 'stone');
    disc(b, DAIS[0], .24, DAIS[2], .8, .13, '#8a84a8', 'stone');
    ring(l, DAIS[0], .2, DAIS[2], .99, 10, .12, .05, .06, '#c9a0ff', 'rune', .1);
    for (const s of [-1, 1]) {
      const x = DAIS[0] + s * 1.18, z = DAIS[2] - .55;
      b.box(x, .62, z, .11, 1.24, .11, '#5a3a24', 'wood'); b.box(x, 1.3, z, .27, .07, .27, '#2a2030', 'metal'); b.box(x, 1.58, z, .25, .06, .25, '#2a2030', 'metal');
      l.box(x, 1.44, z, .19, .21, .19, '#ffd27a');
    }
    // the dungeon hatch frame (its lid is separate) with a dark stair inside
    const [hx, , hz] = HATCH;
    for (const [dx, dz, w, d] of [[0, -.62, 1.5, .2], [0, .62, 1.5, .2], [-.66, 0, .2, 1.06], [.66, 0, .2, 1.06]]) b.box(hx + dx, .1, hz + dz, w, .22, d, '#7a748a', 'stone');
    b.box(hx, .015, hz, 1.14, .05, 1.06, '#0b0712');
    for (let i = 0; i < 3; i++) l.box(hx, .05 + i * .002, hz - .3 + i * .28, .9 - i * .14, .02, .12, ['#2a1450', '#4a2480', '#7a3ac0'][i]);
    for (const s of [-1, 1]) {
      b.box(hx + s * .92, .42, hz - .5, .12, .84, .12, '#5a3a24', 'wood'); b.box(hx + s * .92, .88, hz - .5, .24, .12, .24, '#3a3448', 'metal');
      b.box(hx + s * .92, .16, hz - .5, .34, .32, .34, '#7a748a', 'stone');
    }
    // arena corner: war banner with crossed spoons, and a drum
    const [ax, , az] = ARENA;
    b.box(ax, 1.25, az, .12, 2.5, .12, '#5a3a24', 'wood'); b.box(ax, 2.45, az, 1.3, .09, .09, '#5a3a24', 'wood');
    b.box(ax, 1.83, az + .05, 1.1, 1.14, .05, '#c4243a', 'cloth'); b.box(ax - .29, 1.16, az + .05, .52, .24, .05, '#c4243a', 'cloth'); b.box(ax + .29, 1.16, az + .05, .52, .24, .05, '#c4243a', 'cloth');
    for (const s of [-1, 1]) { b.box(ax, 1.82, az + .1 + s * .006, .09, .86, .04, '#ffd23d', 'wood', 0, 0, s * .72); b.box(ax - s * .3, 2.17, az + .11 + s * .006, .26, .22, .05, '#ffd23d', 'wood', 0, 0, s * .72); }
    b.box(ax + .95, .3, az + .35, .6, .56, .6, '#8a3a2a', 'wood', 0, .5); b.box(ax + .95, .6, az + .35, .66, .08, .66, '#e8d0a0', 'cloth', 0, .5);
  }, 1.3);
  // tree on the left: bent trunk, roots, leaf crowns, lanterns, a swing and an owl
  const tree = model((b, l) => {
    const x = -7.1, z = -2.6, bark = ['#6a4630', '#5c3c2a'];
    for (let i = 0; i < 9; i++) b.box(x + Math.sin(i * .42) * .34, .3 + i * .55, z + Math.cos(i * .5) * .16, 1.05 - i * .06, .6, 1.0 - i * .06, bark[i % 2], 'bark', 0, i * .25, -Math.cos(i * .42) * .08);
    for (let i = 0; i < 5; i++) { const a = i * 1.35 + .4; b.box(x + Math.sin(a) * .65, .13, z + Math.cos(a) * .65, .34, .3, .9, bark[1], 'bark', .16, a); }
    for (let i = 0; i < 6; i++) b.box(x + .5 + i * .42, 3.75 + i * .17, z + .2 + i * .05, .5, .26 - i * .015, .26, bark[0], 'bark', 0, 0, .36);
    for (let i = 0; i < 4; i++) b.box(x - .4 - i * .4, 4.3 + i * .25, z - .1, .46, .22, .24, bark[1], 'bark', 0, 0, -.5);
    const leaf = ['#2f7a4a', '#3c9052', '#52a654', '#266a48'];
    for (const [cx, cy, cz, s] of [[-7, 6.2, -2.8, 1.5], [-5.7, 5.6, -2.5, 1.05], [-8.6, 5.6, -2.3, 1.2], [-4.7, 4.95, -2.2, .7], [-7.6, 7.1, -3, .95]]) {
      disc(b, cx, cy, cz, s, s * .7, leaf[0], 'leaf');
      disc(b, cx + .1, cy + s * .55, cz, s * .72, s * .45, leaf[1], 'leaf');
      disc(b, cx - .2, cy - s * .48, cz + .1, s * .68, s * .3, leaf[3], 'leaf');
      for (let k = 0; k < 9; k++) b.box(cx + rr(-1, 1) * s, cy + rr(-.4, .8) * s, cz + rr(-.7, .95) * s, .34 * s, .28 * s, .34 * s, leaf[1 + (k % 2)], 'leaf');
    }
    for (const [lx, ly, lc] of [[-5.6, 3.55, '#ffd27a'], [-4.75, 3.5, '#8affc8'], [-6.3, 3.1, '#ff9ad0']]) {
      const top = 3.75 + (lx - (-6.6)) / .42 * .17;
      b.box(lx, (ly + top) / 2, -2.25, .035, Math.max(.1, top - ly), .035, '#2a2030', 'cloth');
      b.box(lx, ly + .2, -2.25, .34, .08, .34, '#2a2030', 'metal'); l.box(lx, ly, -2.25, .26, .3, .26, lc); b.box(lx, ly - .19, -2.25, .3, .07, .3, '#2a2030', 'metal');
    }
    for (const s of [-.3, .3]) b.box(-5.05 + s, 2.55, -1.75, .035, 2.9, .035, '#d8b878', 'cloth');
    b.box(-5.05, 1.1, -1.75, .78, .09, .3, '#8a5a30', 'wood');
    b.box(-6.35, 4.35, -1.9, .42, .5, .36, '#8a6a9a', 'fur'); b.box(-6.35, 4.67, -1.88, .46, .22, .38, '#9a7aaa', 'fur');
    for (const s of [-1, 1]) { l.box(-6.35 + s * .11, 4.66, -1.68, .12, .12, .02, '#ffe45a'); b.box(-6.35 + s * .11, 4.66, -1.66, .05, .06, .02, '#201018'); b.box(-6.35 + s * .2, 4.84, -1.9, .09, .15, .1, '#7a5a8a', 'fur'); }
    b.box(-6.35, 4.54, -1.67, .08, .09, .06, '#ff9a2a');
  }, 1.1);
  // patchwork tent, barrels, sacks, loot pile and a signpost with a plank for every story
  model((b, l) => {
    const tx = 5.95, tz = -2.3, cloth = ['#c4465a', '#e8b04a', '#4a8ac4', '#c4465a', '#7a5ab0'];
    for (let i = 0; i < 6; i++) {
      const w = 3.3 * (1 - i / 6.4), y = .22 + i * .42;
      b.box(tx, y, tz, w, .44, 2.5 - i * .06, cloth[i % 5], 'cloth');
      if (i < 4) b.box(tx - w * .24, y, tz + 1.27 - i * .03, .42, .34, .04, cloth[(i + 2) % 5], 'cloth', 0, 0, .1);
    }
    for (let i = 0; i < 4; i++) l.box(tx + .15, .17 + i * .32, tz + 1.29 - i * .03, 1.0 - i * .24, .34, .03, ['#ffb84a', '#ff9a3a', '#c86a2a', '#7a3a20'][i]);
    b.box(tx, 2.95, tz, .1, .9, .1, '#5a3a24', 'wood');
    for (const s of [-1, 1]) { b.box(tx + s * 1.95, .12, tz + 1.5, .1, .24, .1, '#5a3a24', 'wood'); b.box(tx + s * 1.5, .75, tz + 1.35, .025, 1.75, .025, '#d8b878', 'cloth', 0, 0, s * .66); }
    for (const [x, z, s] of [[7.55, -.5, 1], [7.25, .2, .8]]) {
      b.box(x, .38 * s, z, .6 * s, .76 * s, .6 * s, '#8a5a30', 'wood', 0, .4);
      b.box(x, .38 * s, z, .6 * s, .76 * s, .6 * s, '#8a5a30', 'wood', 0, -.38);
      for (const h of [.16, .6]) disc(b, x, h * s, z, .39 * s, .07 * s, '#4a4456', 'metal');
      disc(b, x, .77 * s, z, .28 * s, .05, '#6a4020', 'wood');
    }
    b.box(4.1, .24, -3.3, .6, .48, .5, '#c8a878', 'cloth', 0, .3); b.box(4.1, .55, -3.3, .24, .18, .22, '#a8885a', 'cloth', 0, .3); b.box(4.55, .18, -3.15, .46, .36, .46, '#b89868', 'cloth', 0, -.2);
    for (let i = 0; i < 26; i++) { const a = rr(0, TAU), r = rr(0, .55); l.box(4.45 + Math.sin(a) * r, .05 + (.55 - r) * .42 * rnd(), -.55 + Math.cos(a) * r * .7, .15, .06, .15, i % 3 ? '#ffd23d' : '#ffb01e', 'plain', rr(-.3, .3), rr(0, 3), rr(-.3, .3)); }
    l.box(4.25, .34, -.6, .16, .2, .16, '#ff4d8a', 'plain', .5, .7, .5); l.box(4.7, .24, -.45, .13, .17, .13, '#5affd8', 'plain', .4, .2, .6);
    // signpost
    const sx = 2.75, sz = -3.75;
    b.box(sx, 1.05, sz, .15, 2.1, .15, '#6b4326', 'bark');
    ['#5ac4ff', '#8cf06a', '#c9a0ff', '#ff6a8a', '#ffb02a'].forEach((c, i) => {
      const s = i % 2 ? 1 : -1, y = 1.95 - i * .27, ry = s * .25 + (i - 2) * .08;
      b.box(sx + s * .34, y, sz + .02, .72, .2, .08, '#b88a54', 'wood', 0, ry);
      b.box(sx + s * .72, y, sz + .02 - s * Math.sin(ry) * .38, .15, .15, .07, '#b88a54', 'wood', 0, ry, Math.PI / 4);
      l.box(sx + s * .34, y, sz + .07, .46, .06, .02, c, 'rune', 0, ry);
    });
    // bunting from the signpost to the tent pole
    for (let i = 0; i <= 8; i++) {
      const k = i / 8, x = lerp(sx, tx, k), y = lerp(2.12, 3.3, k) - Math.sin(k * Math.PI) * .42, z = lerp(sz, tz, k);
      if (i) b.box(x - (tx - sx) / 16, y + .03, z - (tz - sz) / 16, (tx - sx) / 8 + .06, .025, .025, '#d8b878', 'cloth', 0, -Math.atan2(tz - sz, tx - sx), Math.atan2(1.18, tx - sx) * .6);
      if (i > 0 && i < 8) b.box(x, y - .14, z, .17, .2, .03, cloth[i % 5], 'cloth', 0, 0, .1);
    }
  }, 1.2);

  // things in the camp that move
  const hatchLid = new THREE.Group(); hatchLid.position.set(HATCH[0], .23, HATCH[2] - .55); scene.add(hatchLid);
  model(b => {
    for (let i = 0; i < 4; i++) b.box(-.42 + i * .28, 0, .55, .27, .1, 1.12, i % 2 ? '#7a5030' : '#8a5c36', 'wood');
    for (const z of [.16, .94]) b.box(0, .065, z, 1.16, .05, .13, '#3a3448', 'metal');
    b.box(0, .12, .96, .24, .08, .1, '#ffc83d', 'metal');
  }, 1.4, hatchLid);
  const dummyRoot = new THREE.Group(); dummyRoot.position.set(...DUMMY); scene.add(dummyRoot);
  model((b, l) => {
    b.box(0, .4, 0, .14, .8, .14, '#6b4326', 'wood'); b.box(0, .06, 0, .7, .12, .16, '#6b4326', 'wood'); b.box(0, .07, 0, .16, .12, .7, '#6b4326', 'wood');
    b.box(0, 1.05, 0, .56, .6, .4, '#d8b868', 'fur'); b.box(0, 1.05, .01, .6, .12, .44, '#8a5a30', 'cloth'); b.box(0, 1.6, 0, .44, .44, .4, '#c8a878', 'cloth'); b.box(0, 1.87, 0, .5, .12, .46, '#c4243a', 'cloth'); b.box(0, 1.98, 0, .3, .12, .3, '#c4243a', 'cloth');
    for (const s of [-1, 1]) { b.box(s * .5, 1.18, 0, .46, .16, .16, '#d8b868', 'fur'); b.box(s * .74, 1.18, 0, .12, .24, .2, '#e8c878', 'fur'); b.box(s * .1, 1.64, .205, .08, .08, .02, '#2a1420'); }
    b.box(0, 1.5, .205, .2, .035, .02, '#2a1420');
    for (const [r, c, d] of [[.22, '#e8e0d0', .206], [.15, '#e0303a', .214], [.07, '#e8e0d0', .222]]) b.box(0, 1.05, d, r, r, .014, c);
  }, 1.4, dummyRoot);
  // the loot chest is a mimic
  const chest = new THREE.Group(); chest.position.set(3.5, 0, -1.05); chest.rotation.y = -.45; scene.add(chest);
  model((b, l) => {
    b.box(0, .24, 0, .86, .46, .6, '#8a4a28', 'wood');
    for (const s of [-1, 1]) b.box(s * .33, .24, 0, .09, .5, .64, '#ffc83d', 'metal');
    l.box(0, .475, 0, .76, .02, .5, '#3a0a20');
    for (let i = 0; i < 6; i++) l.box(-.3 + i * .12, .5, .26, .07, .1, .05, '#fff6d8');
  }, 1.6, chest);
  const chestLid = new THREE.Group(); chestLid.position.set(0, .48, -.3); chest.add(chestLid);
  model((b, l) => {
    b.box(0, .11, .3, .88, .2, .62, '#9a5630', 'wood'); b.box(0, .25, .3, .8, .1, .46, '#9a5630', 'wood');
    for (const s of [-1, 1]) b.box(s * .33, .16, .3, .09, .33, .66, '#ffc83d', 'metal');
    b.box(0, .08, .63, .16, .2, .05, '#ffc83d', 'metal');
    for (let i = 0; i < 5; i++) l.box(-.24 + i * .12, -.02, .57, .07, .1, .05, '#fff6d8');
    for (const s of [-1, 1]) { l.box(s * .2, .2, .61, .12, .1, .02, '#ffe45a'); l.box(s * .2, .2, .625, .04, .08, .01, '#2a0a10'); }
  }, 1.6, chestLid);

  /* ---------- what finishing a story leaves at camp ---------- */
  const trophies = {
    sky: model(b => {                                    // a full rain barrel and a sunflower
      b.box(-5.6, .42, .9, .7, .84, .7, '#6a4a8a', 'wood', 0, .3); for (const y of [.18, .68]) disc(b, -5.6, y, .9, .46, .08, '#c8c0e0', 'metal'); b.box(-5.6, .85, .9, .56, .04, .56, '#6ac8ff', 'plain', 0, .3);
      b.box(-6.2, .7, .5, .09, 1.4, .09, '#4a9a3a', 'leaf'); b.box(-6.0, .6, .5, .36, .08, .18, '#6ac44a', 'leaf', 0, 0, .4);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(-6.2 + Math.cos(a) * .24, 1.5 + Math.sin(a) * .24, .52, .18, .18, .08, '#ffd23d', 'leaf', 0, 0, a); } b.box(-6.2, 1.5, .56, .26, .26, .08, '#6a3a20', 'fur');
      b.box(-5.6, 1.98, .9, .9, .24, .5, '#e8f0ff'); b.box(-5.75, 2.14, .9, .46, .2, .4, '#ffffff'); b.box(-5.3, 2.1, .9, .36, .16, .36, '#ffffff');
    }, 1.4),
    river: model(() => {}),                                   // the hatched spirit is all motes
    shadow: model((b, l) => {                                 // returned fireflies in an open jar
      b.box(5.25, .2, 2.1, .5, .4, .5, '#8a5a30', 'wood', 0, .5);
      for (const [dx, dz] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) b.box(5.25 + dx, .67, 2.1 + dz, .05, .5, .05, '#a8e8ff', 'metal');
      l.box(5.25, .46, 2.1, .4, .08, .4, '#ffe27a'); b.box(5.55, .95, 2.1, .42, .07, .42, '#5b3f9a', 'metal', 0, 0, .5);
    }, 1.6),
    parlour: model(b => {                                // the game mistress's crown on a die
      b.box(-1.9, .3, 4.15, .6, .6, .6, '#fff6e0', 'bone', 0, .6);
      for (const [dx, dy] of [[-.15, .12], [.15, -.12], [0, 0]]) b.box(-1.9 + dx * .82 + .17, .3 + dy, 4.15 + .25 - dx * .56, .1, .1, .03, '#5a2a8a', 'plain', 0, .6);
      b.box(-1.9, .68, 4.15, .46, .14, .46, '#ffd23d', 'metal', 0, .6); for (const [dx, dz] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) b.box(-1.9 + dx, .83, 4.15 + dz, .09, .18, .09, '#ffd23d'); b.box(-1.9, .7, 4.42, .1, .09, .03, '#ff4d8a');
    }, 1.6),
    stew: model(b => {                                   // the golden ladle and the family bowls
      b.box(1.55, .06, 3.35, 1.1, .12, .6, '#7a5030', 'wood', 0, -.25);
      for (const [x, z] of [[1.25, 3.3], [1.65, 3.4]]) { b.box(x, .2, z, .3, .17, .3, '#c86a4a', 'stone'); b.box(x, .295, z, .22, .02, .22, '#ff9a2a'); }
      b.box(2.05, .55, 3.2, .08, .9, .08, '#ffd23d', 'metal', 0, 0, -.45); b.box(1.86, .2, 3.22, .3, .2, .3, '#ffc83d', 'metal');
    }, 1.6)
  };

  /* ---------- the skyline: one landmark for each story ---------- */
  const lands = {};
  const landGroup = name => { const g = new THREE.Group(); scene.add(g); const l = lands[name] = { name, g, spec: PLACES[name], moving: [] }; return l; };
  const shaft = (L, x, z, w, d, c, kind) => model(b => { b.box(x, -34, z, w, 29, d, c, kind); b.box(x, -34.02, z, w * .7, 29, d * 1.3, c, kind, 0, .6); }, .4, L.g);
  { // the colossal beanstalk with a cloud castle on top
    const L = landGroup('beanstalk');
    shaft(L, 0, 0, 3.4, 3.4, '#2a7a42', 'bark');
    model((b, l) => {
      const greens = ['#2f8a48', '#3ea450', '#55bc50'];
      for (let i = 0; i < 46; i++) {
        const y = -20 + i * .94, a = i * .44, s = 3.1 - i * .037;
        b.box(Math.sin(a) * .85, y, Math.cos(a) * .85, s, 1.12, s, greens[i % 2], 'bark', 0, a);
        b.box(Math.sin(a + Math.PI) * (s * .62), y + .35, Math.cos(a + Math.PI) * (s * .62), s * .42, 1.15, s * .42, greens[2], 'leaf', 0, a);
      }
      for (let k = 0; k < 9; k++) {                            // great leaves, alternating sides
        const y = -9 + k * 3.35, s = 1.25 - k * .055, side = k % 2 ? 1 : -1, a = side * 1.35 + (k % 3 - 1) * .35;
        const at = (r, dy, w, h, d, c) => b.box(Math.sin(a) * r, y + dy, Math.cos(a) * r, w * s, h, d * s, c, 'leaf', -.0, a - Math.PI / 2);
        at(2, 0, 1.8, .34, .5, '#2f7a40'); at(3.6 * s + .6, .34, 2.2, .42, 2.6, '#4cb84c'); at(5 * s + 1, .5, 1.8, .34, 3.4, '#62cc52'); at(6.5 * s + 1.1, .42, 1.7, .32, 2.2, '#7adc5a'); at(7.6 * s + 1.1, .26, .9, .28, .9, '#9af06a');
        at(5.2 * s + 1, .73, 4.4, .1, .26, '#c8ff8a');
        if (k % 3 === 1) for (let p = 0; p < 3; p++) b.box(-side * (2.3 + p * .08), y - .8 - p * .85, 1.2, .62, .9, .62, p % 2 ? '#8ae04a' : '#a8f05a', 'leaf', 0, 0, side * .18);
      }
      // cloud terrace and the castle
      for (const [x, y, z, r, h] of [[0, 23.4, 0, 6.2, 1.5], [-5, 23.9, .6, 2.6, 1.6], [5.2, 23.6, -.2, 2.9, 1.5], [1.6, 22.5, 2.4, 3.2, 1.3], [-2.2, 22.3, -1, 3.6, 1.4]]) disc(l, x, y, z, r, h, '#f4f2ff');
      for (const [x, y, z, r] of [[-7, 23.4, .2, 1.4], [7.6, 23.2, .4, 1.5], [3.6, 24.3, 3, 1.3], [-3.4, 24.2, 3.1, 1.5]]) disc(l, x, y, z, r, 1, '#ffffff');
      const stone = ['#e8ddf0', '#cfc0e4'], tile = '#7a48c8';
      b.box(0, 26.6, -.4, 5, 4.6, 3.4, stone[0], 'brick');
      for (let x = -2.1; x <= 2.1; x += 1.05) b.box(x, 29.15, 1.15, .5, .55, .35, stone[0], 'stone');
      for (const [x, z, w, h, rh] of [[-3.6, .4, 2.1, 7.4, 3.2], [3.6, .2, 2.1, 6.2, 2.8], [0, -1.5, 2.6, 10, 4.2], [-1.8, 1.2, 1.2, 5.6, 1.8], [1.8, 1.2, 1.2, 5.6, 1.8]]) {
        b.box(x, 24 + h / 2, z, w, h, w, stone[1], 'brick'); b.box(x, 24 + h, z, w + .4, .4, w + .4, stone[0], 'stone');
        roof(b, x, 24.15 + h, z, w + .55, rh, tile);
        l.box(x, 24.25 + h + rh + .4, z, .13, .9, .13, '#ffd23d'); l.box(x + .45, 24.25 + h + rh + .65, z, .8, .42, .08, '#ff5a8a');
        l.box(x, 24 + h - 1.3, z + w / 2 + .03, .46, .8, .05, '#ffdc6a');
      }
      l.box(0, 25.35, 1.33, 1.5, 2.1, .06, '#3a1c58'); l.box(0, 26.45, 1.33, 1.1, .4, .06, '#3a1c58'); l.box(0, 28, 1.33, .6, .7, .06, '#ffdc6a');
      // a rainbow springing from the cloud
      ['#ff5a6e', '#ff9a3a', '#ffe14a', '#5ce06a', '#4ab8ff', '#9a6aff'].forEach((c, k) => {
        for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI, r = 12.4 - k * .55; l.box(Math.cos(a) * r, 23.4 + Math.sin(a) * r * .92, -3.4 - k * .02, r * .128, .56, .2, c, 'plain', 0, 0, a + Math.PI / 2); }
      });
    }, .45, L.g);
  }
  { // the giant egg on its falls
    const L = landGroup('egg');
    shaft(L, 0, 0, 15.6, 8.6, '#365a5a', 'stone');
    model((b, l) => {
      const rocks = ['#3f6a68', '#4c7c70', '#5a9078'];
      [[-19, 8.4, 6], [-14, 7.6, 5.6], [-9.5, 7.9, 6], [-5, 6.6, 5.2], [-1.5, 6.9, 5.4], [1.8, 5.6, 4.6]].forEach(([y, rx, rz], i, all) => {
        const h = i < all.length - 1 ? all[i + 1][0] - y + .1 : 3.2;
        b.box(0, y + h / 2, 0, rx * 2, h, rz * 1.6, rocks[i % 3], 'stone'); b.box(0, y + h / 2 - .02, -.2, rx * 1.4, h, rz * 2, rocks[(i + 1) % 3], 'stone');
        b.box(0, y + h + .12, 0, rx * 2 + .2, .3, rz * 1.6 + .2, '#74c45a', 'leaf');
        for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1; b.box(s * rr(2.4, rx), y + rr(.4, h), rr(-.2, 1) * rz * .8 + .3, rr(1, 2.4), rr(1, h), rr(1, 2), rocks[k % 3], 'stone'); }
        if (i > 0) for (const s of [-1, 1]) {                    // pines on the ledges
          const px = s * (rx - 1), pz = rz * .5, py = y + h + .2;
          b.box(px, py + .4, pz, .3, .8, .3, '#6a4630', 'bark');
          for (let t = 0; t < 3; t++) b.box(px, py + 1 + t * .65, pz, 1.6 - t * .45, .7, 1.6 - t * .45, t % 2 ? '#2f8a5a' : '#236c4a', 'leaf', 0, t * .7);
        }
      });
      l.box(0, -8, 6.13, 3.3, 26, .12, '#59b8e8', 'sand'); l.box(-.7, -8, 6.22, .5, 26, .08, '#a8e4ff', 'sand'); l.box(1, -8, 6.22, .35, 26, .08, '#c8f0ff', 'sand');
      l.box(0, 5.2, 2.6, 3.3, .14, 7.2, '#6ac8f0', 'sand');
      for (const [x, y, r] of [[-2, -17.3, 2.4], [2.2, -17.6, 2.8], [0, -18, 3.6]]) disc(l, x, y, 7.4, r, 1.4, '#e8faff');
      // the nest
      for (let i = 0; i < 46; i++) { const a = i * .62; b.box(Math.sin(a) * rr(3.6, 4.7), 5.6 + rr(0, 1.1), Math.cos(a) * rr(3.4, 4.2), rr(2.4, 3.6), .34, .34, ['#b8844a', '#8a5c32', '#d8a864'][i % 3], 'wood', 0, a + rr(-.4, .4), rr(-.25, .25)); }
      // rainbow through the spray
      ['#ff6a7a', '#ffc24a', '#7ae86a', '#4ac0ff'].forEach((c, k) => {
        for (let i = 2; i <= 18; i++) { const a = i / 20 * Math.PI, r = 10 - k * .5; l.box(Math.cos(a) * r, -14 + Math.sin(a) * r, 8.6 - k * .02, r * .165, .5, .1, c, 'plain', 0, 0, a + Math.PI / 2); }
      });
    }, .4, L.g);
    const egg = new THREE.Group(); egg.position.set(0, 6, 0); L.g.add(egg); L.egg = egg;
    const shell = own(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8a7050' }));
    model((b, l) => {
      const R = 3.5, H = 4.5;
      for (let i = 0; i < 14; i++) {
        const u = -1 + (i + .5) / 7, taper = u > 0 ? 1 - u * u * .24 : 1, r = R * Math.sqrt(Math.max(.08, 1 - u * u)) * taper, y = H + u * H;
        disc(b, 0, y, 0, r, H / 7 + .05, i < 2 ? '#e8c8a0' : i < 5 ? '#f8e4c0' : '#fff4dc');
        if (i % 2) for (let k = 0; k < 3; k++) { const a = i * 1.7 + k * 2.1; b.box(Math.sin(a) * r * .93, y + rr(-.2, .2), Math.cos(a) * r * .93, .8, .6, .5, ['#3fd0c0', '#ff8ab0', '#ffb84a'][k], 'plain', 0, a); }
      }
      let cx = -2.2;                                         // warm light through a crack
      for (let i = 0; i < 9; i++) { const y = 4.6 + (i % 2) * .7; l.box(cx, y, 3.42 - Math.abs(cx) * .26, .7, .2, .24, '#ffa02a', 'plain', 0, cx * .18, i % 2 ? -.9 : .9); cx += .55; }
    }, .5, egg, shell);
  }
  { // the keyhole gate over the shadow city
    const L = landGroup('keyhole');
    shaft(L, 0, .6, 17, 6.4, '#281e48', 'brick');
    model((b, l) => {
      const brick = ['#2e2250', '#3a2a62', '#463476'];
      const tower = (x, z, w, h, rh, c, rc) => {
        b.box(x, (-20 + h) / 2, z, w, h + 20, w * .9, c, 'brick'); b.box(x, h, z, w + .5, .45, w * .9 + .5, '#5a4890', 'stone');
        roof(b, x, h + .2, z, w + .4, rh, rc, 5);
        l.box(x, h + .2 + rh + .35, z, .14, .8, .14, '#c9a0ff');
        for (let y = h - 1.3; y > h - 8; y -= 1.9) for (const dx of [-.22, .22]) if (rnd() < .62) l.box(x + dx * w, y, z + w * .45 + .04, w * .17, .75, .05, rnd() < .8 ? '#ffc45a' : '#8affd0');
      };
      for (const [x, z, w, h, rh, k] of [[-7.6, 2.4, 2.8, -4, 3.4, 0], [-5.4, 3.8, 2.4, -7.5, 2.4, 1], [-8.8, -1.6, 2.6, 1, 4.2, 2], [7.4, 2.2, 3, -2, 3.6, 1], [5.2, 4, 2.2, -8, 2.2, 0], [8.8, -1.8, 2.4, 3.4, 4.4, 0], [-2.6, 5, 2.6, -11, 2, 2], [2.4, 5.2, 3, -10, 2.4, 1], [0, 5.4, 2.2, -13.5, 1.6, 0], [-6.2, -3, 2.4, 5, 3.6, 1], [6.2, -3, 2.4, 7, 3.8, 2]]) tower(x, z, w, h, rh, brick[k], k === 1 ? '#5a2a6a' : '#3f3a8a');
      // the gate tower
      b.box(0, -1, 0, 8.4, 38, 4.4, '#372860', 'brick');
      for (const s of [-1, 1]) { b.box(s * 4.5, -3.5, .8, 1.3, 33, 3.4, '#48367a', 'stone'); b.box(s * 4.5, 14.4, .8, 1.7, 2.8, 3.8, '#584490', 'stone'); roof(b, s * 4.5, 15.8, .8, 2.1, 4.4, '#6a3a8a', 5); l.box(s * 4.5, 20.7, .8, .16, 1, .16, '#ffd27a'); }
      b.box(0, 18.3, 0, 9, .7, 5, '#584490', 'stone'); roof(b, 0, 18.6, 0, 7.4, 6.2, '#6a3a8a', 7);
      // the keyhole itself: dark frame, then warm light
      const shape = (grow, z, c, d) => {
        for (let i = -7; i <= 7; i++) { const y = i * .36, R = 2.45 + grow; if (Math.abs(y) < R) l.box(0, 11.4 + y, z, Math.sqrt(R * R - y * y) * 2, .38, d, c); }
        for (let i = 0; i < 17; i++) l.box(0, 9.6 - i * .4, z, (1.7 + i * .17) + grow * 2, .42, d, c);
        if (grow) l.box(0, 2.9 - grow / 2, z, 4.45 + grow * 2, grow, d, c);
      };
      shape(.85, 2.26, '#1a1030', .12); shape(.4, 2.36, '#b86aff', .12); shape(0, 2.46, '#ffcf5a', .12);
      for (let i = 0; i < 9; i++) l.box(0, 12.6 - i * .9, 2.55, 1.1 + i * .14, .5, .05, i < 4 ? '#fff4c0' : '#ffe48a');
      for (let i = 0; i < 5; i++) l.box(0, 1.6 - i * .9, 2.5 + i * .5, 4.6 + i * .7, .34, 1, ['#c89a4a', '#a87a48', '#886050', '#6a4a58', '#4a3458'][i]);
      // crescent moon hooked behind the roofs
      for (let i = -12; i <= 12; i++) {
        const y = i * .36, R = 4.5, o = Math.sqrt(Math.max(0, R * R - y * y)), cut = Math.abs(y - .9) < 3.9 ? Math.sqrt(3.9 * 3.9 - (y - .9) * (y - .9)) : 0;
        const x0 = -o, x1 = cut ? Math.min(o, 1.7 - cut) : o;
        if (x1 > x0) l.box(-7 + (x0 + x1) / 2, 23 + y, -6, x1 - x0, .38, .5, i % 3 ? '#fff0c0' : '#ffe49a');
      }
      for (const [x, y, len] of [[-4.9, 7.6, 3], [4.9, 10, 4.4], [-7.6, 3.2, 2], [7.4, 6.4, 2.6]]) {   // shadow jars on chains
        const s = Math.sign(x);
        b.box(x - s * .8, y + len + .2, 2.6, 2, .24, .24, '#2a2040', 'metal');
        b.box(x, y + len / 2 + .5, 2.6, .12, len - .6, .12, '#8a7ab8', 'metal');
        l.box(x, y, 2.6, 1.15, 1.45, 1.15, '#7ae8d0'); l.box(x, y - .1, 3.2, .62, .7, .1, '#1a0c30'); l.box(x - .14, y + .03, 3.27, .13, .13, .04, '#fff8c0'); l.box(x + .14, y + .03, 3.27, .13, .13, .04, '#fff8c0');
        b.box(x, y + .9, 2.6, 1.4, .34, 1.4, '#584490', 'metal'); b.box(x, y - .84, 2.6, 1.35, .24, 1.35, '#584490', 'metal');
      }
    }, .45, L.g);
  }
  { // the floating board on its candy table leg
    const L = landGroup('board');
    shaft(L, 0, -1.5, 5.6, 5.6, '#b83048', 'cloth');
    model((b, l) => {
      for (let i = 0; i < 22; i++) { const y = -20 + i * .95, s = i < 3 ? 6.4 - i : i % 7 === 4 ? 4 : 2.9; b.box(0, y, -1.5, s, .97, s, i % 2 ? '#e8354f' : '#fff0dc', 'cloth', 0, i * .16); }
      disc(b, 0, -.1, -1.5, 3.6, 1.2, '#c8902a', 'metal'); disc(b, 0, .9, -1.5, 2.6, 1.1, '#ffc83d', 'metal');
      for (const s of [-1, 1]) for (let i = 1; i < 9; i++) b.box(s * i * .84, -6 + i * .82, -1.5 + i * .5, .5, .9, .3, '#c8c0e0', 'metal', 0, i % 2 ? 0 : 1.57, -s * .75);
    }, .5, L.g);
    const table = new THREE.Group(); table.position.set(0, 2.2, 0); table.rotation.x = .2; L.g.add(table);
    model((b, l) => {
      b.box(0, -.3, 0, 17.6, 1.2, 12.6, '#7a3ab0', 'wood');
      for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) b.box(-7 + i * 2, .42, -5 + j * 2, 1.98, .24, 1.98, (i + j) % 2 ? '#4a2a78' : '#fff0d8', 'bone');
      for (const [x, z, w, d] of [[0, 6.35, 17.9, .5], [0, -6.35, 17.9, .5], [8.65, 0, .5, 12.2], [-8.65, 0, .5, 12.2]]) b.box(x, .42, z, w, .7, d, '#ffc83d', 'metal');
      for (let i = 0; i < 6; i++) b.box(-7.4 + i * 3, -1.3, 5.6, 1.6, .9, .5, i % 2 ? '#e8354f' : '#3fd0c0', 'cloth', 0, 0, Math.PI / 4);
      const pawn = (x, z, s, c, hi) => {
        disc(b, x, .9, z, s * 1.05, .65, c, 'metal'); b.box(x, 1.2 + s * .9, z, s * .9, s * 1.6, s * .9, c, 'plain', 0, .4); disc(b, x, 1.3 + s * 1.8, z, s * .85, .35, hi, 'metal'); disc(b, x, 1.6 + s * 2.6, z, s * .72, s * 1.15, c); l.box(x - s * .3, 1.75 + s * 2.9, z + s * .74, s * .3, s * .3, .06, hi);
      };
      pawn(-5, 3, .95, '#e8354f', '#ff8aa0'); pawn(-7, -1, .8, '#e8354f', '#ff8aa0'); pawn(5, 3, .95, '#2ab8c8', '#8af0f0'); pawn(7, -1, .8, '#2ab8c8', '#8af0f0'); pawn(1, -3, .75, '#2ab8c8', '#8af0f0');
      // the game mistress piece: a tall porcelain queen
      for (let i = 0; i < 6; i++) disc(b, -2, .9 + i * .9, -2.4, 1.7 - i * .2, .92, i % 2 ? '#fff6ec' : '#f0d8e8', 'bone');
      disc(b, -2, 6.8, -2.4, 1.25, 1.5, '#fff6ec', 'bone'); l.box(-2.45, 6.9, -1.1, .34, .34, .1, '#2a0a30'); l.box(-1.55, 6.9, -1.1, .34, .34, .1, '#2a0a30'); l.box(-2, 6.3, -1.1, .8, .16, .1, '#e8354f');
      disc(l, -2, 7.75, -2.4, 1.1, .4, '#ffd23d'); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; l.box(-2 + Math.sin(a) * .9, 8.35, -2.4 + Math.cos(a) * .9, .34, .9, .34, '#ffd23d', 'plain', 0, a); }
    }, .5, table);
    const die = new THREE.Group(); die.position.set(3.6, 9.4, -.5); L.g.add(die); L.die = die;
    model((b, l) => {
      b.box(0, 0, 0, 3.2, 3.2, 3.2, '#fff6e8', 'bone');
      const pip = (x, y, z, w, h, d) => l.box(x, y, z, w, h, d, '#5a2a8a');
      for (const [u, v] of [[-.8, .8], [0, 0], [.8, -.8]]) pip(u, v, 1.62, .55, .55, .08);
      for (const [u, v] of [[-.8, .8], [.8, -.8]]) pip(1.62, v, u, .08, .55, .55);
      pip(0, 1.62, 0, .7, .08, .7);
      for (const [u, v] of [[-.8, .8], [.8, .8], [-.8, -.8], [.8, -.8]]) pip(u, v, -1.62, .55, .55, .08);
      for (const [u, v] of [[-.8, .8], [.8, .8], [-.8, -.8], [.8, -.8], [0, 0]]) pip(-1.62, v, u, .08, .55, .55);
      for (const [u, v] of [[-.8, .8], [.8, .8], [-.8, -.8], [.8, -.8], [-.8, 0], [.8, 0]]) pip(u, -1.62, v, .55, .08, .55);
    }, .6, die);
    const cards = new THREE.Group(); cards.position.set(0, 7, 0); L.g.add(cards); L.cards = cards;
    model((b, l) => {
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * TAU, x = Math.sin(a) * 10.2, z = Math.cos(a) * 6.4, y = Math.sin(k * 2.3) * 2.6, c = k % 2 ? '#e8354f' : '#2a1a50';
        l.box(x, y, z, 1.7, 2.5, .12, '#fffaf0', 'plain', .12, a, .22 * (k % 2 ? 1 : -1));
        for (const s of [1, -1]) { const nx = Math.sin(a) * s * .1, nz = Math.cos(a) * s * .1; l.box(x + nx, y, z + nz, .62, .62, .06, c, 'plain', .12, a, Math.PI / 4); }
      }
    }, .6, cards);
    // ticket-booth bulbs round the rim are motes (added below)
  }
  { // grandma's forever stew, pot as big as a hill
    const L = landGroup('pot');
    shaft(L, 0, 0, 18, 13, '#35222e', 'stone');
    model((b, l) => {
      const rock = ['#4a3040', '#5c3a44', '#3a2434'];
      for (let s = 0; s < 6; s++) { const r = 10.5 - s * .9; disc(b, 0, -19 + s * 2.3, 0, r, 2.4, rock[s % 3], 'crack'); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + s; b.box(Math.sin(a) * r * .92, -19 + s * 2.3 + rr(-.6, .6), Math.cos(a) * r * .92, rr(1.8, 3), rr(1.6, 2.8), rr(1.6, 2.6), rock[(s + k) % 3], 'stone', rr(-.3, .3), a, rr(-.3, .3)); } }
      for (let k = 0; k < 7; k++) { let a = k / 7 * TAU + .2; for (let s = 0; s < 6; s++) { const r = 5.9 + (5 - s) * .9; l.box(Math.sin(a) * r, -7.2 - (5 - s) * 2.25, Math.cos(a) * r, .45, 2.3, .45, s > 3 ? '#ffb82a' : '#ff6a1a', 'plain', Math.cos(a) * .3, 0, -Math.sin(a) * .3); a += rr(-.12, .12); } }
      disc(l, 0, -6.6, 0, 5, .5, '#ff8a1a', 'crack');
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; b.box(Math.sin(a) * 4.8, -5.8, Math.cos(a) * 4.8, 4.4, 1, 1.1, '#6a4028', 'bark', 0, a + Math.PI / 2 + .5, .12); }
      [[-4.4, 4.4], [-3.3, 6.2], [-2.2, 7.4], [-1, 8], [.2, 8.3], [1.4, 8.3], [2.6, 8], [3.8, 7.3], [5, 6.5]].forEach(([y, r], i) => {
        ring(b, 0, y, 0, r - .4, 18, TAU * r / 18 + .1, 1.24, 1, k => (k + i) % 5 === 0 ? '#454362' : '#38374f', 'metal', i % 2 * .09);
      });
      disc(b, 0, -5, 0, 4.4, .8, '#2c2b40', 'metal');
      ring(b, 0, 6, 0, 6.55, 20, 2.2, .85, 1.3, '#565478', 'metal');
      ring(l, 0, 3.2, 0, 8.04, 14, .5, .5, .22, '#ffc83d', 'metal', .1);
      for (const s of [-1, 1]) { b.box(s * 8.7, 4.3, 0, 1.4, .7, .9, '#565478', 'metal'); b.box(s * 9.6, 3.1, 0, .7, 2.4, .9, '#565478', 'metal'); b.box(s * 8.8, 2, 0, 1.6, .7, .9, '#565478', 'metal'); }
      disc(l, 0, 5.45, 0, 6.25, .5, '#e8741c', 'sand'); disc(l, -.8, 5.6, .6, 3.2, .34, '#ff9a2a', 'sand');
      // things bobbing in it
      b.box(-2.6, 6.2, 1.4, 1.2, 1.3, 3.4, '#ff8a2a', 'bark', .4, .7, .2); for (const s of [-1, 0, 1]) b.box(-3.7 + s * .4, 7.2, -.2, .3, 1.7, .3, '#5ac44a', 'leaf', -.3, 0, s * .4);
      b.box(2.8, 6.1, -1.2, 3.6, .7, .7, '#fff0d0', 'bone', 0, .6, .25); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(2.8 + s * 1.55 + t * .2, 6.1 + s * .45, -1.2 - s * 1.1 + t * .3, .8, .8, .8, '#fff0d0', 'bone', 0, .6);
      b.box(1.2, 6, 3, .8, 1, .8, '#f4e4c8', 'bone'); disc(b, 1.2, 6.75, 3, 1.3, .7, '#d8384a'); for (const [x, z] of [[-.4, .3], [.5, -.2], [0, .8]]) l.box(1.2 + x, 7.13, 3 + z, .36, .08, .36, '#fff6e0');
      // the ladle
      for (let i = 0; i < 12; i++) b.box(3 + i * .62, 5.6 + i * .66, -1.5, 1.05, 1.05, 1, i % 4 === 3 ? '#8a5c32' : '#a8743e', 'wood', 0, 0, .82);
      b.box(10.6, 13.6, -1.5, 1.5, 1.5, 1.4, '#c8904a', 'wood', 0, 0, .82);
      // dribbles over the rim
      for (const [a, len] of [[.35, 3.6], [-.8, 2.2], [1.1, 1.6], [-.2, 1.2]]) l.box(Math.sin(a) * 7.55, 6 - len / 2, Math.cos(a) * 7.55, .8, len, .35, '#ff9a2a', 'sand', 0, a);
    }, .4, L.g);
  }

  /* ---------- motes: flames, falling water, birds, moths, bulbs, chapter lamps, one instanced draw ---------- */
  const motes = [];
  const MOTES = 820;
  const moteMesh = new THREE.InstancedMesh(cube, own(new THREE.MeshBasicMaterial()), MOTES);
  moteMesh.frustumCulled = false; scene.add(moteMesh);
  const moteColor = new THREE.Color(), O = { x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, ry: 0, rz: 0, c: '#fff' };
  const mote = (owner, f) => motes.push({ owner, f });
  const flame = (owner, cx, cy, cz, wide, tall, size, n) => {
    for (let i = 0; i < n; i++) {
      const ph = i / n + Math.random() * .3, a = i * 2.4, r = Math.sqrt((i % 7) / 7) * wide, sp = 1.1 + Math.random() * .7;
      mote(owner, (t, o) => {
        const k = (t * sp + ph) % 1, s = size * (1 - k * .82) * fireK;
        o.x = cx + Math.sin(a) * r * (1 - k * .7) + Math.sin(t * 7 + i) * size * .25 * k; o.z = cz + Math.cos(a) * r * (1 - k * .7); o.y = cy + k * tall * (.5 + fireK * .5);
        o.sx = o.sz = s; o.sy = s * 1.5; o.ry = a + k * 3;
        o.c = k < .2 ? '#fff6b0' : k < .42 ? '#ffd23d' : k < .7 ? '#ff8a1e' : '#e8401c';
      });
    }
  };
  let fireK = 1;                                              // how big the fires burn (ignition and night)
  flame(null, 0, .25, 0, .3, 1.0, .19, 30);
  flame(lands.pot.g, 0, -6.2, 4.6, 3.4, 4.2, 1.5, 34);
  for (const s of [-1, 1]) flame(null, HATCH[0] + s * .92, .98, HATCH[2] - .5, .05, .34, .14, 8);
  for (let i = 0; i < 46; i++) {                              // the egg's waterfall
    const x = -1.5 + (i * 7 % 23) / 23 * 3, ph = i / 46, sp = .34 + (i % 5) * .035;
    mote(lands.egg.g, (t, o) => { const k = (t * sp + ph) % 1; o.x = x; o.y = 5.2 - k * k * 23; o.z = 6.3 + Math.sin(k * 9 + i) * .08; o.sx = .2; o.sy = .5 + k * 1.3; o.sz = .1; o.ry = o.rz = 0; o.c = i % 3 ? '#e8faff' : '#8ad4ff'; });
  }
  const flyer = (owner, n, cx, cy, cz, rx, ry, speed, size, cols) => {
    for (let i = 0; i < n; i++) {
      const ph = i * 1.9, r = .6 + (i % 4) * .18, h = (i % 5 - 2) * ry * .3;
      const at = t => { const a = t * speed * (1 + (i % 3) * .12) + ph; return [cx + Math.sin(a) * rx * r, cy + h + Math.sin(t * 1.3 + i) * ry * .3, cz + Math.cos(a) * rx * r * .55, a]; };
      for (const s of [-1, 1]) mote(owner, (t, o) => {
        const [x, y, z, a] = at(t), flap = Math.sin(t * 11 + i) * .75;
        o.x = x + Math.cos(a + Math.PI / 2) * 0 + s * Math.cos(flap) * size * .5 * Math.abs(Math.cos(a)); o.y = y + Math.sin(flap) * size * .5; o.z = z - s * Math.cos(flap) * size * .5 * Math.sin(a);
        o.sx = size; o.sy = size * .14; o.sz = size * .45; o.ry = a + Math.PI / 2; o.rz = s * flap; o.c = cols[i % cols.length];
      });
    }
  };
  flyer(lands.beanstalk.g, 7, 0, 30, 2, 11, 5, .35, .9, ['#ffffff', '#ffe27a']);
  flyer(lands.keyhole.g, 8, 0, 13, 6, 8, 8, .5, .85, ['#d8c0ff', '#9a7ae0', '#ffe8c0']);
  for (let i = 0; i < 40; i++) {                              // marquee bulbs round the game board
    const side = i < 14 ? 0 : i < 20 ? 1 : i < 34 ? 2 : 3, k = side % 2 ? (i - (side === 1 ? 14 : 34)) / 6 : (i - (side === 0 ? 0 : 20)) / 14;
    const x = side === 0 ? -8.6 + k * 17.2 : side === 1 ? 8.65 : side === 2 ? 8.6 - k * 17.2 : -8.65, z = side === 0 ? 6.35 : side === 1 ? 6.3 - k * 12.6 : side === 2 ? -6.35 : -6.3 + k * 12.6;
    const y = 2.2 + .9 - z * .2;
    mote(lands.board.g, (t, o) => { o.x = x; o.y = y; o.z = z; o.sx = o.sy = o.sz = .4; o.ry = 0; o.c = (i + Math.floor(t * 3)) % 3 ? '#fff6c0' : i % 2 ? '#ff5a8a' : '#4ae0ff'; });
  }
  // the river spirit that hatched (finished river story), and freed fireflies (shadow)
  for (let i = 0; i < 9; i++) mote(null, (t, o) => {
    const a = t * .8 - i * .16, s = trophies.river.visible ? .24 * (1 - i / 10) : 0;
    o.x = Math.sin(a) * 3.6; o.z = .5 + Math.cos(a) * 2.6; o.y = 2.3 + Math.sin(a * 3) * .35; o.sx = o.sy = o.sz = s; o.ry = a; o.c = i < 2 ? '#e8ffff' : '#6ad8ff';
  });
  for (let i = 0; i < 9; i++) mote(null, (t, o) => {
    const s = trophies.shadow.visible ? .07 : 0;
    o.x = 5.25 + Math.sin(t * .9 + i * 2) * (.2 + i * .06); o.y = .7 + (t * .22 + i / 9) % 1 * 1.6; o.z = 2.1 + Math.cos(t * 1.1 + i * 3) * .35; o.sx = o.sy = o.sz = s; o.ry = 0; o.c = '#ffe27a';
  });
  for (let i = 0; i < 12; i++) mote(null, (t, o) => {          // rain from the little repaid cloud
    const k = (t * 1.3 + i / 12) % 1, s = trophies.sky.visible ? 1 : 0;
    o.x = -5.6 - .35 + (i % 4) * .23; o.z = .72 + (i % 3) * .18; o.y = 1.88 - k * 1; o.sx = o.sz = .035 * s; o.sy = .15 * s; o.ry = 0; o.c = '#8ad8ff';
  });
  // progress() entries are {chapter: chapters completed, endings, done} (energy.js)
  const finished = id => !!(prog[id]?.done || prog[id]?.endings?.length);
  const unlocked = id => {
    const c = campaigns.find(c => c.id === id), n = c?.chapters?.length ?? 0, p = prog[id];
    return !n ? 0 : finished(id) ? n - 1 : clamp(p?.chapter | 0, 0, n - 1);
  };
  const lampAt = (path, k) => { const f = clamp(k, 0, 1) * (path.length - 1), i = Math.min(path.length - 2, f | 0), u = f - i; return path[i].map((v, a) => lerp(v, path[i + 1][a], u)); };
  // only the story you are looking at shows its path: a dotted climb with a lamp for every chapter
  const viewing = id => sel.campaign === id && (step === 'story' || (step === 'mode' && sel.mode === 'campaign'));
  for (const c of campaigns) {
    const L = lands[c.landmark]; if (!L) continue;
    const n = c.chapters?.length ?? 0;
    const spot = k => lampAt(L.spec.lamps, n > 1 ? k / (n - 1) : 1);
    for (let k = 0; k < n; k++) {
      const [x, y, z] = spot(k);
      const state = () => { const done = finished(c.id), u = unlocked(c.id); return { on: viewing(c.id) ? 1 : 0, open: k <= u, done: done || k < u, sel: sel.chapter === k }; };
      mote(L.g, (t, o) => {                                   // frame
        const s = state(), size_ = (s.sel ? 1.8 : s.open ? 1.3 : .9) * s.on;
        o.x = x; o.y = y + Math.sin(t * 2 + k) * .12; o.z = z - .12; o.sx = o.sy = size_; o.sz = .5 * s.on; o.ry = 0; o.rz = Math.PI / 4; o.c = s.sel ? '#ffffff' : s.open ? '#3a2410' : '#241c38';
      });
      mote(L.g, (t, o) => {                                   // light
        const s = state(), pulse = s.sel ? 1 + Math.sin(t * 7) * .18 : 1;
        o.x = x; o.y = y + Math.sin(t * 2 + k) * .12; o.z = z + .2; o.sx = o.sy = (s.sel ? 1.2 : s.open ? .82 : .45) * pulse * s.on; o.sz = .3 * s.on; o.ry = 0; o.rz = Math.PI / 4; o.c = s.sel ? '#ffe04a' : s.done ? '#ffc83d' : s.open ? '#ffffff' : '#8a7ab0';
      });
      mote(L.g, (t, o) => {                                   // sparks rising from the chosen lamp
        const s = state(), u = (t * .8) % 1;
        o.x = x + Math.sin(t * 5) * .4; o.y = y + 1 + u * 3; o.z = z; o.sx = o.sy = o.sz = s.sel && s.on ? .38 * (1 - u) : 0; o.ry = t * 4; o.c = '#fff6b0';
      });
      if (k) {
        const a = spot(k - 1);
        for (let d = 1; d <= 4; d++) {
          const u = d / 5, px = lerp(a[0], x, u), py = lerp(a[1], y, u), pz = lerp(a[2], z, u);
          mote(L.g, (t, o) => {
            const s = state(), lit = s.open, run = Math.max(0, Math.sin(t * 4 - (k + u) * 5));
            o.x = px; o.y = py; o.z = pz; o.sx = o.sy = o.sz = s.on * (lit ? .3 + run * .16 : .2); o.ry = .6; o.rz = .6; o.c = lit ? '#ffe9a0' : '#6a5a90';
          });
        }
      }
    }
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), moteM = new THREE.Matrix4();
  function stepMotes(t) {
    let n = 0;
    for (const m of motes) {
      if (n >= MOTES) break;
      O.rz = 0; m.f(t, O);
      if (O.sx <= 0) moteMesh.setMatrixAt(n, zero);
      else {
        dummy.position.set(O.x, O.y, O.z); dummy.rotation.set(0, O.ry, O.rz); dummy.scale.set(O.sx, O.sy, O.sz); dummy.updateMatrix();
        if (m.owner) moteMesh.setMatrixAt(n, moteM.multiplyMatrices(m.owner.matrix, dummy.matrix)); else moteMesh.setMatrixAt(n, dummy.matrix);
      }
      moteMesh.setColorAt(n, moteColor.set(O.c)); n++;
    }
    moteMesh.count = n; moteMesh.instanceMatrix.needsUpdate = true;
    if (moteMesh.instanceColor) moteMesh.instanceColor.needsUpdate = true;
  }

  /* ---------- particles ---------- */
  const PMAX = 380, parts = [];
  const partMesh = new THREE.InstancedMesh(cube, own(new THREE.MeshBasicMaterial()), PMAX);
  partMesh.frustumCulled = false; partMesh.count = 0; scene.add(partMesh);
  const spark = (x, y, z, c, vx, vy, vz, life, size, g = 0) => { if (parts.length < PMAX) parts.push({ x, y, z, c, vx, vy, vz, life, max: life, size, g }); };
  const burst = (x, y, z, cols, n, speed, up, life, size, g) => { for (let i = 0; i < n; i++) spark(x, y, z, pick(cols), (Math.random() - .5) * speed, up * (.4 + Math.random()), (Math.random() - .5) * speed, life * (.6 + Math.random() * .7), size * (.7 + Math.random() * .7), g); };
  function stepParts(dt) {
    let n = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if ((p.life -= dt) <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); i--; continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.size * Math.min(1, p.life / p.max * 2.2);
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.life * 3, p.life * 4, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
      partMesh.setMatrixAt(n, dummy.matrix); partMesh.setColorAt(n, moteColor.set(p.c)); n++;
    }
    partMesh.count = n; partMesh.instanceMatrix.needsUpdate = true;
    if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;
  }
  let emitAt = 0;
  function ambient(dt, t) {
    emitAt += dt;
    while (emitAt > .09) {
      emitAt -= .09;
      if (fireK > .3) {
        spark((Math.random() - .5) * .5, .8, (Math.random() - .5) * .5, pick(['#ffd23d', '#ff8a1e', '#fff0a0']), (Math.random() - .5) * .4, .7 + Math.random() * .9, (Math.random() - .5) * .4, 1.3 + Math.random(), .06);
        if (Math.random() < .3) spark(0, 1.5, 0, pick(['#6a5a78', '#584a6a']), .15 + Math.random() * .2, .6, -.1, 2.4, .13, -.05);
      }
      const G = lands.pot.g, s = G.scale.x;                   // stew steam and bubbles
      if (Math.random() < .7) spark(G.position.x + (Math.random() - .5) * 8 * s, G.position.y + 6.3 * s, G.position.z + (Math.random() - .5) * 6 * s, pick(['#fff4e0', '#e8d8ff', '#ffe0b0']), (Math.random() - .5) * .8, (2 + Math.random() * 2) * s, 0, 3, (.6 + Math.random() * .9) * s, -.2);
      if (Math.random() < .35) spark(G.position.x + (Math.random() - .5) * 9 * s, G.position.y + 5.9 * s, G.position.z + (Math.random() - .2) * 6 * s, pick(['#ffd23d', '#b8f06a', '#ffb84a']), 0, .9, 0, .6, .7 * s);
      if (nightK > .4 && Math.random() < .5) spark(-6 + (Math.random() - .5) * 8, .5 + Math.random() * 3.5, -1 + (Math.random() - .5) * 6, pick(['#d8ff7a', '#fff08a']), (Math.random() - .5) * .3, (Math.random() - .5) * .3, (Math.random() - .5) * .3, 1.6, .06);
      if (Math.random() < .25) { const e = lands.egg.g, s2 = e.scale.x; spark(e.position.x + (Math.random() - .5) * 9 * s2, e.position.y + (4 + Math.random() * 10) * s2, e.position.z + 6 * s2, pick(['#ffe8a0', '#ffffff', '#a8f0ff']), 0, .5, 0, 1.6, .4 * s2); }
    }
    for (const c of campaigns) {                              // fireworks over finished stories
      const L = lands[c.landmark];
      if (!L || !finished(c.id) || Math.random() > dt * .22) continue;
      const s = L.g.scale.x, x = L.g.position.x + (Math.random() - .5) * 16 * s, y = L.g.position.y + (L.spec.cy + L.spec.hh * .75) * s + Math.random() * 6, z = L.g.position.z + 2;
      const cols = [pick(c.palette), '#fff6c0', pick(['#ff5a8a', '#5affd0', '#ffd23d', '#8aa8ff'])];
      for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, r = i % 2 ? 6 : 3.6; spark(x, y, z, cols[i % 3], Math.cos(a) * r, Math.sin(a) * r + 1, (Math.random() - .5) * 2, 1.3, .55 * s, 3.4); }
    }
  }

  /* ---------- gags: something silly happens every few seconds ---------- */
  const hidden = g => (g.visible = false, g);
  const whale = hidden(model((b, l) => {                      // swims in the cloud sea
    disc(b, 0, 0, 0, 3.4, 4.2, '#6a7ad8', 'scale'); b.box(0, -.2, -4.4, 4.6, 3.2, 4, '#6a7ad8', 'scale'); b.box(0, 0, -7.4, 2.6, 1.8, 3, '#5a68c0', 'scale'); b.box(0, .2, -9.4, 6, .6, 2.2, '#5a68c0', 'scale');
    b.box(0, -1.7, 0, 5.4, 1.4, 5.4, '#e8e4ff', 'cloth'); b.box(0, -.4, 3.2, 4.6, 3, 2, '#6a7ad8', 'scale');
    for (const s of [-1, 1]) { l.box(s * 2.36, .2, 3.3, .2, .9, .9, '#ffffff'); l.box(s * 2.5, .1, 3.45, .12, .45, .45, '#1a1030'); b.box(s * 3.9, -1.3, -.6, 2.6, .5, 1.6, '#5a68c0', 'scale', 0, 0, s * -.35); }
    for (let i = 0; i < 6; i++) l.box(-1.9 + i * .75, -.75, 4.22, .5, .14, .06, '#2a1a58');
    b.box(0, 2.6, .8, 1.3, .5, 1.3, '#ffd23d', 'metal'); b.box(0, 3.1, .8, .8, .6, .8, '#ffd23d', 'metal');
  }, .5));
  const flingo = hidden(model((b, l) => {                     // a goblin fired from somebody's cannon
    b.box(0, 0, 0, .6, .5, .9, '#4fd45a', 'cloth'); b.box(0, .1, .65, .7, .55, .55, '#4fd45a'); b.box(0, -.25, -.1, .64, .2, .7, '#4a3525', 'cloth');
    for (const s of [-1, 1]) { b.box(s * .5, .15, .6, .34, .14, .08, '#4fd45a'); l.box(s * .17, .18, .94, .16, .17, .03, '#fff6c8'); l.box(s * .15, .17, .96, .07, .08, .02, '#1a0f0f'); b.box(s * .42, .2, .5, .16, .16, .75, '#4fd45a'); b.box(s * .18, -.05, -.75, .2, .22, .6, '#4a3525'); }
    l.box(0, -.08, .93, .28, .18, .03, '#3a1020'); b.box(0, .48, .55, .76, .14, .6, '#c4243a', 'metal');
  }, 2));
  const drake = hidden(new THREE.Group()); scene.add(drake);
  model((b, l) => {                                           // a pocket dragon with a stolen sock
    b.box(0, 0, 0, .55, .5, 1.1, '#e0485a', 'scale'); b.box(0, -.18, .05, .46, .2, .9, '#ffd28a', 'scale'); b.box(0, .34, .7, .55, .46, .55, '#e0485a', 'scale'); b.box(0, .24, 1.06, .34, .24, .3, '#e86a6a', 'scale');
    for (let i = 0; i < 4; i++) b.box(0, -.02 - i * .03, -.7 - i * .3, .34 - i * .07, .3 - i * .06, .34, '#e0485a', 'scale'); b.box(0, -.08, -1.95, .4, .06, .26, '#ffc83d');
    for (const s of [-1, 1]) { b.box(s * .18, .65, .6, .09, .26, .09, '#fff0c0', 'bone', -.4); l.box(s * .18, .42, .98, .11, .11, .03, '#ffe45a'); b.box(s * .2, -.34, .3, .13, .2, .16, '#b8303f', 'scale'); }
    b.box(0, -.05, 1.22, .18, .5, .12, '#4aa8ff', 'cloth'); b.box(.13, -.34, 1.22, .28, .16, .12, '#4aa8ff', 'cloth'); b.box(0, .2, 1.22, .2, .09, .13, '#ffffff', 'cloth');
  }, 2, drake);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * .24, .2, 0); drake.add(w); model(b => { b.box(s * .5, 0, 0, 1, .07, .62, '#a82a48', 'cloth'); b.box(s * 1.18, 0, -.12, .5, .06, .4, '#a82a48', 'cloth'); b.box(s * .6, .04, .3, 1.3, .1, .09, '#ffd28a', 'bone'); }, 2, w); return w; });
  const sneak = hidden(model((b, l) => {                      // a loot goblin tiptoeing off with the sack
    b.box(0, .55, 0, .44, .42, .3, '#9a6ad8', 'cloth'); b.box(0, .98, .06, .5, .42, .44, '#ffc83d'); b.box(0, 1.24, .04, .56, .14, .5, '#3a2a5a', 'cloth');
    for (const s of [-1, 1]) { b.box(s * .36, 1.04, .02, .24, .1, .07, '#ffc83d'); l.box(s * .12, 1.02, .29, .12, .09, .02, '#fff6c8'); l.box(s * .1, 1.01, .305, .05, .06, .01, '#1a0f0f'); }
    l.box(0, 1.02, .29, .46, .03, .02, '#1a0f0f');
    b.box(0, .85, -.38, .66, .62, .56, '#c8a060', 'cloth', .25); b.box(0, 1.22, -.3, .26, .18, .24, '#a88040', 'cloth', .25); l.box(.1, 1.32, -.28, .16, .1, .06, '#ffd23d'); l.box(0, .85, -.665, .22, .22, .03, '#ffd23d', 'rune', .25);
  }, 2));
  const feet = [-1, 1].map(s => { const f = new THREE.Group(); f.position.set(s * .12, .36, 0); sneak.add(f); model(b => { b.box(0, -.18, 0, .15, .36, .17, '#4a3525', 'cloth'); b.box(0, -.33, .08, .18, .09, .3, '#2a1c14'); }, 2, f); return f; });
  const frog = hidden(model((b, l) => {
    b.box(0, .16, 0, .4, .24, .44, '#5cd65c', 'scale'); b.box(0, .11, .08, .34, .12, .36, '#d8ffa0'); for (const s of [-1, 1]) { b.box(s * .14, .34, .14, .15, .15, .15, '#5cd65c'); l.box(s * .14, .35, .225, .08, .08, .02, '#1a0f0f'); b.box(s * .24, .06, -.1, .14, .1, .34, '#3fb04a', 'scale'); }
    b.box(0, .36, -.02, .2, .1, .2, '#ffd23d', 'metal');
  }, 2));

  /* ---------- little bubbles and name tags ---------- */
  const root = el('div', 'lgm is-home');
  const touch = el('div', 'lgm-touch'), tagLayer = el('div', 'lgm-tags'), fade = el('div', 'lgm-fade');
  const tags = [], temp = new THREE.Vector3();
  const tag = (cls, text, at, life = Infinity) => {
    const e = el('div', 'lgm-tag ' + cls, text); tagLayer.append(e);
    const item = { e, at, life }; tags.push(item); return item;
  };
  const dropTag = item => { if (!item) return; item.e.remove(); const i = tags.indexOf(item); if (i >= 0) tags.splice(i, 1); };
  const say = (text, at, life = 1.6) => tag('lgm-say', text, at, life);
  const project = (v, out = temp) => { out.copy(v).project(camera); return out.z < 1 ? [(out.x * .5 + .5) * size.w, (-out.y * .5 + .5) * size.h] : null; };

  /* ---------- goblins round the fire ---------- */
  // a goblin is dozens of little boxes: fold them into one mesh per joint that really moves, to save draw calls
  const bakeLit = own(new THREE.MeshLambertMaterial({ vertexColors: true })), bakeFlat = own(new THREE.MeshBasicMaterial({ vertexColors: true }));
  function bake(gob) {
    const root = gob?.root;
    if (!root || !gob.pose) return [];
    gob.pose(0, 0);                                          // the outfit may only be put on at the first pose
    const nodes = []; root.traverse(o => o !== root && nodes.push(o));
    const where = o => `${o.position.toArray()} ${o.rotation.x} ${o.rotation.y} ${o.rotation.z} ${o.scale.toArray()}`;
    const first = nodes.map(where), moving = new Set([root, gob.body, gob.head, gob.armL, gob.armR, gob.legL, gob.legR]);
    for (const e of [0, 1, 2, 3, 4]) for (const t of [.31, 1.17, 2.53]) { gob.pose(t, e); nodes.forEach((o, i) => { if (where(o) !== first[i]) moving.add(o); }); }
    gob.pose(0, 0);
    const buckets = new Map();
    for (const m of nodes) {
      const mat = m.material;
      if (!m.isMesh || m.isInstancedMesh || m.children.length || moving.has(m) || Array.isArray(mat) || mat.map || mat.transparent || mat.vertexColors || !(mat.isMeshLambertMaterial || mat.isMeshBasicMaterial) || !m.geometry.attributes.normal) continue;
      let seen = m.visible, anchor = m.parent;
      for (let p = m.parent; p && p !== root; p = p.parent) seen = seen && p.visible;
      if (!seen) continue;
      const matrix = new THREE.Matrix4();
      for (let p = m; p !== root && (p === m || !moving.has(p)); p = p.parent) { p.updateMatrix(); matrix.premultiply(p.matrix); anchor = p.parent; }
      if (matrix.determinant() < 0) continue;
      if (!buckets.has(anchor)) buckets.set(anchor, [[], []]);
      buckets.get(anchor)[mat.isMeshBasicMaterial ? 1 : 0].push({ m, matrix });
    }
    const made = [], v = new THREE.Vector3(), turn = new THREE.Matrix3();
    for (const [anchor, kinds] of buckets) kinds.forEach((list, flat) => {
      if (!list.length) return;
      const pos = [], nor = [], col = [];
      for (const { m, matrix } of list) {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal, c = m.material.color;
        turn.getNormalMatrix(matrix);
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(matrix); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, i).applyMatrix3(turn).normalize(); nor.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
        if (g !== m.geometry) g.dispose();
        m.visible = false; m.userData.baked = true;
      }
      const g = new THREE.BufferGeometry();
      for (const [name, data] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
      const mesh = new THREE.Mesh(g, flat ? bakeFlat : bakeLit);
      anchor.add(mesh); made.push(mesh);
    });
    return made;
  }
  const goblins = [];                                         // [0] is you, the rest are the party
  function makeGob(colorIndex, wear, seat, name) {
    const holder = new THREE.Group(); holder.userData.goblin = true; scene.add(holder);
    const gob = goblin(colorIndex, wear);
    if (gob?.root) holder.add(gob.root);
    const a = SEATS[seat] * Math.PI / 180;
    const g = { gob, holder, seat, a, baked: bake(gob), emote: 0, emoteFor: 0, nextEmote: 2 + Math.random() * 6, hop: 0 };
    mote(null, (t, o) => { const gone = !goblins.includes(g); o.x = holder.position.x; o.z = holder.position.z; o.y = (step === 'goblin' && g === goblins[0]) ? DAIS[1] + .012 : .03; o.sx = o.sz = gone ? 0 : .5; o.sy = .012; o.ry = .78; o.c = '#1c1420'; });
    g.shadow = motes[motes.length - 1];
    if (name) g.tag = tag('lgm-name', name, () => temp.copy(holder.position).setY(holder.position.y + 1.75));
    if (g.tag) g.tag.e.style.color = colors[colorIndex] ?? '#fff';
    return g;
  }
  function dropGob(g) {
    if (!g) return;
    dropTag(g.tag);
    const i = motes.indexOf(g.shadow); if (i >= 0) motes.splice(i, 1);
    for (const m of g.baked) { m.removeFromParent(); m.geometry.dispose(); }
    g.gob?.dispose ? g.gob.dispose() : g.gob?.remove?.();
    scene.remove(g.holder);
  }
  function emoteGob(g, n) { if (!g) return; g.emote = n; g.emoteFor = 2.2; g.hop = .35; if (step !== 'goblin' || g === goblins[0]) say(['', '♪ ♫', 'HELLO!', 'HA HA HA', 'GRRR!'][n], () => temp.copy(g.holder.position).setY(g.holder.position.y + 2), 1.5); }
  function remakeMe() {
    const old = goblins[0];
    goblins[0] = makeGob(color, [...look], 0, '');
    if (old) { goblins[0].spin = old.spin; goblins[0].nextEmote = old.nextEmote; dropGob(old); }
  }
  let spin = 0, twirl = 0;                                   // drag angle, and a full turn playing out
  function stepGoblins(dt, t) {
    goblins.forEach((g, i) => {
      const me = i === 0, onDais = me && step === 'goblin';
      if ((g.emoteFor -= dt) <= 0) g.emote = 0;
      if (!reduced && !intro && (g.nextEmote -= dt) <= 0) { g.nextEmote = 5 + Math.random() * 8; emoteGob(g, onDais ? pick([2, 3, 4, 1]) : pick([1, 2, 3, 3, 4])); }
      const sits = !!(g.gob?.legL && g.gob?.legR) && !onDais, r = sits ? 2.2 : 1.7;
      g.hop = Math.max(0, g.hop - dt);
      const lift = Math.sin(g.hop / .35 * Math.PI) * .25;
      if (onDais) { g.holder.position.set(DAIS[0], DAIS[1] + lift, DAIS[2]); g.holder.rotation.y = Math.atan(DAIS_YAW) + .12 + spin - ease(twirl) * TAU; }
      else { g.holder.position.set(Math.sin(g.a) * r, (sits && !g.emote ? .04 : 0) + lift, Math.cos(g.a) * r); g.holder.rotation.y = g.a + Math.PI + Math.sin(t * .5 + i * 2) * .18; }
      g.gob?.pose?.(t + i * 1.7, reduced ? 0 : g.emote);
      if (sits && !g.emote) for (const [leg, s] of [[g.gob.legL, -1], [g.gob.legR, 1]]) leg.rotation.set(-1.45, s * .12, 0);
    });
  }

  /* ---------- the gag director ---------- */
  let gag = null, gagWait = 4.5, gagNext = 0;
  const show3 = o => (o.visible = true, o);
  const GAGS = {
    whale() {
      show3(whale); const x = (Math.random() < .5 ? -1 : 1) * (size.tall ? 6 + Math.random() * 3 : 9 + Math.random() * 6); let said = false;
      return (u, dt) => {
        const k = u / 6, h = Math.sin(k * Math.PI);
        whale.position.set(x, -24 + h * 25, -36 + k * 3); whale.rotation.set((.5 - k) * -.9, -Math.sign(x) * .7, 0);
        if (k > .34 && k < .66 && Math.random() < .8) spark(x, whale.position.y + 3.6, whale.position.z + 1, pick(['#e8fbff', '#8ad8ff']), (Math.random() - .5) * 3, 6 + Math.random() * 5, (Math.random() - .5) * 2, 1.3, .55, 9);
        if (!said && k > .4) { said = true; say('PFWOOSH!', () => temp.copy(whale.position).setY(whale.position.y + 8), 2); tone(120, 60, .8, 'sine', .05); }
        if (k >= 1) { whale.visible = false; return false; }
        return true;
      };
    },
    fling() {
      show3(flingo); const dir = Math.random() < .5 ? -1 : 1; let said = false;
      return u => {
        const k = u / 3.2;
        flingo.position.set(dir * (k * 2 - 1) * (size.tall ? 7 : 16), 1.2 + Math.sin(k * Math.PI) * 4.2, -8); flingo.scale.setScalar(1.5); flingo.rotation.set((.5 - k) * -1.1, dir * Math.PI / 2 - dir * .7, u * 3.4 * dir);
        spark(flingo.position.x - dir * .5, flingo.position.y, flingo.position.z - .2, pick(['#e8e0ff', '#ffd23d', '#ff9a3a']), 0, 0, 0, .7, .2);
        if (!said && k > .3) { said = true; say('WHEEE!', () => temp.copy(flingo.position).setY(flingo.position.y + 1), 1.8); tone(500, 1200, .5, 'triangle', .04); }
        if (k >= 1) { flingo.visible = false; return false; }
        return true;
      };
    },
    drake() {
      show3(drake); const dir = Math.random() < .5 ? -1 : 1; let said = false;
      return u => {
        const k = u / 6;
        drake.position.set(dir * (k * 2 - 1) * (size.tall ? 7 : 14), 2.5 + Math.sin(u * 2.4) * .4 + Math.abs(k - .5) * 2, -4.6 + Math.sin(k * Math.PI) * 1.4); drake.scale.setScalar(1.5); drake.rotation.set(0, dir * Math.PI / 2 - dir * .45, 0);
        wings[0].rotation.z = -Math.sin(u * 13) * .7; wings[1].rotation.z = Math.sin(u * 13) * .7;
        if (!said && k > .42) { said = true; say('MY SOCK NOW!', () => temp.copy(drake.position).setY(drake.position.y + 1), 1.8); tone(900, 500, .15, 'square', .03); tone(900, 1300, .15, 'square', .03, .18); }
        if (k >= 1) { drake.visible = false; return false; }
        return true;
      };
    },
    mimic() {
      let said = false;
      return u => {
        const bite = u < .5 ? u * 2 : u < 1.6 ? (Math.sin((u - .5) * 17) > 0 ? 1 : .1) : Math.max(0, 1 - (u - 1.6) * 3);
        chestLid.rotation.x = -bite * 1.05; chest.position.y = u < 1.7 ? Math.abs(Math.sin(u * 9)) * .14 : 0;
        if (!said && u > 1.75) { said = true; say('BURP!', () => temp.set(3.5, 1.2, -1.05)); burst(3.5, .8, -1.05, ['#ffd23d', '#ffb01e'], 14, 2.4, 3, 1.1, .12, 9); tone(160, 60, .3, 'sawtooth', .05); }
        if (u > 2.4) { chestLid.rotation.x = 0; chest.position.y = 0; return false; }
        return true;
      };
    },
    sneak() {
      show3(sneak); let said = false;
      return (u, dt) => {
        const k = u / 7.5, stop = k > .45 && k < .62, x = -8 + 16 * (k < .45 ? k / .9 : stop ? .5 : .5 + (k - .62) / .76);
        sneak.scale.setScalar(1.35); sneak.position.set(x, stop ? 0 : Math.abs(Math.sin(u * 7)) * .09, -4.2); sneak.rotation.y = stop ? .15 : Math.PI / 2;
        feet.forEach((f, i) => f.rotation.x = stop ? 0 : Math.sin(u * 7 + i * Math.PI) * .9);
        if (!said && stop) { said = true; say('...you saw nothing', () => temp.set(sneak.position.x, 2.3, -4.2), 1.7); }
        if (!stop && Math.random() < dt * 4) spark(x - .4, .9, -4.2, '#ffd23d', -.4, 1, 0, .9, .1, 8);
        if (k >= 1) { sneak.visible = false; return false; }
        return true;
      };
    },
    frog() {
      show3(frog); let said = false;
      const spots = [[-4.6, 0, 3.6], [-2.6, 0, 2], [-1.3, 0, 1.6], [0, .05, 1.5], [1.4, 0, 1.6], [2.6, 0, 2.4], [3.35, -.5, 2.75]];
      return u => {
        const f = u / .75, i = f | 0;
        if (i >= spots.length - 1) { frog.visible = false; return false; }
        const k = clamp((f - i) * 1.7 - .35, 0, 1), a = spots[i], b = spots[i + 1];
        frog.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * .7, lerp(a[2], b[2], k)); frog.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
        if (!said && i === 2) { said = true; say('ribbit (royally)', () => temp.copy(frog.position).setY(frog.position.y + .8), 1.6); tone(220, 440, .08, 'square', .04); tone(200, 420, .1, 'square', .04, .14); }
        return true;
      };
    },
    star() {
      const x = -30 + Math.random() * 60, y = 30 + Math.random() * 16, dir = x > 0 ? -1 : 1;
      return u => {
        for (let k = 0; k < 3; k++) spark(x + dir * (u + k * .012) * 34, y - (u + k * .012) * 13, -90, pick(['#ffffff', '#fff0a0', '#a8d8ff']), 0, 0, 0, .55, 1.3 - k * .25);
        return u < 1.3;
      };
    }
  };
  const GAG_ORDER = ['fling', 'whale', 'mimic', 'drake', 'frog', 'sneak', 'star'];
  function startGag(name) { if (gag) return false; gag = { name, u: 0, f: GAGS[name]() }; return true; }
  function stepGags(dt) {
    if (gag) { gag.u += dt; if (!gag.f(gag.u, dt)) { gag = null; gagWait = 3.5 + Math.random() * 4; } return; }
    if (!reduced && !intro && step === 'home' && (gagWait -= dt) <= 0) startGag(GAG_ORDER[gagNext++ % GAG_ORDER.length]);
  }

  /* ---------- the title, built from blocks in front of the lens ---------- */
  const titleGroup = new THREE.Group(); camera.add(titleGroup);
  const faceBox = () => {                                     // a cube with light top and dim sides baked in
    const g = new THREE.BoxGeometry(1, 1, 1), shade = [.62, .5, 1.25, .42, 1, .8], col = [];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) col.push(shade[f], shade[f], shade[f]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return geo(g);
  };
  const titleMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthTest: false, depthWrite: false, transparent: true }));
  const TMAX = 260, titleGeo = faceBox();
  const layers = [0, 1].map(k => { const m = new THREE.InstancedMesh(titleGeo, titleMat, TMAX); m.frustumCulled = false; m.renderOrder = 20 + k; titleGroup.add(m); return m; });
  let title = { cells: [], cols: 1, rows: 1, key: '' }, titleT = 9, titleShow = 1, titleLanded = 0;
  const ROWCOL = ['#fff6a0', '#ffe95e', '#ffd23d', '#ffbe2a', '#ffa61e', '#ff8c18', '#ee7012'];
  function layTitle(two) {
    const key = two ? '2' : '1';
    if (title.key === key) return;
    const lines = two ? ['LOOT', 'GOBLINS'] : ['LOOT GOBLINS'];
    const width = s => [...s].reduce((w, c) => w + (FONT[c] ? FONT[c][0].length + 1 : 3), -1);
    const cols = Math.max(...lines.map(width)), rows = lines.length * 8 - 1, cells = [];
    let letter = 0;
    lines.forEach((line, li) => {
      let x = (cols - width(line)) / 2;
      for (const ch of line) {
        const f = FONT[ch];
        if (!f) { x += 3; continue; }
        const bob = letter % 2 ? .22 : -.22;
        f.forEach((bits, r) => [...bits].forEach((bit, c) => { if (bit === '1') cells.push({ x: x + c - cols / 2 + .5, y: rows / 2 - (li * 8 + r) - .5 + bob, row: r, letter, d: letter * .075 + Math.random() * .06, a: Math.random() * TAU }); }));
        x += f[0].length + 1; letter++;
      }
    });
    title = { cells, cols, rows, key };
    for (const m of layers) m.count = Math.min(cells.length, TMAX);
    cells.slice(0, TMAX).forEach((c, i) => { layers[0].setColorAt(i, moteColor.set('#2a1030')); layers[1].setColorAt(i, moteColor.set(ROWCOL[c.row])); });
    for (const m of layers) m.instanceColor.needsUpdate = true;
  }
  const ndc = new THREE.Vector3();
  function stepTitle(dt, t) {
    const want = step === 'home' ? 1 : 0;
    titleShow = reduced ? want : titleShow + clamp(want - titleShow, -dt * 4, dt * 4);
    titleT += dt;
    titleGroup.visible = titleShow > .01 && !!title.key;
    if (!titleGroup.visible) return;
    // where it sits on screen, in pixels of the DOM
    const W = size.w, H = size.h, free = size.short ? W - homeBox.offsetWidth - 16 : W;
    let wide = Math.min(free * .9, size.big ? 640 : 520);
    let px = wide / title.cols;
    px = Math.min(px, H * (size.tall ? .25 : size.short ? .44 : .26) / title.rows);
    const cx = free / 2, cy = (size.short ? H * .17 : H * (size.tall ? .055 : .045) + px * title.rows / 2) - (1 - titleShow) * (px * title.rows + H * .25);
    const D = 2;
    ndc.set(cx / W * 2 - 1, -(cy / H * 2 - 1), .5).applyMatrix4(camera.projectionMatrixInverse);
    titleGroup.position.copy(ndc).multiplyScalar(-D / ndc.z);
    const unit = 2 * D * Math.tan(camera.fov * Math.PI / 360) / H * px;
    titleGroup.scale.setScalar(unit);
    titleGroup.rotation.set(reduced ? .12 : .14 + Math.sin(t * .7) * .06, reduced ? 0 : Math.sin(t * .45) * .1, 0);
    let landed = 0;
    title.cells.forEach((c, i) => {
      if (i >= TMAX) return;
      const u = reduced ? 1 : clamp((titleT - c.d) / .36, 0, 1);
      const fall = 1 - u * u;                                  // drops faster and faster
      const after = titleT - c.d - .36, squash = reduced || after < 0 || after > .22 ? 0 : Math.sin(after / .22 * Math.PI) * .34;
      if (u >= 1) landed = Math.max(landed, c.letter + 1);
      const shine = reduced ? 0 : Math.max(0, 1 - Math.abs(((t * 22) % 190) - 60 - c.x + c.y * .6) / 2.2);
      const x = c.x + Math.cos(c.a) * fall * 3, y = c.y + fall * 16 - squash * .4, z = fall * 7, s = u <= 0 ? 0 : 1;
      for (let k = 0; k < 2; k++) {
        dummy.position.set(x + (k ? 0 : .34), y - (k ? 0 : .5), z - (k ? 0 : 1.1));
        dummy.rotation.set(fall * 3, fall * c.a, fall * 2);
        const grow = k ? 1.04 : 1.34;
        dummy.scale.set(s * grow * (1 + squash), s * grow * (1 - squash * .7), s * (k ? 1 : .8)); dummy.updateMatrix(); layers[k].setMatrixAt(i, dummy.matrix);
      }
      layers[1].setColorAt(i, moteColor.set(ROWCOL[c.row]).lerp(white, shine * .75));
    });
    for (const m of layers) m.instanceMatrix.needsUpdate = true;
    layers[1].instanceColor.needsUpdate = true;
    if (landed > titleLanded) {                               // each letter slams down
      titleLanded = landed;
      if (!reduced && want) { shake = .13; tone(150 - landed * 4, 45, .14, 'square', .07); }
    }
  }
  const white = new THREE.Color('#ffffff');
  const slam = () => { titleT = 0; titleLanded = 0; };

  /* ---------- state ---------- */
  let prog = {}, step = 'home', visible = false, intro = 0, reduced = false, shake = 0, clock = 0, nightK = 0, waiting = 0, shownOnce = false;
  const size = { w: 1, h: 1, tall: false, short: false, big: false };
  const KEY = 'lg-menu';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch {}
  const sel = { mode: 'campaign', campaign: campaigns[0]?.id ?? null, chapter: 0, floor: '', arena: 0 };
  if (['campaign', 'dungeon', 'arena', 'practice'].includes(saved.mode)) sel.mode = saved.mode;
  if (campaigns.some(c => c.id === saved.campaign)) sel.campaign = saved.campaign;
  if (floors.some(f => f.key === saved.floor)) sel.floor = saved.floor;
  if (saved.arena >= 0 && saved.arena < arenas.length) sel.arena = saved.arena | 0;
  const camp = () => campaigns.find(c => c.id === sel.campaign);
  function chooseChapter(k) {
    const u = unlocked(sel.campaign);
    sel.chapter = k === undefined ? u : clamp(k, 0, u);
  }
  const save = () => { saved = { ...sel, frontier: unlocked(sel.campaign) }; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

  /* ---------- the DOM ---------- */
  // the nickname box and share button belong to the page: remember where they live
  const nickHome = nick && { parent: nick.parentNode, next: nick.nextSibling }, shareHome = share && { parent: share.parentNode, next: share.nextSibling };
  const style = el('style'); style.textContent = CSS; document.head.append(style);
  const h1 = el('h1', 'lgm-sr', 'Loot Goblins');
  const click = () => tone(520, 760, .06, 'triangle', .07);
  const home = el('div', 'lgm-home'), homeBox = home;
  const join = button('lgm-btn lgm-join', '', () => { click(); play('dungeon'); });
  join.hidden = true;
  const bigPlay = () => { const b = button('lgm-play', undefined, () => play()); const t = el('span', '', 'PLAY'), s = el('small'); b.append(t, s); return [b, s]; };
  const [homePlay, homeSub] = bigPlay(); homePlay.classList.add('lgm-shine');
  const row = el('div', 'lgm-row');
  const homeSlot = el('div', 'lgm-slot'), foot = el('div', 'lgm-foot'), roomLine = el('p', 'lgm-room');
  for (const [s, label] of [['story', 'Stories'], ['goblin', 'Your goblin'], ['mode', 'Game modes']]) row.append(button('lgm-btn', label, () => { click(); go(s); }));
  if (share) foot.append(share);
  if (onKeys && !matchMedia('(pointer: coarse)').matches) foot.append(button('lgm-btn lgm-keys', 'Keys', () => onKeys()));
  home.append(join, homePlay, row, homeSlot, roomLine, foot);

  const panel = el('div', 'lgm-panel'), head = el('div', 'lgm-head'), tabs = el('div', 'lgm-tabs'), body = el('div', 'lgm-body'), end = el('div', 'lgm-end');
  const back = button('lgm-btn lgm-back', '‹', () => { click(); go('home'); }); back.setAttribute('aria-label', 'Back to camp');
  tabs.setAttribute('role', 'tablist');
  const tabButtons = [['story', 'Story'], ['goblin', 'Goblin'], ['mode', 'Mode']].map(([s, label]) => { const b = button('', label, () => { click(); if (s === 'story') sel.mode = 'campaign'; go(s); }); b.setAttribute('role', 'tab'); b.dataset.step = s; tabs.append(b); return b; });
  head.append(back, tabs);
  const [panelPlay, panelSub] = bigPlay(); end.append(panelPlay);
  panel.append(head, body, end);
  const skip = el('div', 'lgm-skip', 'TAP TO SKIP'); skip.hidden = true;
  root.append(touch, h1, tagLayer, home, panel, skip, fade);
  root.hidden = true;
  parent.append(root);

  const pressed = (list, on) => list.forEach((b, i) => b.setAttribute('aria-pressed', String(on === i)));
  function emblem(name) {
    const c = el('canvas'); c.width = c.height = 12;
    const g = c.getContext('2d'), [rows, cols] = EMBLEMS[name] ?? EMBLEMS.pot;
    rows.forEach((line, y) => [...line].forEach((ch, x) => { if (cols[ch]) { g.fillStyle = cols[ch]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  const short = c => ({ beanstalk: 'Sky', egg: 'River', keyhole: 'Shadow', board: 'Parlour', pot: 'Stew' })[c.landmark] ?? c.name.split(' ')[0];

  function storyPane() {
    const camps = el('div', 'lgm-camps'), c = camp();
    const list = campaigns.map(k => {
      const b = button('', undefined, () => { click(); sel.campaign = k.id; sel.mode = 'campaign'; chooseChapter(); save(); render2(); fly(); whoosh(); });
      b.style.setProperty('--a', k.palette[0]); b.style.setProperty('--b', shade(k.palette[0], .42)); b.style.setProperty('--c', k.palette[2] ?? '#fff');
      b.append(emblem(k.landmark), el('span', '', short(k)));
      if (finished(k.id)) b.append(el('i', '', '★'));
      b.setAttribute('aria-label', k.name); camps.append(b); return b;
    });
    pressed(list, campaigns.indexOf(c));
    body.append(camps);
    if (!c) return;
    const h2 = el('h2', '', c.name); h2.style.setProperty('--c', bright(c.palette[2] ?? '#ffc83d'));
    body.append(h2, el('p', 'lgm-tagline', c.tagline ?? ''), el('p', 'lgm-blurb', c.blurb ?? ''));
    const n = c.chapters?.length ?? 0, u = unlocked(c.id), ends = prog[c.id]?.endings?.length ?? 0;
    if (finished(c.id)) body.append(el('p', 'lgm-prog', ends ? `★ Finished! Endings found: ${ends}` : '★ Finished!'));
    else if (n) body.append(el('p', 'lgm-prog', `Chapter ${u + 1} of ${n} unlocked`));
    const grid = el('div', 'lgm-chapters');
    for (let k = 0; k < n; k++) {
      const b = button('lgm-btn', undefined, () => { click(); chooseChapter(k); save(); render2(); });
      const open = k <= u;
      b.append(el('b', '', open ? String(k + 1) : '🔒'), el('span', '', open ? c.chapters[k].name : 'Locked'));
      b.disabled = !open; b.setAttribute('aria-pressed', String(k === sel.chapter));
      grid.append(b);
    }
    body.append(grid);
  }
  function goblinPane() {
    const sw = el('div', 'lgm-swatches'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Goblin color');
    const list = colors.map((c, i) => {
      const b = button('', undefined, () => { click(); color = i; changedLook(); });
      b.style.background = c; b.setAttribute('aria-label', (colorNames[i] ?? 'Color ' + (i + 1)) + ' goblin'); sw.append(b); return b;
    });
    pressed(list, color);
    const grid = el('div', 'lgm-looks');
    looks.forEach(({ title: name, list: items }, k) => {
      const box = el('div', 'lgm-pick'), label = el('span'), small = el('small', '', name);
      label.append(small, document.createTextNode(items[look[k]] ?? ''));
      const step_ = d => () => { click(); look[k] = (look[k] + d + items.length) % items.length; changedLook(); };
      const a = button('', '‹', step_(-1)), b = button('', '›', step_(1));
      a.setAttribute('aria-label', 'Previous ' + name.toLowerCase()); b.setAttribute('aria-label', 'Next ' + name.toLowerCase());
      a.dataset.f = 'p' + k; b.dataset.f = 'n' + k;
      box.append(a, label, b); grid.append(box);
    });
    const dice = button('lgm-btn lgm-surprise', 'Surprise me!', () => {
      color = Math.random() * colors.length | 0;
      looks.forEach(({ list: items }, k) => look[k] = Math.random() * items.length | 0);
      changedLook(); twirl = 1; tone(300, 900, .2, 'square', .06);
      burst(DAIS[0], 1.2, DAIS[2], [colors[color], '#ffffff', '#ffd23d'], 40, 3.4, 2.4, .9, .11, 5);
    });
    const slot = el('div', 'lgm-slot');
    body.append(sw, grid, dice, slot);
    if (nick) slot.append(nick);
  }
  const MODES = [['campaign', 'Story', 'A whole adventure', '#7a4ac8', '#3a2070'], ['dungeon', 'Dungeon', 'Crawl floor by floor', '#8a3a68', '#3a1438'], ['arena', 'Arena', 'Brawl your friends', '#c4503a', '#5a1a18'], ['practice', 'Practice', 'Spar with bots', '#2a8a72', '#0e3c3c']];
  function modePane() {
    const grid = el('div', 'lgm-modes');
    const list = MODES.map(([m, name, blurb, a, b]) => {
      const x = button('lgm-btn', undefined, () => { click(); sel.mode = m; save(); render2(); fly(); });
      x.style.setProperty('--a', a); x.style.setProperty('--b', b);
      x.append(el('b', '', name), el('small', '', m === 'dungeon' && waiting ? `${waiting} waiting for you!` : blurb));
      grid.append(x); return x;
    });
    pressed(list, MODES.findIndex(m => m[0] === sel.mode));
    const detail = el('div', 'lgm-detail');
    if (sel.mode === 'campaign') {
      const c = camp();
      if (c) detail.append(el('p', '', `${c.name}${c.chapters?.length ? ` · Chapter ${sel.chapter + 1}: ${c.chapters[sel.chapter]?.name ?? ''}` : ''}`), button('lgm-btn lgm-surprise', 'Choose another story', () => { click(); go('story'); }));
    } else if (sel.mode === 'dungeon') {
      const pickFloor = el('select'); pickFloor.setAttribute('aria-label', 'First floor');
      pickFloor.append(new Option('Random floor', ''), ...floors.map(f => new Option(f.name, f.key)));
      pickFloor.value = sel.floor; pickFloor.onchange = () => { sel.floor = pickFloor.value; save(); labels(); };
      detail.append(el('p', '', 'Go down the hatch. Pick where the first floor is.'), pickFloor);
    } else {
      detail.append(el('p', '', sel.mode === 'arena' ? 'Pick an arena.' : 'Bots fill the arena. Pick one.'));
      const g = el('div', 'lgm-arenas');
      const bs = arenas.map((a, i) => { const x = button('lgm-btn', a.name, () => { click(); sel.arena = i; save(); render2(); }); x.append(el('small', '', a.blurb ?? '')); g.append(x); return x; });
      pressed(bs, sel.arena); detail.append(g);
    }
    body.append(grid, detail);
  }
  function labels() {
    const c = camp();
    const text = sel.mode === 'campaign' ? (c ? `${c.name}${c.chapters?.length ? ' · Chapter ' + (sel.chapter + 1) : ''}` : 'Story')
      : sel.mode === 'dungeon' ? `Dungeon crawl · ${floors.find(f => f.key === sel.floor)?.name ?? 'Random floor'}`
      : `${sel.mode === 'arena' ? 'Arena' : 'Practice with bots'} · ${arenas[sel.arena]?.name ?? ''}`;
    homeSub.textContent = panelSub.textContent = text;
  }
  // rebuild the open pane, keeping keyboard focus and scroll where they were
  let paneStep = '';
  function render2() {
    const keep = paneStep === step ? body.scrollTop : 0, focused = body.contains(document.activeElement) ? [...body.querySelectorAll('button,select,input')].indexOf(document.activeElement) : -1;
    if (nick && step !== 'goblin') homeSlot.append(nick);
    body.replaceChildren();
    if (step === 'story') storyPane(); else if (step === 'goblin') goblinPane(); else if (step === 'mode') modePane();
    paneStep = step;
    body.scrollTop = keep;
    if (focused >= 0) body.querySelectorAll('button,select,input')[focused]?.focus({ preventScroll: true });
    tabButtons.forEach(b => b.setAttribute('aria-selected', String(b.dataset.step === step)));
    root.classList.toggle('is-home', step === 'home');
    labels();
  }
  function changedLook() { remakeMe(); render2(); onLook([...look], color); goblins[0].hop = .35; }
  function go(next) {
    if (next === step) return;
    const was = step;
    step = next;
    if (next === 'story') { sel.mode = 'campaign'; }
    if (next === 'goblin') { spin = 0; twirl = reduced ? 0 : 1; burst(DAIS[0], 1, DAIS[2], [colors[color], '#ffffff', '#c9a0ff'], 34, 3, 2, .8, .1, 4); }
    if (was === 'goblin') burst(Math.sin(goblins[0].a) * 2.1, .8, Math.cos(goblins[0].a) * 2.1, [colors[color], '#ffffff'], 24, 2.4, 2, .7, .09, 4);
    render2(); fly(); whoosh();
    if (next === 'home') { slam(); titleT = .25; homePlay.focus({ preventScroll: true, focusVisible: false }); }
    else if (document.activeElement && home.contains(document.activeElement)) tabButtons.find(b => b.dataset.step === next)?.focus({ preventScroll: true, focusVisible: false });
  }
  const whoosh = () => { tone(180, 620, .28, 'sine', .07); };
  function play(mode) {
    if (mode) sel.mode = mode;
    save(); skipIntro();
    tone(440, 440, .09, 'square', .08); tone(660, 660, .09, 'square', .08, .08); tone(880, 1320, .2, 'square', .08, .16);
    onPlay({ mode: sel.mode, campaign: sel.campaign, chapter: sel.chapter, floor: sel.floor, arena: sel.arena });
  }

  /* ---------- the camera director ---------- */
  const want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55, sx: .5, sy: .5 };
  const cur = { pos: new THREE.Vector3(0, 4, 11), look: new THREE.Vector3(0, 2, -8), fov: 55, sx: .5, sy: .5 };
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55, sx: .5, sy: .5 };
  let tween = 1, tweenLen = 1.2, lift = 0;
  const copyShot = (a, b) => { a.pos.copy(b.pos); a.look.copy(b.look); a.fov = b.fov; a.sx = b.sx; a.sy = b.sy; };
  function fly(len = 1.35) {
    if (reduced) { tween = 1; if (step !== 'home' || !intro) fade.animate?.([{ opacity: .85 }, { opacity: 0 }], { duration: 260 }); return; }
    copyShot(from, cur); tween = 0; tweenLen = len; lift = -1;
  }
  // part of the screen not covered by the panel, as fractions
  function freeRect() {
    if (step === 'home') return size.short ? [0, 0, clamp(1 - (homeBox.offsetWidth + 16) / size.w, .4, 1), 1] : [0, 0, 1, 1];
    return size.tall ? [0, 0, 1, clamp(panel.offsetTop / size.h, .25, 1)] : [0, 0, clamp(panel.offsetLeft / size.w, .25, 1), 1];
  }
  // stand back far enough that a box of half size hw x hh round `target` fits the free part of the screen
  function frameOn(target, dir, hw, hh, fov, rect, margin = 1.06) {
    const tv = Math.tan(fov * Math.PI / 360), aspect = size.w / size.h;
    const d = Math.max(hh / (tv * (rect[3] - rect[1])), hw / (tv * aspect * (rect[2] - rect[0]))) * margin;
    want.look.copy(target); want.pos.copy(dir).normalize().multiplyScalar(d).add(target);
    want.fov = fov; want.sx = (rect[0] + rect[2]) / 2; want.sy = (rect[1] + rect[3]) / 2;
  }
  const aim = new THREE.Vector3(), dir = new THREE.Vector3();
  function frameLandmark(name, t, rect) {
    const L = lands[name] ?? lands.pot, s = L.g.scale.x, p = L.g.position;
    aim.set(p.x, p.y + L.spec.cy * s, p.z);
    const a = Math.atan2(-p.x, 14 - p.z) * .55 + (reduced ? 0 : Math.sin(t * .23) * .2);
    dir.set(Math.sin(a), .1, Math.cos(a));
    frameOn(aim, dir, L.spec.hw * s, L.spec.hh * s, size.tall ? 52 : 46, rect, 1.14);
  }
  function shot(t) {
    const rect = freeRect(), sway = reduced ? 0 : 1;
    if (step === 'home') {
      const tall = size.tall;
      want.fov = tall ? 68 : size.short ? 50 : 54;
      want.pos.set(Math.sin(t * .17) * .5 * sway, (tall ? 5.1 : size.short ? 3.8 : 4.1) + Math.sin(t * .23) * .12 * sway, tall ? 10.8 : size.short ? 9.4 : 11);
      want.look.set(Math.sin(t * .11) * (tall ? 2.6 : 1) * sway, tall ? 1.4 : size.short ? 2.5 : 2.2, -9);
      want.sx = (rect[0] + rect[2]) / 2; want.sy = tall ? .46 : size.short ? .52 : size.big ? .43 : .47;
    } else if (step === 'goblin') {
      aim.set(DAIS[0], DAIS[1] + .9, DAIS[2]); dir.set(DAIS_YAW, .17, 1);
      frameOn(aim, dir, 1.0, 1.4, 42, rect);
    } else if (step === 'story' || sel.mode === 'campaign') frameLandmark(camp()?.landmark, t, rect);
    else if (sel.mode === 'dungeon') { aim.set(HATCH[0], .55, HATCH[2]); dir.set(-.45 + Math.sin(t * .3) * .1 * sway, .68, 1); frameOn(aim, dir, 1.45, 1.35, 46, rect); }
    else if (sel.mode === 'arena') { aim.set(ARENA[0] + .3, 1.3, ARENA[2]); dir.set(.3 + Math.sin(t * .3) * .12 * sway, .25, 1); frameOn(aim, dir, 1.6, 1.6, 46, rect); }
    else { aim.set(DUMMY[0], 1.05, DUMMY[2]); dir.set(-.2 + Math.sin(t * .3) * .12 * sway, .3, 1); frameOn(aim, dir, 1.2, 1.35, 46, rect); }
  }
  const INTRO = 3.1;
  function stepCamera(dt, t) {
    shot(t);
    if (intro) {                                              // start nose to nose with the fire, then crane up
      const k = ease(clamp((t - intro - .9) / 1.5, 0, 1));
      want.pos.lerpVectors(aim.set(0, 1.7, 4.3), want.pos.clone(), k);
      want.look.lerpVectors(dir.set(0, .75, 0), want.look.clone(), k);
      want.fov = lerp(size.tall ? 52 : 40, want.fov, k); want.sy = lerp(.55, want.sy, k); want.sx = lerp(.5, want.sx, k);
      copyShot(cur, want); tween = 1;
    } else if (tween < 1) {
      tween = Math.min(1, tween + dt / tweenLen);
      const k = ease(tween);
      if (lift < 0) lift = from.pos.distanceTo(want.pos) * .08;
      cur.pos.lerpVectors(from.pos, want.pos, k); cur.pos.y += Math.sin(k * Math.PI) * lift;
      cur.look.lerpVectors(from.look, want.look, k);
      cur.fov = lerp(from.fov, want.fov, k) + Math.sin(k * Math.PI) * 7; cur.sx = lerp(from.sx, want.sx, k); cur.sy = lerp(from.sy, want.sy, k);
    } else {
      const k = reduced ? 1 : 1 - Math.exp(-dt * 6);
      cur.pos.lerp(want.pos, k); cur.look.lerp(want.look, k); cur.fov = lerp(cur.fov, want.fov, k); cur.sx = lerp(cur.sx, want.sx, k); cur.sy = lerp(cur.sy, want.sy, k);
    }
    camera.position.copy(cur.pos);
    if (shake > .001) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake *= Math.exp(-dt * 14); }
    camera.lookAt(cur.look);
    camera.fov = cur.fov; camera.aspect = size.w / size.h;
    camera.setViewOffset(size.w, size.h, (.5 - cur.sx) * size.w, (.5 - cur.sy) * size.h, size.w, size.h);
    camera.updateMatrixWorld();
  }

  /* ---------- colour of the hour, flooded by the story you are looking at ---------- */
  const tint = { top: new THREE.Color(), hor: new THREE.Color(), cloud: new THREE.Color(), amb: new THREE.Color(), light: new THREE.Color(), accent: new THREE.Color() };
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  let first = true, flood = 0;
  function stepSky(dt, t) {
    const now = new Date(), hour = opts.hour ?? now.getHours() + now.getMinutes() / 60;
    let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= hour) i++;
    const a = DAY[i], b = DAY[i + 1], k = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (n, out) => out.set(a[n]).lerp(tmpB.set(b[n]), k);
    mix(1, tint.top); mix(2, tint.hor); mix(3, tint.cloud); mix(4, tint.amb); mix(6, tint.light);
    const ambI = lerp(a[5], b[5], k), lightI = lerp(a[7], b[7], k);
    let stars = lerp(a[8], b[8], k), fire = lerp(a[9], b[9], k);
    nightK = stars;
    const c = (step === 'story' || (step === 'mode' && sel.mode === 'campaign')) ? camp() : null;
    tint.accent.copy(tint.light);
    flood = lerp(flood, c ? 1 : 0, first || reduced ? 1 : 1 - Math.exp(-dt * 2.6));
    if (c?.palette) {
      tint.top.lerp(tmpA.set(c.palette[0]), .88); tint.hor.lerp(tmpA.set(c.palette[1]), .9);
      tint.cloud.lerp(tmpA.set(c.palette[1]).lerp(white, .3), .75); tint.amb.lerp(tmpA.set(c.palette[1]).lerp(white, .55), .45);
      tint.accent.set(c.palette[2] ?? c.palette[1]); stars = c.landmark === 'keyhole' ? .8 : stars * .35;
    }
    const ease_ = first || reduced ? 1 : 1 - Math.exp(-dt * 2.6);
    U.top.value.lerp(tint.top, ease_); U.hor.value.lerp(tint.hor, ease_); U.sun.value.lerp(tint.accent, ease_);
    U.stars.value = lerp(U.stars.value, stars, ease_);
    U.moon.value = hour < 5.5 || hour > 19.8 ? 1 : 0;
    U.time.value = t % 1000;
    const day = clamp((hour - 5.5) / 14, 0, 1);
    U.sunDir.value.set(lerp(-.55, .55, day), U.moon.value ? .42 : .1 + Math.sin(day * Math.PI) * .36, -.8).normalize();
    U.low.value.copy(U.hor.value).lerp(tmpA.set('#241850'), .35);
    scene.fog.color.copy(U.hor.value);
    cloudMat.color.lerp(tint.cloud, ease_); cloudMat.emissive.copy(cloudMat.color).multiplyScalar(.2);
    seaMat.color.copy(cloudMat.color).lerp(U.hor.value, .45).multiplyScalar(.82);
    mountainMat.color.copy(U.hor.value).lerp(U.top.value, .42).multiplyScalar(.82);
    snowMat.color.copy(U.hor.value).lerp(white, .45);
    hemi.color.lerp(tint.amb, ease_); hemi.groundColor.copy(hemi.color).multiplyScalar(.45); hemi.intensity = lerp(ambI, 2.35, flood * .8);
    sunLight.color.lerp(tint.light, ease_); sunLight.intensity = lerp(lightI, 1.7, flood * .8);
    const lit = intro ? clamp((t - intro - .28) * 2.2, 0, 1) : 1;
    fireK = lit * (.75 + fire * .25);
    fireLight.intensity = lit * fire * (8.5 + Math.sin(t * 11) * .9 + Math.sin(t * 23.3) * .6);
    if (intro) { const dark = 1 - clamp((t - intro - .3) / 1.4, 0, 1); hemi.intensity *= 1 - dark * .65; sunLight.intensity *= 1 - dark * .8; }
    first = false;
  }

  function stepHaze(dt) {
    const near = step === 'story' || (step === 'mode' && sel.mode === 'campaign');
    const d = cur.pos.distanceTo(cur.look), k = first || reduced ? 1 : 1 - Math.exp(-dt * 2.5);
    scene.fog.near = lerp(scene.fog.near, near && tween >= .6 ? d + 7 : 45, k);
    scene.fog.far = lerp(scene.fog.far, near && tween >= .6 ? d + 62 : 250, k);
  }

  function stepSink(dt) {
    const chosen = step === 'story' || (step === 'mode' && sel.mode === 'campaign') ? lands[camp()?.landmark] ?? lands.pot : null;
    for (const L of Object.values(lands)) {
      let hide = 0;
      if (chosen && L !== chosen) {
        const ax = chosen.g.position.x - want.pos.x, az = chosen.g.position.z - want.pos.z, bx = L.g.position.x - want.pos.x, bz = L.g.position.z - want.pos.z;
        const a = Math.hypot(ax, az), b = Math.hypot(bx, bz), apart = Math.acos(clamp((ax * bx + az * bz) / (a * b || 1), -1, 1));
        if ((b < a + 5 && apart < .75) || apart < .2) hide = 1;    // in front of it, or right behind
      }
      L.sink = reduced || first ? hide : lerp(L.sink ?? 0, hide, 1 - Math.exp(-dt * 2.6));
      L.g.position.y = L.home - L.sink * 75;
      L.g.visible = L.sink < .96;
      L.g.updateMatrix();
    }
  }

  /* ---------- input ---------- */
  function skipIntro() {
    if (!intro) return;
    intro = 0; titleT = 9; titleLanded = 99; fireK = 1; tween = 1; shot(clock); copyShot(cur, want);
    skip.hidden = true; root.classList.remove('is-intro'); fade.style.opacity = 0;
  }
  let drag = null;
  touch.addEventListener('pointerdown', e => {
    if (intro) { e.preventDefault(); skipIntro(); drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, at: e.clientX, moved: false };
    touch.setPointerCapture?.(e.pointerId);
  });
  touch.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (step === 'goblin' && drag.moved) { spin += (e.clientX - drag.at) * .012; twirl = 0; }
    drag.at = e.clientX;
  });
  touch.addEventListener('pointercancel', () => drag = null);
  touch.addEventListener('pointerup', e => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const near = (v, rad) => { const p = project(v); return p && Math.hypot(p[0] - x, p[1] - y) < rad; };
    const v = new THREE.Vector3();
    for (const g of goblins) if (near(v.copy(g.holder.position).setY(g.holder.position.y + .8), Math.max(30, size.h * .06))) return emoteGob(g, 1 + Math.random() * 4 | 0);
    if (near(v.set(3.5, .4, -1.05), 34)) return void startGag('mimic');
    if (near(v.set(0, .6, 0), 36)) { burst(0, .8, 0, ['#ffd23d', '#ff8a1e', '#fff6b0', '#8affc8'], 60, 3.2, 3.4, 1.4, .1, 3); tone(200, 700, .25, 'sawtooth', .05); return; }
    if (step === 'home' && titleGroup.visible && y < size.h * .3 && (!size.short || x < size.w * .58)) return slam();
    if (step === 'home') { burst(0, .8, 0, ['#ffd23d', '#ff8a1e'], 10, 1.4, 2.4, 1, .07, 1); if (!gag) gagWait = Math.min(gagWait, .4); }
  });
  function onKey(e) {
    if (!visible || document.querySelector('#keysSheet:not([hidden])')) return;   // the key-binding sheet is on top
    if (intro) { if (!['Tab', 'Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); skipIntro(); } return; }
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
    if (e.key === 'Escape' && step !== 'home' && !e.defaultPrevented) { e.preventDefault(); go('home'); return; }
    if (typing) return;
    const inMenu = root.contains(document.activeElement);
    if (e.key === 'Enter' && !inMenu && (document.activeElement === document.body || !document.activeElement)) { e.preventDefault(); play(); }
    if (/^Arrow(Left|Right)$/.test(e.key) && step === 'story' && !e.defaultPrevented) {
      const i = (campaigns.findIndex(c => c.id === sel.campaign) + (e.key === 'ArrowRight' ? 1 : -1) + campaigns.length) % campaigns.length;
      e.preventDefault(); body.querySelectorAll('.lgm-camps button')[i]?.click(); body.querySelectorAll('.lgm-camps button')[i]?.focus({ preventScroll: true });
    }
  }
  addEventListener('keydown', onKey, true);

  /* ---------- layout ---------- */
  function placeLands() {
    for (const L of Object.values(lands)) {
      const [x, z, s, y = 0] = L.spec[size.tall ? 'tall' : 'wide'];
      L.home = y; L.g.position.set(x, y, z); L.g.scale.setScalar(s); L.g.rotation.y = Math.atan2(-x, 14 - z) * .7; L.g.updateMatrix();
    }
    tree.position.x = size.tall ? 0 : -1.5;
  }
  let laidOut = '';
  function layout(w, h) {
    const W = root.clientWidth || parent.clientWidth || w || innerWidth, H = root.clientHeight || parent.clientHeight || h || innerHeight;
    size.w = W; size.h = H; size.tall = H > W * 1.05; size.big = Math.min(W, H) >= 600; size.short = !size.tall && H < 540;
    root.classList.toggle('is-tall', size.tall); root.classList.toggle('is-wide', !size.tall); root.classList.toggle('is-short', size.short); root.classList.toggle('is-big', size.big);
    const key = `${W}x${H}`;
    if (key === laidOut) return;
    laidOut = key;
    placeLands();
    layTitle(size.tall || (size.short && W - 280 < 300));
  }
  const onResize = () => { laidOut = ''; if (visible) layout(); };
  addEventListener('resize', onResize);

  /* ---------- public ---------- */
  function refresh() {
    try { prog = progress() ?? {}; } catch { prog = {}; }
    for (const id in trophies) trophies[id].visible = finished(id);
    // last choice, moved on if the story has opened a new chapter since
    const u = unlocked(sel.campaign);
    sel.chapter = saved.campaign === sel.campaign && saved.chapter >= 0 && !(u > saved.frontier) ? clamp(saved.chapter | 0, 0, u) : u;
  }
  function update(dt, t) {
    if (!visible) return;
    dt = clamp(dt || 0, 0, .1);
    clock = t ?? clock + dt;
    if (!root.clientWidth) return;
    layout();
    if (intro < 0) intro = clock || 1e-6;                     // first frame after show
    const before = intro ? clock - intro - dt : 0;
    if (intro) {
      const u = clock - intro;
      if (before < .28 && u >= .28) { burst(0, .5, 0, ['#fff6b0', '#ffd23d', '#ff8a1e'], 60, 3.4, 3, 1.2, .055, 3); tone(90, 300, .5, 'sawtooth', .08); }
      if (before < 1.45 && u >= 1.45) { slam(); goblins.forEach((g, i) => emoteGob(g, i % 2 ? 3 : 2)); }
      fade.style.opacity = 1 - clamp(u / .5, 0, 1);
      if (u >= INTRO) { intro = 0; skip.hidden = true; root.classList.remove('is-intro'); }
    }
    stepSky(dt, clock);
    stepCamera(dt, clock);
    stepHaze(dt);
    stepSink(dt);
    twirl = Math.max(0, twirl - dt / 1.1);
    stepGoblins(dt, clock);
    keyLight.position.set(DAIS[0] - .6, DAIS[1] + 2.1, DAIS[2] + 2);
    keyLight.intensity += ((step === 'goblin' ? 2 + nightK * 4 : 0) - keyLight.intensity) * Math.min(1, dt * 4);
    stepGags(dt);
    const t2 = reduced ? 3 : clock;
    clouds.position.x = Math.sin(t2 * .03) * 6;
    const eggL = lands.egg.egg, hatching = Math.pow(Math.max(0, Math.sin(t2 * .9)), 12);
    eggL.rotation.z = Math.sin(t2 * 17) * .06 * hatching;
    lands.board.die.rotation.set(t2 * .5, t2 * .7, .4); lands.board.die.position.y = 9.4 + Math.sin(t2 * 1.1) * .6;
    lands.board.cards.rotation.y = t2 * .18;
    const hatchOpen = step === 'mode' && sel.mode === 'dungeon' ? 2.45 : 0;
    hatchLid.rotation.x += (-hatchOpen - hatchLid.rotation.x) * Math.min(1, dt * 6);
    if (hatchOpen && !reduced && Math.random() < dt * 14) spark(HATCH[0] + (Math.random() - .5) * .8, .1, HATCH[2] + (Math.random() - .5) * .8, pick(['#b86aff', '#7a3ac0', '#ffc83d']), 0, .6 + Math.random(), 0, 1.3, .08);
    dummyRoot.rotation.z = step === 'mode' && sel.mode === 'practice' && !reduced ? Math.sin(clock * 7) * .12 : 0;
    stepMotes(t2);
    ambient(reduced ? 0 : dt, clock);
    stepParts(dt);
    stepTitle(dt, clock);
    for (let i = tags.length - 1; i >= 0; i--) {
      const g = tags[i];
      if ((g.life -= dt) <= 0) { g.e.remove(); tags.splice(i, 1); continue; }
      const p = project(g.at()), rect = freeRect();
      const show = p && !intro && (step === 'home' || !g.e.classList.contains('lgm-name')) && p[0] < rect[2] * size.w && p[1] < rect[3] * size.h && p[0] > 0 && p[1] > 0;
      g.e.style.display = show ? '' : 'none';
      if (show) g.e.style.transform = `translate(${Math.round(p[0])}px,${Math.round(p[1])}px)`;
    }
  }

  const api = {
    scene, camera,
    get visible() { return visible; },
    get boxes() { return boxCount; },
    get step() { return step; },
    get choice() { return { ...sel }; },
    go, skip: skipIntro,
    gag(name) {                                               // start one now (for tests)
      for (const g of [whale, flingo, drake, sneak, frog]) g.visible = false;
      chestLid.rotation.x = chest.position.y = 0; gag = null;
      return startGag(name);
    },
    show() {
      if (visible) return;
      visible = true; root.hidden = false;
      reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (nick) homeSlot.append(nick);
      if (share) foot.prepend(share);
      refresh();
      step = 'home'; paneStep = ''; spin = twirl = 0; laidOut = ''; first = true;
      if (!goblins[0]) goblins[0] = makeGob(color, [...look], 0, '');
      layout(); render2();
      if (!shownOnce && !reduced) { intro = -1; titleT = -99; titleLanded = 0; skip.hidden = false; root.classList.add('is-intro'); }
      else { intro = 0; slam(); if (reduced) titleT = 9; fade.style.opacity = 0; skip.hidden = true; root.classList.remove('is-intro'); }
      shownOnce = true;
      tween = 1; shot(clock); copyShot(cur, want);
      scene.fog.near = 45; scene.fog.far = 250;
      if (!intro && !matchMedia('(pointer: coarse)').matches) homePlay.focus({ preventScroll: true, focusVisible: false });
    },
    hide() {
      if (!visible) return;
      skipIntro(); visible = false; root.hidden = true; drag = null;
      // hand the shared inputs back while the menu is away (if their old home is gone they wait here, hidden)
      for (const [node, at] of [[share, shareHome], [nick, nickHome]]) if (node && at.parent?.isConnected) at.parent.insertBefore(node, at.next?.parentNode === at.parent ? at.next : null);
    },
    update,
    render(renderer) { if (visible) renderer.render(scene, camera); },
    resize(w, h) { laidOut = ''; layout(w, h); },
    setRoom(text) { roomLine.textContent = text ?? ''; },
    setWaiting(n) {
      n = n | 0;
      if (n === waiting) return;
      waiting = n; join.hidden = !n; join.textContent = n === 1 ? 'Join the dungeon (1 waiting)' : `Join the dungeon (${n} waiting)`;
      if (step === 'mode') render2();
    },
    setParty(list = []) {
      const want_ = list.slice(0, 3), key = JSON.stringify(want_);
      if (key === api._party) return;
      api._party = key;
      for (const g of goblins.splice(1)) dropGob(g);
      want_.forEach((p, i) => {
        const g = makeGob(p.color | 0, p.look ?? [0, 0, 0, 0, 0, 0], i + 1, p.name || 'Goblin');
        goblins.push(g);
        burst(Math.sin(g.a) * 2, .7, Math.cos(g.a) * 2, [colors[p.color | 0], '#ffffff', '#ffd23d'], 26, 2.6, 2.4, .9, .1, 5);
      });
    },
    dispose() {
      api.hide();
      removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
      for (const g of goblins.splice(0)) dropGob(g);
      moteMesh.dispose(); partMesh.dispose(); clouds.dispose(); for (const m of layers) m.dispose();
      for (const g of ownGeo) g.dispose();
      for (const m of ownMat) m.dispose();
      for (const node of [nick, share]) if (node && root.contains(node)) { node.hidden = true; parent.append(node); }
      scene.clear(); root.remove(); style.remove();
    }
  };
  return api;
}

/* ---------- colour helpers for the DOM ---------- */
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function shade(hex, k) { return `rgb(${rgb(hex).map(v => v * k | 0).join(',')})`; }
function bright(hex) {                                          // lift dark story colours so headings stay readable
  const c = rgb(hex), l = c[0] * .3 + c[1] * .6 + c[2] * .1, k = l < 150 ? (150 - l) / (255 - l) : 0;
  return `rgb(${c.map(v => v + (255 - v) * k | 0).join(',')})`;
}
