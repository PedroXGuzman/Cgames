// Campaign "The Egg Goes Downriver": a river spirit egg must reach the sea warm and sung to.
// Pure data: no imports, no DOM, no THREE. pickEvent and storyFloor live in campaign_a.js.
//
// chapter = { id, name, map (climb_a / climb_b), travel (card shown on the way in), ingredient (the prize), giver,
//   intro, steps (on terraces t1, t2, t3; same shape as story.js), outro, event, boss, grant, choice? }
// Flow: arrive -> intro -> step 1 -> step 2 -> step 3 -> outro -> leave. event/boss {after:n} come after step n;
// their say lines play first (the giver speaks; "Nib: " lines are Nib's). The prologue is Nana Reed's.
// Step params follow story.js. Where a mission reads the word under another key (what, who, label) both are set.
// choice (chapter 5): ask before the event and pass the picked option's flag to pickEvent as its 4th argument.

const G = (name, color, hat) => ({ name, color, hat });
const S = (type, params, title, hint, say, done) => ({ type, params, title, hint, say, done });

const cast = {
  reed: G('Nana Reed', '#5ab0c8', 'straw'),
  moss: G('Rigger Moss', '#e8905a', 'miner'),
  plum: G('Auntie Plum', '#d878b8', 'flower'),
  barley: G('Old Barley', '#ffd27a', 'chef'),
  pim: G('Pim Echo', '#a890ff', 'goggles'),
  undertow: G('Undertow', '#8ab8ff', 'chef')
};

