// Campaigns "Operation No Shadow" (whispery noir: a moth magistrate jars shadows for tax) and
// "The Unfinished Game" (Nib opens a forbidden box: a gleeful game show with a sore loser of a host).
// Pure data: no imports, no DOM, no THREE. Same shape as campaign_a.js (which owns pickEvent and storyFloor).
//
// chapter = { id, name, map (climb_b / climb_c), travel (card shown on the way in), ingredient (the prize),
//   giver, intro, steps (on terraces t1, t2, t3; same shape as story.js), outro, event, boss, grant, choice? }
// Flow: arrive -> intro -> step 1 -> step 2 -> step 3 -> outro -> leave. event/boss {after:n} come after step n;
// their say lines play first (the giver speaks; "Nib: " lines are Nib's).
// Step params follow story.js. Where a mission reads the word under another key (what, who, label) both are set.
// choice (shadow chapter 5, parlour chapter 3): ask before the event and pass the picked option's flag (an
// event id) to pickEvent as its 4th argument.

const G = (name, color, hat) => ({ name, color, hat });
const S = (type, params, title, hint, say, done) => ({ type, params, title, hint, say, done });
const word = w => ({ thing: w, what: w });          // the noun under both keys
const whom = w => ({ thing: w, name: w, who: w });  // the same for a person

/* =================================================================================================
   Operation No Shadow
   ================================================================================================= */

const spies = {
  wick: G('Old Wick', '#ffc85a', 'miner'),
  lotte: G('Lock-Keeper Lotte', '#5ae0d0', 'bandana'),
  velvet: G('Velvet Nix', '#ff6a9a', 'bow'),
  quill: G('Archivist Quill', '#b8a0ff', 'goggles'),
  gus: G('Gravely Gus', '#e8e4d0', 'tophat'),
  smudge: G('Smudge', '#8a6ae8', 'hood'),
  vell: G('Magistrate Vell', '#c8a0ff', 'wizard')
};

