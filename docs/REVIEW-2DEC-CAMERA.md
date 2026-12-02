# REVIEW 2 DEC (camera): d865ff6, 2dac4c8, 2d4dabb, 302a5da

Reviewer, read-only (code reading; no browser run). Scope: free camera rotation (yawCtl, cameraRig, input, inputRouter3d,
isoCamera, rotateControl3d, realmCamera, crypt3d, mine3d, settingsRows3d, prefs), PC mouse feel (mouseFeel, cameraRig),
furniture fade (occlusion, roomView.fadeBlockers, frameLoop3d), Q8 run stick (runSteer, inputRouter3d, runs3d).
Line numbers are for the working tree on 2 Dec.

## HIGH

### H1. The rotate control covers the corner stack (Worlds / Catalog / Build) on landscape phones and in the realm
- Where: client/src/three/core/rotateControl3d.css:2-11 (`right: 8px; top: calc(112px + safe-top)`, 3 x 44 px + 2 x 4 gap = 140 px tall,
  so y 112..252), client/src/three/core/hud3d.css:267-294 (corner stack, 52 px discs, `bottom: 12px` from 681 px wide),
  client/src/ui/ui.css:407-416 (`.side-buttons` right = `--edge` 8 px + safe-area-inset-right, z-index 2).
- Failing scenario: 780x360 landscape (the default Joystick layout). Stack = 3 x 52 + 2 x 6 = 168 px, so y 180..348. The compass
  (y 160..204) and turn-right (y 208..252) sit on Worlds (180..232) and the top of Catalog (238..). Same right edge, same z-index 2,
  and the rotate control is appended to #ui later (main.ts:302, after the HUD), so it wins: a tap on Worlds turns
  the room or resets it. 844x390: overlap y 210..252. Realm (Build slot hidden, stack 110 px, y 238..348): turn-right still covers
  the top 14 px of Worlds. Also the control ignores safe-area-inset-right, so on a notched phone in landscape the two columns no
  longer line up and the control sits under the notch.
- Fix: for short screens (`@media (max-height: 500px)`) lay the control out as a ROW (turn left / compass / turn right) under the
  top bar to the left of the Menu disc, or put it left of the corner stack (`right: calc(var(--edge) + 52px + 8px + safe-right)`).
  Add `env(safe-area-inset-right)` to `right` in every case. Check 780x360, 844x390, 667x375 and the realm.

## MED

### M1. Q8 port: in the crypt and the mine (Controls: Same) a tap or hold in the stick zone does nothing
- Where: client/src/three/core/inputRouter3d.ts:128 (run mode forced to 'both' under Same), :113 (stick always allowed in runs),
  :133 (`if (h.mineOrCrypt()) return;` in tapWalk); client/src/three/core/stick3d.ts:95 (own() takes every touch in the zone),
  :76 (a short tap only calls tapWalk).
- Failing scenario: phone landscape, crypt. A slime is in the left 40 % of the screen (in landscape that is the whole height; in
  portrait the lower 45 %). Tap it: the stick takes the finger, the tap goes to tapWalk, tapWalk returns: no hit. In the mine a
  press on a block there never digs (hold = the stick walks). Before 302a5da the run's own press got these taps (stickMayTake was
  false in runs under Same). NOTES:4497 calls it intended ("the action buttons act"), but "clicking fast is the game" (BRIEF 10) and
  enemies, chests and blocks come from every side, so a big part of the screen is dead for acting.