const chapters = [
  /* ---------- 1: the great falls, snow down to jade ---------- */
  {
    id: 'river_1', name: 'Where the River Begins', map: 'river_falls',
    travel: 'High in the snows a river starts as a drip. Beside it, an egg is shivering.',
    ingredient: 'Tuft of Mammoth Wool',
    giver: cast.reed,
    intro: [
      'My knees are too old for the falls. Yours are not. Carry it down.',
      'It needs wool to stay warm. The old mammoth has plenty to spare.',
      'Nib: I have named it Pip. Do not tell it I am not its mum.'
    ],
    steps: [
      S('light', { count: 3, thing: 'brazier', what: 'brazier' },
        'Warm the Snow', 'Stand by each until it wakes. Run into the Snuffer',
        'The old shrine fires went out. Relight them before Pip turns to ice.',
        'Feel that? The egg just did a happy little wobble.'),
      S('sequence', { rounds: 3, length: 3 },
        'The First Song', 'Watch the stumps sing, then step on them in order',
        [
          'An egg that hears no song forgets how to hatch.',
          'The stumps know the river song. Listen, then sing it with your feet.'
        ],
        'Listen! Something inside is humming it back. Oh, my old heart.'),
      S('champion', { name: 'Grumpy Frost Tusker', who: 'Grumpy Frost Tusker' },
        'Calm the Tusker', 'Fight it. When it throws down lunch, steal it or it heals',
        'The mammoth woke up cranky. No wool until somebody calms him down.',
        'He was only ticklish. Take the tuft. He says keep the little one snug.')
    ],
    event: {
      after: 2, pick: ['teacup_slide', 'junk_bridge'],
      say: {
        teacup_slide: ['The mammoth is far below and the path is all ice. Oh dear.', 'Take my giant saucer. Lean to steer, Roll to hop. Mind the egg!'],
        junk_bridge: ['The bridge to the mammoth fell in. The miners left plenty of junk.', 'Build a new one. Heavy things on gold slots, light things on blue.']
      },
      params: { teacup_slide: {}, junk_bridge: {} }
    },
    boss: null,
    grant: null,
    outro: [
      'Wrap Pip up tight. Now board the egg raft. The river knows the way.',
      'Nib: A raft with a nest on it. Pip has a nicer bed than I do.'
    ]
  },

  /* ---------- 2: the red gorge ---------- */
  {
    id: 'river_2', name: 'The Log Gate', map: 'river_gorge',
    travel: 'The egg raft sails off the falls and into a canyon of red stone.',
    ingredient: 'Warm River Cinder',
    giver: cast.moss,
    intro: [
      'Ahoy, raft! The log gate is shut and raiders have caged my crew.',
      'An egg? Out in this wind? Right. We open that gate before dark.',
      'Nib: Pip says hello. Pip also says brr.'
    ],
    steps: [
      S('cages', { count: 3, thing: 'ferry frog', who: 'ferry frog', color: '#6ac84a' },
        'Free the Ferry Frogs', 'One captive is a fake. Say HELLO and see who waves',
        'My ferry frogs work that gate. The raiders hung them up in cages.',
        'Ribbit! All free, and only a little bit squashed.'),
      S('plates', {},
        'Open the Log Gate', 'Every stone must be down at once. Split up, or run!',
        'Now the gate stones. Stomp every one of them down at the same time.',
        'CREEEAK! The gate is up. Best noise in the whole gorge.'),
      S('survive', { seconds: 45, label: 'the Cold Snap' },
        'Dance Off the Cold', 'Stay alive. Dance by the drum and time flies faster',
        'Night wind! Pip is going pale. Dancing is warm. Dance, dance!',
        'Toasty. The egg is glowing like a little lantern.')
    ],
    event: {
      after: 1, pick: ['log_raft'],
      say: {
        log_raft: ['The gate winch floated off downriver. Take the big boat after it!', 'Stand left to go left, right to go right. All of you. Together!']
      },
      params: { log_raft: {} }
    },
    boss: null,
    grant: 'great_paddle',
    outro: [
      'Have my great paddle. It has steered worse boats than yours.',
      'They sell warm things downstream. Ride the log flume to the market!'
    ]
  },

  /* ---------- 3: the treetop night market ---------- */
  {
    id: 'river_3', name: 'Pie in the Night', map: 'river_market',
    travel: 'The flume pours them into the treetops, where a thousand lanterns hang.',
    ingredient: 'Lantern Flame',
    giver: cast.plum,
    intro: [
      'A spirit egg! Look at its little freckles. Just look at them!',
      'We sell warm things here. Sadly, a pie knight wants them all.',
      'Nib: Why is there always a knight? Why is he never a nice knight?'
    ],
    steps: [
      S('deliver', { count: 3, thing: 'honey', what: 'honey', label: 'The Lantern Toad' },
        'Feed the Lantern Toad', 'Bring the colour he asks for. Any emote drops it',
        'The toad lights the market. He eats one colour of honey at a time.',
        'BURP. Every lantern in the treetops just came on.'),
      S('match', {},
        'Win the Lantern Game', 'Stand still on a mushroom to flip it. Find the pairs',
        'Win my memory game and the warm bricks are yours. Find the pairs.',
        'All pairs! Warm bricks for Pip. You earned every one.'),
      S('lights', { presses: 4 },
        'Relight the Market', 'Stand STILL on a jar: it flips that jar and its neighbours',
        'That big splash doused my glow jars. Light all nine to warm Pip.',
        'Hear that? The whole market is singing to your egg.')
    ],
    event: {
      after: 1, pick: ['frog_race', 'worm_tug'],
      say: {
        frog_race: ['Old Ribbet has a warm blanket for whoever wins his frog derby.', 'Frogs have no brakes. Steer, leap the logs, grab the glowing pegs.'],
        worm_tug: ['Sir Wiggleton has our tow rope and will not let go. Heave!', 'Pull on the gold drum beats, never on purple. He cheats on purple.']
      },
      params: { frog_race: {}, worm_tug: {} }
    },
    boss: {
      after: 2, id: 'sir_bloat',
      say: [
        'BARGE AHOY! Sir Bloat has heard there is an egg for dessert.',
        'Bonk his own pies back at him till he floats. Then lean the barge!',
        'Nib: Pip is NOT dessert. Somebody write that down.'
      ]
    },
    grant: 'otter_conch',
    outro: [
      'Blow this conch when the water turns mean. The otters will come.',
      'Now into the counterweight basket. It goes UP to the old mill.'
    ]
  },

  /* ---------- 4: the thousand wheels ---------- */
  {
    id: 'river_4', name: 'Not for Breakfast', map: 'river_wheels',
    travel: 'The basket creaks up and up, past a thousand turning wooden wheels.',
    ingredient: 'Heel of Warm Bread',
    giver: cast.barley,
    intro: [
      'Mind the wheels! Mind my cook! He thinks that is a breakfast egg.',
      'I will bake Pip a nest of warm bread. But first my mill must grind.'
    ],
    steps: [
      S('push', { thing: 'millstones' },
        'Set the Millstones', 'Shove each stone into the hole with its symbol',
        'My millstones rolled off. Shove each one into its matching hole.',
        'Grinding! I can smell bread already. Nearly.'),
      S('nests', { count: 3, thing: 'rotten egg nest', what: 'rotten egg nest' },
        'Crack the Rotten Eggs', 'Smash a nest, then grab its core before it grows back',
        'Rotten eggs in the loft! Pip must not grow up around bad company.',
        'Phew, what a pong. Pip is pretending not to notice.'),
      S('race', { count: 6, name: 'Turbo Snail', label: 'Turbo Snail' },
        'Race for the Flume Log', 'Touch the flag, then take every ring first. HA HA: it sulks',
        'Turbo Snail wants my last flume log. Beat him, or you walk to the sea.',
        'He lost! The log is yours. He is sulking into a bucket.')
    ],
    event: {
      after: 2, pick: ['pelican_gulp', 'leaky_barge'],
      say: {
        pelican_gulp: ['Oh crumbs. My pelican is hungry and he is eyeing that egg.', 'If he gulps you all, bonk the dangly thing until he sneezes!'],
        leaky_barge: ['The flour is across the mill pond and my barge is mostly holes.', 'Stand on the leaks. Bail with the buckets. Keep her floating!']
      },
      params: { pelican_gulp: {}, leaky_barge: {} }
    },
    boss: null,
    grant: 'lullaby_stones',
    outro: [
      'Three singing stones from my oven wall. They know one old lullaby.',
      'Sit in the flume log. It goes down. Very far down. Sing on the way.'
    ]
  },

  /* ---------- 5: the singing shaft ---------- */
  {
    id: 'river_5', name: 'The Song Eater', map: 'river_caves',
    travel: 'The flume log shoots off the mill and down a shaft where the water sings.',
    ingredient: 'Singing Pearl',
    giver: cast.pim,
    intro: [
      'Shhh. Hear that? This cave keeps every lullaby anyone ever lost.',
      'An endless eel eats lost songs. He just heard your egg humming.',
      'Nib: Pip, stop humming. No, hum. No... quietly hum.'
    ],
    steps: [
      S('path', {},
        'Cross the Pool Stones', 'Only one way across is real. The EYE stone shows it',
        'Trick stones in the pool. Only one line will hold a goblin and egg.',
        'Not one splash near Pip. You are getting very careful. I like it.'),
      S('statues', { mirrors: 3 },
        'Wake the Pearl Gong', 'Stand still by a mirror statue to turn it. Light the gong',
        'The singing pearl sleeps in the dark. Bounce light onto its gong.',
        'BONNNG. The pearl woke up. So did something very, very long.'),
      S('escort', { name: 'Jellybean', who: 'Jellybean', label: 'the grotto', color: '#ff9ad8' },
        'Walk Jellybean Home', 'Stay close. HELLO makes her brave. Fetch snacks on sulks',
        'All that tangling shook a baby jelly loose. Walk her home gently.',
        'She gave Pip a bit of her glow. Jellies never do that. Never.')
    ],
    choice: {
      title: 'Which way past the deep pool?',
      options: [
        { id: 'bridge', label: 'Take the knitted bridge', flag: 'knit_bridge' },
        { id: 'rink', label: 'Cross the frozen pool', flag: 'troll_curling' }
      ]
    },
    event: {
      after: 1, pick: ['knit_bridge', 'troll_curling'],
      say: {
        knit_bridge: ['Granny Purl knitted the only bridge, and it is coming undone.', 'Bonk the yarn knots to knit it ahead of you. Do not look back!'],
        troll_curling: ['Grunkle the troll owns the frozen pool, and the only way past it.', 'Beat him at curling. Bonk your stone, then run ahead and sweep.']
      },
      params: { knit_bridge: {}, troll_curling: {} }
    },
    boss: {
      after: 2, id: 'old_knot',
      say: ['That is Old Knot. He never stops eating, or being long.', 'Lead him in loops round the lit lanterns until he ties himself up!']
    },
    grant: null,
    outro: [
      'That pearl remembers every song. Nestle it in beside the egg.',
      'Hop in the whirlpool barrel. Hold Pip tight and sing nice and loud!'
    ]
  },

  /* ---------- 6: where the river meets the sea ---------- */
  {
    id: 'river_6', name: 'The Sea at Last', map: 'river_sea',
    travel: 'The barrel spins round and round and down. And there, at last, is the sea.',
    ingredient: 'Song in a Conch',
    giver: cast.reed,
    intro: [
      'There you are! I followed on a very slow turtle. Look how Pip glows!',
      'Nearly hatched. But the great catfish Undertow can smell breakfast.',
      'Nib: Nobody is making an omelette. Not today. Not on my watch.'
    ],
    steps: [
      S('herd', { count: 4, thing: 'sea snails' },
        'Gather the Singers', 'They run from goblins. WAVE and they will follow you',
        'Sea snails remember the oldest lullaby. Bring the little singers in.',
        'Four snails, humming. Badly. Beautifully.'),
      S('dance', { count: 4 },
        'The Hatching Dance', 'Copy the idol in the ring with your emote button',
        'Spirits hatch to a dance. That grumpy coral idol knows the steps.',
        'Crick. A crack! Only a small one. Everybody breathe.'),
      S('defend', { seconds: 40, thing: 'Egg Kettle', what: 'Egg Kettle' },
        'Keep Pip Warm', 'Run into rats to boot them. GRRR scares them all',
        'Sea rats! Of course there are sea rats. Guard the warming kettle!',
        'Warm as toast. And something enormous just blew a bubble.')
    ],
    event: null,
    boss: {
      after: 3, id: 'undertow',
      say: ['Undertow. He has a frying pan and a dream about omelettes.', 'Sing my stones back to him, break his grip, or dance Pip awake!']
    },
    grant: null,
    outro: [
      'Whatever comes next, that egg has heard every song we know.',
      'Nib: I am not crying. My pot is just very steamy.'
    ]
  }
];