const shadowChapters = [
  /* ---------- 1: the lamplit roofs ---------- */
  {
    id: 'shadow_1', name: 'The Night Nothing Cast', map: 'shadow_roofs',
    travel: 'Midnight. The goblins tiptoe over the lamplit roofs to a man who knows things.',
    ingredient: 'Torn Tax Ticket',
    giver: spies.wick,
    intro: [
      'Psst. Up here. You noticed, yes? Not one of you is casting anything.',
      'Vell taxes shadows. Cannot pay? Into a jar. The jar goes on a cart.',
      'Nib: Mine owed three turnips. I only borrowed two!'
    ],
    steps: [
      S('collect', { count: 5, ...word('tax note') },
        'Grab the Tax Notes', 'They flee! Chase them tired, corner with two goblins, or say HELLO',
        'His tax notes are blowing over the roofs. Our names are on them. Grab!',
        'Five notes. Every one says PAY UP. Not one says where the jars go.'),
      S('statues', { mirrors: 3 },
        'Signal the Informant', 'Stand still by a mirror statue to turn it. Aim light at the gong',
        'My informant only talks when the gong sounds. Bounce the moon into it.',
        'BONG. Word is out: somebody left some very careless paperwork about.'),
      S('race', { count: 6, name: 'Cart Number Nine', label: 'Cart Number Nine' },
        'Beat the Jar Cart', 'Touch the flag, then take every gate first. HA HA: it sulks',
        'There goes the jar cart! Beat it round the block and it has to stop.',
        'It stopped! Empty. The jars went on by water. Clever, clever moth.')
    ],
    event: {
      after: 2, pick: ['crate_sneak', 'snore_vault'],
      say: {
        crate_sneak: ['The cart labels are on Pier Thirteen. Three watchmen. Many crates.', 'Be a crate. When a lantern finds you, do not even breathe.'],
        snore_vault: ['The jar cart is paid in golden idols. The Bursar sleeps on them all.', 'Copper tiles squeak. Roll over them, or step while he snores.']
      },
      params: { crate_sneak: {}, snore_vault: {} }
    },
    boss: null,
    grant: 'moth_cloak',
    outro: [
      'Take my moth cloak. Hold still inside it and nobody sees you.',
      'The barges load at the Lantern Locks. Quickest way is that chimney.'
    ]
  },

  /* ---------- 2: the lantern locks ---------- */
  {
    id: 'shadow_2', name: 'Nothing to Declare', map: 'shadow_locks',
    travel: 'Down the biggest chimney, out of a boiler, black as soot, to the Lantern Locks.',
    ingredient: 'Soggy Barge Map',
    giver: spies.lotte,
    intro: [
      'Soot! On my clean lock! ...Oh. Goblins. With no shadows. Again.',
      'A barge full of jars slips through every night. Tonight it meets you.',
      'Nib: I cannot swim. My shadow could. He never let me forget it.'
    ],
    steps: [
      S('light', { count: 3, ...word('lantern') },
        'Light the Lock Lamps', 'Stand by each lamp to light it. Run into the Snuffer to shoo him',
        'Green lamps mean STOP on this canal. Light them before the barge comes.',
        'Three green lamps. The barge has to stop. It is furious about it.'),
      S('sequence', { rounds: 3, length: 3 },
        'The Lock Song', 'Watch the stumps sing, then step on them in the same order',
        'My lock gates open to a tune. Step it back to them. Softly.',
        'Click, groan, splash. The gates know you now.'),
      S('seal', { seconds: 22, label: 'Sluice Lid' },
        'Sit on the Sluice', 'Stand on the lid to hold it down. More goblins hold faster',
        'They opened the sluice to flood us out! Sit on that lid!',
        'Dry feet! And in the panic they dropped their delivery map.')
    ],
    event: {
      after: 2, pick: ['lights_out'],
      say: {
        lights_out: ['The barge crew tied up by the Customs Yard. Every lamp there hunts.', 'Pull the fuses. Hide in laundry carts, or stand stone still in that cloak.']
      },
      params: { lights_out: {} }
    },
    boss: null,
    grant: null,
    outro: [
      'The map says tonight’s jars are party favours at his Masquerade.',
      'Hop on my laundry barge. Tonight the washing includes goblins.'
    ]
  },

  /* ---------- 3: the masquerade ---------- */
  {
    id: 'shadow_3', name: 'Not on the List', map: 'shadow_gala',
    travel: 'The laundry barge drifts up to the ball. Somebody in the washing sneezes.',
    ingredient: 'Shadow Vault Key',
    giver: spies.velvet,
    intro: [
      'Coats to the left, swords to the right, goblins... not on the list.',
      'Vell gives jarred shadows to his favourite guests. I want mine back too.',
      'Nib: I have been to a ball before. I was the ball. Long story.'
    ],
    steps: [
      S('dance', { count: 4 },
        'Blend In', 'Everyone in the ring: copy the idol with your emote button',
        'First, blend in. Watch the dancing idol and do exactly what it does.',
        'Nobody noticed you. At this party that is the highest honour.'),
      S('riddle', { count: 3 },
        'The Butler’s Riddles', 'The Old Toad asks: stand still on the picture that answers',
        'The butler is a toad. The card room only opens for a clever answer.',
        'Three right. He bowed. He has not bowed since the last century.'),
      S('hunt', { count: 10, thing: 'masked waiter', who: 'masked waiter' },
        'Waiter, My Spoon!', 'Bonk them. Whoever holds the golden spoon counts triple',
        'The vault key is shaped like a golden spoon. A waiter has it. Naturally.',
        'The vault key! Still smells of trifle. Finest service in town.')
    ],
    event: {
      after: 1, pick: ['spy_gala', 'trench_coat'],
      say: {
        spy_gala: ['The key upstairs hangs on a dancing duke. So you will dance too.', 'Move with the floor arrows. If a duke looks round, freeze.'],
        trench_coat: ['Upstairs is for grown-ups only. You are all extremely short.', 'Stack in my long coat: one tall gentleman. Grab snacks, look normal.']
      },
      params: { spy_gala: {}, trench_coat: {} }
    },
    boss: {
      after: 2, id: 'nosegay',
      say: ['Oh no. That sniff. Nosegay, the Magistrate’s own sniffer.', 'He smells missing shadows. Lead him by the nose: fish, soap, perfume!']
    },
    grant: 'borrowed_face',
    outro: [
      'The key fits drawer nine in the Drawer Tower. Have my borrowed face.',
      'Sit on the cake. The kitchen is sending it away in a great hurry.'
    ]
  },

  /* ---------- 4: the drawer tower ---------- */
  {
    id: 'shadow_4', name: 'Filed Under Goblin', map: 'shadow_archive',
    travel: 'The giant cake skids down the gala steps and parks at the Drawer Tower.',
    ingredient: 'Vell’s Private Ledger Page',
    giver: spies.quill,
    intro: [
      'You came by cake. Do not touch the files with icing on your hands.',
      'Everything ever taxed is filed here. Your shadows. His secrets, too.',
      'Nib: Do you file lost dignity? Asking for a friend. The friend is me.'
    ],
    steps: [
      S('herd', { count: 4, thing: 'filing bees' },
        'Round Up the Filing Bees', 'They run from goblins. WAVE and they will follow you!',
        'The filing bees are loose. Nothing gets found until they are penned.',
        'All buzzing in their tray. They have filed you under Nuisance.'),
      S('match', {},
        'Match the Case Files', 'Stand still on a mushroom to flip it. Find all the pairs!',
        'We file by mushroom here. Do not ask. Pair them to find drawer nine.',
        'All paired. Drawer nine slid out by itself. It hissed a little.'),
      S('escort', { ...whom('Granny Ledger'), label: 'the tube desk' },
        'Walk the Witness', 'Stay close. HELLO makes her brave. Fetch a snack when she sulks',
        'The old ghost who wrote his tax law haunts us. Walk her to the tubes.',
        'She signed! A shadow that walks home by choice cannot be taxed. Ha!')
    ],
    event: {
      after: 2, pick: ['museum_night', 'jail_break'],
      say: {
        museum_night: ['In the drawer: "Auntie knows." Auntie is a portrait in his gallery.', 'Carry her home. Dodge the statues’ stare, or bonk them round.'],
        jail_break: ['In the drawer: the night clerk’s arrest slip. He knows every jar.', 'He is in the Shadow Lockup. Sock the keys off the jailer, from BEHIND.']
      },
      params: { museum_night: {}, jail_break: {} }
    },
    boss: null,
    grant: 'skeleton_spoon',
    outro: [
      'Filed under Useful: one skeleton spoon. It opens nearly anything.',
      'Into the pneumatic tube! The way to his Mint runs past the Citadel.'
    ]
  },

  /* ---------- 5: the thorn citadel ---------- */
  {
    id: 'shadow_5', name: 'Speak Now', map: 'shadow_citadel',
    travel: 'FWUMP. The pneumatic tube spits everyone out under the Thorn Citadel.',
    ingredient: 'The Magistrate’s Seal Ring',
    giver: spies.gus,
    intro: [
      'Welcome to the wedding! Bride’s side? Groom’s side? Shadow side?',
      'Vell’s seal ring opens the Mint. Some fool gave it to the Bride.',
      'Nib: I love weddings. I cry. I eat. Then I cry because I ate.'
    ],
    steps: [
      S('cages', { count: 3, thing: 'usher', who: 'usher' },
        'Free the Ushers', 'Smash the cages. One is a fake: say HELLO and watch who waves',
        'Vell caged my ushers for laughing at his hat. One of them is a spy.',
        'Three ushers, all rattling. The fourth was a very short detective.'),
      S('push', { thing: 'seal stones' },
        'Set the Seal Stones', 'Walk into a stone to shove it. Match each symbol to its hole!',
        'The keep door is locked by three round stones. Roll each one home.',
        'The keep is open. So is the buffet. Focus.'),
      S('champion', whom('The Bride'),
        'Calm the Bride', 'Fight together. When she throws down lunch, steal it or she heals',
        'The Bride has the ring and she is NOT calm. Gently. Well. Firmly.',
        'She is calm. She is also lying down. The ring is yours.')
    ],
    choice: {
      title: 'How do we get past the Mint’s doorman?',
      options: [
        { id: 'rob', label: 'Roll a dragon’s coin to bribe him', flag: 'coin_heist' },
        { id: 'return', label: 'Put his missing crown back', flag: 'reverse_heist' }
      ]
    },
    event: {
      after: 1, pick: ['coin_heist', 'reverse_heist'],
      say: {
        coin_heist: ['The Mint’s doorman only takes one coin. THE coin. A dragon has it.', 'Push it out of her window. Gently. Bumps wake dragons.'],
        reverse_heist: ['My cousin "borrowed" the Mint doorman’s crown. He will notice soon.', 'Put it back before the guard finishes his sandwich. Yes. BACK.']
      },
      params: { coin_heist: {}, reverse_heist: {} }
    },
    boss: {
      after: 2, id: 'madame_mimicry',
      say: ['Madame Mimicry, the bridesmaid mime. She copies every step you take.', 'So walk somewhere SHE will regret. Trapdoors love a copycat.']
    },
    grant: null,
    outro: [
      'That ring opens the Moth Mint, under the kitchens. But not for long.',
      'Into the dumbwaiter. Press the button marked DOWN, DOWN, DOWN.'
    ]
  },

  /* ---------- 6: the moth mint ---------- */
  {
    id: 'shadow_6', name: 'The Court of Small Shadows', map: 'shadow_mint',
    travel: 'The dumbwaiter drops past the kitchens, past the cellars, into the Moth Mint.',
    ingredient: 'Jar of Goblin Shadows',
    giver: spies.smudge,
    intro: [
      'Do not scream. I am the Magistrate’s own shadow. I have resigned.',
      'Three hundred years of holding his coat. Not one thank you. I will help.',
      'Nib: A shadow with a grudge. Finally, somebody I understand.'
    ],
    steps: [
      S('sneak', { thing: 'shadow jar' },
        'Borrow a Shadow Jar', 'Carry the jar to the blue mat. FREEZE when the ogre looks!',
        'Slip one jar past the night ogre, so we know it can be done.',
        'Out and safe. Whoever is in there just winked at you.'),
      S('path', {},
        'The Counting Floor', 'Only one way across is real. The EYE stone shows it',
        'His counting floor drops liars. Only one line of stones is honest.',
        'Straight to his door. He will be so annoyed. I love it.'),
      S('survive', { seconds: 40, label: 'the Night Count' },
        'Survive the Night Count', 'Stay alive. Dance by the drum and time flies faster',
        'The alarm! The Night Count has begun. Hang on till it loses its place.',
        'It lost count at nine hundred and two. The magistrate’s door is open.')
    ],
    event: null,
    boss: {
      after: 3, id: 'vell',
      say: ['There he sits. A monocle for every eye, and not one of them shut.', 'Tiptoe the jars out, cook his books, or smash the lot. Your call.']
    },
    grant: null,
    outro: [
      'Jars are popping open all over the city. Look: yours found you first.',
      'Nib: He came back! He is waving! ...He is waving slightly late.'
    ]
  }
];

