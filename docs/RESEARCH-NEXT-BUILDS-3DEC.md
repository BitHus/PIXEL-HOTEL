# RESEARCH NEXT BUILDS 3 DEC: dyes + glass, pond stocking, tool tiers, market stalls, nameplates (researcher, 3 Dec 2026)
Patterns only; every name and number below is ORIGINAL or a PROPOSAL. Rules kept: no gambling (packs only), no real money, no FOMO, limited event items only if earned, no new permanent HUD buttons (CLAUDE.md 9, 13).
Read first, not repeated: RESEARCH-GAMEPLAY / STYLE / EVENTS / SHOTS-3DEC, PLAN-CASTLE-SQUARE.

## CORRECTIONS (PC pass 3 Dec, WebFetch; reached: travellersrest.wiki.gg, growtopiawiki.com; blocked: all *.fandom.com = HTTP 402, reddit, habbo help = 403, wiki.cubiccastles.com refused, steam pages empty)
- Tool tiers GP3-5: Travellers Rest has NO area tools; its tiers (copper 25 silver, iron, cobalt) are upgrades that need the previous tool + bars + planks (iron pickaxe 30 bars + 60 planks; cobalt 45 bars + 40 noble planks) [s: travellersrest.wiki.gg/wiki/Tools]. Growtopia pickaxe = "Enhanced Digging", qualitative only, tiers none [s: growtopiawiki.com/w/Pickaxe]. So the 2-line / 3-line sweep stays OUR design, not a copied pattern; the "previous tool is consumed + material cost" upgrade pattern is the real one to copy. Affects GP3-5.
- Dyes SH1: Growtopia paint = 8 colours (red, yellow, green, blue, aqua, purple, charcoal, varnish) made by SPLICING block seeds (red = dark purple + dark yellow) and applied with a Paintbrush; a 20-bucket random pack costs 30,000 gems [s: growtopiawiki.com/w/Paint_Bucket_-_Red]. Confirms crop/seed-made dyes and the 8 colour count; their random-colour pack is the thing we avoid. Affects SH1, SH4.
- Market CS3+: Travellers Rest town = 10 fixed-trade shops with opening hours, closed Sundays; only produce + seed shops restock weekly, fish is random [s: travellersrest.wiki.gg/wiki/Rilia]. Our "basics never sell out + weekly seeded special" fits; opening hours/closed days are FOMO-ish, do not copy. Affects CS3+.
- Pond WG8: Travellers Rest has NO home aquarium (fish are mounted on walls as decor) [s: travellersrest.wiki.gg/wiki/Fishing]; Growtopia has Fish Tank blocks + fish training/resurrection achievements [s: growtopiawiki.com/w/Fishing]. Stocking stays our own idea. Affects WG8.

HONEST SOURCE NOTE: web search 3 Dec returned almost nothing for the five games (wikis blocked; results were Minecraft, Terraria, FFXIV, Stardew). Tags: [s: ...] = a snippet that really said it; [known] = general knowledge of the game, not re-verified today; [inferred] = my reasoning. Nothing marked [s] is invented. Treat [known] as a hypothesis for the owner's own play knowledge.

## Q1 DYES + COLOURED GLASS (SH1, SH4)
Findings
1. Habbo sold colour variants as SEPARATE catalogue items; players could not recolour furni (a stickie-recolour exploit was patched ~2004) [s: habborator.org Scripted Furni]. Clothing could be recoloured once bound to the avatar [s: help.habbo.com Habbo Couture]. Lesson: variants as items = catalogue clutter; recolour = one item, many looks.
2. Other games' dye loops: dye + item in a crafting grid (Minecraft: dye in the middle of glass/terracotta) [s: minecraft.net / beebom]; dyed items locked, with a reset dye to go back [s: Dyeable-style mod page]; Terraria paints one bucket per tile with a brush [s: terraria.wiki.gg]. Growtopia has 8 paint buckets (splice-made, applied with a Paintbrush; glass pane has 8 painted variants: aqua, blue, charcoal, green, purple, red, varnish, yellow; glass pane = 2 hits, lava + rock splice) [s: growtopiawiki.com/w/Glass_Pane, /Paint_Bucket_-_Red]; Pixel Worlds and Cubic Castles colour block families [unreachable: fandom 402, searched, nothing found].
3. Fun: a base colour you grew yourself becoming a new colour; mixing two dyes into a third (discovery). Grind: 16 dyes each needing a rare source; per-tile painting of big builds; dye used up on every item [inferred].
4. Our fit: PocketBarrel has seeds, splicing, crops and a Book. Dyes should be a crop-made material that also fills Book entries, not a new currency.
LOVE: mix to discover, free reset, one item = many looks, glass that lets light through. HATE: dye lost per use, painting 200 tiles one by one, rare dye gating basic colours.
RECOMMENDATION (SH1 + SH4)
- 8 base dyes from plain crops/flowers at a "dye pot" (a work piece, not a HUD button): PROPOSAL 2 crops -> 2 dyes, 20-40 s. Mixing two dyes gives 6 more colours (14 total, Book entries, 2 xp first time). The basic 8 are never rank-gated.
- Dye applies to a block, furniture or clothes piece in one tap with a dye in the hotbar: PROPOSAL 1 dye per item; a drag over a run of up to 8 blocks costs 1 dye. A dyed piece keeps its uid; "Wash" (free, any time) returns it. Dyed items stay tradeable under their base type.
- Coloured glass (SH4): glass block + 1 dye -> tinted pane (see-through, tinted light patch on the floor; PROPOSAL 3 glass per dye). Per-pane colour, no new light budget; indoor lighting rig untouched.
- No dye sold for gems at launch, no daily dye, no limited colours (colours are permanent so nobody feels FOMO).