export const CAMPAIGNS_B = {
  river: {
    id: 'river',
    name: 'The Egg Goes Downriver',
    tagline: 'Keep it warm. Sing to it. Get it to the sea.',
    blurb: 'A river spirit egg rolled out all alone. Carry it warm and singing down to the sea.',
    palette: ['#1e4a8a', '#7ad0d8', '#ffc85a'],
    landmark: 'egg',
    cast,
    prologue: [
      'Once in a hundred years the river lays one egg. One spirit, one song.',
      'This winter the river froze too soon, and the egg rolled out all alone.',
      'Nib: I found it! Well. I sat on it. Gently! It was cold and it was sad.',
      'It can only hatch in the sea. Keep it warm. Sing to it. Never let it cool.',
      'Nib: It rides in my pot, the warmest pot in goblin history. No soup jokes.'
    ],
    nib: [
      'Pip is warm. I checked. Then I checked again. Then I sang at it.',
      'Do eggs like jokes? I told it one. It did not wobble. Rude.',
      'Soft steps, everyone. Baby on board. Well. Baby in pot.',
      'If my pot gets cold I will sit on it. I am very good at sitting.',
      'It tapped back! Tap tap! That means hello. Or more blanket.',
      'I only know one lullaby, and it is mostly about turnips.',
      'Is it a boy egg or a girl egg? Nana says it is a river egg.',
      'I am not its mum. I am its pot uncle. It is a serious job.',
      'Who is cold? Not you, the egg. It matters more. Sorry.',
      'Rivers only go downhill. So do my knees.',
      'When it hatches I will teach it to trip. Expertly.',
      'Hum with me. Lower. Lower. Too low, now you sound like a drain.'
    ],
    chapters,
    finale: {
      boss: 'undertow',
      endings: [
        { id: 'lullaby', title: 'Sung to Sleep', lines: [
          'He snores to the old lullaby, one whisker curled gently round the raft.',
          'At sunrise the egg cracked, and the whole sea sang the song back.',
          'Nib: Pip yawned at me first. At ME. I am never washing this pot.'
        ] },
        { id: 'battle', title: 'Keep Your Pan', lines: [
          'Undertow sulks on the sea floor with his pan. No omelette. Only pancakes.',
          'The egg reached deep water and opened like a little paper lantern.',
          'Nib: Pip waved goodbye with a tail it did not have this morning.'
        ] },
        { id: 'earlyhatch', title: 'Uncle Undertow', lines: [
          'Pip hatched early, looked the catfish in the eye and called him Uncle.',
          'He cried into his frying pan. He is now the fiercest babysitter at sea.',
          'Nib: So our baby has an uncle. He is forty feet long. Great.'
        ] }
      ]
    }
  }
};
