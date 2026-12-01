# RESEARCH: DEEP ART + GAME FEEL FROM THE FIVE GAMES (art researcher, 1 Dec 2026)

Does not repeat STYLE-GUIDE-FIVE (rules R1-R16, ramps), RESEARCH-ART-UNIFORM (one-look audit), RESEARCH-VISUAL (screenshot study), ART-STYLE, PLAN-3D, or the memory notes blocky-rounded-characters and clean-ui-growtopia. Patterns only; every pick below is redrawn in our own shapes and Endesga 32.

SOURCE HONESTY: this cloud session blocks most hosts (growtopia.fandom.com did not resolve) and web search returned mostly unrelated pages. What the web gave: Travellers Rest reviews call the look "charming, cosy, cartoony" and one complains that camera/scroll motion causes dizziness; Pixel Worlds is called "nice pixel art, unremarkable gameplay" (PocketGamer), Steam is Mostly Positive for it and Cubic Castles; a Habbo developer post says glows are SEPARATE overlay layers with a brighten/additive blend, plus a cheaper "fake glow" by opacity; Habbo help says rares are limited-time, never re-released; Growtopia rarity = sum of ingredient rarities (wiki snippet). Everything else is [memory]. Treat [memory] as likely, not verified; the tester should check with screenshots before the owner locks anything.

## 1. THE FIVE GAMES, ONE BLOCK EACH

### Travellers Rest (cosy tavern sim, 2D painterly pixel, top-down 3/4)
- IDENTITY [memory]: warm amber interior, many small props, soft hand-painted pixel look (more cartoony than strict pixel), characters about 2 heads tall with big readable heads, soft dark outline on people and furniture, buildings cut open like a dollhouse. Day/night tints the screen; windows go blue, candles and hearth stay orange.
- JUICE [memory]: guests have sit, eat, drink, cheer, argue loops; tankards visibly fill at the tap; steam over hot food; candle flicker; mugs and plates appear ON tables so the room tells the story; small coin/icon pops on payment. Almost no screen shake: it is a calm game.
- RARITY / COSMETICS [memory]: quality shown by a star or tint on the icon and a coloured name, not by room glow. Clothes show fully on the sprite; hair and hats carry identity.
- DENSITY [memory]: very dense; every table has 2-3 props, walls have shelves, banners, trophies. Loved: coziness and clutter. Complained: motion that makes some players dizzy (reviews), slow progress, bugs.
- vs us: warm key + blue night is on target. We are sparser (RESEARCH-VISUAL gap 2), have no steam, no visible fill at taps (livingTables3d does mugs only), and stage.ts has only night on/off, no day cycle.

### Growtopia (2D side view, chunky toys)
- IDENTITY [memory]: saturated block tiles with dark edges, flat bright backdrops that change per world, doll-like avatar with oversized head and tiny hands/feet, thick cartoon outline. Reads small on a phone.
- JUICE [memory]: a punch shows crack frames, tiny chips fly, a pop sound; broken blocks leave bobbing drops that bounce and magnet in; consumables (firework, confetti) make a big loud burst; big face emotes and text balloons. Chat bubbles are the main life signal.
- RARITY / COSMETICS [memory]: rarity is a NUMBER on the item card, not a glow; the visual status lives on wearables: wings, auras, glowing hats, trail particles that follow the avatar. Clothes are paper-doll layers. A worn aura is the status symbol.
- DENSITY: player worlds, each a different little picture; mocked: clutter of spam worlds and flat repetitive tiles when worlds are lazy.
- vs us: block hit already has squash, flash, chips, cracks (blocks3d.ts); drops have rank glow rings (roomDrops3d.ts). Missing: worn effects on people.

### Pixel Worlds (2D side view, clean pixel)
- IDENTITY [memory]: tidier, smaller, more "game-like" pixels than Growtopia; one background hue per world; clean HUD; pixel text in slots.
- JUICE [memory]: block break shatters into small coloured bits; drop sparkle; level-up and gem pops; a "ready" label on ripe things; ambient presets (clouds, birds, rain); event outfits drive retention.
- RARITY [memory]: item card colour bands (grey to gold); rare wearables are ANIMATED sprites (flames, flapping wings) rather than a halo.
- vs us: slot colours and hit labels match. No ambient weather in rooms, no animated wearables.

### Cubic Castles (3D blocks, isometric, candy)
- IDENTITY [memory]: bright toy blocks with soft per-face shading, thin seams, haze, sunny sky, see-through glass, chunky avatars with huge hats. Loved: sunny build-anything feel. Mocked: dated low-poly, tiled flat textures.
- JUICE [memory]: placement settles with a short bounce, target cube, dust puffs; animated special blocks (glow cubes, fire, fountains, waterfalls); portals with swirling particles; emote loops.
- RARITY / COSMETICS [memory]: rares are unique models with emissive parts and animated textures; wearables are chunky head/back items that change the silhouette.
- vs us: heightReads, haze, target cube built. Missing: placement settle, animated liquid/special blocks, silhouette-changing back items.

