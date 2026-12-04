# GEM SIZES: payments drop as a few gems of different sizes (4 Dec 2026)

Owner 4 Dec: in Growtopia and Pixel Worlds gems come in sizes (6 gems = 1 long gem + 1 small gem); tavern payments should drop gems
that way: the gems come OUT OF THE GUEST as a few gems of different sizes whose values add up to the amount.
Links: EC14 (ground denominations, built 2 Dec), 2.26 GX7 coin chips, LF3 pay juice, RJ1-RJ3 gem beat (commit 0697e1d8).
ROADMAP rows: GS1-GS4 (under RJ3).

## 0. OWNER RULE (Manager, 4 Dec): sizes are LOOK ONLY

- The denominations (small / long / big gems) are ONLY for drops, payouts and pickups: a visual split of an amount.
- Prices, the shop, the castle-square stalls, the gem pill (purse), quests, rewards text, packs, the ledger: ALWAYS the small 1-gem icon
  and a plain number. Everything is priced per 1 gem, never in bundles of 5 or 25.
- The ladder never changes a price, a value, a reward, a balance number or a ledger entry. A split always adds up to the amount exactly;
  each piece pays its own value when it lands / is picked up, and the total is what the rule already paid.
- No save change (the split is computed on the fly from the amount; ground piles already store only the total, shared/src/gemStacks.ts).

## 1. Research (web, 4 Dec)

Wikis (fandom) answer 402 to fetches, Pixel Worlds and Cubic Castles had no usable search hits; what was found:

- GROWTOPIA (fandom Gems page, via search snippet): five dropped gem pieces by value: yellow = 1, blue = 5, red = 10, green = 50,
  purple = 100; "gems look slightly bigger as their value rises". Gem drop amount comes from the block's rarity (about +1 gem per 4 rarity).
  A drop is shown as a few pieces (the larger values first), pieces auto-collect when walked over. So: colour AND size per value, a
  1-5-10-50-100 ladder (decimal halves).
- PIXEL WORLDS: NOT SEEN (wiki blocked, no hits). From earlier research (RESEARCH-DEEP-PIXEL-WORLDS) gems drop from broken blocks as small
  coloured pieces that fly to the player; exact sizes / values not confirmed.
- CUBIC CASTLES: NOT SEEN (coins / cubits: no hits on drop look or split).
- Pattern we take (not the art): a short ladder, each step a different colour AND a bigger, different shape; drops are the fewest
  pieces, larger first; pieces fly to the player and each one clinks.

## 2. Our original ladder (already in the code since EC14, kept)

| value | name in design | colour (Endesga ramp dark/mid/light) | size (x base) | shape (GS2 target) | clink |
|---|---|---|---|---|---|
| 1 | small gem | blue: navy / sky / cyan | 0.55 | small round chip (the 1-gem icon of every price) | highest |
| 5 | long gem | green: forest / green / lime | 0.65 | LONG baguette / rod, twice as tall as wide | high |
| 25 | kite gem | violet: plum / orchid / rose | 0.80 | tall kite / shield cut | mid |
| 100 | big gem | amber: rust / orange / gold | 1.00 | wide round brilliant | low |
| 500 | crown gem | crimson: plum / crimson / red | 1.25 | heart or cluster of three | lowest + shower |

Why 1 / 5 / 25 / 100 / 500 and not Growtopia's 1 / 5 / 10 / 50 / 100: a x5 / x4 / x5 step gives the fewest pieces for our sizes
(tavern pays 3-30 gems: 6 = 5 + 1, 12 = 5 + 5 + 1 + 1, 30 = 25 + 5), and our crypt / mine boss piles reach several hundred (500 needed).
It is our own ladder; colours are Endesga and the ramps differ from Growtopia's order (theirs: yellow 1, blue 5).
Readability: colour alone is not enough on a phone (colour-blind, dark crypt), so size grows each step AND (GS2) each step gets its own
silhouette; the 1 stays the smallest and is the ONLY gem used on prices.

