# PLAN SERVING LOOP (4 Dec 2026, ui worker)

Owner 4 Dec: "the thing you tap to give beer, the gameplay loop must be good and look good: very important."
Scope: the 3D tavern serving loop from a guest ordering to the coins coming in (client/src/three/tavern/pour3d.ts,
tavernLife3d.ts, ui/ordersStrip.ts + its CSS). Rules (shared/src/pour.ts, tray.ts, tavern.ts) and numbers are NOT changed here;
ideas that would change them are marked OWNER OPEN.

## 1. THE LOOP TODAY (read from the code, phone 360x780 / 412x915)

| Step | What the player does | What the game shows (before this batch) |
|---|---|---|
| 1 Order | nothing | guest marker over the head (cream ball + the 3D drink), an `order` pop sound, a chip in the ORDERS ROW (bottom left above the hotbar on a phone, ring = patience) |
| 2 Take it | TAP the guest or the chip (tap 1) | chip turns candle (queued), the avatar walks to the taps |
| 3 Pour | HOLD anywhere ~1 s (hold 1) | hint pill "Hold anywhere to pour" (inline style, 14 px, square box); only while pressing: a 14 x 84 px square bar (amber fill, green band) |
| 4 Release | let go | a toast at the bottom ("Perfect pour! Tap a guest who wants it."), clink or cheer sound; mug in the avatar's hand |
| 5 Carry | TAP the guest or the green chip (tap 2) | chip green + bob, guest marker pulses; the avatar walks over |
| 6 Served | nothing | clink sound only |
| 7 Paid | nothing (automatic) | denomination gems rise at the table, a "+N" chip flies into the gem pill, the gain popup with the split (+menu, +seat) |

Count: 2 taps + 1 hold per order (Grab all / Serve all handle a whole round in 2 taps + 1 hold per mug).

## 2. FINDINGS

1. GAUGE NOT SEEN BEFORE THE PRESS: the target (green band) only appeared once the finger was down, so a first pour is a blind guess. The gauge was a hard-edged 14 x 84 box in inline styles, off the ONE LOOK tokens (no radius, no ring, no drop), and always amber whatever the drink.
2. NO "NOW!" CUE: nothing changed when the fill entered the perfect window; the only cue was the gurgle pitch.
3. GRADE FEEDBACK FAR FROM THE EYE: the grade was a toast at the bottom of the screen while the eye is on the tap. A perfect pour (the skill moment, +10% tip) had no visual at all at the tap, only the cheer sound.
4. SERVED IS SILENT TO THE EYE: the mug landing on the table had only the clink.
5. EMPTY TAP IS A DEAD END: "Tap is empty" / "ran dry" / "stash has no ..." toasts told the player what to do but gave no way to do it; they had to find the tap stand or the hatch.
6. TRAY MUGS UNDER 44 PX: the mugs on the tray in the orders row are buttons (a tap hands the mug to the best open order) but were 28 x 28 px touch boxes.
7. B / T LETTERS on the chips (bar / table) are cryptic for a new player (OPEN: needs two tiny icons, artist).
8. GUEST MARKER READY STATE is a scale pulse only; at phone zoom a green ring would read faster (OPEN, 3D marker in guests3d.ts).
9. The coin end of the loop is already juicy (rising gems, flying +N chip, split popup, coin clinks): kept as is.
10. Sound coverage is complete (order pop, pour start, gurgle rising with fill, clink / perfect cheer, serve clink, coins): kept.

## 3. THE IMPROVED FLOW (done in this batch, client only)