### Habbo (isometric rooms, tiny people)
- IDENTITY: fixed 2:1 view, flat saturated pixel, 1 px dark outline, everyone the same height, identity by clothes, hair, effects; glossy chunky furniture (owner memory "almost edible").
- JUICE [memory]: stacked chat bubbles, avatar effects (dance, hearts, fire, a glow under the feet) from the wardrobe, furniture with states (lamp, TV), idle sway/blink/wave loops, bounce when something lands.
- RARITY: limited-time, never re-released (help article); the look is a UNIQUE SHAPE or animated state; glow is an additive overlay layer (dev post); rare clothes marked in the wardrobe.
- vs us: candy-gloss (PLAN-3D, STYLE-GUIDE-FIVE slice 9) is the right target but unbuilt; no wearable effects.

## 2. CROSS-GAME FINDINGS
1. SILHOUETTE FIRST: all five read a person by head and hat size; cosmetics live on hats and backs. Our head is 37 % of height (R9): good.
2. RARE = SHAPE + MOTION, NOT A BIGGER HALO. Animated parts or silhouette changes beat a ring. Our ring is fine as a DROP signal, weak as an owned-item signal.
3. JUICE LIVES ON THE REPEATED VERB (punch, pour, harvest): squash, chips, label, pitch-stepped sound, magnet drop. Blocks have it; pours, serves and cooks have less.
4. BIG QUIET LIGHT + SMALL BRIGHT SPOTS: the brightest saturated colour is a flame, gem, banner or rare.
5. LIFE FROM LOOPS: idle sway, blink, steam, flicker, birds, drifting dust; cheap, constant, what reviewers call "cosy".
6. THE ROOM IS THE PICTURE: prop rhythm beats model detail (RESEARCH-VISUAL 4, 15).
7. MOCKED: samey tile worlds, spam, dizzy camera motion (TR reviews), dim night rooms losing contrast (Habbo), UI over the room, muddy low-poly textures.
8. GLOW CHEAPLY: Habbo's answer is an additive overlay, not a real light. On a phone: additive quads, no new PointLights (kit.ts caps lights).

## 3. COMPARED WITH OUR 3D LOOK (code read, client/src/three/)
- HAVE: warm indoor rig + night blue (core/stage.ts); fresnel rim and contact shadow (people/blocky/rim.ts, contactShadow.ts); idle breath, weight shift, glance, blink (people/pose3d.ts); block squash, flash, chips, 3 crack stages (blocks/blocks3d.ts); plant shake; rank glow ring on drops (game/roomDrops3d.ts); use fx notes/sparkle/hearts (game/usableFx.ts); flame flicker (kit.ts flame()); seat glow, service tags, night card; crypt run feel (crypt/runFeel3d.ts).
- LACK (grep found none): glow/shimmer on owned rare pieces; steam/smoke; ambient motes, birds, weather; day cycle; walk dust; placement settle; animated liquid blocks outside the mine; wearable effects; tap-stand fill level; emote bursts beyond faces.
- RISK: phone budget. One pooled Points/instanced system for all particles, additive quads for glows, and a Settings "Effects: Full / Light" switch.

## 4. BEST PATTERNS (ranked by feel per work)
1. Additive glow overlay for rare things (Habbo dev post; Cubic emissive), no lights.
2. Juice on the repeated verb (Growtopia, Pixel Worlds).
3. Steam, flicker, motes as constant small life (Travellers Rest).
4. Rare = silhouette or motion; worn effects on the avatar (Growtopia, Cubic, Habbo).
5. Placement settle + dust puff (Cubic Castles).
6. Prop rhythm and visible fill (Travellers Rest).
7. Day tint on windows and outside only (Travellers Rest).
8. One quiet screen, one bright thing (all).

## 5. BUILD FOR POCKETBARREL (12 picks; all original; no code here)
Each: what / files / size / inspired by / how it stays original.

