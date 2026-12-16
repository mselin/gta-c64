# Sleazeburg 64: game design

The rules and the look of the game, in one place, for everyone who builds a version of it:

- the browser game (this folder);
- the desktop app (`desktop/`), which runs the same code;
- the Commodore 64 version in [mselin/Sleazeburg64](https://github.com/mselin/Sleazeburg64), written in
  assembly, which follows this document.

The numbers here come from the code, and each section names the file to look in. When the game changes, this
document changes in the same pull request.

**Units.**
- Distances are in city pixels. The city is 98 × 98 tiles of 16 pixels, 1568 pixels square. The city is drawn
  2 screen pixels to a city pixel by default (see [The scale](#the-scale)); people keep their size on screen.
- Speeds are in city pixels a second. On a PAL C64 at 50 frames a second, divide by 50 for pixels a frame, so
  150 px/s is 3 px a frame.
- The screen is 320 × 200: a 320 × 176 view of the city and a 24-pixel status panel.

**C64 notes** in this document point out where the hardware forces a choice. They do not make it: that is for
the C64 version's own documents.

## The scale

`ZOOM`, `PERSON` and `setZoom` in `js/config.js`; `js/scale.js`.

People are drawn at the size that reads well on screen, about 12 screen pixels across. Cars and the city are
drawn larger, so that a person is nearer their real size beside a car.

- **The zoom** (`ZOOM`): the map, the cars, bullets, sparks and skid marks are drawn ZOOM screen pixels to a city
  pixel, in blocks of ZOOM × ZOOM, and so are pickups and the job markers (J, P, X), letters and all, so they stay
  as big beside the streets as they were before the zoom. People, the other text and the status panel keep their
  size on screen.
- **A person is PERSON = 1 / ZOOM of their old size in the city.** Everything about a person's body is in city
  pixels times PERSON, so on screen it looks and plays the same at any zoom:
  - how big a target they are (the hit distances below);
  - how far a fist or a knife reaches;
  - their footprint against walls, and how close the police get to arrest them;
  - their pace: walking, swimming, fleeing, and passers-by and police on foot;
  - how near they must come to a pickup (from its edge, which is in city pixels), and how near a finger on a
    touch screen counts as on them.

  A car's numbers stay in city pixels (its size, speed, grip, getting in and out), and so do places (jobs,
  crossings). A scooter's or a skateboard's speed is its own.
- **The view** is 320 / ZOOM × 176 / ZOOM city pixels. The camera looks ahead of a moving car by 0.3 × its
  speed, but no further than keeps the car 24 pixels inside the view across and 16 up and down. The police notice
  the player from 150, 120 and 130 screen pixels, as before: those distances are divided by ZOOM in the city.
- **The choices:**

  | Zoom | A person beside a sedan | The view | Notes |
  |---|---|---|---|
  | 1 | wider than it (12 screen pixels against 11) | 320 × 176 | the old look |
  | **2** (the default) | a little over half its width | 160 × 88 | about half a second of road ahead flat out |
  | 3 | about a third, true to life (0.6 m against 1.8 m) | 107 × 59 | a short view for driving |

  The player changes it with **Z**, or the SCALE button on the info page. It is remembered.
- **Changing it in play** keeps everyone where they are. People already about keep their pace on screen, a
  scooter or a skateboard its speed, and the view centres on the player.

> **C64 note.** The C64 version has one scale, its own choice. At 2, a car is an X- and Y-expanded sprite (a 24 ×
> 21 sprite drawn 48 × 42, enough for a 40 × 22 car) and a tile is 4 × 4 characters. But the view scrolls a
> character a frame at most, so top speeds in city pixels would halve unless the scrolling goes faster. At 1, it
> stays as it is, with people as big as cars.

## Palette

The sixteen C64 colours, by their usual numbers (`PAL` in `js/config.js`). Everything is drawn in these,
without in-between shades.

| # | Colour | # | Colour | # | Colour | # | Colour |
|---|---|---|---|---|---|---|---|
| 0 | black `#000000` | 4 | purple `#6f3d86` | 8 | orange `#6f4f25` | 12 | grey `#6c6c6c` |
| 1 | white `#ffffff` | 5 | green `#588d43` | 9 | brown `#433900` | 13 | light green `#9ad284` |
| 2 | red `#68372b` | 6 | blue `#352879` | 10 | light red `#9a6759` | 14 | light blue `#6c5eb5` |
| 3 | cyan `#70a4b2` | 7 | yellow `#b8c76f` | 11 | dark grey `#444444` | 15 | light grey `#959595` |

## People on foot

`js/figures.js` draws people, and `js/sprites.js` only paints the frames it makes.

People are seen from above, about the size of a swimmer's splash, so that they read at a glance.

- **Pixels:**
  - Hard pixels, each one of the 16 colours, with no smoothing at any angle.
  - People are drawn in chunky 2 × 2 blocks (`CELL`). They read as pixel art next to the cars, which use
    single pixels.
- **Size:**
  - 12 screen pixels across, hands included: 8 of shoulders and a hand each side. Add the outline to that. In
    the city that is 12 × PERSON pixels: 6 at the default scale.
  - Each frame is 24 × 24 screen pixels, with room for an arm held out and two outlines at any angle.
  - 16 directions.
- **How a figure is made:**
  - A few plain shapes, facing right: square shoulders with the corners cut, a round head over them that pokes
    out in front, two hands at the sides, and two feet in the trousers' colour.
  - For each frame, the shapes are turned and sampled once in the middle of each 2 × 2 block, so every block
    is one colour.
  - The head shows which way someone faces: hair at the back, the face (skin) in front, or a police cap with
    its black peak in front.
- **Walking: five poses** (`STRIDES`), from a full stride one way to a full stride the other:
  - Hands and feet swing opposite ways. When the left foot is out in front, the right hand is forward and the
    left hand and the right foot are back.
  - At a full stride a foot shows about 3.4 pixels in front of or behind the middle, and a hand swings about
    2.2 pixels forward or back.
  - The walk cycles 3, 4, 5, 4, 3, 2, 1, 2 (pose 3 is standing), four frames to a step, so one cycle is two
    steps.
  - Steps go with the speed: a passer-by takes 0.15 steps for each pixel walked; the player takes 9 steps a
    second at a walking speed of 58.
  - Standing still is pose 3: hands at the sides and both feet under the body.
- **Arm out:**
  - When the player fires, the right arm goes straight out in front, the hand about 7 pixels ahead of the
    middle, with a short dark grey (11) gun beyond it. The other hand stays at the side.
  - When the player punches, the same arm goes out with a bigger fist and no gun.
  - When the player stabs, the same arm goes out with a short white (1) blade where the gun would be.
  - A police officer firing does the same as the player firing.
  - The arm stays out for 0.2 seconds (`ARM_OUT_T`), then the walk carries on.
- **Knocked down:** flat on their back, head to the front: legs out straight behind in the trousers' colour,
  arms flung wide, face up with the hair (or a police officer's cap) at the crown. A cultist's robe covers the
  legs; a scooter rider's scooter, or a skater's board, lies on its side beside them. Two small yellow (7) stars go round just above
  the head until they get up.
- **Not walking:**
  - A scooter rider stands on the deck, hands on the handlebar.
  - A skater stands side on across a skateboard, as skaters stand, the board along the way they go: a foot towards
    each end, the shoulders along the board and narrower than it so the board shows all round, the arms out
    towards its ends for balance, and the face to the right. The board is cyan (3), its ends rounded, with a black
    (0) wheel at each corner.
  - A cultist stands in a wide robe, hands held together in front, the hood hanging down the back.
  - Neither swings arms or feet.
- **Outline:**
  - Everyone has a one-pixel black outline, drawn after turning, so it is unbroken at every angle.
  - The player alone has a second, white outline outside the black one.
- **Shading:** the back of the shoulders is a darker colour of the shirt (`SHADE`).

| Who | Shirt | Trousers | Head | Extra |
|---|---|---|---|---|
| The player | yellow (7) | black (0) | black hair (0) | white outer outline |
| Police officer | light blue (14) | blue (6) | white cap (1) with a black peak | yellow (7) badge on the cap |
| Passer-by | one of purple 4, orange 8, cyan 3, red 2, light red 10, brown 9, green 5, white 1 | one of dark grey 11, brown 9, black 0, grey 12 | hair black 0, brown 9, orange 8 or yellow 7, never the shirt's colour | |
| Scooter rider (modern) | light green (13) | | | stands on a deck behind a handlebar |
| Skater (classic) | light grey hoodie (15) | | | stands side on across a cyan (3) skateboard |
| Cultist | purple robe (4) | | light blue hood (14) | long robe, hood up |

**No one else may look like the player or the police.** Passers-by never wear yellow, either police blue,
police trousers or a white cap, and no one else is ever drawn with a white outline.

**In the water:** a swimmer is a head, one arm and ripples, about 11 pixels across, in the person's own skin
and hair colours. The player's head keeps its outlines. The canal and the fountain pools are both water, and
nobody shoots while swimming in either: not the player, who cannot punch or stab there either, and not the
police.

**Hit distances** (`HIT` in `js/config.js`) match the drawn body, so what you see is what you hit. Each
distance is measured from the person's middle, in city pixels. The person's part goes by PERSON (see
[The scale](#the-scale)).

| What | Distance | At the default scale |
|---|---|---|
| A bullet hits a person | 5 × PERSON + 1 | 3.5 |
| A car going 30 px/s or more runs someone over: their shoulder this near its body, its length and width turned with it, end to end and corners included (`HIT.body`) | 5 × PERSON | 2.5 |
| A car going faster than 45 px/s hurts the player: the same | 5 × PERSON | 2.5 |
| Traffic brakes for someone this far either side of its line… | 5.5 + 3.5 × PERSON | 7.25 |
| …and up to this far ahead of its middle | 26 | 26 |

**Against walls**, a person's footprint stays small: four points 3 × PERSON pixels either side of their middle
(`footClear` in `js/world.js`). Doorways and pavements stay easy to walk, and shoulders may overlap a wall by a
pixel or two. The police arrest from 7 × PERSON.

**Cars are solid for anyone on foot**, stopped or moving (`carBodyAt` in `js/state.js`). A car's body is its length
and width, turned with it, and a person may come no nearer than their footprint. A car on the bottom of the canal
is out of the way. (A moving car still runs people over, as under Hit distances.)
- **A slow car never rolls through anyone.** Below 30 px/s a car does not run people over, but someone its body
  comes onto (their footprint inside it) is pushed out to the side of it they were nearer, just clear of it. With
  a wall or another car there, the other side; with neither free, they are knocked down. Big Honk is only
  ruffled.
- **The bug it fixes** (mselin/gta-c64#109): running over used to be two circles, round the car's middle and its
  nose. A sedan's back corners and a limousine's ends were outside them, so a car could pass over people there.
  A slow car could roll onto people, who then walked out through it.

- **A passer-by, a scooter rider or a skater** with a car in the way stops just short of it and waits 0.4 seconds
  (`ROUND_CAR`). Then they step sideways, away from the car's middle, so round its nearer end, until their way is
  clear. Then they carry on the way they were going. With no way round, or after 3 seconds, they turn another way.
- **The police on foot, and anyone fleeing**, go round the same way: blocked by a car, they step to the side away
  from its middle and keep to it until the way to where they are going is clear.
- **The player on foot** is stopped at a car's side and slides along it, and can get in from there.
- **Someone a car has stopped on top of** can walk out from under it, but never into another car or through a
  wall. Someone caught in a wall likewise walks out of the wall, but not into a car.

> **C64 note.** A figure at this size is larger than a character cell: 2 × 2 characters at least, or a
> sprite. In 2 × 2 blocks a standing figure is 6 blocks across, and with the arm out it reaches 5 blocks
> ahead of its middle. A multicolour sprite (12 double-wide pixels by 21 lines) is about 12 × 10 such blocks,
> each block one double-wide pixel two lines tall, which holds a figure at most angles. It has three colours
> plus transparent, so the player's yellow, black and white, or a police officer's light blue, blue and white
> cap, are what to keep. A figure has nine poses for each direction the C64 version keeps: five walking, the arm
> out with a gun, a fist or a knife, and lying knocked down. The C64 player on foot (mselin/Sleazeburg64#34)
> draws the five walking poses in eight directions with this figure, from the same shapes, in its
> `tools/assets.mjs`.

## Fighting on foot

`js/player.js` (fire), `js/peds.js` (`knockDown`), `MELEE`, `KO`, `KNIFE` and `AMMO_MAX` in `js/config.js`.

Fire on foot uses the gun while there is ammo. Out of ammo, the player fights hand to hand: with the knife if
they have one, otherwise with their fists. Nobody fires in the water.

| | Gun | Knife | Fists |
|---|---|---|---|
| When | ammo left | no ammo, knife | no ammo, no knife |
| Reach (screen pixels; × PERSON in the city) | a bullet | the first person within 7 of the point 10 ahead | the first person within 7 of the point 7 ahead |
| Wait before the next | 0.22 s | 0.28 s | 0.35 s |
| What it does | kills | kills, even someone already down | knocks down; passes over anyone already down |
| Heat | 1.5 a shot, then 6 a kill (28 a police officer) | 6 a kill (28 a police officer) | 3 (14 a police officer): half a kill |

**Knocked down:**
- They lie flat for 4 seconds (`KO.t`), and can still be run over, shot or stabbed.
- People within 60 of them run for 2 seconds.
- Then they get up. A passer-by runs from where the player is; a police officer carries on chasing; a cultist
  goes back to the meeting.
- A police officer who is down cannot arrest, shoot or notice the player, so the heat keeps cooling with them
  lying there.

**The knife:**
- A pickup marked **K** (black on light grey). 6% of the pickups around the city are knives, and someone the
  player kills drops one 8% of the time, unless the player already has one.
- Picking it up says so. A spare one is pawned for $10.
- The player keeps it until the police take it, with the ammo: see **Wasted or busted** under Heat and the
  police.

**Ammo** stops at 99. An ammo pickup gives up to 12, as many as fit.

**The HUD** shows what fire does, at the right of its top line, in place of the old `A012`:
- `AMMO12` in yellow (7) while there is ammo, always two digits;
- `KNIFE` in light grey (15), or `FIST` in light red (10), once it runs out.

The car's health bar is 28 pixels wide, so `AMMO99` fits beside it.

## Pickups

`placePickup` in `js/spawner.js`, `updPickups` in `js/items.js`, drawn by `drawWorld` in `js/render.js`.

- **On the map:** 34 at once, each in the middle of a pavement, grass or plaza tile picked at random.
  - **Never where the player appears:** none within 32 pixels of the hospital or the police station
    (`SPAWN_CLEAR`). Those two points sit between two tile middles, 8 pixels from each, so a pickup there used to
    be picked up the moment the player started or came back (in about 1 game in 27).
  - **Drawn** at the city's scale: a square 8 city pixels across in its colour with a black edge 1 city pixel
    wide, and its letter filling it (a letter of the font, ZOOM screen pixels to its pixel). It bobs up and down a
    city pixel. Cash or a knife that someone drops lasts 20 seconds, and blinks in its last 4.
  - **Picked up** when the player comes within 4 + 7 × PERSON of its middle: its half width, 4 city pixels, plus
    7 screen pixels of the player. The car they drive picks it up within 11 city pixels.
  - **The bug it fixes** (mselin/gta-c64#40): after mselin/gta-c64#37, pickups and markers were drawn their old
    size on screen, which at the zoom made them half as big beside the streets, and the markers lost their letter.
  - **Back** 40 to 70 seconds later, somewhere else.

| Kind | Share | Letter (colours) | Does |
|---|---|---|---|
| Ammo | 34 % | `A` (yellow on orange) | up to 12 more, to at most 99 |
| Cash | 28 % | `$` (light green on green) | $50 to $300, in steps of $50 |
| Donut | 18 % | `O` (white on light red) | one level of heat less, or nothing with no heat |
| Bandage | 14 % | `+` (red on white) | 40 health back, to at most 100, and costs $20 |
| Knife | 6 % | `K` (black on light grey) | see [Fighting on foot](#fighting-on-foot) |

- **Dropped by people the player kills** (except scooter riders and skaters, which pay $0): cash 40 % of the time
  ($10 to $90 in steps of $10), or a knife 8 % if the player has none. A dropped pickup lasts 20 seconds and
  flashes in its last 4.

## Big Honk

Sleazeburg's crime boss is a goose. He has the run of The Moat, and nothing can hurt him. The numbers are in
`HONK` in `js/config.js`, his look is `gooseAt` in `js/figures.js`, and what he does is in `js/peds.js`.

- **Look:** a white (1) goose seen from above, in the same 2 × 2 blocks as people. From his tail to his beak:
  - a light grey (15) tail;
  - his body, with the wings folded along its back half in light grey;
  - a gold chain, yellow (7), round the bottom of his neck;
  - black (0) sunglasses across his head, wider than it;
  - the white front of his head, and an orange (8) beak.

  He has a black outline, as everyone but the player does. He is about 12 pixels across, his feet
  included, and 18 long.
- **Poses:**
  - Walking, his orange feet paddle out at his sides, on the same five-pose walk as people.
  - Afloat, his feet do not show. He is drawn as himself in the water, not as a swimmer.
  - Flapping, his wings go out to the sides and then back, 12 beats a second (`FLAP_RATE`), and his beak
    opens wide.
- **Where:** The Moat, the canal down the middle of the city and its two banks, x from 800 to 960, the whole
  length of the city.
  - A new game finds him on the west bank at (808, 840).
  - He wanders like a passer-by, preferring the banks, the water and grass. Each time he picks a way, he
    is ready to cross a road three times in ten (`HONK.jay`), so he gets over the bridges and up and down the
    canal.
  - He walks at 18 px/s and swims just as fast: he is a goose.
  - The spawner never clears him away, however far off the player is, and gunfire does not scare him.
- **Nothing hurts him:** shot, stabbed, punched, run over or caught in a blast, he does not die and is not
  knocked down. Instead:
  - he flaps for 1.2 seconds (`HONK.flapT`), honks (two nasal blasts, `sfx.honk`) and says `HONK!` in yellow;
  - he runs off away from what hit him at 44 px/s;
  - nothing ruffles him again until he stops flapping;
  - a bullet that hits him is spent, and hitting him is no crime (firing the shot still is).

  Traffic brakes for him as it does for anyone.

> **C64 note.** He fits a sprite, at most 22 × 22 pixels with his wings out. A multicolour sprite has three
> colours and transparent. His white and black are two of them, which leaves one for the beak and feet (orange)
> or the chain (yellow): one of those goes, or a second sprite lies over the first. The C64 version keeps the
> chain and draws his beak yellow too, with his grey tail and wings white and no feet. It has a frame for each
> way he faces and one with his wings out, and sways him a pixel from side to side as he walks instead of
> paddling his feet. Its traffic does not stop for him yet, and he has no honk until it has sound.

## Cars

The rules are in `js/cars.js`, the kinds in `KIND` and their grip in `GRIP` in `js/config.js`, and the rest of
the handling in `HANDLING` there.

| Kind | Length × width | Top speed | Acceleration | Strength (hp) | Mass | Grip |
|---|---|---|---|---|---|---|
| Sedan | 20 × 11 | 150 | 120 | 100 | 1 | 450 |
| Sports car | 20 × 10 | 215 | 180 | 80 | 0.85 | 490 |
| Van | 22 × 12 | 120 | 85 | 150 | 1.6 | 370 |
| Taxi (yellow) | 20 × 11 | 150 | 120 | 100 | 1 | 450 |
| Police (white) | 20 × 11 | 188 | 165 | 140 | 1.1 | 510 |
| Limousine (white) | 28 × 11 | 140 | 100 | 170 | 1.5 | 350 |

**Traffic** (`spawnRoad` in `js/spawner.js`): every 0.35 seconds, while fewer than 13 traffic cars are about, a
new one appears on a road 220 to 330 pixels from the player, out of sight. Its kind:

| Sedan | Van | Taxi | Sports car | Police car on patrol |
|---|---|---|---|---|
| 50 % | 15 % | 15 % | 13 % | 7 % |

A limousine never comes in traffic. The police cars that chase the player are not part of this mix: they come
in their own turn (see Heat and the police).

**Taking a car from its driver** (`enterCar` in `js/player.js`): the driver is thrown out at the door (the
nearest clear spot beside it, as when the player gets out) and lands on the ground, facing away from the car. They
lie there as anyone knocked down does (see Fighting on foot): 4 seconds (`KO.t`), with "OOF" over them and
people within 60 running for 2 seconds, and then get up. A passer-by then runs from the player. The driver of a
police car is a police officer, who gets up and carries on as the police do. The crime is the taking of the car
(see Heat and the police), not a knock-down as well.

### Handling

Speeds are split into forward (along the car) and sideways. Each frame, in this order:

- **Steering.**
  - Below 55 px/s the car turns at 3 × speed / 55 radians a second, so it goes round its tightest circle, about
    18 pixels from its middle, whatever the speed. From 55 it turns at 3 radians a second. Going backwards,
    steering is reversed.
  - **Never sharper than the tyres hold.** Turning at w radians a second at speed v asks the tyres for v × w
    sideways. Without the handbrake the turn is kept to grip / v, so a fast car takes a wider line. This touches
    only the fastest:
    - the sports car above 163;
    - the police car above 170;
    - the limousine above 117;
    - the sedan only at its very top speed.

    At its top speed of 215 the sports car turns at 2.3 radians a second, on a line of radius 94, and holds its
    speed round the bend. (Before, it turned at 3 regardless, slid, and dropped to about 177.)
  - **The handbrake** lets the back go: the car turns 1.3 times as fast, with no grip limit, and slides.
  - **Settling on a straight line.** A car someone is driving (the player's, or a police car), going faster than
    5 either way, not spinning, not on the handbrake and with the wheel straight, that points within 0.2 radians
    (about 11°) of one of the eight ways, the axes and the diagonals, eases onto it and then keeps exactly to it
    (`snap`). Otherwise a car let go of a little off a street's line would drift across the street. Turning is as
    smooth as before, and a car pointing further off any of the eight keeps the way it points.
  - **The settle is gentle, so the lock does not show** (`settle`, `settleMin`, `settleMax`). The car turns 3 times
    how far off it still is each second, between 0.08 and 0.5 radians a second, and never faster than its steering
    would. That is a sixth of the steering's rate or less. It reads as the car straightening up, not a snap: let go
    10° off, its picture turns one step at once and the last about 0.4 seconds later. (Before, it turned at half the
    steering's rate and jumped a whole 11° picture step within 0.05 seconds.)
  - **The car's picture** is drawn in 64 directions (`CAR_DIRS`), a step of under 6°, so turning and settling move
    in small steps. (It was 32, steps of 11°.)
    Facing east, south, west or north, a car is its own shape turned exactly, both sides alike, whatever its size.
    (A car an odd number of pixels wide once had half of one side a pixel further out than the rest.)
- **Throttle:** forward speed rises by the acceleration. Top speed is 0.7 of the table's below 40 hp; backwards,
  0.4 of top speed.
- **Braking** (pulling back while going forward faster than 5) takes off 2.2 × the acceleration; once stopped,
  it reverses at 0.6 × the acceleration.
- **Drag:** 0.5 × the speed a second, always, and 45 px/s² more with no throttle. A sedan coasts from 150 to a stop
  in 122 pixels.
- **Handbrake:** takes off 1.2 × the acceleration a second.
- **Grip:** the sideways speed falls by the grip (the table's, in px/s²) and by 1.2 × itself a second. Grip is
  multiplied by:
  - 0.28 on the handbrake;
  - 0.6 braking;
  - 0.85 below 40 hp;
  - 1 − 0.5 w wading (see Water);
  - 0.55 on grass.
- **Grass** is hard going as well as slippery: 0.8 × the forward speed a second more drag. A sedan tops out at
  about 91 on grass, and coasts from 150 to a stop in 69 pixels.
- **Skid marks** when sliding faster than 26, braking above 75, on the handbrake above 30, spinning the wheels (a
  car faster off the line than 150 px/s², below 45), or spinning round faster than 2 radians a second.

The same driving comes out the same at 30, 60 or 144 frames a second, to within 3 pixels.

### Walls

Cars never go into or through buildings, trees or the edge of the map, and no speed or angle gets round that:

- **What counts as a wall:** a car takes up three points along its length (its middle, and `length/2 − 4`
  ahead and behind), each a box 4 pixels either side. A car is in a wall when any box touches a solid tile.
  Outside the map counts as solid.
- **Turning:** a turn that would swing the car into a wall does not happen.
- **Moving:** the car moves one axis at a time. If the move on an axis would hit a wall, the car stays put on
  that axis, its speed that way reverses to 30 % (a small bounce back), and it takes damage. Moving the other
  axis still works, so a car hitting a wall at an angle slides along it.
- **Damage:** hitting a wall at more than 35 px/s does `(speed − 35) × 0.14` damage, where the speed is the
  part going into the wall. Below that it is a bump and does nothing. So a sedan at full speed head-on loses
  about 16 of its 100.
- **Corners:** a car that only clips the corner of a wall slips up to 3 pixels sideways past it instead of being
  held there. This keeps a car whose nose has caught a corner able to back away.
- **Already in a wall:** a car found overlapping a wall moves to the nearest clear spot, looking up to 24 pixels
  away in 16 directions. It is never let through. If there is no room it stops.

Traffic follows its lanes on rails and is not held by these rules. It may poke a pixel past the map edge while
turning there. The moment it leaves its lane (it is hit, or the player takes it), the rules apply, starting with
the "already in a wall" step.

### Water

`wetness`, `flood` and `sinkStep` in `js/cars.js`; `sinkStage` in `js/entities.js`; the pictures in `submerge`
in `js/sprites.js`.

The canal and the fountain pools are water. Water is not a wall: a car drives into it, and pays for it.

A fountain is a round pool on its 2 × 2 plaza tiles, centred where the four meet (`FOUNTAIN` in `js/world.js`):
water out to 13 pixels from its middle, just inside its black rim, which reaches to 15. The corners of the square
outside the rim are plaza, to walk, drive and shoot across. Passers-by and bullets stop at the rim.

- **How wet:** three points along the car, its middle and `length/2 − 3` ahead of and behind it, are each over
  water or not, so a car is 0, ⅓, ⅔ or wholly in the water. Call that w.
- **Wading:**
  - acceleration × (1 − 0.6 w);
  - the car loses 4 w times its forward speed a second, on top of the usual drag;
  - top speed × (1 − 0.7 w), and backwards 0.4 of that, as always;
  - grip × (1 − 0.5 w), so it slides more;
  - braking is as on land;
  - spray flies up from it while it goes faster than 20.

  Wholly in the water a sedan could do at most 45, and it gets nowhere near that.
- **Flooding:** a car wholly in the water after it moves floods, once and for good.
  - The engine dies: no more throttle or steering. It drifts to a stop, its speed falling by 4 times itself a
    second.
  - A fire goes out, and a wreck floods like any other car.
  - It splashes.
  - Traffic, a parked car or a police car is no one's any more. **Its driver**, if it had one, gets out into the
    water where it went down and swims for the nearest land like anyone in the water: a police officer from a
    police car, a civilian from any other (mselin/gta-c64#128). An empty car leaves nobody.
  - It runs nobody over, however fast it still drifts, and pushes nobody aside: it is dead in the water. (Before
    mselin/gta-c64#137 a car that went in at speed ran over the driver it had just left in the water.)
  - **The player** in it is left in the water where it went down, swimming, with the message
    `THE CAR IS GONE. SWIM FOR IT. THE WARRANTY DOES NOT COVER THIS.` If it was a job's car, the job fails.
  - Nobody can get into it again.
- **Sinking:** it goes down over 4 seconds, with bubbles rising, drawn in three stages:
  1. for the first 30 %, awash to the sills: the waterline laps round its edge in light blue (14);
  2. to 75 %, water over the bodywork: every other pixel is blue (6), light colours show through in light
     blue, and its rim is gone;
  3. then on the bottom: a dark shape in black and blue, with only the glass catching the light and ripples
     across it. It stays there.

  Smoke stops once it is 30 % down.
- **On the bottom** it is out of the way: other cars pass over it, and bullets cannot reach it.

> **C64 note.** The sinking pictures are the car's picture redrawn three ways in every direction it keeps: for
> a car in 16 directions, 48 more sprite frames. Changing only the sprite's colour for each stage costs no
> frames, and nor does putting it behind the water's characters, though the water's own colour then hides it.

### Car against car

Two cars meet when their ends touch: each car is two circles of radius 5.5, 5 pixels ahead of and behind its
middle. Cars that overlap are pushed apart. Then, if they are closing:

- **Weight.** They part with 0.3 of the speed they closed at (`bounce`), and the heavier car is pushed the less:
  car A's speed changes by 1.3 × the closing speed × m_B / (m_A + m_B). Two cars of the same weight each take 0.65
  of it, as before cars had weights. Just after a van at 150 hits a still sports car, the sports car is doing
  about 96 and the van 62. The other way round, the van is doing about 64 and the sports car 21.
- **Traffic on its rails** is not moved by a soft touch, and the other car takes 0.65 of the closing speed alone,
  as off a wall. A hard knock (closing faster than 35) knocks traffic off its rails, and the rule above applies.
- **Damage**, when closing faster than 40: (closing − 40) × 0.22, the lighter car taking more, × 2 m_other /
  (m_A + m_B). Two of the same weight take the same.
- **Spin.** The push lands where they touch: half way between each pair of ends that meet, weighted by how far
  they overlap. A push off a car's middle turns it as well, by (r × Δv) / (3.5 × (L² + W²) / 12) radians a
  second, where r runs from its middle to where it was hit (`spinInertia` is the 3.5).
  - A sedan T-boned at 150 just behind its middle turns about 0.9 radians, its tail going the way it was pushed.
  - Hit square in the middle, it hardly turns.
  - The tyres stop a spin at grip / 80 radians a second each second (`spinGrip`): a sedan spinning at 4 stops
    in 0.7 seconds.
  - A spin that would swing the car into a wall stops. A flooded car does not spin.

> **C64 note.** Weight is a number for each kind, and the shares for each pair of kinds can be a 6 × 6 table, so
> a crash needs no division. Spin is one multiplication a crash and one subtraction a frame; with traffic on
> rails and few cars, the C64 version can leave it until there are crashes to spin. Steering held to the grip
> is a table of the most turn for each speed.

### Cursed driver assistance

`js/adas.js`; the numbers are `ADAS` in `js/config.js`.

**Only on the modern difficulty** (see "Difficulty" under Title screen and icon); on classic no car has any.

Some cars come with driver assistance, all of it cursed. It works only while the player drives: the city's own
drivers switched it off long ago. Nothing shows which a car has until it acts.

- **Which cars** (`fitAssists`): each car, as it is parked at the start or appears in traffic, has each of these by
  its share, each rolled on its own: lane assist 20 %, emergency braking 25 %, anti-theft 20 %. Sports cars twice
  as often. Never the job's limo or the car beside the hospital at the start. A police car never has lane assist
  or emergency braking, but every one has anti-theft, on the same timer as any other car.
- **Cursed lane assist.** After 6 to 14 seconds (at random) of driving faster than 50, it takes the wheel for 0.8
  seconds: hard one way, then every 0.2 seconds hard one way or the other, changing its mind 2 times in 3. The
  player's steering does nothing meanwhile; the throttle and brakes still work. Then it gives the wheel back and
  waits again. The status line says `CURSED LANE ASSIST TOOK OVER`, with a chime.
- **Emergency braking**, going forward faster than 30 or reversing faster than 10.
  - **How far it looks:** going forward, 2 car lengths, or as far as the car needs to stop if that is more. That
    is braking 1.5 times as hard as its own brakes, with 0.06 seconds to notice and 4 pixels to spare:
    v² / (2 × 3.3 × acceleration) + 0.06 v + 4. A sedan looks 40 pixels ahead up to about 147, a sports car at 215
    56. Reversing, it looks 1 car length behind its back bumper.
  - **What it looks for:** people in the car's way, within HIT.car + 1 of the line it drives along; ahead, counted
    from where it would run them over, and behind, from its back bumper. Also other cars' bodies, at the corners
    and the middle of the bumper it is going towards, and walls.
  - **What it sees:** people walking or riding, and cars moving faster than 10, every time. Things standing still
    (walls, parked cars and wrecks, someone knocked down or waiting at a car, a cultist in their ring) only 35 % of
    the time. That is decided once for each thing as the car comes up to it, and kept until nothing has been in
    the way for a second.
  - **Seen:** it brakes, whatever the throttle, to come to rest 3 pixels short of it (`stopGap`): no harder than
    it must, so the faster the car the harder it brakes, and at most 1.5 times as hard as the car's own brakes.
    It measures how far is left again each frame, to the car's body, a wall or where a person stands. If what it
    braked for moves off, it still stops where it was going to: a full stop either way. Steering still works.
    The status line says `EMERGENCY BRAKING ENGAGED`, with three quick beeps.
  - **Stopped:** holding the gas the way it was going does nothing. The player has to let go of it and press it
    again. Still holding it, the status line says `LIFT OFF THE GAS, THEN PRESS AGAIN`. The other way works at
    once: after a stop going forward, the car reverses straight away.
  - Below 30 going forward it does not look out, so the player can creep up to anything; and a car going slower
    than 30 runs nobody over.
- **Anti-theft.** After 10 to 25 seconds (at random) with the player at the wheel, it stops the car for good: no
  engine, and no engine sound, and the brakes on until it has stopped. The status line says
  `ANTI-THEFT ENGAGED: ENGINE IMMOBILISED`. Getting back in says `THE IMMOBILISER SAYS NO`, and it still will not
  go.
  - **The alarm** sounds for 20 seconds: a high note (1250 Hz) and a low one (850 Hz) in turn, each 0.25 seconds,
    in square waves, quieter the further away the player is and unheard from 300 pixels. With each high note its
    hazard lights flash: 3 × 3 city pixels in yellow (7), at its four corners. It stops if the car burns out or
    floods. Nobody comes to see.
  - **Its status line** (`ALARM_SAYS`): 7 seconds in, once the anti-theft message has had its time, if the player
    can hear the alarm, one of these, at random: `BWEEP BWEEP. NOBODY LOOKS UP.`,
    `THE CAR ALARM WAILS. NOBODY CARES.`, `CAR ALARM: SLEAZEBURG'S CITY ANTHEM`, `THE ALARM REPORTS YOU TO NO ONE`,
    `CAR ALARMS: IGNORED SINCE 1987` or `CAR ALARM: WHAT DID YOU EXPECT?`. A stolen police car's alarm always says
    `CAR ALARM: WHAT DID YOU EXPECT?` (`ALARM_COP`).

> **C64 note.** The alarm takes a SID voice for its 20 seconds. Emergency braking is one look along the car's way
> each frame: how far, from a table for each kind and speed (never under 2 car lengths ahead), the few people and
> cars about, and a few steps of the wall test. Letting go of the gas and pressing it again is one bit.

## Heat and the police

Heat is in `js/heat.js`, and the police in `js/spawner.js` and `js/cars.js`.

**Heat** is a number of points, shown as a level from 0 to 5. The points cap at 230.

| Level | From | Announced |
|---|---|---|
| 1 | 8 | A STERN LETTER IS BEING DRAFTED |
| 2 | 25 | POLICE DISPATCHED. EVENTUALLY. |
| 3 | 60 | SHOOT FIRST, PAPERWORK NEVER |
| 4 | 110 | OVERTIME HAS BEEN APPROVED |
| 5 | 180 | THE HOMEOWNERS ASSOCIATION HAS BEEN NOTIFIED |

| Crime | Points |
|---|---|
| Killing a police officer | 28, and with another officer to see it the heat goes up to at least 3 (officer down, below) |
| Killing anyone else | 6 |
| Taking a police car from its driver | 16, and the heat goes up to at least 2 (mselin/gta-c64#126) |
| Taking any other car from its driver | 4 |
| Ramming a police car with an officer in it (not one that rammed the player) | 9 |
| Ramming another car with a driver | 2 |
| Ramming an empty car | 0.5 |
| Hitting a police car with a shot | 5 |
| Hitting another car with a shot | 1 |
| Firing a shot | 1.5 |
| Stealing the limousine on that job | 10 |
| Driving on the pavement or a plaza where the police see it | 4, at most every 3 seconds |

**The police notice the player** when they come this close (`NOTICE` in `js/config.js`), in city pixels: the
same screen distance at any scale, about the edge of the view (75, 60 and 65 at the default 2):

| Who | Distance |
|---|---|
| A police car already chasing | 150 / ZOOM |
| An officer on foot | 120 / ZOOM |
| A police car on patrol in ordinary traffic | 130 / ZOOM |

**The police and the pavement** (`SIDEWALK` in `js/config.js`):
- **The rule:** driving faster than 15 px/s on a pavement or plaza tile is a crime of 4 points, when a chasing car, a manned patrol car or an officer on foot who is not knocked down notices the player (the distances above).
- **How often:** at most once every 3 seconds, however long it goes on. Two times make heat 1, and from then on patrol cars join the chase.
- **What they say:** one of "OFFICER: THAT IS A SIDEWALK, NOT A SHORTCUT.", "POLICE: SIDEWALKS ARE FOR PEDESTRIANS AND PARKING TICKETS.", "THE COPS SAW THAT. THE PAVEMENT IS NOT A LANE." or "DRIVING ON THE SIDEWALK. IN FRONT OF THE POLICE. BOLD." If the heat goes up a level, its own announcement replaces the line.
- **Not counted:** on foot, out of their sight, or barely moving.
- **The cameras too:** on the modern difficulty a GAGGLE camera that sees it adds its own share, as with any crime. The cameras also report fast driving on the pavement by themselves, police or not.

**Cooling down:** with heat above 0 and no chasing car or officer near, the heat drops one level every
9 seconds. Its points fall to that level's threshold.

**The police helicopter** (`js/heli.js`; the numbers are `HELI` in `js/config.js`), at heat 5:
- **It comes** from 220 pixels away, from any side, out of sight. Once it comes into view the game says "POLICE
  HELICOPTER OVERHEAD. SMILE, YOU ARE ON THE EVENING NEWS."
- **It follows the player** wherever they go, on foot or at the wheel, straight over buildings and water. It
  matches the player's speed, closes the gap in about half a second on top of that, and turns to face where it
  is going. Its top speed is 260 px/s, faster than any car, and it accelerates at 320 px/s², quicker than any
  car does, so it cannot be shaken off. Over the player it drifts up to 5 pixels round them.
- **It never lands** and does nothing to the player: no shots and no arrest. It only lights them up.
- **The heat does not cool** while it is overhead, within 21 pixels (16 + 5) of the player. It is not the police
  near, though: it does not set the siren off, nor take the player's weapons if they are wasted.
- **It goes** once the heat is below 5, at the paint shop say: it flies straight on the way it is facing, lighting
  nobody up, and is gone once it is 300 pixels away and out of view. Wasted or busted, it is gone with the rest of
  the police when the player comes back. At any zoom it comes in from out of view, further off than 220 pixels where
  the view is not centred on the player, near the edge of the city.
- **How it looks** (`drawHeli` in `js/render.js`, its frames `HELI_BODY` and `HELI_ROTOR` in `js/sprites.js`):
  - **The searchlight:** a ring of 16 yellow (7) dots, 16 across, going round on the ground under it.
  - **The helicopter:** drawn 14 pixels above that, over everything in the city. It has a dark blue (6) cabin with a
    white (1) stripe and a light blue (14) windscreen, and a thin boom to a tail fin, 16 × 7.
  - **The rotor:** two light grey (15) blades crossing, 19 across, spinning.
- **Its sound:** a chop every 0.09 seconds, a short burst of low noise, while it is about.

**The paint shop, PAINT & PRAY** (`PAINT` in `js/world.js`, the P marker; the rule is in `updHeat`):
- **What it does:** driving within 16 pixels of it with heat, or in a car more than 5 below its full health, costs
  $200. The heat and its points go to 0, the car is repaired and any fire put out, and it gets a new colour unless
  its kind has its own (a police car stays a police car). "PAINT & PRAY: NEW COLOUR, SAME SINS. -$200". With less
  than $200: "PAINT & PRAY: NO CASH, NO ABSOLUTION." At most once every 4 seconds.
- **The arrow to it** (`drawWorld` in `js/render.js`): with heat above 0, at the wheel, while the shop is off
  screen, a cyan (3) arrow at the edge of the view points to it, placed as the job arrow is. Beside it, on the side
  towards the middle of the view, an S in cyan on a black square. The job arrow shows as well, if there is one. On
  foot, or with no heat, there is none.

**The siren:** with heat above 0 and the police near (a chasing car within `NOTICE.car`, or an officer on foot within `NOTICE.foot`
who is not knocked down):
- **Sound:** it wails every 0.7 seconds, two square-wave notes of 0.33 seconds, 620 Hz then 830 Hz.
- **Border:** the screen border flashes red (2) and blue (6), changing every half second.
- **Only while they are near:** both stop the moment the police are out of range. The wail starts afresh when
  they come back.
- **Only in play:** not on the busted or flatlined screen, while paused, or behind the return-to-title dialog or
  the info page (`sirenFlash` in `js/state.js`).
- **The bug it fixes:** before mselin/gta-c64#18, the border kept flashing with no police about for as long as
  there was any heat, including after the player came back from the title screen.

> **C64 note.** The border is the VIC-II border colour (`$D020`): one write a frame, the colour changing every
> 25 frames on PAL. Two colour changes a second stays well below the three flashes a second that can set off
> photosensitive seizures.

**The response:**
- **Chasing cars:** while heat is above 0, the police keep up to `min(5, heat)` cars chasing, adding one every
  2.2 seconds.
- **Patrol cars join in:** a patrol car within 130 joins the chase.
- **Ramming, from heat 3** (mselin/gta-c64#119): with the player at the wheel, a chasing car drives into the
  player's car rather than up to it (`RAM` in `js/config.js`, `copAI` in `js/cars.js`). Below heat 3 it follows
  and eases off close by, as before.
  - **Aim:** where the player's car will be when it gets there, at most 0.5 seconds ahead, full throttle at any
    angle, and no easing off close by.
  - **Again and again:** pressed against the player's car for 0.3 seconds without getting nearer, it drops back
    until 70 pixels off (for at most 1.5 seconds) and charges again. Behind a moving car it drops back by braking
    to 60 px/s slower than the player; behind one standing still, by reversing straight back.
  - **No crime:** a knock the police car drove into is no crime of the player's; one where the player was going
    at it harder still is (the crime table above).
  - **On foot:** the player on foot is not run down; officers get out as below once both cars are slow.
- **Lights and siren** (mselin/gta-c64#122, #130): a police car shows a light bar across its roof, turning with the
  car: light red (10) on one side and light blue (14) on the other, the two halves swapping 6 times a second
  (`LIGHTS` in `js/config.js`, `copLights` and `copLightsStep` in `js/cars.js`). Each police car has one switch
  for its lights and siren together.
  - **On:** the police switch it on in a chasing car while heat is above 0, and from heat 3 in every police car
    with an officer at the wheel, patrols too.
  - **Stays on:** with the officer out of the car too.
  - **Off:** when the car floods, for good; or when it cools down: the heat below 3 and the player more than the
    distance a chasing car notices them at (`NOTICE.car`) from it. With the heat at 0 it goes off wherever the
    player is. A wreck shows no lights.
  - **The siren** wails while the police are close (as below), or a police car with its switch on is within
    `NOTICE.car` of the player, or within 2 × `NOTICE.car` for a car answering a radio call (below). Only the
    police close set the border flashing.
  - **The player's own:** at the wheel of a police car, the horn button (Space, or the gun button on a touch
    screen) is the switch, in place of the horn, at any heat, and the police do not touch it while the player
    drives. On, the game says `SIREN ON. TRAFFIC LAWS ARE NOW MORE OF A SUGGESTION.`; off,
    `SIREN OFF. BACK TO BEING A REGULAR CRIMINAL.` (`SIREN_ON`, `SIREN_OFF` in `js/config.js`). Left on when the
    player gets out, it stays on and cools down as above. In any other car the button is still the horn.
- **Officers on foot:** when a chasing car and the player are both slower than 30 px/s within 36 pixels of
  each other, an officer gets out, up to four on foot at once. While heat is above 0 (`updPeds` in `js/peds.js`):
  - **Pace:** an officer walks at 47 × PERSON px/s (`PACE.cop` in `js/config.js`): 23.5 at the default scale,
    a little slower than the player on foot (58 × PERSON).
  - **Way:** straight at the player, the shortest line, and stops walking within 6 × PERSON of them.
  - **Arrest on foot:** an officer who is not knocked down arrests a player on foot the moment they are within
    7 × PERSON of each other, with no count. A player at the wheel is arrested only as below.
- **Backup** (mselin/gta-c64#138, `callBackup` in `js/peds.js`, `BACKUP` in `js/config.js`): an officer on foot
  who is not knocked down, with heat above 0 and the player within `NOTICE.foot`, radios for backup. Not while
  swimming: no hand free for the radio.
  - **Who comes:** the 2 police cars nearest the officer with an officer at the wheel that are not chasing already
    (not a wreck, not flooded, not the player's). They give up their patrol and chase the player.
  - **Heard coming** (mselin/gta-c64#140, `respond` on the car, `BACKUP.hear`): a car sent by a radio call, this
    or officer down, switches its lights and siren on at once and is heard from 2 × `NOTICE.car`, twice as far as
    other police cars, so the player hears it before they see it. It stops answering when its siren goes off, or
    when the player takes the car.
  - **The radio:** the message line says `RADIO: FOOT PURSUIT IN <DISTRICT>. REQUESTING BACKUP.`, the district
    where the officer is.
  - **How often:** after a call, no officer calls again for 15 seconds. With no car to send, nobody calls and the
    radio stays quiet.
- **Officers shoot** from heat 3, at the player within 95 pixels, every 1.1 to 1.7 seconds, but not while they
  are swimming, in the canal or a fountain pool.
- **Boxed in:** if the player's car is slower than 12 px/s with a chasing car within 24 pixels, the player is
  arrested after 2 seconds of it on end. "BOXED IN. LIKE YOUR CAREER PROSPECTS."
- **An officer at the window:** an officer on foot within 13 pixels of the player's car while it goes slower than
  22 px/s arrests them after 0.7 seconds of it on end, however many officers there are. "PLEASE STEP OUT OF THE
  STOLEN VEHICLE."
- **Each count is its own** (`BUST` in `js/heat.js`, `boxedT` and `windowT` on the car) and goes back to 0 the
  moment the player is free of it. (Before mselin/gta-c64#94, one count served both and never went back, so
  a close escape left the player a moment's touch from arrest for the rest of the game.)

**Wasted or busted** (`down` and `respawn` in `js/player.js`). The player comes back, with full health, no heat
and no police about:
- **Wasted:** at the hospital, billed $500 (`PENALTY.bill` in `js/config.js`): "ST. INVOICE HOSPITAL: AMBULANCE
  RIDE -$500 (OUT OF NETWORK)".
- **Busted:** at the police station, fined by the heat at the arrest (`PENALTY.fine`, `fine` in
  `js/player.js`, mselin/gta-c64#144): "CIVIL ASSET FORFEITURE: -$…. YOUR WEAPONS ARE NOW "EVIDENCE"".

  | Heat | 0 or 1 | 2 | 3 | 4 | 5 |
  |---|---|---|---|---|---|
  | Fine | $100 | $250 | $500 | $750 | $1000 |

  - **In dollars, not a share of the cash,** so the money can run out. Busted with less than the fine, the game
    is over: the jail ending, BUSTED AND BROKE. With exactly the fine, the player pays it all and plays on.
  - **Before,** the fine was a fifth of the cash at any heat: the same for a rampage as for a stolen bike, and
    since a fifth of something is never all of it, a bust ended the game only with no cash at all.
- **Wasted with less than the bill** (mselin/gta-c64#118), by the police or anyone else: the hospital hands the
  player to the police, and it goes as a bust. The banner still says FLATLINED, but the police take the weapons,
  and the player wakes at the police station, fined by the heat as above, with "CAN'T PAY ST. INVOICE? THE POLICE
  CAN." before the forfeiture line. With less than the fine, the game is over, as for any bust. (Before, the hospital took
  whatever there was, down to $0, and the game went on.)
- **The police take the weapons:** the knife and all the ammo, the moment the player goes down:
  - **Busted:** always, and wasted with less than the hospital's bill.
  - **Wasted with the police about:** a chasing car, a manned police car on patrol or an officer on foot who is not
    knocked down, within the distances they notice the player at (the table above). The player's own car does not
    count, nor an empty or wrecked police car. The hospital's line then ends ". THE POLICE KEPT YOUR WEAPONS AS
    "EVIDENCE"".
  - **Shot dead by an officer:** however far off the officer is.
  - **Wasted with no police about**, in a crash or a car blowing up: the player keeps the knife and the ammo.

**Officer down** (mselin/gta-c64#132). The player kills a police officer (shot, run over or knifed) where another
officer sees it (`officerDown` in `js/peds.js`, `OFFICER_DOWN` in `js/config.js`):
- **Seen:** by an officer on foot who is not knocked down, within `NOTICE.foot` of the one killed, or an officer at
  the wheel of a police car (not a wreck, not flooded) within `NOTICE.car`.
- **The banner:** `OFFICER DOWN` in red (2), under it `ALL UNITS RESPOND. THIS TIME IT IS PERSONAL.`, for 2.5
  seconds.
- **The radio:** the message line says `RADIO: OFFICER DOWN IN <DISTRICT>. ALL UNITS, ALL OF THEM.`, the district
  where it happened.
- **The heat:** the 28 points, and up to at least 3, in one rise (one announcement).
- **Every unit:** every police car with an officer at the wheel, anywhere in the city, gives up its patrol and
  chases the player.
- **Unseen:** the 28 points and no more. An officer killed by anyone but the player is no crime of theirs.

**A stolen police car.** The police know their own cruisers, and know the player is not one of them:
- **Taken from its officer** (mselin/gta-c64#126): the heat goes straight up to 2, with the one announcement, as
  well as being the crime worth 16 points (the table above). With heat 2 already, it adds the 16; a GAGGLE camera
  that sees it reports it as any crime. An empty police car taken is no crime, and the rule below covers it.
- **The rule:** driving a police car with heat below 2, the moment a chasing car, an officer on foot or a patrol
  car notices it (the distances above), the heat goes up to 2. The game says "THE COPS KNOW THAT CRUISER. THEY
  DO NOT KNOW YOU."
- **Higher heat** is left as it is.
- **Not a crime:** the heat goes straight to the level, so a GAGGLE camera that sees it neither adds to it nor
  reports it.
- **Patrols count:** patrol cars notice it as well, so it is spotted even with no heat at all.
- **Cars that cannot notice:** an empty or wrecked police car notices nothing.
- **Only while driving it:** getting out of the cruiser ends it.
- **The rule repeats:** if the heat cools to 1 while the player is still driving it near the police, it goes
  straight back to 2.
- **Paint makes no difference:** the paint shop can repaint a police car, but it is still a police car.

> **C64 note.** The C64 version keeps few cars at once (six, by the sprite multiplexer). That leaves few patrol
> cars, so the cruiser is noticed less often there unless chasing cars spawn sooner.

**GAGGLE cameras** (`js/cams.js`; the numbers are `CAM` in `js/config.js`): the city's surveillance network, on
poles at a scattering of crossings. Only on the modern difficulty; on classic there are none.

- **Where:** at each crossing where 3 × avenue + 2 × street (counting from 0) is a multiple of 5, 17 in all, on
  the pavement at the first corner, going round from the south-east, that is pavement or plaza: 22 pixels each
  way from the middle of the crossing.
- **What one sees:** anything within 90 pixels with no building or tree in the way (it sees over water). One that is going
  off or has been put out of action sees nothing.
- **A crime it sees** (the player where it is when they commit it): any crime counts half again. Its light flashes
  for a second, and the next police car comes at once rather than in its turn. At most every 6 seconds the status
  line says one of `CAM_SEEN`, at random:
  `GAGGLE CAM: SHARED WITH 3,000 AGENCIES`, `GAGGLE CAM SAW THAT. SO DID THE COPS.`,
  `GAGGLE CAM: SMILE. THIS IS EVIDENCE.`, `GAGGLE CAM: YOUR GOOD SIDE, REPORTED`,
  `GAGGLE CAM: CRIME LOGGED. AND SOLD.`, `GAGGLE CAM: TRENDING AT PRECINCT 64`.
- **Reckless driving it sees** is a crime of 2: faster than 125 on the road, or faster than 60 on a pavement or
  plaza. Each camera reports it at most every 4 seconds.
- **Watching:** while a camera sees the player with heat above 0, the heat does not cool, police near or not.
- **Putting one out of action:** the player's car going faster than 15 into it (its pole within the car's body
  and 1.5 pixels), or one of the player's bullets within 6 pixels of a point 5 pixels up its pole.
  - **The alarm first:** for 3 seconds it warbles, a square wave at 1700 Hz and 1300 Hz in turn, every 0.15
    seconds, quieter the further away the player is and unheard from 300 pixels, its light flashing with the
    high note. Sparks fly. The tampering is a crime of 4, and the next police car comes at once. The status line
    says one of `CAM_TAMPER`: `GAGGLE CAM: TAMPERING DETECTED. HELP!`, `GAGGLE CAM: THIS INCIDENT IS LOGGED!`,
    `GAGGLE CAM: YOU CANNOT DELETE THE CLOUD`.
  - **Then it goes dark,** and the status line says one of `CAM_DOWN`: `GAGGLE CAM OFFLINE. PRIVACY, BRIEFLY.`,
    `GAGGLE CAM DOWN. A PIGEON APPLAUDS.`, `GAGGLE CAM: 404 CRIME NOT FOUND`, `GAGGLE CAM DOWN. THE GEESE APPROVE.`
  - **Back up:** the city puts it back up 120 seconds later, once it is off the screen.
- **The look,** at the city's scale: a dark grey (11) pole 1 × 8 pixels with a black camera 5 × 3 on top, and a
  light 2 × 2 at its front, light red (10): on for a third of every 2 seconds as it records, flashing 4 times a
  second after a report, and with the alarm's high note while it goes off. Out of action, the pole lies on the
  ground, 8 × 1, with the camera 3 × 3 at its end.

> **C64 note.** The cameras are fixed: a table of 17 places, and one character, or two, for each, in the
> city's own characters. What a camera sees can be a list of the characters it watches, worked out ahead,
> rather than a line of sight each frame.

## Jobs

`JOBS` in `js/config.js`; `js/missions.js`; the places in `js/world.js`; the markers and arrow in `drawWorld`
(`js/render.js`).

Jobs are how the player makes money for the election fund. One job runs at a time, and each pays once.

**Starting a job:**
- **Where:** at a J marker. There are five (`JOBPTS`), each near the north side of a block: x is the middle of
  the 7th tile from the block's west street, y 8 pixels into the 2nd tile from its north street (`loc` in
  `js/world.js`; blocks of 12 tiles, counted from 0, from the north-west). In city pixels:

  | Block (across, down) | x | y |
  |---|---|---|
  | 2, 2 | 496 | 424 |
  | 5, 4 | 1072 | 808 |
  | 3, 7 | 688 | 1384 |
  | 7, 0 | 1456 | 40 |
  | 0, 4 | 112 | 808 |

- **How near:** within 12 pixels of a J, on foot or in any car (the car's middle counts).
- **When:** whenever no job is running and the game is being played (not while wasted or busted, on the title or
  at an ending). Heat does not matter.
- **What happens:** the next job in the order starts. Its title is the banner, with `REWARD $` and its pay under
  it (see Banners), its text goes on the message line, and the pickup sound plays. Every J disappears until the
  job ends.

**The order:**
- The jobs come in turn, in the order of the table below, whichever J the player walks into.
- After the last, the order starts again from the first, and each pass round pays 50 % more than the first:
  pay × (1 + 0.5 × passes done), rounded to a dollar. The second time PIZZA? SURE. pays $2,250, the third $3,000.
- Only a job done moves the order on. A job that fails comes again next time, with a new place where it has one.
- A new game starts from the first job.

**The jobs:**

| # | Title | Type | Seconds | Pay | Text |
|---|---|---|---|---|---|
| 1 | PIZZA? SURE. | go | 70 | 1500 | DELIVER THE "PIZZA". DO NOT OPEN THE "PIZZA". |
| 2 | SCOOTER SEASON | kill 3 | 110 | 2000 | FLATTEN 3 E-SCOOTER BROS. THE PAVEMENT THANKS YOU. |
| 3 | EXECUTIVE TRANSPORT | steal | 160 | 4000 | BORROW THE MAYOR'S LIMO. BRING IT TO THE CHOP SHOP. |
| 4 | PARKING DISPUTE | wreck 3 | 130 | 3000 | BLOW UP 3 CARS. THE INSURANCE LOBBY SENDS REGARDS. |
| 5 | THE CULT OF 6-7 | find | 167 | 6700 | FIND THE NUMEROLOGY CULT. NO ARROW: THEY MEET WHERE AVENUE 6 CROSSES STREET 7. YOUR OWN CROSSING SHOWS NEXT TO THE TIMER. |
| 6 | CONSULTING FEE | go | 60 | 2500 | BRING THE ENVELOPE TO THE DROP. NO, THE OTHER ENVELOPE. |
| 7 | GOING VIRAL | survive 30 | 160 | 3500 | A STREAMER WANTS CONTENT: HOLD HEAT 2+ FOR 30 SECONDS. |
| 8 | MICROMOBILITY AUDIT | kill 5 | 140 | 3500 | 5 MORE SCOOTER BROS. THEY RESPAWN FASTER THAN POTHOLES. |
| 9 | ASSET RELOCATION | steal | 150 | 4500 | THE MAYOR BOUGHT A NEW LIMO. YOU KNOW WHAT TO DO. |

On the classic difficulty the two rider jobs speak of skaters (see "Difficulty"): job 2 is SKATE OR DIE, "FLATTEN 3
SKATER DUDES. THE PAVEMENT THANKS YOU.", and job 8 GNARLY AUDIT, "5 MORE SKATER DUDES. THEY RESPAWN FASTER THAN
POTHOLES."

**How each type is done:**
- **go, the delivery:**
  - **The drop:** when the job starts, a random pavement tile whose middle is 650 to 1300 pixels from the player in
    a straight line (up to 400 tries; failing that, the town hall, `HALL`, block 2, 5: 496, 1000).
  - **Done:** within 14 pixels of the drop's middle, on foot or in any car.
- **kill, the riders:**
  - **What counts:** a rider (a scooter rider on modern, a skater on classic) killed by the player: shot, run over or
    knifed. Riders killed by anyone else, or caught in a car's explosion, do not count.
    Each one counted shows `1/3`, `2/3`… in yellow (7) above where it fell. A rider killed with no kill job running
    shows `+$0 (PUBLIC SERVICE)` in light green (13) instead.
  - **More riders:** while it runs, a new passer-by is a rider half the time, not the usual 14 %.
  - **Done:** when the count is reached.
- **steal, the limo:**
  - **The limo:** when the job starts, a white limousine is parked, facing east, on a random pavement tile 500 to
    1100 pixels from the player (found as the drop is). A yellow (7) `!` flashes over it, four times a second,
    until the player is in it. It is never taken away by the traffic, and it never has the cursed driver assistance.
  - **Getting in:** is a crime worth 10 points (see the crimes table) and moves the job on: "NICE LIMO. NOW THE CHOP
    SHOP, BEFORE HE NOTICES."
  - **The chop shop** (`CHOP`, block 6, 6: 1264, 1192): from then on an X marks it. Within 18 pixels of it, at the
    wheel of the limo, the player steps out beside the limo (wherever there is room to stand), the limo is gone,
    and the job is done. Getting out on the way does not fail the job, but only the limo counts.
- **wreck:**
  - **What counts:** any car that blows up while the job runs, whoever wrecked it, police cars and cars set off by
    another car's explosion included. Each shows the count above it, as the riders do.
  - **Done:** when the count is reached.
- **find, the cult of 6-7:**
  - **Where:** the middle of the block south-east of where avenue 6 crosses street 7 (`CULT_SPOT`; the crossing
    from `CULT` in `js/config.js`): 1072, 1264, a car park. There is no X and no arrow: the player counts
    streets, with their own crossing shown on the panel (see "The status panel").
  - **The meeting:** when the job starts, its 7 members (`CULT.members`) stand in a ring of radius 20 round the
    spot, facing in. Nothing moves them, though they can be knocked down (they get up where they lay, still at
    the meeting) or killed.
  - **The chant:** every 0.45 seconds one of them, chosen at random, if on screen, shows a 6 or a 7 in yellow (7),
    10 pixels above their head, turn and turn about.
  - **Done:** within 44 pixels of the spot, on foot or in any car. The message line says "THE CULT OF 6-7 WELCOMES
    YOU. 6 + 7 = 13. NOBODY THERE KNOWS WHY THAT MATTERS."
  - **The break-up:** when the job ends, done or failed, the members become passers-by. They walk off at 18, and
    run from the spot for the first 1.5 seconds.
- **survive:**
  - **What counts:** time with heat 2 or more. It adds up: dropping below 2 pauses it, and the count carries on
    when the heat is back up.
  - **Done:** when 30 seconds have added up.

**Done:** the pay goes into the cash, `JOB DONE` with `+$` and the pay `(UNDECLARED)` (see Banners) and the good
sound. The order moves on, and the J markers come back. The game is won the moment the cash reaches $25,000
(`GOAL`), from a job or not; a job running then ends with it.

**The markers and the arrow:**
- **A marker** is a square 12 city pixels across with a 1-pixel frame, black inside, and the letter in the middle
  in the frame's colour. It flashes between two colours, changing four times a second, and is drawn only near the
  view:
  - **J**, a job to start: yellow (7) and purple (4), at each of the five places while no job runs;
  - **X**, where a job is going: yellow (7) and red (2), at the drop of a go job, and at the chop shop once the
    player has the limo;
  - **P**, the paint shop: cyan (3) and white (1), always (see "Heat and the police").
- **The arrow** points the way while what it points at is off screen: 400 screen pixels from the player towards
  it, kept 10 pixels inside the edges of the view, in 16 directions, a 7 × 7 arrowhead.
  - **With no job:** to the nearest J, in white (1).
  - **During a job:** to the job's target, flashing white (1) and yellow (7) five times a second: the drop, the
    limo until the player is in it, then the chop shop. Kill, wreck, find and survive jobs have no target and no
    arrow.

**Failing:**
- **Time running out:** `JOB BOTCHED`, with TIME IS MONEY AND YOU HAVE NEITHER, and the bad sound.
- **The limo lost:** `JOB BOTCHED`, with THE LIMO IS NOW A SUBMARINE if it sinks, or THE LIMO IS NOW ABSTRACT ART if
  it blows up, at once, whoever did it.
- **Wasted or busted:** the job ends with no banner of its own: FLATLINED or BUSTED says it.
- **After any of these:** no pay, the order stays where it was (the same job comes next), the cult breaks up, and a
  limo the player is not driving is no longer kept: like any empty car, it is cleared away once the player is far
  from it. The J markers come back.

## Banners

`bigText` and `bannerBox` in `js/state.js`, drawn by `drawWorld` in `js/render.js`.

Big text in a strip along the top of the view, with small text under it:

| Banner | Colour | Under it | Seconds |
|---|---|---|---|
| BUSTED | light blue (14) | the reason, or YOU HAVE THE RIGHT TO REMAIN BROKE | 3.2 |
| FLATLINED | red (2) | the reason, or THOUGHTS AND PRAYERS HAVE BEEN DISPATCHED | 3.2 |
| A job's title, when it starts | yellow (7) | REWARD $ and the pay | 2.5 |
| JOB DONE | light green (13) | +$ and the pay, (UNDECLARED) | 2.5 |
| JOB BOTCHED | red (2) | why, or TIME IS MONEY AND YOU HAVE NEITHER | 2.5 |

**Everything fits the screen.** The screen is 40 characters across (320 pixels in 8-pixel letters):
- **The title** is in double-size letters if it has at most 19 characters, with a margin; otherwise in
  ordinary letters. Every title the game has today fits in double size.
- **The text under it** is broken at spaces into lines of at most 38 characters, a character's margin each side.
  It uses as few lines as it can, and makes them as even as they go, so no word is left alone on a line
  (`wrapEven` in `js/util.js`). A word is cut only if it is longer than a line.
- **Where:** along the top of the view, clear of the player, whom the camera keeps near the middle
  (mselin/gta-c64#142). Before, the box ran across the middle of the view, rows 58 to 101 and more, and hid the
  player and what was around them for 2.5 to 3.2 seconds, often in a chase.
- **The box** is black, the width of the screen, from the top of the view down to a line of the title's colour,
  row 41 with one line of text under the title. The title is at row 4 in double-size letters (10 in ordinary
  ones), the text under it from row 28. It grows down 10 pixels for each line of text after the first, so it
  ends at row 61 at most, above the player.
- **The notes at the top of the view** (the district's name, the radio station) go 6 rows below the box while a
  banner is up, so the two do not overlap (`hudNoteY`). A test checks that every text the code puts in a banner takes
  at most 3 lines.
- **The bug it fixes:** before mselin/gta-c64#14, the text was not broken into lines, and anything over 40
  characters ran off both sides. THOUGHTS AND PRAYERS HAVE BEEN DISPATCHED is 41.

> **C64 note.** The C64 text screen is 40 columns, the same as the browser game's 320 pixels in 8-pixel letters,
> so the same limits hold: 38 characters a line under the title, and 19 for a title in double-size letters.

## The status panel

The 24 pixels under the city (`drawWorld` in `js/render.js`): three lines of text, 40 characters each, on
black, under a dark grey (11) line. Positions are in pixels from the left; a character is 8.

**Line 1: money, heat, health, the car and what fire does.**

| What | At | Shown | Colour |
|---|---|---|---|
| Money | 0 | `$` and six digits, `$000000` | light green (13) |
| Heat | 64 | `HEAT`, then five `*` from 100, 8 apart | the word light grey (15); a star for each level flashes red (2) and yellow (7), the rest dark grey (11) |
| Health | 148 | `HP`, then a bar from 168, 42 wide | green (5), red (2) at 30 or below |
| The car, only in one | 214 | `CAR`, then a bar from 240, 28 wide | cyan (3), red (2) under 40 |
| What fire does | right-aligned | `AMMO` and two digits (`AMMO12`), else `KNIFE` or `FIST` | yellow (7), light grey (15) or light red (10) |

`AMMO99` takes the last 48 pixels, from 272. Ammo stops at 99, so it is always two digits. See
[Fighting on foot](#fighting-on-foot).

**Line 2: the job.** Its title (the first 24 characters) in yellow (7). At 216 its progress in white: `2/3` for
kills and wrecks, the seconds held and the target for surviving (`12/30S`), or the player's own crossing for the
cult. At 280 the time left as `m:ss`, white, flashing red under 15 seconds. With no job:
`NO JOB. FOLLOW THE ARROW TO A "J".` in grey (12).

**Line 3: messages.**
- **The latest message,** in white. One longer than 40 characters scrolls left after a second, at 70 pixels a
  second, and stops at its end.
- **Otherwise, in a car with the radio on,** `RADIO`, the station and what is playing, in light blue (14),
  scrolling round when it is too long.
- **Otherwise** `ELECTION FUND: $` and the money ` / $25000`, in dark grey (11).

> **C64 note.** The panel is three rows of 40 characters, the same as the C64 version's panel under its raster
> split. Some of the browser game's positions fall between character columns (the stars from 100, `HP` at 148,
> `CAR` at 214), so the C64 version rounds them to whole columns. It draws the bars with characters filled a
> pixel column at a time. `AMMO99` is columns 34-39.

## Title screen and icon

**Title** (`drawTitle` in `js/render.js`):
- **The name:** "SLEAZEBURG" in the game's 5 × 7 letters at three times their size. Each pixel row is coloured
  from the raster-bar sequence, red 2, orange 8, yellow 7, light green 13, cyan 3, light blue 14, purple 4,
  light red 10, white 1, then back the same way, and the colours scroll down through it.
- **The bars:** six one-pixel bars above and six below run through the same colours.
- **"64":** yellow (7), sitting on the baseline at the end of the name.

**The two pages.** The title screen shows its text page for 10 seconds, then the sunset picture for 8, in turn,
starting on the text each time it comes up (`TITLE_PAGES`). Fire starts the game from either. That press is not a shot
as well, however long it is held: fire shoots once it has been let go of and pressed again.
- **The sunset picture** (`assets/title-sunset.png`, 320 × 180, the 16 colours in double-wide pixels, as the end
  pictures): a sunset over the city's skyline and the canal, palms, a police helicopter, a man in sunglasses with
  a cigarette, a woman in sunglasses, a purple supercar with its headlights on (a car of either era, classic or
  modern), and Big Honk in sunglasses and a gold chain. Across the middle, the
  logo on a dark plate with a rounded purple rim: "SLEAZEBURG" in slanted letters, white shading to pink, and
  under it a big "64", yellow shading to orange, between speed stripes in the sunset's colours, with a stripe bar
  under it all. The owner's artwork, made C64-like by `tools/title-picture.py`, which leaves out the artwork's
  Commodore logo and carries the stripes across where it was.
- **Under it:** "PRESS FIRE TO COMMIT CRIMES", blinking, at y 184, and the greetings scrolling at y 192. The
  text page puts them in the same place, so neither moves when the pages change over (mselin/gta-c64#124).

**Difficulty** (`DIFFICULTIES` in `js/config.js`; `G.difficulty`), a setting on the title screen, for a harder
game. More settings can be added to the list later.
- **The settings:** CLASSIC, where a visit starts, and MODERN.
- **Modern** adds to the city the cursed driver assistance, with the anti-theft's car alarms, and the GAGGLE
  cameras. On classic there are none of them.
- **The riders** (`rider` and `isRider` in `js/state.js`): on the pavements, where modern has e-scooter riders,
  classic has skaters (`SKATE` in `js/figures.js`: 46 px/s on the board, against a scooter's 52). They are the same
  otherwise: the same share of the passers-by, $0 when killed, and what the rider jobs count. The two rider jobs
  speak of skaters on classic (`jobWords` in `js/missions.js`, from each job's `classic` words):

  | Modern | Classic |
  |---|---|
  | SCOOTER SEASON: FLATTEN 3 E-SCOOTER BROS. THE PAVEMENT THANKS YOU. | SKATE OR DIE: FLATTEN 3 SKATER DUDES. THE PAVEMENT THANKS YOU. |
  | MICROMOBILITY AUDIT: 5 MORE SCOOTER BROS. THEY RESPAWN FASTER THAN POTHOLES. | GNARLY AUDIT: 5 MORE SKATER DUDES. THEY RESPAWN FASTER THAN POTHOLES. |

  Changing the difficulty turns the riders about into the other kind.
- **The news and the greetings** speak of the riders the same way (`CLASSIC_WORDS` in `js/config.js`,
  `forDifficulty` in `js/state.js`). On classic the news line is "NEWS: SKATER COUNT NOW EXCEEDS POPULATION", and
  the title's greetings go to "SKATING ENTHUSIASTS". On modern they stay "E-SCOOTER".
- **Changing it:** D goes on to the next setting, round to the first again. It works only on the title screen,
  where there is nothing to walk right; in play D is right, as always. M stays the music. On a touch screen, a
  tap on the setting's line changes it, while the text page shows.
- **The line:** "DIFFICULTY: CLASSIC - PRESS D" (or MODERN), centred on the text page 106 pixels down, under
  "8 BITS. 16 COLOURS. 0 SCRUPLES.": grey (12) on classic, yellow (7) on modern. On a touch screen it ends
  "TAP HERE". D brings the text page back, so the line shows.
- **The city follows it** when play starts, or goes on from the title screen, with the setting changed. Going to
  modern, the cars get their assistance as new cars do, and the cameras go up. Going to classic, every car loses
  its assistance and any alarm, the player's own car too, and the cameras come down. With the setting unchanged
  the city stays as it was. The car beside the hospital at the start never has any.
- **It lasts the visit:** a new game keeps it; reloading the page starts on classic again.

**The boot** (`drawBoot`, `BOOT`): the C64's start-up screen, then `LOAD"CRIME",8,1`, SEARCHING and LOADING.
From 3.6 seconds the screen is black and the sunset picture loads, a character row (8 pixels) at a time from
the top, all there at 6.2 seconds, while the border flashes in bands of random colours from LOADING until then.
The whole picture stays on screen for 5 seconds, until READY. and RUN at 11.2, and the title screen comes up at
12. Fire skips it.

> **C64 note.** The picture keeps to double-wide pixels and the 16 colours, but not to multicolour bitmap mode's
> four colours in each 4 × 8 cell. Converted for the C64, it would lose some detail where colours crowd.

**Icon** (`tools/make-icons.mjs`, from `assets/icon-source.png`): Big Honk, the goose, in sunglasses and a gold
chain, against a sunset in stripes of yellow, orange and pink, in a deep purple circle with a light purple rim.
The owner's artwork, in its own colours rather than the C64's: an icon sits outside the game's screen.
- **The browser tab (16 × 16, 32 × 32):** the circle, transparent round it.
- **A phone's home screen (180 × 180):** the circle 168 across on the circle's deep purple (#250762), with no
  transparency, which a phone would show as black, and a margin for it to round the corners off.
- **The desktop app** (`desktop/src-tauri/icons`): the same circle, transparent round it, at every size Windows,
  macOS and Linux ask for, from 16 to 1024.

## Only in the browser and desktop versions

These are not part of the game's design and are not expected on the C64:

- **Discord Rich Presence.** See `tools/presence-bridge/` and `desktop/`.
- **The touch controls** (`specs/touch-controls.md`).
- **The radio,** which streams from the High Voltage SID Collection and plays the game's own copies of the tunes
  when HVSC cannot be reached. The C64 version has its own music; see its roadmap.
- **Skid marks and other decals** painted onto the map.
- **Choosing the scale** (Z, or the SCALE button on the info page): see [The scale](#the-scale). The C64 version has
  one scale.
- **The browser check** (`js/compat.js`), on the loading screen. It is a classic script in ES5, so it runs even
  where the game's modules cannot.
  - **Fatal:** the game's place is taken by a `?BROWSER ERROR` box that lists what is missing, and suggests a
    current Firefox, Chrome, Edge or Safari, or updating a phone. The game cannot run without:
    - JavaScript modules;
    - JavaScript from 2022 (`Object.hasOwn`, `Array.prototype.at`);
    - a 2D canvas;
    - animation frames;
    - Pointer Events, on a touch-only device.
  - **A note** at the bottom of the loading screen, with OK, for what only part of the game needs:
    - no Web Audio: no sound;
    - no WebAssembly, AudioWorklet or 64-bit typed arrays: no radio music;
    - storage blocked: settings are not kept;
    - on a touch-only device that was not started from the home screen, no full screen.

    Once dismissed, the same note is not shown again. It also goes away once the game is under way.
  - **Did not start:** if the game has not started 3 seconds after the page has loaded, the box says so, with the
    first error, and offers a reload.
