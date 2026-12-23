// The goblins' quest: Grandma Gristle's Forever Stew is gone, and every place in scenes.js holds one
// absurd ingredient. Pure data: no imports, no logic.
//
// floors[sceneKey] = { ingredient, giver:{name,color,hat}, intro:[1-3], steps:[3], outro:[1-2] }
//   The giver speaks intro, hint, say, done and outro. A line starting "Nib: " is spoken by Nib.
//   steps: 0 = arrival errand, 1 = the puzzle, 2 = the climax. prologue, finale, victory: Grandma speaks.
//   hat is a word quest.js knows. The ingredient's words pick its 3D shape in quest.js.
//
// STEP PARAMS: exactly what missions_action.js and missions_puzzle.js read, nothing else.
//   count    how many: catches, nests, items, moles, race gates, riddles, dance moves, animals
//   seconds  hold / survive / guard time
//   thing    what it is; picks the 3D shape and the HUD noun (plural for collect, herd, catcher, push)
//   name     champion, escorted pot or racing snail
//   rounds, length (sequence)    presses (lights)    mirrors (statues)
//
//   hunt {count,thing}     nests {count,thing}    cages {}              champion {name}
//   seal {seconds}         survive {seconds}      defend {seconds}      collect {count,thing}
//   light {count,thing: brazier|lantern|bell|mushroom}                  escort {name}
//   deliver {count,thing: a snack Old Chompy may ask for}               paint {}
//   whack {count}          race {count,name}      sequence {rounds,length}
//   plates {}              push {thing}           lights {presses}      match {}
//   path {}                riddle {count}         dance {count}         herd {count,thing}
//   catcher {count,thing}  sneak {thing}          statues {mirrors}

const G = (name, color, hat) => ({ name, color, hat });
const S = (type, params, title, hint, say, done) => ({ type, params, title, hint, say, done });