/* =================================================================================================
   The Unfinished Game
   ================================================================================================= */

const players = {
  pip: G('Sir Pipwick', '#e8d080', 'horns'),
  marbella: G('Marbella Roll', '#5ad8ff', 'goggles'),
  knave: G('Knave Flimsy', '#ff5a7a', 'jester'),
  dotty: G('Dotty Sixes', '#ffd23d', 'party'),
  astra: G('Astra Tock', '#b8a0ff', 'wizard'),
  barnaby: G('Barnaby Halfturn', '#8aff8a', 'nightcap'),
  tallyho: G('Madam Tallyho', '#ff6aa8', 'bow')
};

const parlourChapters = [
  /* ---------- 1: ladders and serpents ---------- */
  {
    id: 'parlour_1', name: 'Square One', map: 'game_ladders',
    travel: 'SQUARE ONE! The goblins tumble through the lid onto Mount Ladders.',
    ingredient: 'Golden Square Coin',
    giver: players.pip,
    intro: [
      'Ho, new pieces! I have been on square four since before your gran.',
      'Rule one: up the ladders, down the snakes, never ask about the snakes.',
      'Nib: I want to be the boot piece. Is the boot taken? Please.'
    ],
    steps: [
      S('cages', { count: 3, thing: 'pawn', who: 'pawn' },
        'Free the Pawns', 'Smash the cages. One is a fake: say HELLO and watch who waves',
        'My fellow pawns are boxed up. One is a sneaky spare from another game.',
        'Pawns free! They can only march forward. Bless them.'),
      S('plates', {},
        'Balance the Board', 'Every stone must be down at once. Alone? Run between them!',
        'This ladder only drops when the board is level. Stand on the stones!',
        'Clunk! Down comes the ladder. Round of applause from nobody.'),
      S('champion', whom('The Black Knight'),
        'Checkmate the Knight', 'Fight together. When he throws down lunch, steal it or he heals',
        'The Black Knight guards square ten. He moves in an L. L for LOOK OUT.',
        'CHECKMATE! I have waited my whole life to shout that.')
    ],
    event: {
      after: 2, pick: ['cheese_chase', 'drain_race'],
      say: {
        cheese_chase: ['CARD DRAWN: RUNAWAY CHEESE! That wheel is a token, and it rolls!', 'Run down the board, and bowl barrels back at it as you go.'],
        drain_race: ['CARD DRAWN: BATH TIME! The board is filling up with water.', 'Climb! Bonk the valves to lift the grates, then pull the plug.']
      },
      params: { cheese_chase: {}, drain_race: {} }
    },
    boss: null,
    grant: null,
    outro: [
      'Square ten! Roll again! ...It says TRAPDOOR. Of course it does.',
      'Down the chute you go. Tell Marbella I still owe her a button.'
    ]
  },

  /* ---------- 2: the marble run ---------- */
  {
    id: 'parlour_2', name: 'Mind Your Marbles', map: 'game_marbles',
    travel: 'SQUARE ELEVEN: TRAPDOOR. Down the chute and into the Marble Run.',
    ingredient: 'The Champion Marble',
    giver: players.marbella,
    intro: [
      'Duck! ...Good. You are quicker than the last lot.',
      'Marbles have right of way here. So does Lord Ricochet, he says.',
      'Nib: I had a marble once. I also had it up my nose once.'
    ],
    steps: [
      S('catcher', { count: 8, thing: 'gumball marbles' },
        'Catch the Gumballs', 'Stand in a GREEN ring to catch one. Stay out of the red ones!',
        'My prize gumball marbles are raining down the gutters. Catch them!',
        'Eight caught! Only slightly chewed.'),
      S('lights', { presses: 3 },
        'Light the High Score', 'Stand STILL on a jar: it flips that jar and the ones beside it',
        'The way on only opens for a high score. Get all nine jar lamps lit.',
        'NEW HIGH SCORE! The board is furious. I am thrilled.'),
      S('race', { count: 7, name: 'Turbo Snail', label: 'Turbo Snail' },
        'Snail Grand Prix', 'Touch the flag, then take every gate first. HA HA: he sulks',
        'Last roll: beat Turbo Snail to the line, or back to square one.',
        'You beat a snail! On a board, that is enormous.')
    ],
    event: {
      after: 1, pick: ['marble_roll', 'goblin_pinball'],
      say: {
        marble_roll: ['SQUARE THIRTEEN: walk the Big Marble through every hoop.', 'Walk to one side and it rolls that way. Do not walk off. Obviously.'],
        goblin_pinball: ['SQUARE THIRTEEN: play the pinball table. You supply the ball.', 'Work the flippers and light all six gems. Somebody has to be brave.']
      },
      params: { marble_roll: {}, goblin_pinball: {} }
    },
    boss: {
      after: 2, id: 'lord_ricochet',
      say: ['Here he hops! Lord Ricochet, jousting toad, undefeated racket.', 'Return his serves. The third rally is the smash: send it back!']
    },
    grant: 'thimble_notes',
    outro: [
      'Have my Thimble Notes. They remember what you forget.',
      'Climb into the hollow marble. Mind the glass. Off you roll!'
    ]
  },

  /* ---------- 3: the card citadel ---------- */
  {
    id: 'parlour_3', name: 'House of Cards', map: 'game_cards',
    travel: 'SQUARE TWENTY. The hollow marble rolls up to the Card Citadel.',
    ingredient: 'A Folded Trump Card',
    giver: players.knave,
    intro: [
      'Welcome to my house! Built it myself. Please, please do not sneeze.',
      'Madam took all my aces. Without them I am only a knave.',
      'Nib: Aren’t knaves usually... never mind. Lovely house. Very wobbly.'
    ],
    steps: [
      S('paint', { ...word('card'), count: 20 },
        'Paint the Suits', 'Walk on tiles to paint them. Run into the mop to make it dizzy',
        'My floor suits have faded. Walk the colour back into every card.',
        'Hearts, diamonds, clubs, and one that looks like a turnip. Perfect.'),
      S('match', {},
        'Memory Match', 'Stand still on a mushroom to flip it. Find all the pairs!',
        'She hid my aces in a memory game. Find every pair, contestant style.',
        'All matched. The aces are back up my sleeve, where they belong.'),
      S('whack', { count: 8, ...word('jack') },
        'Bop the Jacks', 'Bonk each before it ducks. HA HA near one and it stays to argue',
        'Her spare Jacks keep popping up to steal my cards. Bop the lot!',
        'Jacks bopped! Nobody outranks a knave with good friends.')
    ],
    choice: {
      title: 'The card says: choose BIG or GUILTY',
      options: [
        { id: 'big', label: 'BIG: be giants for a day', flag: 'reverse_chase' },
        { id: 'guilty', label: 'GUILTY: stand trial by chicken', flag: 'chicken_court' }
      ]
    },
    event: {
      after: 2, pick: ['reverse_chase', 'chicken_court'],
      say: {
        reverse_chase: ['You drew BIG! Thimbleton needs giants: tiny thieves took their pot.', 'Herd the little crooks into the basket. Watch your enormous feet.'],
        chicken_court: ['You drew GUILTY! You stand accused of pinching the Golden Egg.', 'Stand on the proof, then pull the face the mood board shows.']
      },
      params: { reverse_chase: {}, chicken_court: {} }
    },
    boss: null,
    grant: null,
    outro: [
      'Take this folded trump card. The rest of the pack stays with me.',
      'Sit on the paper glider. The Dice Tower is that way. Mostly.'
    ]
  },

  /* ---------- 4: the dice tower ---------- */
  {
    id: 'parlour_4', name: 'Never Trust a Die', map: 'game_dice',
    travel: 'SQUARE THIRTY. The paper glider lands at the foot of the Dice Tower.',
    ingredient: 'Lucky Seven Pearl',
    giver: players.dotty,
    intro: [
      'Ooh, visitors! Quick, hold my dice. Not that one. It bites.',
      'She rolls from the top of the tower. Nobody has ever rolled higher.',
      'Nib: My lucky number is three. Is there a three? Please be a three.'
    ],
    steps: [
      S('dance', { count: 5 },
        'The Lucky Dance', 'Everyone in the ring: copy the idol with your emote button',
        'First, the lucky dance. Copy the idol or the dice take offence.',
        'Splendid! The dice are purring. Dice should not purr.'),
      S('sequence', { rounds: 3, length: 4 },
        'Call the Numbers', 'Watch the stumps sing, then step on them in the same order',
        'The high door wants the winning numbers, in order. Step them out.',
        'Right numbers! The door swings open and looks surprised about it.'),
      S('hunt', { count: 10, thing: 'croupier', who: 'croupier' },
        'The Dealer’s Spoon', 'Bonk them. Whoever holds the golden spoon counts triple',
        'The croupiers swiped the dealer’s golden spoon. Chase every one out!',
        'Every croupier gone! And I got my spoon back. It was mine. Mostly.')
    ],
    event: {
      after: 1, pick: ['shadow_sprint', 'giant_hide_seek'],
      say: {
        shadow_sprint: ['SQUARE THIRTY ONE: your own shadow plays against you. Rude.', 'It copies you three seconds late. Walk it into the open lantern.'],
        giant_hide_seek: ['SQUARE THIRTY ONE: a giant counts his pieces. You are extras.', 'When he looks, freeze by the wooden goblins. Be very, very wooden.']
      },
      params: { shadow_sprint: {}, giant_hide_seek: {} }
    },
    boss: {
      after: 2, id: 'dame_domino',
      say: ['Dame Domino, on her stilts! One push and the whole row topples.', 'Bonk a domino so the chain curls back round to her.']
    },
    grant: 'loaded_die',
    outro: [
      'You have earned a loaded die. Naughty? Yes. Useful? Very.',
      'Into the dice cup! I will roll you straight up to the stars.'
    ]
  },

  /* ---------- 5: the brass orrery ---------- */
  {
    id: 'parlour_5', name: 'Against the Clock', map: 'game_orrery',
    travel: 'SQUARE FORTY. Shake, rattle, ROLL! The dice cup flings them to the stars.',
    ingredient: 'Brass Sun Gear',
    giver: players.astra,
    intro: [
      'You arrived by dice cup. Excellent. Science approves.',
      'This orrery is the game clock. Madam has set it so it never ends.',
      'Nib: Never ends? But I have a nap booked!'
    ],
    steps: [
      S('light', { count: 3, ...word('lantern') },
        'Light the Moons', 'Stand by each lantern to light it. Run into the Snuffer',
        'Three moon lamps are dark. Light them before the Snuffer naps on one.',
        'Moonlight! The gears remember which way is forward.'),
      S('statues', { mirrors: 3 },
        'Aim the Sunbeam', 'Stand still by a mirror statue to turn it. Light the gong!',
        'Now bounce the little sun into the great gong. Wind that clock!',
        'BONG! Time is moving again. About forty years of it at once.'),
      S('survive', { seconds: 40, label: 'the Meteor Shower' },
        'Outlast the Meteors', 'Stay alive. Dance by the drum and time flies faster',
        'Oh. She is throwing the heavens at us. Dance, dodge, survive!',
        'She ran out of meteors. Now she is throwing her gloves.')
    ],
    event: {
      after: 2, pick: ['living_board'],
      say: {
        living_board: ['Her oldest rival, the Marchioness, wants a match. You are the pieces.', 'Get two of you beside one of hers to take it. Never stop on red.']
      },
      params: { living_board: {} }
    },
    boss: null,
    grant: 'joker_card',
    outro: [
      'Take the joker card. She cannot bear it. Use it. Cherish it.',
      'Into the comet sling! The last squares are on her very own table.'
    ]
  },

  /* ---------- 6: the parlour table ---------- */
  {
    id: 'parlour_6', name: 'The Last Square', map: 'game_table',
    travel: 'SQUARE FORTY NINE. The comet sling lands them among the teacups.',
    ingredient: 'The Last Slice of Cake',
    giver: players.barnaby,
    intro: [
      'Hello. I was her first contestant. I walked off before the end.',
      'She has not stopped playing since. Three hundred years, mostly sulking.',
      'Nib: You left mid-game?! I only ever do that with chores.'
    ],
    steps: [
      S('deliver', { count: 3, ...word('sugar lump'), label: 'Butler Frog' },
        'Serve the Tea', 'Bring the colour he asks for. Any emote drops what you carry',
        'Nobody reaches her without tea. Her frog takes his sugar just so.',
        'BURP. Tea is served. He is waving you on to the top table.'),
      S('path', {},
        'Cross the Tablecloth', 'Only one way across is real. The EYE stone shows it',
        'The tablecloth is booby trapped. Only one line of squares holds.',
        'Across! She just put her biscuit down. That means she is worried.'),
      S('seal', { seconds: 22, label: 'Teapot Lid' },
        'Hold the Lid', 'Stand on the lid to hold it down. More goblins hold faster',
        'Her teapot is boiling over with bad temper. Sit on the lid!',
        'The lid holds. Here she comes. Be nice. Or be clever. Or both.')
    ],
    event: null,
    boss: {
      after: 3, id: 'tallyho',
      say: ['Six gloves, one table, no patience for losing. That is Madam.', 'Beat her fairly, use her own rules, or let her win one and join in.']
    },
    grant: null,
    outro: [
      'The last square! The lid of the box is open. Go home, go home!',
      'Nib: Same time next week? ...I am asking for her. Obviously.'
    ]
  }
];