## 3. The split rule (pure)

- shared/src/gemStacks.ts `gemStacks(total, maxPieces)`: greedy over 500, 100, 25, 5, 1 (largest first, fewest pieces); totals under 1
  give nothing, fractions are dropped; when the split needs more than maxPieces, the first maxPieces - 1 stay and the LAST piece carries
  the rest (look = largest denomination not above that rest). Always sums exactly. Ground cap GEM_STACK_MAX_PIECES 12 (config).
- GS1 (built today) client/src/three/fx/gemBeat.ts `beatPieces(kind, amount, inAir)`: the tavern payment = gemStacks(amount, cap),
  cap = 8 a beat (BEAT_SPRITES_MAX), 1 for a 'small' (routine streak) beat, and never more than 16 sprites in the air (a full air = no
  pieces: the money settles at once). Examples: 1 = [1], 3 = [1,1,1], 6 = [5,1], 12 = [5,5,1,1], 30 = [25,5], 120 = [100,5,5,5,5],
  49 = [25,5,5,5,5,1,1,2*] (*the last piece carries the rest, looks like a 1). Tests: gemBeat.test.ts (examples + fast-check: sums
  exactly, <= 8 a beat, <= 16 in the air).

## 4. How it feeds the gem beat (built today, moneyFly3d.ts)

- BURST FROM THE GUEST: the pieces scatter from the payer in 120 ms (scatterOf), largest first; sprite 0 (the largest piece) carries the
  "+N" (the WHOLE amount, plain number); a small "+N" pops at the guest as before.
- FLIGHT: 40 ms stagger, bent arcs, 420-760 ms (unchanged). Each sprite wears ITS piece's baked small gem (gem-small-<denom>.png), the
  label sprite at full size, the rest at 0.75.
- COUNT-UP PER PIECE: each landing settles its own value, so the pill climbs piece by piece (a 6 lands as +5 then +1); money that found no
  free sprite rides on the next landing. pending() still holds back the not-yet-landed part.
- SOUND PER SIZE: each landing clinks at its piece's pitch (moneyChips TIERS pitch: 1 = 0.15 high .. 500 = 0.8 low) plus the RJ2 ladder
  semitone and wobble; at most 6 clinks a beat. The pill glow takes the landing piece's colour.
- Unchanged: anti-fatigue (join within 600 ms adds ONE sprite carrying the joined amount in its own look; small beats send one piece),
  reduced motion (no flight, "+N" by the pill, number at once), run pickups (createMoneyFly without payJuice: one labelled gem, whole amount).
- Fewer sprites for tiny payments than before (a 1-gem tip = one small gem, not a 3-sprite burst): intended, the honest split is the point.

## 5. The same ladder everywhere

- Ground: crypt and mine gem piles and 'gem' drops already lie as gemStacks pieces (EC14, gems3d.ts instanced, one mesh per denom).
- Realm, rooms: ground drops use the same gemLookOf; the realm is another coder's area today (no edits here).
- Pickup into the run pill (crypt / mine): GS3 = a per-piece clink at the piece's pitch via GemField.onArrive (EC14 open "tick" hook).
- Prices / pill / panels: never denominations (section 0).

## 6. OPEN / NOT SEEN

- NOT SEEN in a browser or on a phone: the sized burst (GS1) passed unit tests + type check only; a tester should pay a 6 and a 30.
- OPEN art (GS2): today the five gems share ONE faceted shape (gems3d.ts) and one small kite icon (gemIconBake.ts GEM_ICON_SMALL) and
  differ only by colour and size; the owner's "long gem" needs the per-size silhouettes of section 2 (code-built facets, bake the small
  icons again; critic + sheet per the art-quality rule).
- OPEN: Pixel Worlds / Cubic Castles drop details not confirmed (wikis blocked).