export const STORY = {
  prologue: [
    'Listen up, noodle-heads! My Forever Stew has bubbled for 900 years.',
    'It WAS bubbling. Then somebody tripped over the pot. Yes, Nib. You.',
    'So Nib carries the new pot. My recipe is mostly smudges and VERY strange.',
    'Go together, come back together, and fill that pot!'
  ],

  finale: [
    'Smell that? The stew is nearly done. It smells AMAZING.',
    'Too amazing. Something enormous just woke up hungry.',
    'It brought its own spoon. It is a very big spoon.',
    'Ladles up, goblins! Nobody eats before the family does!'
  ],

  // optional: after the final boss falls
  victory: [
    'Look at you lot. Filthy, bruised, and carrying soup ingredients.',
    'Sit. Eat. Yes, even you, Nib. Hold the bowl with BOTH hands.',
    'It is perfect. It needs salt. We go again tomorrow.'
  ],

  nib: [
    'For the record, the pot was in a very trippable place.',
    'It was only a little trip. A trip-let. Barely a stumble.',
    'I am helping! I am mostly helping by standing behind you.',
    'Gran says if we fail, it is turnip soup until we are all 900.',
    'Team meeting! Item one: run. That was the whole meeting.',
    'I packed snacks. I ate the snacks. I packed the wrappers.',
    'Who has the map? I had the map. I think I ate the map.',
    'Stay together! If you get lost, I get lost looking for you.',
    'You were so brave. I watched the whole thing through my fingers.',
    'Is that loot? Please let that be loot and not teeth.',
    'I counted the team. I keep getting one extra. It is me.',
    'Big breath. Goblins do not quit. We do sit down sometimes.',
    'If something eats me, tell Gran the trip was tiny.',
    'My plan is good. It has a middle. It is nearly all middle.',
    'Laugh with me! Nobody explores properly in silence.',
    'I smell treasure. Or feet. It is hard to say out here.',
    'Go on, I will guard the rear. My rear. Very closely.',
    'Every hero has a sidekick. I have several heroes.',
    'One day they will sing about us. Badly, but loudly.',
    'Potion check! If it is green, drink it. If it moves, do not.',
    'I am not lost. I am exploring in a worried way.',
    'Nice teamwork! I did the cheering part. It is a hard part.',
    'Do not lick anything. I am saying this from experience.',
    'Remember the goblin rule: share the loot, blame the weather.',
    'Somebody hold my hand. Not for me. For morale.'
  ],

  floors: {
    sleeper: {
      ingredient: 'One Bottled Snore',
      giver: G('Dozy Dilly', '#c8a0ff', 'nightcap'),
      intro: ['Shhh! The giant is napping and Gran wants one of his snores.', 'His bad dreams keep hatching. Sort those out first, quietly-ish.', 'Nib: He talks in his sleep. He just said my name. Why my name?'],
      steps: [
        S('nests', { count: 3, thing: 'dream eggs' }, 'Scramble the bad dreams', 'Smash each nest, then grab the golden yolk before it rehatches', 'His nightmares are nesting. Scramble them, quietly-ish!', 'He just smiled in his sleep. So cute I feel ill.'),
        S('sneak', { thing: 'snore jar' }, 'Bottle a snore', 'Take the jar to the blue mat. FREEZE when the ogre looks!', 'His pillow guard is an ogre. When it looks, you are furniture.', 'Premium snore, bottled! Do not open it indoors.'),
        S('champion', { name: 'The Nightmare' }, 'Bonk the Nightmare', 'Fight it together. When it drops its lunch, steal it!', 'His worst dream got out: a Bedbiter the size of a shed. Bonk it!', 'Gone! He is dreaming about pudding now.')
      ],
      outro: ['One snore, bottled and labelled. Tell Gran it is a good year.', 'Now scoot, before he rolls over.']
    },

    birthday: {
      ingredient: 'An Unblown Birthday Wish',
      giver: G('Sprinkles Mugg', '#ff8ab8', 'party'),
      intro: ['SURPRISE! Oh. You are not the cake delivery.', 'Help me run the party and the birthday wish is all yours!', 'Nib: I already made a wish on it. It was for no more tripping.'],
      steps: [
        S('collect', { count: 5, thing: 'candles' }, 'Catch the candles', 'They run! Corner one with two goblins, or WAVE to tire it', 'The candles ran off. Yes, ran. They have little legs!', 'Every candle back! One is chewed. Who chewed it? Nib?'),
        S('dance', { count: 4 }, 'The Birthday Shuffle', 'Everyone in the ring: copy the idol with your emote button', 'No shuffle, no party. Watch the party idol and copy it!', 'Gorgeous! Terrible, but gorgeous.'),
        S('defend', { seconds: 40 }, 'Guard the cake', 'Run into the rats to boot them. RAGE scares rats away', 'Rats smell the wish in the cake. Watch for Party Crashers too!', 'It survived! I have never been so proud of a dessert.')
      ],
      outro: ['Here is your wish, still warm. Do not say it out loud.', 'Come back next year. Or in ten minutes. I love parties.']
    },

    clock: {
      ingredient: 'A Pinch of Spare Time',
      giver: G('Tocky Sprocket', '#ffd27a', 'tophat'),
      intro: ['You are late! Or early. My watch just says SOUP.', 'Fix the Clockwork Heart and I will shave you some spare time.', 'Nib: If we wind time backwards, can I un-trip over the pot?'],
      steps: [
        S('collect', { count: 5, thing: 'gears' }, 'Catch the loose gears', 'They run! Corner one with two goblins, or WAVE to tire it', 'A Cuckoo Strider shook the gears loose. Fetch, quick!', 'All back! I only need four. Keep the change.'),
        S('lights', { presses: 3 }, 'Start every cog', 'Stand STILL on a jar. It flips itself and neighbours. Light all', 'The cogs run on firefly jars. They are copycats, so think.', 'Listen to that! Tick, tock, and only one worrying clunk.'),
        S('seal', { seconds: 20 }, 'Contain the time', 'Stand on the pot lid to hold it down. More goblins, faster!', 'Spare time is boiling over! Somebody sit on that lid!', 'Contained! I can hear Tuesday again.')
      ],
      outro: ['One pinch of spare time. Freshly grated, lightly ticking.', 'Do not spend it all at once. Or do. I cannot stop you.']
    },

    leviathan: {
      ingredient: 'One Leviathan Burp',
      giver: G('Captain Gulp', '#8ae8c8', 'pirate'),
      intro: ['Welcome aboard! By aboard I mean swallowed.', 'This fish has a tummy ache. Cure it and catch the burp!', 'Nib: I have been eaten before. Never by something with acoustics.'],
      steps: [
        S('nests', { count: 3, thing: 'ulcer eggs' }, 'Scramble the parasites', 'Smash each nest, then grab the golden yolk before it rehatches', 'Gut Lampreys are laying eggs in the tummy. Rude. Scramble them!', 'Much better. I felt the whole ship say thank you.'),
        S('push', { thing: 'antacid wheels' }, 'Feed it medicine', 'Shove each antacid wheel into the hole with its symbol', 'Big fish need big medicine. Roll it down the right holes!', 'Fizzing nicely. Oh, that is a LOT of fizzing.'),
        S('survive', { seconds: 40 }, 'Ride out the rumble', 'Stay alive. DANCE by the big drum and time flies faster', 'Here comes the burp! Grab something! Grab each other!', 'BUUURP! Caught it in my hat! Magnificent.')
      ],
      outro: ['One burp, aged to perfection. Careful, it is still echoing.', 'The exit is that way. Please do not use the other exit.']
    },

    cathedral: {
      ingredient: 'An Echo in a Drowned Shell',
      giver: G('Sister Bubbles', '#7ae8e0', 'hood'),
      intro: ['Blub! The sea forgot its song, and Gran needs the echo.', 'My choir is locked up. No choir, no bells, no echo.', 'Nib: I sang for them once. Gran says I am not allowed to again.'],
      steps: [
        S('cages', {}, 'Free the choir cousins', 'Break the cages. One cousin is a fake: WAVE and see who waves', 'My choir is your cousins! Free them. Mind the Bellback Crabs.', 'That was a tenor. He says thank you. Loudly.'),
        S('sequence', { rounds: 3, length: 3 }, 'Sing back the song', 'Watch the stumps sing, then step on them in the same order', 'Maestro Frog leads now. Sing with your feet, no jazz.', 'That is the song! The whole sea is humming along.'),
        S('champion', { name: 'The Sunken Bishop' }, 'Dunk the Bishop', 'Fight it together. When it drops its lunch, steal it!', 'He is coming to shush us. Nobody shushes my choir!', 'The Bishop is having a little lie down. Forever.')
      ],
      outro: ['One echo, scooped in a shell. Hold it to your ear.', 'It says ribbit. That means it is fresh.']
    },

    rave: {
      ingredient: 'Glow-Cap Sprinkles',
      giver: G('MC Toadstool', '#5affea', 'mushroom'),
      intro: ['YO YO YO! The dance floor died and the party is crying.', 'Light it up, beat the DJ, and I will shake off my sprinkles.', 'Nib: I only know one dance. It is mostly falling. I am ready.'],
      steps: [
        S('paint', {}, 'Light the floor', 'Walk on tiles to paint the picture. Bonk the sneaky mop', 'Stomp the dance floor back to life! Use your silliest walk.', 'THE FLOOR IS ALIVE! Sort of literally. It is mushrooms.'),
        S('dance', { count: 5 }, 'Out-dance the DJ', 'Everyone in the ring: copy the idol with your emote button', 'DJ Sporelord sent his idol to judge you. Show it, goblins!', 'The idol is clapping! It has never had hands before.'),
        S('hunt', { count: 3, thing: 'golden whisk' }, 'Hot Whisk!', 'Bonk whoever holds it. Stay close so they cannot pass it', 'Breakshroom gatecrashers nicked the golden whisk! Get it!', 'Whisk recovered! Security has never been so short.')
      ],
      outro: ['Behold: sprinkles, shaken fresh from my own head.', 'Do not ask. Just stir.']
    },

    chess: {
      ingredient: 'A Crumb From a King’s Crown',
      giver: G('Sir Pawnsworth', '#e8d080', 'horns'),
      intro: ['Hark! The Mad King cheats at chess and snacks on his crown.', 'Help my pawns, outwit the Old Toad, and the crumb is yours.', 'Nib: In chess I am the little one who gets sacrificed. Every time.'],
      steps: [
        S('cages', {}, 'Free the pawns', 'Break the cages. One cousin is a fake: WAVE and see who waves', 'He boxed up your cousins as pawns. One is a ringer!', 'Free! They will march forward. It is all they know.'),
        S('riddle', { count: 3 }, 'Outwit the Old Toad', 'Stand still on the picture that answers the riddle', 'The Old Toad guards the gate. He only speaks in riddles.', 'Correct! He is furious. He had money on you being dim.'),
        S('champion', { name: 'The Black Knight' }, 'Checkmate the Knight', 'Fight it together. When it drops its lunch, steal it!', 'His biggest Rogue Knight! It moves in an L. L for LOOK OUT!', 'CHECKMATE! That means I win. You helped a bit.')
      ],
      outro: ['One royal crumb. It fell out of his beard. Still counts.', 'Give Gran my regards. She beat me at chess with a turnip.']
    },

    toybox: {
      ingredient: 'A Wind-Up Giggle',
      giver: G('Buttons', '#ff6a5a', 'bow'),
      intro: ['Hi! I am Buttons. I was left out of the box. On purpose?', 'Tidy the toys and I will wind you up a giggle.', 'Nib: That toy goblin looks like me. It is way better at things.'],
      steps: [
        S('whack', { count: 6 }, 'Bop the toy moles', 'Bonk moles in hats. LAUGH near one and it stays to argue', 'Toy moles keep popping up to spook me. Bop them!', 'No more surprises. Well. Fewer surprises.'),
        S('push', { thing: 'toy wheels' }, 'Put toys away', 'Shove each toy wheel into the hole with its symbol', 'Toys go back in their own holes. Buttons rules!', 'So tidy! I am going to cry some stuffing.'),
        S('nests', { count: 3, thing: 'wind-up eggs' }, 'Crack the wind-ups', 'Smash each nest, then grab the golden yolk before it rehatches', 'Those nests keep hatching Chatterjaws. Make the teeth stop!', 'Quiet at last. Listen... one little giggle left over!')
      ],
      outro: ['I caught the giggle in a tin. Shake it and it tickles.', 'If anyone asks, I put myself away.']
    },

    library: {
      ingredient: 'One Very Well-Read Bookworm',
      giver: G('Professor Inkwell', '#b8a0ff', 'wizard'),
      intro: ['SHHH! The books are feeding.', 'You may borrow my bookworm for the stew. He just gets a bath.', 'Nib: A book just growled at me. I am sticking to menus.'],
      steps: [
        S('collect', { count: 5, thing: 'pages' }, 'Catch the loose pages', 'They run! Corner one with two goblins, or WAVE to tire it', 'A Snaptome spat out five pages and they ran. Mind fingers.', 'Page one, two, three... four... lovely. All five.'),
        S('match', {}, 'Twin mushrooms', 'Stand still to flip a mushroom. Find all the pairs', 'Story mushrooms are sprouting on my books. Pair them off!', 'All paired! One tried to read me on the way out.'),
        S('escort', { name: 'Wormy Pot' }, 'Walk the worm', 'Stay close. WAVE to cheer it up. Fetch carrots when it sulks', 'The bookworm has moved into a soup pot. Walk him to me!', 'He delivered himself! He even brought a book for the bath.')
      ],
      outro: ['Return him by Thursday. Slightly soupy is acceptable.', 'And SHHH on your way out.']
    },

    lighthouse: {
      ingredient: 'Salt Scraped Off a Ghost',
      giver: G('Keeper Barnacle', '#fff2a8', 'straw'),
      intro: ['Ahoy. My light went strange and the ghost ship cannot dock.', 'Get her home and the ghost captain owes us a scrape of salt.', 'Nib: The ghost captain waved. I waved back. Then I screamed.'],
      steps: [
        S('deliver', { count: 3, thing: 'oil' }, 'Feed the lamp keeper', 'Carry Old Chompy what he asks for. Any emote drops it', 'Old Chompy works the lamp, and he only works when fed.', 'He is full. The lamp is warming. Stand back, he burps.'),
        S('sneak', { thing: 'brass lens' }, 'Pinch back the lens', 'Take the lens to the blue mat. FREEZE when the ogre looks!', 'An ogre nabbed my lens. He naps badly. Freeze when he peeks.', 'Lens back and nobody squashed. A new record!'),
        S('light', { count: 3, thing: 'brazier' }, 'Light the signal fires', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'Light the fires before the Snuffer and his Anglers eat them!', 'TOOOOT! There she is! Captain, hold still for scraping.')
      ],
      outro: ['Finest ghost salt. A bit chilly on the tongue.', 'The captain says thanks. Also: ow.']
    },

    moon: {
      ingredient: 'Moon Cheese, Extra Holey',
      giver: G('Comet Carla', '#c8d8ff', 'goggles'),
      intro: ['Greetings, Earth goblins! I am the first goblin on the moon.', 'I have been stuck since lunch. Help me and take some cheese.', 'Nib: I jumped and I am still coming down. Carry on without me.'],
      steps: [
        S('whack', { count: 6 }, 'Whack the moon moles', 'Bonk moles in hats. LAUGH near one and it stays to argue', 'Moles are eating my cheese! And the snails fly saucers. Ugh.', 'They retreated! They are planning something. Ignore it.'),
        S('path', {}, 'Moonwalk safely', 'Remember the flashing way. The EYE stone shows it again', 'Half these rocks are just dust. Watch first, then hop.', 'You crossed! One small step for goblin, et cetera.'),
        S('catcher', { count: 8, thing: 'moon cheese' }, 'Catch moon cheese', 'Stand in green rings to catch it. Dodge the red ones!', 'The Man in the Moon sneezed! CHEESE INCOMING!', 'All the good stuff caught! I am weeping in low gravity.')
      ],
      outro: ['Take the holiest one. It has been to space AND it is in space.', 'Send a rocket. Or a long ladder. No rush. (Rush.)']
    },

    blades: {
      ingredient: 'Rust From a Hero’s Sword',
      giver: G('Squire Nettle', '#8ac8ff', 'pot'),
      intro: ['My master left his sword here. And here. And that big one.', 'Honour the old knights and you may scrape the finest rust.', 'Nib: Whoever held these had huge hands. I have huge enthusiasm.'],
      steps: [
        S('collect', { count: 5, thing: 'sword shards' }, 'Catch the shards', 'They run! Corner one with two goblins, or WAVE to tire it', 'His best blade broke in five, and the bits ran away.', 'All five shards! I will glue them with spit and hope.'),
        S('statues', { mirrors: 3 }, 'Ring the hero gong', 'Stand by a mirror statue to turn it. Light must hit the gong', 'Old knights wake to one gong. Bounce moonlight into it.', 'BONG! The knights salute. One winked. Should not wink.'),
        S('champion', { name: 'The Last Swordsman' }, 'Duel the Swordsman', 'Fight it together. When it drops its lunch, steal it!', 'The biggest Orphan Blade wants a fair duel. Gang up on it!', 'He bows. He says you fight dirty. Highest praise.')
      ],
      outro: ['One flake of legendary rust. Full of iron and drama.', 'I will stay and polish. There is so much to polish.']
    },

    titanwalk: {
      ingredient: 'Moss That Is Still Walking',
      giver: G('Yodel Yanni', '#8ad85a', 'straw'),
      intro: ['YODEL-AY-HELP! We are camping on a mountain with legs.', 'The best moss grows on its shoulder. Rescue my pals first!', 'Nib: The floor is breathing. I would like a different floor.'],
      steps: [
        S('cages', {}, 'Free the climbers', 'Break the cages. One cousin is a fake: WAVE and see who waves', 'Cragrams and raiders hung our cousins up like laundry!', 'Hooray! One wants to go back in. It was cosy.'),
        S('plates', {}, 'Tickle the mountain', 'Get every stone down at once. They pop back up, so hurry!', 'Press its ticklish spots and it will bow its shoulder.', 'It giggled! We nearly all died. The shoulder is down!'),
        S('race', { count: 6, name: 'Rock Snail' }, 'Race to the moss', 'Touch the flag, hit every gate first. LAUGH makes it sulk', 'A snail wants that moss too. Beat it to every gate!', 'MOSS! It is trying to crawl away. Bag it!')
      ],
      outro: ['Still walking! Put a lid on the pot, I mean it.', 'Tell Gran it has tiny legs. She will know what to do.']
    },

    choco: {
      ingredient: 'A Nugget of Angry Chocolate',
      giver: G('Foreman Fudge', '#ffb0c8', 'chef'),
      intro: ['The machines went wild and my chocolate is in a MOOD.', 'Calm the factory and you can have the crossest nugget.', 'Nib: I tried the floor. For quality. The floor is excellent.'],
      steps: [
        S('nests', { count: 3, thing: 'gumball eggs' }, 'Break the sweet nests', 'Smash each nest, then grab the golden yolk before it rehatches', 'Gumball nests! And Bitten Bunnies guard them. Scramble!', 'Nests wrecked! My ears are ringing in strawberry.'),
        S('catcher', { count: 8, thing: 'runaway gumballs' }, 'Catch the gumballs', 'Stand in green rings to catch them. Dodge the red ones!', 'The tank burst! Catch them before they hit my clean floor!', 'Every one caught. I did not mop for nothing!'),
        S('champion', { name: 'The Jawbreaker' }, 'Crack the Jawbreaker', 'Fight it together. When it drops its lunch, steal it!', 'The boss sweet is loose. Do NOT try to lick it. Hit it.', 'It cracked! There is the angry nugget, right in the middle.')
      ],
      outro: ['Hold him gently. He is bitter. Seventy percent bitter.', 'Gran will sweet-talk him. Or boil him.']
    },

    charge: {
      ingredient: 'One Frozen Battle Cry',
      giver: G('Sergeant Shiver', '#8ad0ff', 'beanie'),
      intro: ['At e-e-ease! This battle froze solid one cold Tuesday.', 'My mighty war cry is stuck in the ice. Thaw it, take it.', 'Nib: My toes froze together. I am one big toe now. Hop with me.'],
      steps: [
        S('light', { count: 4, thing: 'brazier' }, 'Light the braziers', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'Warm the camp before the Slidelancers skate over us!', 'Toasty! That soldier just blinked. Keep going.'),
        S('dance', { count: 4 }, 'Do the war dance', 'Everyone in the ring: copy the idol with your emote button', 'The cry needs the old war wiggle. The totem will show you.', 'I heard a little "aaa..." in the ice. It is waking up!'),
        S('seal', { seconds: 20 }, 'Bottle the battle cry', 'Stand on the pot lid to hold it down. More goblins, faster!', 'The cry is thawing in the pot! SIT on it before it gets out!', '"mmMMAAARGH!" Lid on! That is the one! LID ON!')
      ],
      outro: ['One battle cry, lightly thawed. Release only at dinner.', 'Dismissed! Go put on a scarf.']
    },

    hoard: {
      ingredient: 'A Dragon Eggshell',
      giver: G('Nervous Nigel', '#ffd84a', 'bandana'),
      intro: ['Psst! Do not clink. She can hear a clink from the next county.', 'We only need shells. The eggs hatched. Probably. Mostly.', 'Nib: It was one sneeze. A very small one. Like the trip.'],
      steps: [
        S('collect', { count: 5, thing: 'eggshells' }, 'Catch the shells', 'They run! Corner one with two goblins, or WAVE to tire it', 'Shells still think they are eggs. Mind the Eggshell Drakes!', 'Good shells! I saw you pocket a coin. I saw it.'),
        S('sneak', { thing: 'golden spoon' }, 'Borrow a spoon', 'Take the spoon to the blue mat. FREEZE when the ogre looks!', 'Gran needs a new spoon. The egg-sitter has one. Sneaky time.', 'Spoon borrowed! He mumbled "thief" and rolled over.'),
        S('race', { count: 6, name: 'Treasure Snail' }, 'Leave. Quickly.', 'Touch the flag, hit every gate first. LAUGH makes it sulk', 'Nib sneezed. SHE IS STIRRING. Beat that snail to the door!', 'We made it! I left my dignity in there. Never going back.')
      ],
      outro: ['Shells, spoons and no singed bottoms. A perfect visit.', 'If a small dragon follows you home, you did not see me.']
    },

    hourglass: {
      ingredient: 'A Grain of Yesterday’s Sand',
      giver: G('Madame Sundial', '#ffc070', 'hood'),
      intro: ['I foresaw your arrival. Tomorrow. You are very early.', 'Yesterday’s sand falls last. Help the glass and it is yours.', 'Nib: Can we go back to yesterday? I want to move that pot.'],
      steps: [
        S('deliver', { count: 3, thing: 'juice' }, 'Feed the sphinx', 'Carry Old Chompy what he asks for. Any emote drops it', 'Feed my sphinx Chompy. Do not feed the Sandclock Scorpions.', 'He burped a rhyme. That means he is happy.'),
        S('sequence', { rounds: 3, length: 3 }, 'Chime back the hours', 'Watch the stumps sing, then step on them in the same order', 'The hours are stuck. Play them back and time will pour.', 'Time is flowing! Mostly forwards. Good enough.'),
        S('survive', { seconds: 45 }, 'Outlast the sand', 'Stay alive. DANCE by the big drum and time flies faster', 'The last grains are falling. Stay alive till they land!', 'Plink! There it is. Yesterday, in a grain.')
      ],
      outro: ['Keep it dry. Wet yesterday is just a puddle of regret.', 'I foresee... soup. So much soup.']
    },

    eyes: {
      ingredient: 'A Jar of Blinks',
      giver: G('Old Owlbert', '#8affb0', 'wizard'),
      intro: ['Hoo goes there? Lower your voices. The trees are nosy.', 'Gran needs blinks. Collect them while they are not looking.', 'Nib: I am not scared. My knees are doing that on their own.'],
      steps: [
        S('light', { count: 3, thing: 'lantern' }, 'Light the lanterns', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'It is darker than a boot in here. Lanterns first!', 'Lovely. Now we can see them seeing us. Hm.'),
        S('sneak', { thing: 'jar of blinks' }, 'Steal the blinks', 'Take the jar to the blue mat. FREEZE when the ogre looks!', 'An ogre hoards the blinks. When he looks, be a mushroom.', 'A whole jar of blinks! The trees look very surprised.'),
        S('champion', { name: 'The Thing Between' }, 'Face the Thing', 'Fight it together. When it drops its lunch, steal it!', 'The mother of all Stalk-Eyes wants its blinks back. No!', 'It blinked first! Ha! We win, officially.')
      ],
      outro: ['Screw the lid tight or they flutter off.', 'And never stare into the jar. It stares back. Rude jar.']
    },

    kites: {
      ingredient: 'A Sigh From a Very Calm Monk',
      giver: G('Brother Noodle', '#ffb060', 'hood'),
      intro: ['Welcome. I have not sighed in forty years. I am saving it.', 'Restore the calm and I may let one out.', 'Nib: I emptied my mind. It was quick. It is pretty small in there.'],
      steps: [
        S('collect', { count: 5, thing: 'paper kites' }, 'Catch the kites', 'They run! Corner one with two goblins, or WAVE to tire it', 'Kite Acolytes freed our kites. Gather them, FAST calmly.', 'All returned. My eyebrow has stopped twitching.'),
        S('dance', { count: 5 }, 'Copy the calm poses', 'Everyone in the ring: copy the idol with your emote button', 'Do as the idol does. Even the angry one. Anger is a pose.', 'Such balance! Only two of you fell over.'),
        S('seal', { seconds: 24 }, 'Sit on inner chaos', 'Stand on the pot lid to hold it down. More goblins, faster!', 'All your noisy thoughts are in this pot. Sit on the lid.', 'Inner peace! I felt it. You felt it. Nib fell asleep.')
      ],
      outro: ['Haaaaaaaaah. There. Forty years, all yours.', 'I feel so light. I may become a kite.']
    },

    boneyard: {
      ingredient: 'A God’s Toenail Clipping',
      giver: G('Digger Mags', '#e8c890', 'miner'),
      intro: ['Careful where you step, love. That is somebody’s holy knee.', 'A robber pinched the god’s ring. Get it back, get a clipping.', 'Nib: I am small next to a god. To be fair I am small next to Gran.'],
      steps: [
        S('collect', { count: 6, thing: 'knucklebones' }, 'Catch the knucklebones', 'They run! Corner one with two goblins, or WAVE to tire it', 'The god dropped his knuckles and they are off like mice!', 'Six knuckles. He had a lot of fingers. Do not count.'),
        S('riddle', { count: 3 }, 'Riddles for the key', 'Stand still on the picture that answers the riddle', 'That Old Toad knows where the robber went. Riddle him.', 'Right! The toad is sulking. He practised those.'),
        S('champion', { name: 'The Grave Robber King' }, 'Catch the robber', 'Fight it together. When it drops its lunch, steal it!', 'The King of Ring Robbers wears the ring as a belt! Get him!', 'Ring returned! The god wiggled a toe. CLIP IT, QUICK!')
      ],
      outro: ['A genuine divine clipping. Do not chew. Nib, I mean you.', 'Off you pop. I have a very large foot to file.']
    },

    anvil: {
      ingredient: 'A Spark From the First Hammer',
      giver: G('Smitty Soot', '#ff8a2a', 'miner'),
      intro: ['WHAT? Speak up! The hammer has been at it since forever!', 'Gran bent her ladle. Help me forge one and keep the spark!', 'Nib: Gran bent that ladle on my head. After the pot thing.'],
      steps: [
        S('nests', { count: 3, thing: 'slag eggs' }, 'Quench the slag nests', 'Smash each nest, then grab the golden yolk before it rehatches', 'Anvilheads are nesting in my forge. Scramble the eggs!', 'Sizzle! Ha! Lovely. My eyebrows grew back.'),
        S('plates', {}, 'Pump the bellows', 'Get every stone down at once. They pop back up, so hurry!', 'Each stone works a bellows. Put a bottom on every one!', 'ROARING hot! That is the finest pumping I have seen.'),
        S('seal', { seconds: 22 }, 'Hold the crucible lid', 'Stand on the pot lid to hold it down. More goblins, faster!', 'The new ladle is cooking! Hold that lid or it pops!', 'BONG! Perfect ladle. And there goes the spark, grab it!')
      ],
      outro: ['One ladle and one first spark. Do not put it in pockets.', 'WHAT? You are welcome!']
    },

    jelly: {
      ingredient: 'Five Grumpy Pearls',
      giver: G('Diver Blub', '#8affff', 'goggles'),
      intro: ['Glub! My diving bucket is only slightly leaking.', 'Fetch the pearls, then walk the baby jelly back to Mum.', 'Nib: The baby jelly thinks I am its uncle. I am so proud.'],
      steps: [
        S('collect', { count: 5, thing: 'pearls' }, 'Catch the pearls', 'They run! Corner one with two goblins, or WAVE to tire it', 'Brood Jellies shook the pearls loose. Gather the grumps!', 'Every pearl! They are complaining already. Fresh ones.'),
        S('path', {}, 'Cross the clam beds', 'Remember the flashing way. The EYE stone shows it again', 'Some of these stones are snappy clams. Watch, then step.', 'Not one nibbled toe! Glubtastic.'),
        S('escort', { name: 'Jelly Pot' }, 'Take the baby home', 'Stay close. WAVE to cheer it up. Fetch carrots when it sulks', 'The baby jelly is in that walking pot. Get it home to Mum!', 'Mum is SO happy she did not sting anybody much.')
      ],
      outro: ['Mum says keep the pearls. The pearls say they object.', 'Surface slowly. Burp often.']
    },

    carnival: {
      ingredient: 'Candy Floss Spun at Midnight',
      giver: G('Barker Bixby', '#ff5ad8', 'tophat'),
      intro: ['Step right up! Please! Nobody has stepped up in years!', 'Free my riders, win the game, and the floss is your prize.', 'Nib: I won a goldfish once. It is in charge of my money now.'],
      steps: [
        S('cages', {}, 'Free the riders', 'Break the cages. One cousin is a fake: WAVE and see who waves', 'Your poor cousins have been queueing since closing time!', 'Free! They want to go on the wheel again. Unbelievable.'),
        S('match', {}, 'Win the game', 'Stand still to flip a mushroom. Find all the pairs', 'Flip a mushroom! Flip another! Marry every single one!', 'A WINNER! First one ever! I did not plan for this!'),
        S('champion', { name: 'The Ringmaster' }, 'Sack the Ringmaster', 'Fight it together. When it drops its lunch, steal it!', 'The tallest Stilt Ringmaster says no prizes. Get him!', 'The show is over! For him. For you it is floss o’clock.')
      ],
      outro: ['One cloud of midnight floss. It hums if you listen.', 'Come again! Bring friends! Bring anybody!']
    },

    origami: {
      ingredient: 'The Honk of a Paper Crane',
      giver: G('Auntie Crease', '#ff8a7a', 'straw'),
      intro: ['Mind the valley, dears, I only just folded it.', 'My crane lost her honk. Help us and Gran can borrow it.', 'Nib: I tried origami once. I made a crumple. A nice crumple.'],
      steps: [
        S('hunt', { count: 3, thing: 'golden fork' }, 'Hot Fork!', 'Bonk whoever holds it. Stay close so they cannot pass it', 'Chomp Folds nabbed my good fork. Fetch it back, dears!', 'My fork! Slightly creased. Much loved.'),
        S('push', { thing: 'paperweights' }, 'Weigh down the hills', 'Shove each weight into the hole with its symbol', 'Pin the corners before the whole valley blows off!', 'Snug as a sticker. The valley thanks you.'),
        S('race', { count: 6, name: 'Paper Snail' }, 'Chase the honk', 'Touch the flag, hit every gate first. LAUGH makes it sulk', 'The honk blew away, riding a paper snail. After it!', 'HONK! Got it! Oh, that is loud for stationery.')
      ],
      outro: ['One honk, folded twice. Unfold only in emergencies.', 'Do wipe your feet. You are walking on my good paper.']
    },

    kitchen: {
      ingredient: 'A Giant’s Dropped Noodle',
      giver: G('Chef Crumb', '#ffffff', 'chef'),
      intro: ['Keep your voices down or you will be tonight’s special.', 'There is one perfect noodle here. Help me cook and grab it.', 'Nib: He looked at me and then at the salt. I did not like that.'],
      steps: [
        S('nests', { count: 4, thing: 'rotten eggs' }, 'Crack rotten eggs', 'Smash each nest, then grab the golden yolk before it rehatches', 'Those eggs are older than your Gran. Scramble them!', 'Phew! I mean PHEW. Somebody open a window.'),
        S('push', { thing: 'cheese wheels' }, 'Roll the cheese', 'Shove each cheese wheel into the hole with its symbol', 'Roll the cheese to its spot. Heave, sous-goblins!', 'Perfectly placed! Now stand back from the knife.'),
        S('champion', { name: 'The Sous Chef' }, 'Fire the Sous Chef', 'Fight it together. When it drops its lunch, steal it!', 'My assistant is a giant Cleaver Rat. You are fired, Sue!', 'Kitchen is ours! And look, THE NOODLE! It is enormous!')
      ],
      outro: ['Roll it up like a hose. Two goblins per end.', 'Tell Gran al dente. She will know what she did.']
    },

    mirror: {
      ingredient: 'Your Own Backwards Laugh',
      giver: G('Glimmer', '#c8d8ff', 'halo'),
      intro: ['.olleH Sorry, wrong way round. Hello!', 'Your reflections climbed out. Catch them and keep the laugh.', 'Nib: My reflection waved first. That is not how that works.'],
      steps: [
        S('light', { count: 3, thing: 'lantern' }, 'Wake the moon lanterns', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'Light the lanterns so we can see who is who.', 'Bright! I look amazing. You look... present.'),
        S('statues', { mirrors: 3 }, 'Bounce the moonlight', 'Stand by a mirror statue to turn it. Light must hit the gong', 'Aim the mirrors! One gong will shake the reflections out.', 'BONNNG! I felt that in both my faces.'),
        S('champion', { name: 'Your Reflection' }, 'Out-goblin yourself', 'Fight it together. When it drops its lunch, steal it!', 'A giant Glass Goblin wearing YOUR face. Be hungrier than it!', 'It laughed backwards as it popped. Scoop it up!')
      ],
      outro: ['!ah !ah !ah One backwards laugh, nicely bottled.', '.eybdooG That is goodbye. Probably.']
    },

    hive: {
      ingredient: 'A Wobble of Royal Jelly',
      giver: G('Buzz Bellamy', '#ffc83d', 'antlers'),
      intro: ['Her Majesty is expecting, and she is expecting SILENCE.', 'Tidy the hive and she may share a royal wobble.', 'Nib: I said "bee" careful and she heard "be careful". Lovely lady.'],
      steps: [
        S('paint', {}, 'Fill the honeycomb', 'Walk on tiles to paint the picture. Bonk the sneaky mop', 'Sticky feet, everyone! The Queen wants a new picture.', 'Gloriously gooey. You will be picking it off for weeks.'),
        S('herd', { count: 4, thing: 'fat bees' }, 'Herd the bees home', 'Chase them into the pen, or WAVE so they follow you', 'The nannies wandered off. Shoo them in, or wave nicely!', 'All nannies present. One is wearing your scent. Congrats.'),
        S('nests', { count: 3, thing: 'spoiled eggs' }, 'Smash bad brood', 'Smash each nest, then grab the golden yolk before it rehatches', 'Bad eggs hatch grumpy Lance Bees. Scramble those!', 'The Queen nods. A nod! I have waited years for a nod.')
      ],
      outro: ['One royal wobble, still wobbling.', 'Bow as you leave. Lower. Nib, not THAT low.']
    },

    railway: {
      ingredient: 'A Crispy Paper Stub to Nowhere',
      giver: G('Porter Pim', '#8affd8', 'tophat'),
      intro: ['Tickets, please. No ticket? Splendid, nor do I.', 'Help my lost passengers and your Gran can fry my stub.', 'Nib: I sat next to a ghost. He said I was the creepy one.'],
      steps: [
        S('escort', { name: 'Granny Pot' }, 'Help Granny Pot', 'Stay close. WAVE to cheer it up. Fetch carrots when it sulks', 'Granny haunts a soup pot. Walk her past the Ghost Conductors.', 'She gave you a mint from 1802. You may not refuse it.'),
        S('lights', { presses: 4 }, 'Fix the signals', 'Stand STILL on a jar. It flips itself and neighbours. Light all', 'All nine signals lit or the train will not stop. Ever.', 'Lit across the board! I feel a toot coming on.'),
        S('race', { count: 6, name: 'Express Snail' }, 'Catch the train', 'Touch the flag, hit every gate first. LAUGH makes it sulk', 'The Express Snail has the last seat. Beat it to the train!', 'All aboard! And all off again. Got the ticket!')
      ],
      outro: ['Punched, dusted and ready for frying.', 'Next stop: somewhere else. Cheerio!']
    },

    wedding: {
      ingredient: 'A Slice of Haunted Cake',
      giver: G('Best Man Boney', '#ffb0e0', 'tophat'),
      intro: ['Thank goodness! The wedding is a disaster and I lost the rings.', 'Save the big day and you get the slice that moans.', 'Nib: I always cry at weddings. Also near skeletons. Double cry.'],
      steps: [
        S('collect', { count: 2, thing: 'gold rings' }, 'Catch the rings', 'They run! Corner one with two goblins, or WAVE to tire it', 'The rings got cold feet and ran. Both of them! Fetch!', 'Both rings! You are better at this than the Best Man.'),
        S('dance', { count: 5 }, 'Learn the first dance', 'Everyone in the ring: copy the idol with your emote button', 'The groom cannot dance. You learn it and show him. Watch!', 'Beautiful! Somebody has a skull that is crying. Somehow.'),
        S('defend', { seconds: 45 }, 'Guard the wedding cake', 'Run into the rats to boot them. RAGE scares rats away', 'Rats at the cake! If it falls, the Bone Bride eats US!', 'The cake lives! You may now kiss the goblin.')
      ],
      outro: ['Here is your slice. It says "boooo". It is lemon.', 'Kiss the bride! No? Good. She bites.']
    },

    shrine: {
      ingredient: 'A Pearly Moonbeam Dumpling',
      giver: G('Grandpa Lum', '#ffd27a', 'straw'),
      intro: ['Ah, young sprouts. The moon used to come down for supper.', 'Light the way and she will drop off a dumpling.', 'Nib: The moon is very close. I am being polite in case she hears.'],
      steps: [
        S('light', { count: 4, thing: 'lantern' }, 'Light the lanterns', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'Light them one by one. They are old and shy. Like me.', 'The moon noticed. She is fixing her hair.'),
        S('riddle', { count: 3 }, 'Riddles at the gate', 'Stand still on the picture that answers the riddle', 'The Old Toad keeps the gate. He adores a soggy riddle.', 'Correct. The toad bows. Nib bows back and topples.'),
        S('collect', { count: 5, thing: 'egg dumplings' }, 'Catch moon dumplings', 'They run! Corner one with two goblins, or WAVE to tire it', 'Moon Hares spooked supper and it ran off! Catch it all!', 'Got them! Round, glowing and smug. Perfect dumplings.')
      ],
      outro: ['Take it warm. Leave before the moon asks for it back.', 'And say hello to Gristle. She still owes me a chopstick.']
    },

    pinball: {
      ingredient: 'Jackpot Sprinkles',
      giver: G('Flip Malone', '#3affea', 'propeller'),
      intro: ['BING! DING! Sorry, I have been in this machine too long.', 'Win the jackpot and the sprinkles spray everywhere!', 'Nib: I have been bounced so much my ears have swapped sides.'],
      steps: [
        S('paint', {}, 'Light the scoreboard', 'Walk on tiles to paint the picture. Bonk the sneaky mop', 'Light the board, you lovely little pinballs!', 'DING DING DING! Multiplier times goblin!'),
        S('sequence', { rounds: 3, length: 4 }, 'Enter the combo', 'Watch the stumps sing, then step on them in the same order', 'There is a secret combo. It plays once. Look sharp!', 'COMBO! The machine is shaking. Good shaking.'),
        S('survive', { seconds: 45 }, 'Survive multiball', 'Stay alive. DANCE by the big drum and time flies faster', 'MULTIBALL! Tilt Balls everywhere! Do not tilt, just live!', 'JACKPOT! Open your pockets, it is raining sprinkles!')
      ],
      outro: ['Scoop them up. Some are sprinkles. Some are tiny screws.', 'Insert goblin to continue. Just kidding. Bye! DING!']
    },

    mammoth: {
      ingredient: 'A Woolly Mammoth Sneeze',
      giver: G('Frosty Bertha', '#bfe8ff', 'hood'),
      intro: ['Meet Muffin. She has been in that ice since before Tuesdays.', 'Thaw her gently and catch the first sneeze.', 'Nib: I hugged the ice and got stuck. Peel me off when convenient.'],
      steps: [
        S('deliver', { count: 3, thing: 'carrot' }, 'Feed the woodcutter', 'Carry Old Chompy what he asks for. Any emote drops it', 'Old Chompy has all the firewood. He trades it for snacks.', 'Good trade. Muffin’s trunk twitched!'),
        S('herd', { count: 4, thing: 'hot penguins' }, 'Herd hot penguins', 'Chase them into the pen, or WAVE so they follow you', 'These penguins run very warm. Pen them by the ice!', 'Steam! The ice is weeping. So am I, a little.'),
        S('light', { count: 3, thing: 'brazier' }, 'Wake her gently', 'Stand by each to light it. Bump the Snuffer to shoo him off', 'Last fires. Gently. Do not let the Frost Calves stomp them.', 'She stirred... her nose is wrinkling... JAR! GET THE JAR!')
      ],
      outro: ['One sneeze, extra woolly. Muffin says bless you.', 'She wants to come with you. Absolutely not, Muffin.']
    },

    stairs: {
      ingredient: 'The Memory of a Great Soup',
      giver: G('Yesterday Yorick', '#e8a0ff', 'jester'),
      intro: ['Oh, it is you again! Or first. I lose track on the stairs.', 'Gran’s old soup is remembered here. Help me remember it.', 'Nib: I have been here before. I tripped there. And there.'],
      steps: [
        S('collect', { count: 5, thing: 'memory shards' }, 'Catch the memories', 'They run! Corner one with two goblins, or WAVE to tire it', 'A Lost Door let my memories out. They are running. After!', 'There I am! Young, handsome, holding a spoon.'),
        S('path', {}, 'Remember the way', 'Remember the flashing way. The EYE stone shows it again', 'Some steps forgot they are steps. Watch closely first.', 'You remembered! Or guessed. Both are fine up here.'),
        S('survive', { seconds: 40 }, 'Hold that thought', 'Stay alive. DANCE by the big drum and time flies faster', 'The Forgetting is coming! Keep thinking SOUP!', 'I remember it! Onions! It was mostly ONIONS!')
      ],
      outro: ['Here, bottled memory. Smells like being small and fed.', 'Goodbye. And hello, in case you are just arriving.']
    },

    seed: {
      ingredient: 'The First Leaf of Everything',
      giver: G('Little Sprout', '#9ad85a', 'flower'),
      intro: ['Hiya! I am the gardener. I am four hundred and a bit.', 'Help my sapling grow and it will give you its first leaf.', 'Nib: If I stand very still in the soil, will I get taller?'],
      steps: [
        S('deliver', { count: 3, thing: 'juice' }, 'Feed the compost king', 'Carry Old Chompy what he asks for. Any emote drops it', 'Old Chompy makes the compost. Feed him, grow my tree!', 'Glug glug. My sapling grew a whole knee!'),
        S('herd', { count: 4, thing: 'greedy snails' }, 'Pen the snails', 'Chase them into the pen, or WAVE so they follow you', 'Now the snails smell wet roots. Pen them! Gently!', 'Fastest snail round-up ever. It only felt slow.'),
        S('champion', { name: 'The Blight' }, 'Boot out the Blight', 'Fight it together. When it drops its lunch, steal it!', 'The biggest Blightworm wants my baby! Nothing touches him!', 'Look! A leaf! The very first leaf! I am sobbing sap.')
      ],
      outro: ['Gentle with it. Everything green is its grandchild.', 'Plant something on your way home. Not Nib.']
    },

    volcano: {
      ingredient: 'The Hottest Pepper in the World',
      giver: G('Ash Gertie', '#ff6a3a', 'bandana'),
      intro: ['I grew the hottest pepper ever. Then a KING sat on my farm.', 'Kick him off the mountain and it goes in your Gran’s pot.', 'Nib: I licked the pepper. I can see sounds now. Help.'],
      steps: [
        S('deliver', { count: 3, thing: 'pepper' }, 'Feed the pepper guard', 'Carry Old Chompy what he asks for. Any emote drops it', 'Old Chompy guards my pepper patch. Pay him in snacks.', 'He let us by. He is breathing fire, but politely.'),
        S('push', { thing: 'lava plugs' }, 'Plug the vents', 'Shove each plug into the vent with its symbol', 'Cork those vents or we all become crispy goblin.', 'Corked! The mountain is holding it in. Hurry.'),
        S('champion', { name: 'The Ember King' }, 'Dethrone the king', 'Fight it together. When it drops its lunch, steal it!', 'The fattest Ember Toad is on MY pepper throne. Get him off!', 'He is off! He is sulking! The pepper is YOURS!')
      ],
      outro: ['Do not touch it, sniff it, or make eye contact with it.', 'Tell Gran one pepper. ONE. Last time we lost a roof.']
    }
  }
};
