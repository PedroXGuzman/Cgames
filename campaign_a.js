// Campaign "The Sky Is Overdue": Baron Brumble, landlord of the sky, has repossessed the rain.
// Pure data plus two small helpers: no imports, no DOM, no THREE.
//
// chapter = { id, name, map (climb_a), travel (card shown on the way in), ingredient (the prize), giver,
//   intro, steps (on terraces t1, t2, t3; same shape as story.js), outro, event, boss, grant, choice? }
// Flow: arrive -> intro -> step 1 -> step 2 -> step 3 -> outro -> leave. event/boss {after:n} come after step n;
// their say lines play first (the giver speaks; "Nib: " lines are Nib's).
// Step params follow story.js. Where a mission reads the word under another key (what, who, label) both are set.
// choice (chapter 5): ask before the event and pass the picked option's flag to pickEvent as its 4th argument.

const G = (name, color, hat) => ({ name, color, hat });
const S = (type, params, title, hint, say, done) => ({ type, params, title, hint, say, done });

const cast = {
  posy: G('Farmer Posy', '#ffb84a', 'straw'),
  tendril: G('Old Tendril', '#8aff6a', 'flower'),
  woolly: G('Mother Woolly', '#ffc8e4', 'hood'),
  gail: G('Gasket Gail', '#6ae8ff', 'goggles'),
  dusty: G('Sir Dusty', '#a8c8ff', 'horns'),
  prue: G('Miss Prudence', '#c8a0ff', 'bow'),
  baron: G('Baron Brumble', '#b48aff', 'tophat')
};

