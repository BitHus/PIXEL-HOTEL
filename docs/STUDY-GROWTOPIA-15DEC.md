# Growtopia study | From a risky tap to a room worth showing

15 December 2026. Read with the [existing play checks](COMBO-COVERAGE.md) and [active roadmap](ROADMAP.md).

## Evidence and limits

[Ubisoft's account of player creativity](https://news.ubisoft.com/en-us/article/3tCqgdSlsYhmaKvKl4vz3v/growtopia--creativity-abounds-in-ubisofts-mmo) describes planting two different seeds together, harvesting materials for personal projects, building trading places and playing community mazes. This connects three decisions. What can I risk, what will I make, and who will see it?

[The official game overview](https://www.ubisoft.com/en-us/games/growtopia) gives examples of collaborative building and games made by players. It supports the idea that a build can be a destination. It gives us no basis to predict visit rates here.

Some [individual iPhone reviews](https://apps.apple.com/us/app/growtopia/id590495115?platform=iphone&see-all=reviews) describe bots and frustrating trading worlds. This is self-selected feedback. Use those stories to design tests for interrupted visits and noisy hubs. They cannot establish how common the problems are.

The [deep pass](RESEARCH-DEEP-GROWTOPIA.md) and [media pass](RESEARCH-MEDIA-GROWTOPIA.md) flag gaps in their access to primary material. This pass uses the publisher for the broad loop and our own rules for every interaction below. It makes no claim about current Growtopia odds, recipes, rarity math or prices.

## Five experiments in play order

### 1. SG5 / FH-B | Give the second seed a deliberate tap

**Built in this batch, S.** PocketBarrel's [shared decision](../shared/src/spliceAsk.ts) already distinguishes an unknown pair or a rare ingredient or result from a routine repeat. The room dialog existed. The [3D land action](../client/src/three/realm/realm3d.ts) went straight to planting.

Read the target plant at its actual height. Show the seed used from the bag and the time. Keep a new result unnamed. A player should be able to try a pair and back out without spending anything. Avoid promising a seed drop. A familiar common pair stays fast.

Play check. Plant dirt, try turnip, cancel, then confirm. Compare the bag before and after each action. Repeat with a discovered common pair, a rare pair, a held gesture and a plant that ripens while the question is open. Check that walking to a distant plant never asks twice or spends a different seed.

### 2. D21 | Find the entry you just learned

**Next, S, client.** The [Book](../client/src/ui/bookPanel.ts) can already draw found pairs and partial clues. After a discovery is recorded, offer a one-time jump from the discovery message to that exact Book entry. Use the existing found key and clear the jump on dismissal. Keep the current filter when the player returns.

Play check. Discover two pairs in succession. Each jump should land on the matching recipe, even if the player was reading Fish. Dismissing a message must leave the current tool alone. Never infer discovery from owning a traded result.

### 3. RL1 | Show where the same starter seed can lead

**Next, S to M, client.** Let a player choose an ingredient in a known Book pair to highlight other discovered pairs using it. This gives common seeds a second use in an experienced player's planning. Filter only the player's known subset. Count each pair once, whichever parent was planted first.

Play check. With one known pair and three hidden branches, no branch count or grey target may disclose the hidden routes. With two known uses, both should be reachable and Back should restore the first card. Test this before adding another rarity tier.

### 4. 5.7 / PK1 | Give a visitor a way back from a course

**Later, M, after moderated visits.** From a featured build, let visitors rehearse the advertised route and return to the same entry stone. Preserve the selected listing when leaving. Use an existing allowed entrance and a fixed action label. The host should never have to stand at the door explaining resets.

Play check. Enter from a filtered list, miss the final turn, retry, then leave. If the owner closes the room mid-run, fall back to the list. Never reset other visitors, alter anyone's blocks or award a completion for returning.

### 5. EC7 | Recover the outcome of an interrupted exchange

**Later, M, behind the trade gates.** Test losing connectivity just after the final tap. On return, reconcile the existing session and receipt before offering another exchange. Show a pending state while the outcome is unknown. A local timeout alone must never say that items were returned.

Play check. Use [the two-account path](PLAN-ONLINE-TEST-2ACC.md) with a completed exchange, a cancelled one and a delayed response. Compare both bags with the recorded result. If the existing API cannot resolve the last outcome, record that dependency for the server owner. Do not retry the transfer automatically.

## Decision

Keep discovery useful to the builder before making it visible to strangers. Reject compulsory trade hubs, visitor-count rewards and purchases that accelerate a seed timer. The first three experiments can be evaluated alone on a phone. Public visits and exchanges need moderation, independent accounts and explicit rollout gates.