- Fix: in a run, forward a short stick tap as a normal run tap: `tapWalk: (at) => { const rn = h.runOn(); if (h.mineOrCrypt() && rn)
  { if (rn.press(at)) rn.release(at, true); return; } ... }` (or whatever the run's tap entry is); or make the run stick zone smaller
  (bottom-left quarter only). Owner call if the dead zone was wanted.

### M2. The session yaw is not shared: each camera reads it once at boot, and the last one to move wins the reload
- Where: client/src/three/core/cameraRig.ts:61-62 and client/src/three/realm/realmCamera.ts:38-39 (`new YawCtl(sessionYaw())` once);
  the four cameras are all built at boot: main.ts:100, crypt3d.ts:98, mine3d.ts:97, realm3d.ts:125. Nothing re-reads sessionYaw() on
  entering a run or the realm (crypt3d.ts:193-194, mine3d.ts:229-230 only setBounds / jumpTo).
- Failing scenario: turn the tavern to the back view, enter the crypt: the crypt shows its own (boot) yaw, not the tavern's. Turn the
  crypt, die, return: the tavern is as it was, but sessionStorage now holds the CRYPT yaw (rememberYaw from the crypt rig), so a reload
  opens the tavern at the crypt's angle. Contradicts NOTES:4533 ("every room, run and the realm start at it") and the header of
  core/cameraPrefs.ts.
- Fix: add `syncYaw()` to CameraRig / VoxelCamera (`yawCtl.yaw = yawCtl.goal = sessionYaw(); vel = 0`) and call it where a run starts
  a floor / the realm is entered and when a run hands back to the room; or keep ONE module-level YawCtl shared by all four cameras
  (only the active one calls update()). Test sketch:
  ```ts
  // cameraPrefs: rememberYaw(2); const a = createCameraRig({x:0,z:0}); a.turn(1); /* crypt rig built at boot: */
  // const b = createCameraRig(...) created BEFORE a.turn -> expect(b.yaw).toBe(sessionYaw()) fails today
  ```

### M3. Furniture fade: per-frame scan with garbage, and every set change re-merges the whole room
- Where: client/src/three/room/roomView.ts:198-213 (fadeBlockers), :178-194 (rebuildBatch), client/src/three/core/occlusion.ts:28-31
  (four new arrays per call), client/src/three/room/mergeStatic.ts:22-50 (toNonIndexed + mergeGeometries for EVERY item).
- Failing scenario: a built-out room (100+ items). While the fade set is stable, fadeBlockers runs every frame (the FADE_MIN_MS gate only
  starts after a change) and allocates 4 arrays per floor item (400+ arrays a frame). Walking along a row of tall pieces changes the set
  up to ~6 times a second (FADE_MIN_MS 160), and each change rebuilds both batches from all item geometry: a visible hitch on a phone
  (owner: everything must feel smooth). Side effect the tester saw (FIXLIST TESTER 2 DEC EVENING (5)): the bar / hatch fade whenever
  you stand behind the bar, i.e. the tap stand and register go see-through exactly while you pour and serve.
- Fix: (a) slab test with scalar code or module scratch arrays; (b) skip the scan unless the avatar moved 0.1 unit or the yaw moved
  0.02 rad; (c) keep fade candidates (items taller than OCCLUDE_AVATAR_Y) OUT of the merged batch and draw them as their own meshes all
  the time, so a fade only swaps the material (no re-merge); (d) owner call: never fade working pieces (bar pieces, register,
  tap_stand, serving hatch) or only fade when the avatar is fully hidden.

### M4. Two-finger twist cannot start in the stick zone; landscape players have no clean way to turn
- Where: client/src/three/core/input.ts:98-101 (a touch the stick owns is never half of a pinch), stick3d.ts:95, moveMode.ts
  STICK_ZONE_W 0.4 / STICK_ZONE_TOP_PORTRAIT 0.55.
- Failing scenario: phone landscape (Joystick by default; the stick zone is the left 40 % of the full height). Two thumbs twist (left
  thumb left half, right thumb right half): the left thumb becomes the stick and walks the avatar, the right thumb is a plain press
  (pan or hold-walk after 300 ms). No twist, no pinch. With H1 the rotate buttons are also under the corner stack there.
- Fix: in input.ts, when a second non-owned finger lands within ~150 ms of an owned stick finger that has not moved TAP_MOVE_PX,
  ask the stick to release that pointer (`stick.release()` + `owned.delete(id)` + `pointers.set(id, start)`) and start the pinch /
  twist with both. Or accept and document: twist only in the right 60 %, and fix H1 so the buttons are reachable.

### M5. A second finger commits a build drag (and ends a pour) instead of twisting the room
- Where: client/src/three/core/input.ts:103-106 (`if (down?.claimed) h.release(down.last, false)`), inputRouter3d.ts:191,
  build3d.ts:288-304 (release with a moved drag places the item where it is, or cancels with a toast).
- Failing scenario: build mode, drag a table with one finger, put a second finger down to twist the room (the reason rotation was
  added: "you cannot build without it"): the table is placed at the half-way cell (or snaps back with "It does not fit there"), and
  the twist starts. In the tavern a held pour is released early (same path; pre-existing with the pinch).
- Fix: for owner 'build' cancel the drag (placer.cancel(), no toast) instead of placing it, or keep the claim and ignore the second
  finger while a build drag is live (the rotate buttons and Z / C still turn). Small test: input.ts hooks with a claimed press,
  second pointerdown -> expect release(at, false) to map to a cancel in build3d.

## LOW

- L1. Snap setting in a run: Settings -> 'Snap to quarters' calls only the room rig's snapNow (main.ts:224, settingsRows3d.ts:97); a
  crypt / mine / realm camera left between quarters stays there until the next gesture. Fix: `snapNow: () => (runOn() ?? rig).snapNow()`
  (needs snapNow on RunInput).
- L2. A spin can stick on the wrong camera: the spin target is looked up again at release (rotateControl3d.ts:58-63 `target().spin(0)`,
  input.ts:257-260 -> inputRouter3d.ts:229 `(h.runOn() ?? rig).spin`). Hold C in the crypt and die (or Leave) while holding: keyup
  stops the ROOM rig, the crypt rig keeps `spinning = 1` and the next crypt visit spins on its own. Fix: remember the camera at spin
  start and stop that one; also stop every camera's spin on run start / end.
- L3. Pinch and twist ignore an open panel: input.ts:157-168 has no `h.blocked()` check, while inputRouter3d.ts:230 says "a panel open
  ... never gets here". On a PC/tablet with a side panel, two fingers on the visible room still turn it and call walked().
  Fix the comment or add the check (zoom was already unblocked before).
- L4. Z / C turn with modifiers and with a panel or the menu open: input.ts:262-272 ignores ctrl/meta/alt, so Ctrl+C (copy) and Ctrl+Z
  turn the room. Fix: `if (e.ctrlKey || e.metaKey || e.altKey) return;` like runSteer.ts:63.
- L5. Middle-drag in a run pans the hidden ROOM rig (input.ts:148-150 -> inputRouter3d.ts:239-243 `rig.pan`): back in the tavern the
  view is off. Fix: ignore pan when `h.runOn()`.
- L6. A pan interrupted by a second finger never gets panEnd (input.ts:103-111), so cameraRig `panning` stays true (cameraRig.ts:145-155)
  and the glide is skipped until the next pan. Harmless; call `h.panEnd?.()` when `down.panning` there.
- L7. Two rotate buttons held at once share one timer / `held` (rotateControl3d.ts:55-75): releasing one stops the other's spin.
- L8. Per-frame garbage: cameraRig.update makes ~6 small objects a frame (shown, shownVel, smoothDamp / smoothZoom results);
  realmCamera.toCamera() and toScreen() allocate a Vector3 per call (realm3d.ts:492 every frame, realmInput3d.ts:150/262);
  runSteer.update builds keysDir and `{ ... }` objects every frame. Small, but the brief asks for smooth phones.
- L9. Fade materials: one clone per source material in a module WeakMap (roomView.ts:41-53), never disposed; bounded by the number
  of distinct materials, so not a real leak. Glow / flame parts (staticMeshes excludes userData.dynamic) do not fade, so a faded lamp
  keeps an opaque glass.
- L10. Crypt walls at free yaws: cryptMap3d.ts:247 cutKey uses `g.x.toFixed(2)`, so during a spin or twist every frame rebuilds the wall
  instances; cryptLayout.ts:140-144 frontWall switches on |g| > 0.2, so whole rows of walls pop between full and front height at those
  angles. Mine uses toFixed(1). Fix: hysteresis or a smooth height by |g.x|, |g.z|.
- L11. CLAUDE.md:308 contradicts itself: "FREE ROTATION ... PC right-drag and Z / C (held = spin) ..." then the old "PC: right-drag or Z / C
  turns (eases to a quarter view)". Drop the old phrase. (Memory file clean-ui-growtopia "no camera turn buttons" is now superseded too.)
- L12. Pinch spread of exactly 0 at the second pointerdown (two fingers on the same pixel) sets pinch = 0 and the pinch / twist never
  starts for that gesture (input.ts:108, :157). Theoretical.

## Checked and fine
- Camera-relative stick / WASD: moveMode.groundDir (moveMode.ts:95-101) is the live camera forward and its right turn; verified
  algebraically at yaw 0, 90 and in general; used by stickWalk3d.ts:106, runSteer.ts:103-104, realmInput3d.ts:263. Right at any yaw.
- Pan: isoCamera.panGround (isoCamera.ts:87-91) right = (cos, -sin), up = (-sin, -cos) / sin(pitch); correct for any yaw.
- Tap, hold-walk, block ghost, build drag, lake cast: all raycast from rig.camera; camera matrices are at most one frame old after a
  rotate() (place() then render).
- Twist sign: clockwise screen twist -> yaw grows -> the room turns clockwise; right-drag right -> yaw falls -> near floor follows the
  mouse. angleDelta handles the -pi/pi wrap; the dead zone gathers signed wobble so a pinch does not drift into a twist.
- YawCtl: no NaN path (dt 0 guarded in the drag branch; springAngle with dt 0 is identity); the yaw is unbounded but nearestQuarter,
  nearestStartYaw and wallsYaw work for any turn count; sessionStorage read is guarded by Number.isFinite.
- Snap: rotate/drag follow 1:1 and settle on the nearest quarter on release; nudge goes a whole quarter; spin(0) settles; frame() frames
  at the goal yaw.
- Listener hygiene: blur ends turn, middle pan, pan, claimed press, twist and key spin (input.ts:239-253); rotate control and stick stop
  on blur (rotateControl3d.ts:78, stick3d.ts:81-82); runSteer clears keys on blur (runSteer.ts:68). pointercancel ends the twist.
  All are one-time setup listeners (singletons), so not-removed is fine.
- iOS / Android: canvas touch-action none (stage.ts:28), wheel listener passive:false with preventDefault, viewport meta no-zoom,
  rotate buttons touch-action none + pointer capture + preventDefault.
- Wall cut-away at free yaws is continuous (world.ts:273-279; itemPose backWallsShow); the critically damped spring never overshoots,
  so no flicker at the threshold.
- runSteer: dungeonNavGrid is cached per blocks array (shared/src/dungeon/grid.ts:31-53) and the mine copies blocks on a dig
  (mineStep.ts:130, :181), so the cache is never stale and the per-frame grid() call is cheap; click_point to a halted run is dropped
  (crypt3d.ts:177-179); By place gets NO_STICK so nothing doubles.
- Fade: a moved / rotated item gets a new model entry (roomView.ts:113-123), so the cached box is never stale; a room change clears the
  set; hidden (moving) items never fade.
- Rotate control: hidden under phone side panels and in crypt / mine; the menu popup (z 30) and the bag drawer (z 7) draw over it;
  portrait 360x780 has no overlap (control y 112..252, corner stack from y ~528).
- Prefs: cameraSnap parsed strictly (`=== true`), default false, read before any camera exists (main.ts:81).