const chapters = [
  /* ---------- 1: the dry well farm ---------- */
  {
    id: 'sky_1', name: 'Not a Drop', map: 'sky_farm',
    travel: 'Forty dry days. The goblins march to the last farm in the land with a well.',
    ingredient: 'Jug of Well Water',
    giver: cast.posy,
    intro: [
      'Howdy, goblins. My well is dust and my carrots have unionised.',
      'One magic bean is left. Grown big, it reaches all the way to the Baron.',
      'Nib: A beanstalk! To a landlord! What could possibly go wrong?'
    ],
    steps: [
      S('deliver', { count: 3, thing: 'bucket', what: 'bucket', label: 'The Well Frog' },
        'Prime the Well', 'Bring the colour it asks for. Any emote drops it',
        'My well frog only drinks one colour at a time. He is very particular.',
        'BURP. Primed! I have never seen him look so smug.'),
      S('push', { thing: 'giant corks' },
        'Uncork the Spring', 'Shove each cork into the hole with its matching symbol',
        'The Baron CORKED my spring! Shove those corks into their own holes.',
        'POP! Gurgle! Something down there remembers how to be wet.'),
      S('defend', { seconds: 45, thing: 'Bean Sprout', what: 'Bean Sprout' },
        'Guard the Sprout', 'Run into rats to boot them. GRRR scares every rat nearby',
        'The bean is sprouting! Crumb rats love a salad. Keep them off!',
        'Look at it go! Who is a big strong vegetable? You are!')
    ],
    event: {
      after: 2, pick: ['seesaw_ferry', 'snail_taxi'],
      say: {
        seesaw_ferry: ['The seed bed is across the gully. My bridge is one plank.', 'It tips. Stack boulders on the ends. Goblins count as boulders.'],
        snail_taxi: ['The seed bed is far, and that water barrel weighs more than me.', 'My snail will haul it. He only ever moves toward lettuce.']
      },
      params: { seesaw_ferry: {}, snail_taxi: {} }
    },
    boss: null,
    grant: null,
    outro: [
      'Take a jug for the road. Hop on that sprout before it pokes the moon!',
      'Nib: I am not scared of heights. I am scared of the bottoms of them.'
    ]
  },

  /* ---------- 2: the colossal beanstalk ---------- */
  {
    id: 'sky_2', name: 'Up the Stalk', map: 'sky_stalk',
    travel: 'The sprout rockets upward. The goblins cling on. It does not stop growing.',
    ingredient: 'Pink Eviction Letter',
    giver: cast.tendril,
    intro: [
      'Came up on a sprout, did you? Welcome to the grown-up beanstalk.',
      'The Baron pays the Aphid Empress in salad to block the way up.',
      'Her eggs are weighing my tip down. Sort those out first.'
    ],
    steps: [
      S('nests', { count: 3, thing: 'aphid nests', what: 'aphid nest' },
        'Pop the Aphid Nests', 'Smash a nest, then grab its core before it grows back',
        'Her eggs are all over my best leaves. Smash them and grab the cores!',
        'Squeaky clean. The stalk just did a happy little wiggle.'),
      S('statues', { mirrors: 3 },
        'Wake the Stalk', 'Stand still by a mirror statue to turn it. Light the gong!',
        'All that growing wore it out. Bounce sunshine into the waking gong.',
        'BONG! It is awake and feeling taller. Hold on to something.'),
      S('escort', { who: 'Pip the Seed Pot', name: 'Pip the Seed Pot', label: 'the top leaf' },
        'Carry the Seedlings Up', 'Stay close. HELLO makes Pip brave. Fetch snacks on sulks',
        'Pip carries my spare seedlings. Walk it to the top. It is timid.',
        'Pip made it! It has never been this high. It is crying a bit.')
    ],
    event: {
      after: 1, pick: ['bean_ride'],
      say: {
        bean_ride: ['The weight is off! Oh dear. The tip is taking off without me.', 'Ride it! Lean away from the boughs and catch the dew.']
      },
      params: { bean_ride: {} }
    },
    boss: {
      after: 2, id: 'aphid_empress',
      say: ['That buzzing is the Empress. She is sitting on the only way up.', 'Bonk her aphid chain so it drags her right off the leaf!']
    },
    grant: null,
    outro: [
      'Her letter says your rain is penned in the cloud pastures. Off you go.',
      'Ride the big leaf up the draught. Tell Buttercloud I said nothing.'
    ]
  },

  /* ---------- 3: the cloud pastures ---------- */
  {
    id: 'sky_3', name: 'Do Not Wake the Cow', map: 'sky_pastures',
    travel: 'The giant leaf catches an updraught and floats them into the cloud pastures.',
    ingredient: 'Jug of Cloud Milk',
    giver: cast.woolly,
    intro: [
      'Shhh. That is Buttercloud. She is full of rain and fast asleep.',
      'The Baron’s bailiff bottled her moo. No moo, no waking up.',
      'Nib: I could moo. I am very good at mooing. ...No? No.'
    ],
    steps: [
      S('herd', { count: 4, thing: 'stray cloud lambs' },
        'Round Up the Lambs', 'They run from goblins. WAVE and they will follow you!',
        'First my lambs. Her snoring has blown them all over the pasture.',
        'All penned! They smell of fresh laundry.'),
      S('sneak', { thing: 'bottled moo' },
        'Steal Back the Moo', 'Take it to the blue mat. FREEZE when the ogre looks!',
        'Bailiff Mudge dozes beside the moo. He is a very light sleeper.',
        'You have the moo! Do not shake it. Moos go fizzy.'),
      S('champion', { name: 'The Overdue Nightmare', who: 'The Overdue Nightmare' },
        'Chase Off the Bad Dream', 'Fight it. When it throws down lunch, steal it or it heals',
        'She is dreaming about BILLS, and the dream has got out. Bonk it!',
        'The dream popped! She is smiling. Stand back, she is waking.')
    ],
    event: {
      after: 2, pick: ['frog_choir', 'ogre_volley'],
      say: {
        frog_choir: ['Her moo is back but she is groggy. She likes a choir first.', 'Sing with the sky frogs! Join in when the ring closes on your pad.'],
        ogre_volley: ['Mudge is up, and he wants that moo back. He will play you for it.', 'Volleyball, first to five. He says he has never been beaten.']
      },
      params: { frog_choir: {}, ogre_volley: {} }
    },
    boss: null,
    grant: 'pocket_cloud',
    outro: [
      'Milk for you, and a pocket cloud she sneezed. Her rain is at the Works.',
      'Take my kite. Buttercloud will yawn you a tailwind.'
    ]
  },

  /* ---------- 4: the weather works ---------- */
  {
    id: 'sky_4', name: 'Unauthorised Weather', map: 'sky_works',
    travel: 'Buttercloud yawns. The kite catches it and sails for the Weather Works.',
    ingredient: 'Castle Gate Key',
    giver: cast.gail,
    intro: [
      'Oi! Arriving by kite? Hard hats! Oh, you have ears. Never mind.',
      'I built this to make rain. The Baron nailed the lever to OFF.',
      'Then he hired a mantis to conduct it. Nobody else can keep the beat.'
    ],
    steps: [
      S('whack', { count: 5, thing: 'jack-in-the-box', what: 'jack-in-the-box' },
        'Return to Sender', 'Bonk each box before it ducks. HA HA keeps one up',
        'His billing engine posts bills on springs. Bonk them back down!',
        'Returned to sender! All of them! With force!'),
      S('lights', { presses: 3 },
        'Light the Boiler', 'Stand STILL on a jar: it flips that jar and its neighbours',
        'The boiler runs on nine glow jars. Get all nine lit at once.',
        'WHOOMPH! Smell that? Warm pipes and victory.'),
      S('race', { count: 6, name: 'Billy the Bill Cart', label: 'Billy the Bill Cart' },
        'Beat the Bill Cart', 'Touch the flag, then take every gate first. HA HA: sulks',
        'Billy has the Baron’s gate key in his boot. Beat him to the line!',
        'He lost! He is weeping steam. Help yourself to the key.')
    ],
    event: {
      after: 1, pick: ['kite_lift', 'balloon_basket'],
      say: {
        kite_lift: ['The boiler is upstairs in the storm and my lift is broken.', 'I have a BIG kite. Stand on the spools to set how high it flies.'],
        balloon_basket: ['The boiler is upstairs and my lift is broken. I have a balloon.', 'Bonk the burner to climb, stand on the vent to sink. Simple!']
      },
      params: { kite_lift: {}, balloon_basket: {} }
    },
    boss: {
      after: 2, id: 'maestro_mantis',
      say: ['Hear her tuning up? The whole machine dances to that baton.', 'Bonk the instruments back in HER order. And do not be flat.']
    },
    grant: 'galoshes',
    outro: [
      'He bolted my lever from his end. Take galoshes, and that gate key.',
      'His castle is straight up. Stand on my piston and bend your knees.'
    ]
  },

  /* ---------- 5: the cloud castle ---------- */
  {
    id: 'sky_5', name: 'Knock Before Repossessing', map: 'sky_castle',
    travel: 'PA-CHUNG! The piston flings everyone onto the Baron’s own cloud castle.',
    ingredient: 'Original Lease Scroll',
    giver: cast.dusty,
    intro: [
      'Halt! ...Please. I have guarded this gate for 300 years without pay.',
      'A bill with the PAID stamp on it is settled. Even he must obey that.',
      'First warm up my lads. They froze mid-charge, waiting for wages.'
    ],
    steps: [
      S('light', { count: 3, thing: 'brazier', what: 'brazier' },
        'Thaw the Frozen Guard', 'Stand by each until it wakes. Run into the Snuffer',
        'Light the braziers! A thawed guard is a grateful guard.',
        'Feeling in my toes! I had forgotten I had toes.'),
      S('riddle', { count: 3 },
        'The Clerk’s Riddles', 'Old Toad asks: stand still on the right picture',
        'His door clerk is a toad. Nobody passes without three answers.',
        'All three! He is checking your ears for hidden notes.'),
      S('cages', { count: 3, thing: 'raindrop', who: 'raindrop' },
        'Free the Raindrops', 'Smash cages. One is a fake: say HELLO, see who waves',
        'His overdue raindrops are caged in the yard. Careful, one is a spy.',
        'Plip! Plip! Plip! That is the sound of a comeback.')
    ],
    choice: {
      title: 'Where is the PAID stamp?',
      options: [
        { id: 'cottage', label: 'Chase the runaway cottage', flag: 'house_chase' },
        { id: 'laundry', label: 'Climb after the bloomers', flag: 'laundry_updraft' }
      ]
    },
    event: {
      after: 2, pick: ['house_chase', 'laundry_updraft'],
      say: {
        house_chase: ['The Baron seized MY cottage. He keeps his PAID stamp in it.', 'Oh no. It has stood up. Those are legs. CATCH IT!'],
        laundry_updraft: ['The Duke next door borrowed the stamp. It is in his bloomers.', 'The storm just took the washing. Up the rooftops, quick!']
      },
      params: { house_chase: {}, laundry_updraft: {} }
    },
    boss: null,
    grant: 'paid_stamp',
    outro: [
      'The PAID stamp, and the real lease I hid in my sock. Take both.',
      'The rain is locked above the storm. Ring the bell rope, friends.'
    ]
  },

  /* ---------- 6: the spire above the storm ---------- */
  {
    id: 'sky_6', name: 'The Final Notice', map: 'sky_spire',
    travel: 'The bell rope hauls them up through the thunder to the Baron’s spire.',
    ingredient: 'Pearl of First Rain',
    giver: cast.prue,
    intro: [
      'You rang the service bell. Nobody ever rings the service bell!',
      'I was his secretary for nine years. He never paid me either.',
      'He hides rent in his couch, fears stamps, and his house is on chains.'
    ],
    steps: [
      S('seal', { seconds: 16, label: 'Thunder Lid' },
        'Lid on the Thunder', 'Stand on it to hold it down. More goblins hold faster',
        'His thunder is straining at that lid. Sit on it until it gives up.',
        'Silence. I had forgotten how lovely silence is.'),
      S('path', {},
        'Cross the Ledger Floor', 'Only one way across is real. The EYE stone shows it',
        'His floor is booby-trapped ledgers. Only one line through is true.',
        'You balanced his books by walking on them. Show-offs.'),
      S('survive', { seconds: 40, label: 'the Audit Storm' },
        'Outlast the Audit', 'Stay alive. Dance by the drum and time flies faster',
        'He knows you are here. Audit storm! Hang on and keep dancing.',
        'The storm ran out of paperwork. The vault door is open.')
    ],
    event: null,
    boss: {
      after: 3, id: 'baron',
      say: ['That is him. Big waistcoat, bigger drawer. Sign NOTHING.', 'Take rent from his couch, stamp him PAID, or snap his chains!']
    },
    grant: null,
    outro: [
      'Look down. It is raining on every field at once. You did it.',
      'Nib: I am jumping in the first puddle. Nobody try to stop me.'
    ]
  }
];