export const CAMPAIGNS_C = {
  shadow: {
    id: 'shadow',
    name: 'Operation No Shadow',
    tagline: 'They jarred your shadows. Steal them back.',
    blurb: 'Magistrate Vell jars unpaid shadows. Sneak, spy and heist your way into his Mint.',
    palette: ['#14123a', '#6a4a9a', '#ffc85a'],
    landmark: 'keyhole',
    cast: spies,
    prologue: [
      'It was a quiet night. Then every lamp came on, and nothing happened.',
      'No shadows. Not one. Only a violet card on every pillow.',
      'SHADOW SEIZED FOR UNPAID TAX. Signed, Magistrate Vell. Stamped twice.',
      'A goblin with no shadow goes all wobbly. By the full moon, he just fades.',
      'Nib: Mine is gone! He was the brave one!',
      'Nib: Right. Hats low. Voices lower. We are taking them back.'
    ],
    nib: [
      'Whisper! ...Why are we whispering? Oh. Yes. Crime.',
      'I checked behind me. Nothing. I hate it. He used to wave.',
      'Act natural. No, not like that. Less natural.',
      'If anyone asks, we are a very small cleaning company.',
      'My code name is Night Badger. You may shorten it to Badger.',
      'Without a shadow I look thinner. That is the only good part.',
      'I brought a disguise. It is a moustache. I drew it on.',
      'Tiptoes! Somebody back there is walking on whole feet.',
      'The moon is watching. I do not trust a thing with only one face.',
      'If they catch me, tell them I was never here. Or anywhere.',
      'I left my shadow a note. It says COME HOME, SOUP IS ON.',
      'Is that a guard or a coat stand? I saluted it either way.'
    ],
    chapters: shadowChapters,
    finale: {
      boss: 'vell',
      endings: [
        { id: 'ghost', title: 'Gone Without a Sound', lines: [
          'Jar by jar you carried them out while he dozed. He never heard a thing.',
          'He woke to nine thousand empty shelves and one very polite note.',
          'Nib: I signed it. "Night Badger." No, you may not call me Badger.'
        ] },
        { id: 'con', title: 'Filed Under Himself', lines: [
          'You swapped his ledgers. By his own law, Vell now owed one shadow: his.',
          'He hopped into the big jar to check the paperwork. Somebody shut the lid.',
          'Smudge keeps him on a shelf, and dusts him on Sundays.'
        ] },
        { id: 'riot', title: 'The Great Shadow Riot', lines: [
          'SMASH! The shadows came out enormous, angry and very well rested.',
          'They chased the Magistrate over the rooftops until the sun came up.',
          'Nib: Mine shouted the loudest. I have never been so proud of him.'
        ] }
      ]
    }
  },

  parlour: {
    id: 'parlour',
    name: 'The Unfinished Game',
    tagline: 'Nib opened the box. Now you have to finish.',
    blurb: 'Six gloves, one board game, no manners when losing. Reach Madam Tallyho’s last square.',
    palette: ['#3a1a6a', '#ff6aa8', '#ffe066'],
    landmark: 'board',
    cast: players,
    prologue: [
      'The box said DO NOT OPEN. Underneath, much smaller: WE REALLY MEAN IT.',
      'Nib: It also said FUN FOR ALL AGES. That is a very mixed message.',
      'Nib opened it. Dice flew out. The floor turned into squares.',
      '"WELCOME, CONTESTANTS!" sang Madam Tallyho, clapping with all six gloves.',
      '"Finish the game and go home! Nobody leaves before the last square!"',
      'Nib: Has anybody ever finished it? ...She is not answering that.'
    ],
    nib: [
      'I only lifted the lid a little. It lifted the rest by itself.',
      'Whose turn is it? It is never mine. Until it is terrible.',
      'I am the little boot piece. I am proud to be the boot.',
      'Do not let her see you having fun. She takes points for it.',
      'I read the rules! Page one says see page nine. Page nine is chewed.',
      'Roll a six, roll a six... that is a banana. The die says banana.',
      'She keeps score in lipstick. We are on minus a lot.',
      'If I get sent back to Start, tell Gran I was nearly at the end.',
      'Round of applause for me! ...Anyone? Just one? Thank you.',
      'The squares are warm. Are squares meant to be warm?',
      'I am not cheating. I am playing very creatively.',
      'Psst. When she starts humming, she is losing. Listen for the hum.'
    ],
    chapters: parlourChapters,
    finale: {
      boss: 'tallyho',
      endings: [
        { id: 'fair', title: 'Fair and Square', lines: [
          'You won on points, then dodged the table when she flipped it. Naturally.',
          'She wrote your names inside the lid under WINNERS. It was empty before.',
          'Nib: Our names! Mine is spelled wrong. It is spelled BOOT.'
        ] },
        { id: 'cheat', title: 'By Her Own Rules', lines: [
          'You played her own house rules back at her. She never did read page nine.',
          'She checked the rule book twice, gulped, and opened the box herself.',
          'Nib: Is it cheating if she wrote the cheat? Asking as a winner.'
        ] },
        { id: 'teach', title: 'Everybody Dances', lines: [
          'You let her win a round. Then the music started and nobody could stop.',
          'Six gloves in the air, she forgot to keep score for the first time ever.',
          'She comes to Gran’s on game night now. She still sulks. Nicely.'
        ] }
      ]
    }
  }
};