## Q2 POND STOCKING / home fishing (WG8)
Findings
1. Travellers Rest has no home aquarium: fish are only mounted on walls as decor and used in recipes [s: travellersrest.wiki.gg/wiki/Fishing]. Growtopia: Fish Tank decor blocks, fish training (10 fish to max level = achievement), catch-size boosts 0.5-3% from a book, rods 10-25% larger fish [s: growtopiawiki.com/w/Fishing]. Pixel Worlds: [unreachable]. Rooms with moving things get visited in Habbo-style games [known].
2. A stocked pond is a DISPLAY loop: you catch, choose to release, the fish swims. A collection loop (Book "best size" exists via fishRecords), not an income loop.
3. Faucet risk: if stocked fish raise the bite rate of the same fish, catch -> release -> catch is an infinite loop. Stocking may only change WHICH fish bite, never how many items you get [inferred].
4. Fun: seeing a record fish swim; visitors seeing it; a plaque with its length. Grind: needing 10 of a kind, fish that die, daily feeding (breaks "no timers / no FOMO") [inferred].
LOVE: fish that visibly swim, record sizes on a plaque, guests commenting. HATE: death/feeding chores, stocking required for progress.
RECOMMENDATION (WG8)
- Release one caught fish into an own pond: it keeps its size. PROPOSAL cap 6 fish per pond, 12 per room; no death, no feeding, no breeding.
- Stocked kinds change the bite TABLE only (PROPOSAL: each stocked kind adds +1 weight to itself inside its own rank; catches per hour unchanged, so no new faucet; the economy gate must pass).
- Appeal: pond view appeal max +6 (as in WG8), a small plaque shows best size; the Angler guest comments on the record. All display and renown one-offs, never gems.
- Releasing takes the fish out of the bag; it can be netted back, never duplicated.

## Q3 TOOL TIERS (GP3-5)
Findings
1. Growtopia: a pickaxe mainly lowers punches needed on some blocks (e.g. 9 -> 7) [s: steamah.com]; the wiki only says "break blocks faster", no tiers [s: growtopiawiki.com/w/Pickaxe]. Travellers Rest: copper -> iron -> cobalt, each upgrade consumes the previous tool + bars + planks; "Haggling" skill cuts tool prices [s: travellersrest.wiki.gg/wiki/Hallmund].
2. Sandbox pattern: higher tiers add speed and often AREA (3x3 / 5x5 pickaxes [s: mcreator.net tutorials]); tier-gated blocks (our mithril needs the steel pickaxe) [known pattern].
3. Fairness issues: area tools make flat farming trivial and destroy builds by accident; one swing yielding N drops bypasses the seed-multiply balance [inferred].
4. Fun: the first swing that takes a line of blocks; a visible tool upgrade. Grind: slow base tools forever; repair costs [inferred].
LOVE: a clear "now it is faster" moment, a swing shape you see before you swing. HATE: accidental mass break, one tool making all others pointless.
RECOMMENDATION (GP3-5 tool sweeps)
- Tier = speed AND shape. PROPOSAL: hands 1 block; copper 1 block, -25% hits; iron a LINE of 2 (the cell behind the target); steel a LINE of 3 across (left, centre, right of the target). No 3x3 square, no tier above steel in v1.
- Drops stay per block broken (no multiplier); seed and gem rules per block as now; plants are never swept (a sweep only hits blocks).
- Safety: a faint ghost of the swept cells shows during a hold; a sweep never breaks outside BLOCK_REACH, never a stack someone stands on, never a keep-marked block; Settings toggle "Sweep: Off" next to Quick break.
- Mine: mithril still needs steel; in cave floors sweeps hit rock nodes only inside the line.