export const CAMPAIGNS_A = {
  sky: {
    id: 'sky',
    name: 'The Sky Is Overdue',
    tagline: 'The landlord took the rain. Go and get it back.',
    blurb: 'Climb a beanstalk, storm a cloud castle and out-argue the landlord who took the rain.',
    palette: ['#2f5ec0', '#ffc49a', '#ffd23d'],
    landmark: 'beanstalk',
    cast,
    prologue: [
      'Forty days without a drop. The ponds cracked. The frogs started wearing hats.',
      'Then a note landed on the door: RAIN REPOSSESSED. Rent overdue.',
      'Signed, Baron Brumble, Landlord of the Sky. He signed it twice, with a swirl.',
      'Nib: I did not even know we RENTED the sky!',
      'Nib: Right. We climb up, we argue, and we do NOT read the small print.'
    ],
    nib: [
      'I have read the contract. Well. I have looked at it. It is very long.',
      'Do clouds count as stairs? Asking for my knees.',
      'If a bill flies at you, duck. If it is a big bill, duck harder.',
      'I brought a bucket for the rain. And a tiny one for emergency rain.',
      'Do not look down. I looked down. Down is very far and very rude.',
      'He charges extra for breathing up here. Breathe cheaply.',
      'I signed nothing! I only drew a small frog on the dotted line.',
      'Is that a cloud or a sheep? It said BAA. A cloud being difficult.',
      'Team meeting! Item one: up. Item two: more up.',
      'I can hear rumbling. Thunder, my tummy, or the Baron doing sums.',
      'If I float away, tell Gran I floated heroically.'
    ],
    chapters,
    finale: {
      boss: 'baron',
      endings: [
        { id: 'pay', title: 'Paid in Full', lines: [
          'You paid him with his own couch money. He cried with joy anyway.',
          'Rain on the farm, the stalk, the pastures. The frogs took off their hats.',
          'Nib: So we paid him... with him. I love economics.'
        ] },
        { id: 'forge', title: 'Stamped and Settled', lines: [
          'Four bills, four PAID stamps. Legally, there is nothing left to owe.',
          'He read every one twice, then handed back the rain with a receipt.',
          'Nib: I am keeping the stamp. For totally honest reasons.'
        ] },
        { id: 'evict', title: 'Evicted!', lines: [
          'Four chains snapped. The penthouse drifted off with the landlord inside.',
          'Nobody owns the sky now. It rains when it likes, mostly on Nib.',
          'He still sends bills. They arrive by very tired pigeon.'
        ] }
      ]
    }
  }
};

// which event a run plays: the same answer on every device for the same seed
export const pickEvent = (seed, chapterIndex, event, flag) => {
  if (!event?.pick?.length) return null;
  if (event.pick.includes(flag)) return flag;            // a signpost choice wins
  let h = Math.imul((seed >>> 0) ^ Math.imul(chapterIndex + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return event.pick[((h ^ (h >>> 16)) >>> 0) % event.pick.length];
};

// a chapter in the floor shape quest.js runs
export const storyFloor = ({ ingredient, giver, intro, steps, outro }) => ({ ingredient, giver, intro, steps, outro });