AF1 RARE SHIMMER LAYER. One additive soft-edged quad per ranked furniture piece and drop that pulses slowly; colour from RANK_COLORS (rare silver-blue, ultra_rare gold, legendary slow hue shift). Keeps the ring on floor drops. Files: new three/core/shimmer.ts, room/glowParts.ts, game/roomDrops3d.ts. S-M. From Habbo overlay glow + Cubic emissive. Original: candle-gold bloom shape, our ranks.
AF2 PARTICLE KIT. One pooled instanced system: chips, dust, coins, confetti, steam, motes; cap 200 live; Effects Full/Light switch. Files: new three/core/fxPool.ts, hooks in blocks3d.ts, tavern/tavernFx3d.ts, game/usableFx.ts. M. From Growtopia/Pixel Worlds break bits. Original: rounded square chips in our ramp colours.
AF3 STEAM AND SMOKE. Tiny soft puffs over a ready dish, stove, hatch, hot brew, chimney outside; 3-5 per source. Files: tavern/tavernFx3d.ts, room/itemModel.ts. S. From Travellers Rest. Original: blocky cream puffs.
AF4 TAP FILL AND FOAM. Each tap stand shows mug count as an amber level in a small window, foam top, drips while pouring, dim at 0. Files: tavern/barLooks3d.ts, tavern/pour3d.ts. S. TR visible fill. Original: our tap model.
AF5 PLACE SETTLE. A placed block or furniture drops 0.12 units, bounces once, dust puff (AF2), soft thud. Files: blocks/blocks3d.ts, build/placer3d.ts. S. Cubic Castles. Original: our timing (R16 pop 120 ms, 1.15 overshoot).
AF6 WORN EFFECTS (cosmetic only). Earned auras and trails (ember trail, leaf trail, star halo, hat sparkle) in a slot next to the hat; off by default; never sold for money. Files: new people/blocky/effects.ts, clothing.json type 'effect' (SAVE bump: manager), fxPool. M-L. From Growtopia aura/wing status, Habbo avatar effects. Original: effects tied to our crops and tavern (hop leaves, ember, foam).
AF7 BACK ITEMS THAT CHANGE THE SILHOUETTE. Pack, cloak, banner pole, small wings, tail; one per avatar, blocky behind the torso. Files: people/blocky/clothes.ts, builder.ts (blocky.test.ts needs a part per clothing id). M. From Cubic/Growtopia wings and capes. Original: medieval set.
AF8 AMBIENT LIFE. Dust motes in window light, a fly at the bar, realm leaves/birds, a light rain preset, cat tail flick; Points from AF2, off in Light. Files: room/roomView.ts, outdoors/, core/stage.ts. M. From TR/PW ambient. Original: small cube motes.
AF9 DAY TINT. Slow day cycle for WINDOWS and OUTSIDE only; the tavern interior rig stays byte-for-byte (R3 KEEP). Files: core/stage.ts (setNight to a 0..1 value), lightPresets slice 5. M. From TR window/outside split. Original: our ramps.
AF10 HIT FEEL STEP-UP. 30-50 ms hit-stop, a small camera nudge on a break and a big pour, rank-styled number pops; NO shake in the tavern (dizziness note in reviews); off with reduced motion. Files: game/blockPlay3d.ts, core/cameraRig.ts, crypt/runFeel3d.ts. S. From Growtopia/Pixel Worlds. Original: our timings.
AF11 EMOTE BURSTS. Cheer = confetti + hop, heart = hearts, sad = small rain cloud; guests do the same when happy or angry. Files: people/pose3d.ts, tavern/guestPose.ts, fxPool. S-M. From Habbo/Cubic/TR emotes. Original: our symbols.
AF12 LIQUID LOOPS. UV scroll or vertex wobble on water, lava, fountain blocks; calm pond shimmer. Files: blocks/blockTextures.ts, outdoors/. M. From Cubic Castles animated blocks. Original: our textures, ramp colours.

Order: AF2 first (others use it), then AF3, AF4, AF10, AF5, AF1, AF8, AF11, AF9, AF7, AF6, AF12.

## 6. OWNER QUESTIONS (max 3; style locks are the owner's)
1. WORN EFFECTS: auras and trails as the status symbol (AF6)? Suggested yes: cosmetic only, earned in play, never bought with money.
2. DAY CYCLE: may windows and the realm get a slow day/night while the tavern inside keeps today's look (AF9)? Suggested yes.
3. EFFECTS LEVEL: Effects Full default on PC, Light on phone (AF2), and no camera shake inside the tavern? Suggested yes.

## 7. SOURCES
- Travellers Rest: store.steampowered.com/app/1139980, superjumpmagazine.com (Traveller's Rest review), gamebrain.co/game/travellers-rest.
- Pixel Worlds / Cubic Castles: pocketgamer.com/pixel-worlds/review, store.steampowered.com/app/636040, store.steampowered.com/app/317470, mmohuts.com/review/cubic-castles.
- Habbo: help.habbo.com (Furni Definitions), habbolifeforum.com (glow layers post).
- Growtopia: growtopia.fandom.com/wiki/Rarity (search snippet only; the fetch was blocked by the session network).
- [memory] = training knowledge, not checked in this session.
