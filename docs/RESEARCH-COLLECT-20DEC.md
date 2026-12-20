# What keeps players collecting (research, 20 Dec 2026)

Owner, 19 Dec: Growtopia's ruby, sapphire and crystal blocks look good and are hard to get. The jewel blocks, their hearts, the
plinth and the Sevenfold are built. Question now: what makes a player keep collecting? No code. Patterns only, never names or art.
Block recipes and looks are not repeated here (see `RESEARCH-RARE-BLOCKS-19DEC.md`).

## 1. What the five games do

| Game | What pulls the collector | Evidence |
| --- | --- | --- |
| Growtopia | A long splice tree; rare things cost several steps. A search tool with a charge time for hunting. One daily request, the same for everyone, and life goals that raise a player level. Rare blocks are also ingredients. Trading is the main social use. | [quest giver](https://growtopia.fandom.com/wiki/Crazy_Jim), [detector world](https://growtopia.fandom.com/wiki/GEIGERHILLS) (search extracts); own study `RESEARCH-DEEP-GROWTOPIA.md` |
| Pixel Worlds | Each new crossbreed is saved in a recipe book in ten tiers. Gem stones come from mine levels with better picks. A shared market. | [game guide](https://pixelworlds.wiki.gg/wiki/Game_Guide), [mine world](https://pixelworlds.wiki.gg/wiki/Mine_World) (search extract) |
| Cubic Castles | Gems are mined, not crafted. Achievements, seasonal events and build contests; some event pieces are kept scarce. | [block list](https://wiki.cubiccastles.com/index.php/Blocks), [achievements thread](https://forums2.cubiccastles.com/discussion/32404/achievements) (search extracts) |
| Travellers Rest | Reputation gives recipe fragments; a few fragments buy the recipe you choose. Trophy-style goals for decorations and special plants. | [Steam page](https://store.steampowered.com/app/1139980/) (search extract) |
| Habbo | Sold-once pieces make a room unique; badges for achievements; collector levels for full sets; rooms are the showcase. | [achievements](https://help.habbo.com/hc/en-us/articles/360011512900-What-Are-Habbo-Achievements), [collector levels](https://help.habbo.com/hc/en-us/articles/15691652213266-Collector-Levels-and-XP) (search extracts) |

Limits: several fan wikis refused automated reading, so parts rest on search extracts and our own earlier studies. None of the
sources measures why players stay. The "why" below is our reading of the mechanics.

Five pulls come back:
1. **A target of your own.** You know which thing you want next and what is still missing.
2. **Every outing moves it.** Ordinary play drops a part of it.
3. **Others see it.** The rare thing is worn, placed or shown.
4. **It is useful.** You build with it or make something better from it.
5. **It can change hands.** Spares have value (the strongest pull in Growtopia and Pixel Worlds).

What we do not copy: one-time sales and limited offers, paid chance, timers that expire, streaks, daily chores.

## 2. Where PocketBarrel stands

| Pull | We have | Missing |
| --- | --- | --- |
| Target | The Book (with recipes, silhouettes, stamps), about 20 trophy sets with missing lists, Try next | No way to say "I want THIS". The Jewels card shows the recipe but not how much of it you have. |
| Every outing | Mine, land, lake, crypt, splice; dowsing lantern | A part found for a jewel looks like any other crystal. |
| Others see it | Plinth, curio shelf and fish plaque (visitors see them), title and worn clothes on the player card | A passer-by in the square sees no treasure. The Sevenfold cannot stand on the plinth. |
| Useful | Jewels feed the Sevenfold; blocks have shapes | Jewels have no shapes of their own. |
| Change hands | Gifts of common things | No trade yet (server must own items first). |

The Book already has about a dozen tabs. More lists would not help, and the 14 Dec cut ruled out more boards and daily tasks.

## 3. Six next steps, ranked

### 1. Chase one thing (RB10; a small form of the old PW11 pinned wish)
- **Player does:** taps "Chase this" on a Book card (jewel, block, seed mix, trophy set member). One chase at a time. The card shows
  have / need for each part. When a part comes in, one line says so ("Crystal 14 of 24"). Try next puts it first.
- **Why fun:** every mine trip and every land visit now counts toward something the player chose.
- **Size:** S to M. three + a small pure shared function (parts still missing). Stored on the device, no SAVE bump.
- **Risks:** toasts on every crystal would nag: say it at the end of a trip, or at most once a minute. No reward, no timer.
- **Clutter:** none added on screen. No pin, no bar; it uses the one existing text slot and waits its turn.

### 2. Sevenfold on the plinth, and one treasure on your card (RB11)
- **Player does:** sets the Sevenfold (or any jewel) on the plinth; picks one treasure shown on the player card in the square.
- **Why fun:** the hardest thing in the game gets an audience, and others learn that it exists.
- **Size:** S for the plinth, S to M for the card (profile field, server deploy first).
- **Risks:** the client owns the bag, so a cheater can fake it: show it as looks only, never a ranking or contest.
- **Clutter:** none in play; one line on a card the player opens.

### 3. The jewel case: a set that fills up in the tavern (part of D24 / TP4)
- **Player does:** places one wall case; each jewel or setting ever made can be laid in its own velvet socket.
- **Why fun:** the collection is a thing in the room, not a row in a book. A full case is a sight for visitors.
- **Size:** S to M. shared showcase kind + three + art. SAVE bump (new furniture type).
- **Risks:** empty sockets must read as velvet hollows, not as a "3 / 7" counter (owner: finds, not counters). Jewels in the case
  leave the bag and come back on pick-up, as on the shelf.
- **Clutter:** none on the HUD. It takes wall space, so it must pass the wall overlap test.

### 4. Jewels you can build with (RB9, move it before RB8)
- **Player does:** cuts a jewel block into stairs, slabs and a small inlay floor with the Jeweller's saw.
- **Why fun:** a reason to make the same jewel a second and third time, and builds that visitors recognise.
- **Size:** M. shared + three.
- **Risks:** one jewel must never become more than its own worth: cutting gives pieces that join back into one. Check glow and
  draw calls on a phone.
- **Clutter:** none.

### 5. "Show me": the travelling Caller asks to see a piece (inside BIG-TAV-2)
- **Player does:** shows a guest one thing from the bag (it stays yours). The guest tells where one missing thing can be found and
  signs the guest book.
- **Why fun:** the collection earns a story and a lead, at the bar.
- **Size:** M (the Caller is already planned).
- **Risks:** must not become a daily task: no expiry, no streak, no money, the ask waits.
- **Clutter:** words in a speech bubble only; no board, no icon on the HUD.

### 6. Swapping spares (EC1, then EC7: already on the roadmap)
- **Player does:** trades a spare jewel or block seed with another player.
- **Why fun:** every duplicate becomes worth something, and players need each other. This is the biggest pull we lack.
- **Size:** L. server + shared + three.
- **Risks:** duplication and scams. Only after the server owns items, with the gates EC2 / EC11 / EC13. No gems or gold at first.
- **Clutter:** none until a player opens a trade from a player card.

## 4. Deliberately not proposed
Daily collect quests, login rewards, a museum with a counter wall, one-time or limited pieces, mystery boxes, drop rates that only a
pack can beat. They add chores, clutter or paid chance.

One thing to know: a Hearthstar block can come from a pack (0.2%, gems earned in play), and it is one of the two legendary inputs of
the Sevenfold. That stays inside the pack fairness rules, and Moonwell remains the road without luck.

## 5. Advice
Build 1 and 2 together: a chosen target and an audience, both small and both invisible on the play screen. Then 3 or 4 after the
owner has seen the jewels on a real phone.