- POUR GAUGE R2 (pour3d.ts + pour3d.css + pure pourLook.ts): as soon as the avatar waits at the taps, ONE gauge stands over the tap stand: a cue pill + a rounded glass (30 x 96, ink well, cream rim) with the green perfect band (from pourRangeOf, so the Keen eye skill widens it) and the drink rising in ITS OWN colour under a foam cap.
- THE CUE SAYS WHAT TO DO NOW: idle "Hold anywhere to pour" (desktop "Hold to pour (or Space)", breathing), filling "Fill to the green", in the window "Let go!" (green pill, the glass rings green and grows 8%, a 12 ms buzz on a phone), past it "Too full!" (red pill, red rim, foam spills over the top).
- GRADE POP AT THE TAP: on release a word pops over the tap and rises away in 1.1 s: "Perfect!" (butter, 26 px, warm glow, "+10% tip" in green, 30 ms buzz, 10 gold flecks from the tap) or "A bit short" / "Spilled a bit" ("No tip"). The toast now reads "... Now tap the guest who wants it." (the next step).
- SERVED PUFF: foam over a mug, steam over a plate, where the order lands.
- EMPTY = ONE TAP TO FIX: tap empty / ran dry toasts carry a "Taps" button (opens the Taps panel), stash empty / ran dry a "Stash" button.
- TRAY MUGS 44 PX: each tray mug has a 44 x 44 touch box (28 px picture, padding, the row keeps its height) and the tray group has a faint green ring (the same green as a ready chip, so the eye pairs mug and order).
- Clamp: the gauge never goes under the top HUD (104 px) or off the sides. Reduced motion: no breathing, no growth, the grade word only fades.

## 4. NEXT (not done; who)

- OPEN ui + artist: bar / table badge icons instead of B / T (two 12 px glyphs: stool, table).
- OPEN coder (3D): guest marker green ring when the tray can serve that guest (guests3d.ts markers), and a short "on its way" arc of the mug icon from the chip to the guest when a carry starts (needs the guest's screen point; tavernLife3d serveTap).
- OPEN tester: see section 6.

## 5. OWNER OPEN (rule or number ideas, not built)

OWNER 4 Dec: YES to 1 and 2 (2 as LOOK ONLY) and to the same-model icon rule; built the same day (coder, NOTES SERVING LOOP 4 DEC): one-tap carry behind ?autocarry=1 / Settings 'One-tap carry' (default off; it carries to the tapped guest whenever no further pour is queued, also when others want the same drink), green ready ring, carry arc, the streak badge. 3 (pour speed) stays open.

1. ONE-TAP CARRY: when the poured mug belongs to the guest you tapped in step 2 and nobody else waits for that drink, carry it at once (2 taps + 1 hold becomes 1 tap + 1 hold). CLAUDE.md 9 says "tap the guest or its chip to carry exactly one mug", so this is the owner's call. Suggest: try behind a flag (?autocarry=1).
2. PERFECT STREAK: 3 perfect pours in a row show a "x3" streak on the grade word; the tip could grow (+10% / +15% / +20%, capped) or stay the same (look only). A ranked number change = balance check first.
3. POUR SPEED: POUR_FULL_MS 1000 with the window 0.85 to 1.15 gives a 300 ms target; fine for a first pour, maybe 250 ms at renown rank 3+ for a skill feel (number change).

## 6. TESTER CHECK (no browser was used for this batch)

At 360x780 and 412x915 (night and day), new game, tavern:
1. Tap a guest: the gauge (cue pill + glass with the green band) shows over the tap stand when the avatar arrives, not clipped by the top bar, the guide card or the screen edge, not covering the avatar's face.
2. Hold: the drink rises in the drink's colour; in the band the cue says "Let go!" and the glass rings green; past it "Too full!".
3. Release in the band: "Perfect!" + "+10% tip" pops over the tap, gold flecks, the toast below; release early / late: "A bit short" / "Spilled a bit".
4. Tap the guest: the foam puff where the mug lands; the coins as before.
5. Empty a tap (serve until it runs dry): the toast has a "Taps" button that opens the Taps panel.
6. Two mugs on the tray (Grab all): each tray mug is easy to tap (44 px), the orders row keeps its height and does not cover the hotbar or the toast.
7. Reduced motion on: no breathing, no growth, the grade word fades.
