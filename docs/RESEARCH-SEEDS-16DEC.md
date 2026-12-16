# From a seed to a place worth visiting · 16 December 2026

**Start with BV1b.** Give a keeper a small job on Your Land. Mark the dry end of a wooden bridge with a pair of red brick posts. The keeper can finish even if the harvest gives no seed. When friends can visit, the posts tell them where to land. This is a proposed playtest, with no new currency, quest screen or change to drop rates.

This is a source and workspace review. “Current” describes code inspected on 16 December. “Trial” means a proposed experiment for an existing [roadmap](ROADMAP.md) entry. None of the trials below has been run for this study. The references come from published descriptions, developer accounts and patch notes. They do not measure player retention. Pixel Worlds [describes a fresh start](https://apps.apple.com/us/app/pixel-worlds-mmo-sandbox/id1163755850), so older player guides are useful for gestures, with current availability checked separately.

The [Growtopia](STUDY-GROWTOPIA-15DEC.md) and [Pixel Worlds](STUDY-PIXEL-WORLDS-15DEC.md) studies cover recipe navigation, visits and mobile controls. The [seed art review](RESEARCH-SEEDS-LOOK-9DEC.md) covers icon shapes. This pass follows what happens to the harvest, including when a useful item leaves its owner's hands.

## 1. Let a player read the ground and the harvest

Ubisoft's [Growtopia overview](https://news.ubisoft.com/en-gb/article/3tCqgdSlsYhmaKvKl4vz3v/growtopia-creativity-abounds-in-ubisofts-mmo) describes breaking an object for a possible seed and growing more of that object. The surprise is how far the rule travels, even to a hat. In Pixel Worlds the community [crossbreeding guide](https://pixelworlds.wiki.gg/wiki/Crossbreeding) describes a visible response on a compatible planted tree when another seed is selected. Yet [update 2.1.90](https://steamcommunity.com/app/636040/allnews/) introduces a breedable scaffold that drops nothing when broken. A player can learn how to produce an item and still misunderstand what they can recover.

**BV1a · Read the seam.** The current [granite pass](../shared/src/realm/granite.ts) looks for eligible outcrops and adds shallow stone replacements. It can fall back to buried stone. The [entry code](../client/src/api/realmApi.ts) also handles returning gen2 land. A full palette or extensive edits can leave no safe location. The visible boulder and buried seam may have ordinary soil between them.

**Trial.** Give three people a fresh island each and ask them to find a second piece of granite after the first. Record where they dig next. If two walk away after seeing dirt, try a few matching flecks in the first rock's break effect pointing down. Only show them if granite remains below that column. Repeat on an old island with a tunnel, a planted bed and a mined seam. A reload must preserve all three. Log buried-only cases separately. A surface cue cannot help someone who never finds the first rock.

**BV1b · Two posts from one cross.** [The recipes](../shared/data/splice.json) include dirt plus turnip for clay and stone plus clay for brick. [Harvest](../shared/src/farm.ts) records a discovery even when the new block seed count is zero. Chaining the two crosses in a mandatory tutorial could strand a beginner after a perfectly successful clay harvest.

**Trial.** Start with one stone seed and one clay seed in a test save. Use either parent first. On the ripe plant, briefly reveal the two original materials on opposite sides of a brick bud. Ask the player to name both parents, harvest and place one block on each side of the entrance. [Brick is common](../shared/data/blocks.json), so the [base yield of two to four](../shared/src/config/farm.ts) covers both markers. Run both outcomes.

| Actual harvest | What must be possible |
| --- | --- |
| Brick blocks only | Finish both posts, undo the second and place it again. The Book knows the pair. No plantable brick shortcut appears. |
| Bricks and a seed | Finish the same job. Replant the seed on a fresh plot and harvest again. Reopening the Bag keeps seeds and bricks distinct. |

Check the starting quantities in the actual onboarding save separately. If a parent is missing, record the first reliable source and time to reach it. A random pack cannot be a prerequisite. Use Undo for the recovery check because [breaking a block](../shared/src/realm/punch.ts) has its own drop rules.

## 2. Tell a player what they can actually make

**BV1c · A purchase with a specific goal.** The [Pixel Worlds Steam listing](https://store.steampowered.com/app/636040/) advertises individual booster probabilities. PocketBarrel's [card](../client/src/ui/packsView.ts) explains ranks and lists possible contents. [The draw code](../shared/src/packs.ts) redistributes unavailable ranks, selects uniformly within a rank and allows repeats. Block and seed eligibility have separate flags. A picture of five seeds can easily imply five different plants.

**Trial.** Ask a keeper looking for clay to inspect the seed pack without buying. On the clay entry show what it grows, the chance on one draw and the chance to see it at least once. Derive the first probability `p` from the effective rank fraction divided by eligible entries in that rank. The second is `1 − (1 − p)^rolls`. For an illustrative 10% per draw, five draws give 40.95% for at least one. Round only for display. Recheck with a missing rank, an excluded seed and five identical draws. The last case must produce one stack of five. Ask whether five different seeds were promised. Keep the existing rank view if the extra detail makes that answer harder.

**D21 · A wet garden with full hands.** The [Pixel Worlds game guide](https://pixelworlds.wiki.gg/wiki/Game_Guide) describes selecting seeds from quick access. Here the Bag already supports pinning a pair, holding for details and double-tapping tools. The remaining risk is an action changing under a moving player.

**Trial.** At 360 px keep the bucket and watering can in the bar. Plant the final seed at the edge of water, immediately double-tap the can and tap the bed. Repeat with the bucket from the opposite bank. Check the plant, water cells and held model after each tap and after returning from the inn. A queued plant must never pour water. An empty slot must never substitute a punch. Record the first tap where the hand and action disagree.

## 3. Give clothing a job and a story

Growtopia's historical [Outfit of the Week](https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/926-outfit-of-the-week-for-growtopia/) gave players an audience for combining pieces. Pixel Worlds [describes growing clothing alongside furniture and tools](https://apps.apple.com/us/app/pixel-worlds-mmo-sandbox/id1163755850). Together these suggest testing whether a visitor can recognise a keeper's role through something the keeper grew.

**MI-10 and D24 · Dress the cook.** Current data calls `apron_seed` [Pinafore seed](../shared/data/spliceSeeds.json), its grown top [Cook's apron](../shared/data/clothing.json), and its collection [Brewmaster](../shared/data/clothingSets.json). Three names make a good test of whether players recognise one item.

**Trial.** Give a keeper the seed and ask them to dress for kitchen service. Show the finished apron hanging from the ripe plant for a moment. Follow them through harvest, equip and a real delivery. Ask an observer at phone size which player cooked, first at the hatch, then while carrying a dish. If the tray hides the only identifying detail, move the apron ties to the sides. Keep the guest response and tips identical in ordinary clothes. A staged seed proves the presentation only. Verify a reachable parent pair separately before advertising a collection route.

**RL1 · Protect a veteran's discovery.** The [general splice rule](../shared/src/spliceRule.ts) builds sorted pools. Adding one eligible result can change where an existing pair lands. Before testing a new crop with a matching display piece, capture the results of existing pairs and load a veteran save with a cross already growing. Harvest it after the content update. Reject any changed old result, including one whose Book name still looks right. Give the new branch a distinct route and compare both displays side by side in the same room.

## 4. Build together without sharing the keys

Growtopia's [World of the Day criteria](https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/933-world-of-the-day-for-growtopia/) ask for a current view of the world and credit for helpers, including contributors beyond the person placing blocks. Pixel Worlds [promotes player-built puzzles and worlds](https://apps.apple.com/us/app/pixel-worlds-mmo-sandbox/id1163755850). A useful form of collaboration is designing a route somebody else can actually read.

**BW1 → O9+W12 → 5.7 · The opposite bank.** [Survey checks](../shared/src/realm/surveyChecks.ts) already distinguish placed structures from terrain. Land visits and featured places are planned. Shared editing is outside this test.

1. Solo now, build a crossing with a different material on each bank. Start at the far end, hide the task card and walk home without jumping. Record gaps and mistaken turns even if the structure passes the geometry check.
2. Once read-only visits exist, let a visitor indicate one confusing turn with a temporary footprint. Only the owner places the correction. Return from the other direction. Pass if the visitor can now walk home, the footprint expires and the visitor's inventory has never changed.
3. For a future staff pick, let the helper opt into a route-testing credit on that revision. Declining must leave the build eligible. Replacing the bridge should retire its old preview and credit together. Check a blocked helper never becomes a contact link.

## 5. Put surprise in the scene

Ubisoft's [event timing note](https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/915-monthly-game-event-dates-in-growtopia/?mobile-app=true&theme=wiki) describes variable Carnival dates. Its [anniversary example](https://news.ubisoft.com/en-us/article/4DK7norq0bd49I9uwIxP26/celebrate-growtopia-with-an-exclusive-ingame-event) pairs scenery and outfits. Pixel Worlds' [Halloween announcement](https://steamcommunity.com/app/636040/announcements/) gave the new cloak and other returning community items different windows. A changing scene invites a second look. Different deadlines on one display make a purchase harder to judge.

**BEACH and MI-14 · The tide plays the room.** [Nella](../shared/src/beach.ts) already offers a shell chime and a shell lamp. The tide changes every 20 minutes. A separate weekly offer follows the lighthouse story. The tavern already has musical props.

**Trial.** Place a shell lamp beside a shell chime. On the first return after a new tide, let a moving reflection cross the wall and the chime answer once. Try both furniture orders, muted sound, two reloads, a missed week and a room with ten pairs. Allow one short effect per room visit after a change, with a still glow for reduced motion. No inventory change, backlogged concerts or interference with Nella's claim. Ask what changed outside. If nobody thinks of the shore, test the same reflection on the pier.

**5.3 before 5.8.** A later host could invite guests to arrange their own coastal corners in separate rooms and walk the route together. Test one solo host and one visitor who arrives after a tide change. Both can finish without owning the rotating offer. Keep entry free, with no stakes, random awards or required transfer.

## 6. Let a buyer see how the item works

The [Growtopia postmortem](https://www.gamedeveloper.com/business/two-guys-made-an-mmo-the-growtopia-postmortem) links early informal exchanges to frequent losses. In a later [developer Q&A](https://www.codedojo.com/?p=2597), Seth Robinson recalls how vending reduced conversation in trade worlds and gives a mixed assessment. Pixel Worlds [update 2.1.41](https://steamcommunity.com/app/636040/allnews/) also records a change to who could pick up restricted community items. Every route an item can take matters, including the floor.

**EC7 · One apron on duty, one for sale.** [Offer validation](../shared/src/trade.ts) already checks free copies and bound items. The current partner is local. Real transfers wait for EC1, EC2, EC11 and EC13. Offer the only apron while wearing it, then repeat with a spare. With two copies offered while unworn, equip one before settlement. Require the revised available quantity and new consent or a clean cancellation. Repeat with a bound furnishing moved to the floor. No recipient may gain it. Reconcile bag, wardrobe, room and ledger after returning.

**EC9 / 5.11 · A working sample.** After real trade and its checks, try a player stall next to a working shell-chime corner. The sample stays placed. Only a separate spare can be listed. Let a visitor hear it, inspect the offered item and return to the exact display after purchase. Remove the sample mid-visit and check the listing still identifies its own stock. Compare with a plain stall by asking buyers where they would use their purchase. Keep the display if more can explain the effect without asking the seller or opening chat.

**Decision for the next build.** Start by watching one new keeper build the two posts with zero seed return. If they wait for a seed they never earned, fix the harvest presentation first. If they cannot source both parents, fix the route before adding another recipe. The apron and tide trials can then reuse the same garden and inn trip. Public visits and trade retain their roadmap gates.