## Q4 MARKET STALLS / NPC shops (CS3+)
Findings
0. Town (Rilia) has 10 shops, each one trade (tools, smithy, pets, butcher, decor, fishmonger, sawmill, city tavern, produce, seeds), open ~8:00-22:00, closed Sundays; produce + seed stock refresh weekly, fish random; example decor prices stool 15 silver, bed 1 gold 50 silver, wide window 3 gold [s: travellersrest.wiki.gg/wiki/Rilia, /Decor].
1. Travellers Rest: after the City and Story update you shop in town (seeds, meat, fish, blueprints, machines, furniture) instead of the mailbox [s: stackup.org early-access review]; new NPCs "wear thin after a few interactions" [s: same]; some items are sold out until restocked, which brings daily visits [s: fabbytec substack review].
2. Other-game pattern: a travelling merchant whose stock changes each visit day [s: Stardew wiki]; shop travellers that trade harvestables for decor, tools, seeds [s: thegardenpath wiki].
3. Clutter control [inferred]: one stall per TRADE with a short fixed list (<= 8 rows) and one hero item; the prop says what it sells (cooper = barrel, mason = block stack, weaver = cloth); prices only once you stand next to it.
4. HATE: sold-out gates that push daily logging in (FOMO), stock behind a luck roll. LOVE: a place that always has the basics plus a few changing earned specials, NPC lines that react to what you did.
RECOMMENDATION (CS3+)
- Every stall: PROPOSAL 6-8 fixed rows + 1 "this week" row from a seeded rotation (same for everyone, Monday UTC like cravings, shown 2 weeks ahead; an old special moves to a permanent "also" list after 4 weeks).
- Restock: basics NEVER sell out. Soft cap per player PROPOSAL 20 of a kind per day, shown "20 left today", then a polite "come back tomorrow", reset 00:00 UTC; no streaks.
- Goods: cooper = working tavern pieces; mason = blocks + styles (+ dye pot, glass); weaver = hats + dye wash; smith = Forge panel + potion/key; parcel counter = packs with odds on the card. Existing price rules; nothing for real money.
- Declutter: at most 4 stall props in one camera view; a stall shows its name only within 3 cells (Q5); one shared market-bench model with a coloured awning per trade.

## Q5 NAMEPLATES + CROWD READABILITY (ST3-3)
Findings
1. Search found nothing for the five games [s: none]. Generic threads show players asking to hide nametags (Minecraft realms, Vintage Story, BeamMP, Luanti, Gimkit) [s: those pages]: tags crowd busy scenes.
2. Habbo-like crowded rooms use stacking chat bubbles [known]; Growtopia shows name plus title above the head [known]. Both get hard to read at about 10 avatars [inferred].
3. Techniques that work [inferred]: distance fade, plates only near the camera centre, own name never shown, one line max (a title icon replaces extra text), NPC plates only on approach or tap.
LOVE: names when you need them, a clean own avatar. HATE: overlapping plates, long titles, plates through walls.
RECOMMENDATION (ST3-3)
- Players: one line, name only (title as a 12 px icon left of it); PROPOSAL max 8 plates at once, nearest first; full inside 6 cells, fading to 0 at 12; depth-tested like the realm target frame (no x-ray); a chat bubble replaces the plate while talking (4 s).
- NPCs and guests: no permanent plates; a plate shows within 3 cells or on tap/hover (order marker unchanged; the orders strip stays the only place for order details).
- Settings > Controls (existing screen, no new HUD button): "Names: Near / All / Off", default Near; reduced motion = no fade animation.
- Event or friend colour only on the icon, never a long label.

## Order of build (proposal)
1. ST3-3 nameplates (small; the square and stalls reuse it). 2. GP3-5 tool sweeps. 3. CS3+ stalls. 4. WG8 pond. 5. SH1 dyes, then SH4 glass (needs the dye pot).

Sources (search snippets 3 Dec): stackup.org Early Access Review Travellers Rest; fabbytec.substack.com Travellers Rest review; steamah.com Growtopia farmable info; habborator.org Scripted Furni; help.habbo.com Habbo Couture; minecraft.net craft-colourfully-dyes; terraria.wiki.gg Paint; stardewvalleywiki.com Travelling Cart; thegardenpath.wiki.gg Travellers; mcreator.net 5x5 pickaxe; Minecraft feedback, Vintage Story, BeamMP nametag pages.
