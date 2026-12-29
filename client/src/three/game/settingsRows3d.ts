import { thumbHint } from '../core/thumbs.ts';
// SETTINGS ROWS (3D, split out of main.ts, NOTES MAIN SPLIT): the main page's own rows in Menu > Settings. addMenuExtras3d: the late rows (sound, debug stats, save file, cave debug). Called once, at the place in
// the wiring where they used to be added, so every group keeps its row order (Effects: Effects; Controls: Welcome back card, Quick break,
// Controls, Move with; Debug: World mode, before the start-bar rows). Device prefs only (api/prefs.ts, storage), no game rules.
import type * as THREE from 'three';
import { CASTLE_SQUARE_ENABLED, HOE_ENABLED, MINE_CAVES_ENABLED, SWEEP_ENABLED } from '@pixel-hotel/shared';
import { caveMineDebug, setCaveMineDebug } from '../../api/caveDebug.ts';
import { previewName } from '../../api/previewStorage.ts';
import { setSquareDebug, squareDebug } from '../square/squareFlag.ts';
import { loadPrefs, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { autoCarryOn } from '../tavern/serveLoop.ts';
import { cameraSnap, setCameraSnap } from '../core/cameraPrefs.ts';
import { calmControls, loadCalmControls, toggleCalmControls } from '../core/calmControls.ts';
import { watchContextLoss3d } from '../core/contextLoss3d.ts';
import { canVibrate, setVibrationOn, vibrationOn } from '../core/haptics3d.ts';
import { type DebugStats3d, setupDebugStats3d } from '../core/debugStats3d.ts';
import type { GameMenu } from '../core/gameMenu3d.ts';
import type { MoveModes3d } from '../core/inputRouter3d.ts';
import { MOVE_MODE_LABEL, thumbsChoice } from '../core/moveMode.ts';
import { type EffectsLevel, type Particles3d, readEffects, writeEffects } from '../core/particles3d.ts';
import { nextQualityPref, qualityRowLabel } from '../core/quality3d.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { crashCount, problemReport } from '../core/crashGuard3d.ts';
import { setupSaveFile3d } from '../core/saveFile3d.ts';
import { WORLD_MODE_KEY, type WorldMode } from './oneWorld.ts';
import { timingsText } from './stepTimings3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { RESET_TEXT, resetForNewGame } from '../../api/accountReset.ts';
import { sessionToken } from '../../api/cloudSave.ts';
import { askResetAccount } from '../../ui/resetAccountSheet.ts';

export interface SettingsRows3dHooks {
  /** I AM STUCK: back to the entrance of the place you are in. */
  stuck(): void;
  menu: GameMenu;
  storage: SaveStorage;
  toast: Toast;
  particles: Particles3d;
  welcome: { off(): boolean; setOff(off: boolean): void };
  letter: { off(): boolean; setOff(off: boolean): void; openNews(): boolean };
  worldMode: WorldMode;
  modes: MoveModes3d;
  /** Lets go of the stick (a changed control drops a held stick). */
  releaseStick(): void;
  /** TWO THUMBS: Tap only or the hand changed (the HUD body classes follow). */
  thumbsChanged?(): void;
  /** The camera turn setting flipped to Snap: the room rig settles on a quarter view. */
  snapNow(): void;
  /** ST3-3: the 'Names: Near / All / Off' row (people/nameplateWire3d.ts). */
  names: { label(): string; cycle(): void };
}

/** Adds the rows; returns the live Quick break and Sweep prefs (the realm and the room blocks read them). */
export function addSettingsRows3d(h: SettingsRows3dHooks): { quickBreak(): boolean; sweep(): boolean } {
  const { menu, storage, modes } = h;
  // I AM STUCK (23 Dec): first in Controls, a row and never a HUD button. A run has its own in the run bag (ui/runBar.ts).
  menu.addSetting(() => 'I am stuck', () => {
    menu.close();
    h.stuck();
  }, 'Puts you back at the entrance of this place. You lose nothing', 'Controls');
  loadCalmControls(storage);
  menu.addSetting(
    () => `Calm controls: ${calmControls() ? 'on' : 'off'}`,
    () => toggleCalmControls(storage),
    'More time to tap and hook a fish. Catch cards stay until you choose, tap outside or walk away.',
    'Controls',
  );
  // AF2 particle kit: Settings > Effects: Full (PC default) / Light (phone default); main.ts set the stored level when it made the pool.
  let effects: EffectsLevel = readEffects();
  menu.addSetting(() => `Effects: ${effects === 'full' ? 'Full' : 'Light'}`, () => {
    effects = effects === 'full' ? 'light' : 'full';
    h.particles.setLevel(effects);
    writeEffects(effects);
  }, 'Full: steam, drips and dust puffs. Light: fewer of them, easier on slow phones');
  // HF1 HAPTICS (core/haptics3d.ts): a short buzz when guests pay and on a perfect pour; only on devices that can buzz (default on).
  if (canVibrate()) {
    menu.addSetting(
      () => `Vibration: ${vibrationOn() ? 'on' : 'off'}`,
      () => setVibrationOn(!vibrationOn()),
      'A tiny buzz when a guest pays and on a perfect pour',
      'Effects',
    );
  }
  // 2.9 PHONE QUALITY TIER (core/quality3d.ts): Auto -> High -> Medium -> Low; a device pref, applied at once (sharp edges after a reload).
  const quality = activeQuality();
  if (quality) {
    menu.addSetting(() => qualityRowLabel(quality.pref, quality.tier), () => {
      quality.setPref(nextQualityPref(quality.pref));
      if (quality.settings.antialias !== quality.contextAntialias) h.toast('Smooth edges change after a reload.');
    }, 'Auto picks for this device. High: sharpest, every candle lights the room. Medium: a bit softer, 6 candle lights near you. Low: no shadows, for slow phones');
  }
  // P2 PREVIEW LINK: a branch build under /preview/<branch>/ says so here (a Settings row, never a HUD button); its saves are separate.
  const preview = previewName(location.pathname);
  if (preview) menu.addSetting(() => `PREVIEW build: ${preview}`, () => h.toast('Test copy: its saves are separate.'), 'A test build of a work branch. Your live save is not touched');
  menu.addSetting(() => "What's new", () => {
    if (h.letter.openNews()) menu.close();
    else h.toast('No letters from Mabel yet.');
  }, 'Read the latest letter and browse past letters', 'App');
  menu.addSetting(() => `Show update letters: ${h.letter.off() ? 'off' : 'on'}`, () => h.letter.setOff(!h.letter.off()), 'Quill the post-pigeon brings a short letter when the game has news', 'Controls');
  menu.addSetting(() => `Puddock's welcome: ${h.welcome.off() ? 'off' : 'on'}`, () => h.welcome.setOff(!h.welcome.off()), 'The frog greets you with what is ready when you were away 2 hours or more', 'Controls');
  // AD7 #8: the one-world trial is retired from Settings (the land plate replaces it): the row only shows on a device still in it, so
  // that player can switch back (?world=one keeps working for a test).
  if (h.worldMode === 'one' || storage.get(WORLD_MODE_KEY) === 'one') {
    menu.addSetting(
      () => `World: ${h.worldMode === 'one' ? 'One world (trial)' : 'Worlds panel'}`,
      () => {
        if (storage.get(WORLD_MODE_KEY) === 'one') storage.remove(WORLD_MODE_KEY);
        else storage.set(WORLD_MODE_KEY, 'one');
        h.toast('Reload the page to switch the world mode.');
      },
      'Trial: the tavern back door leads onto your land and a door there leads back (same as ?world=one). Applies after a reload.',
      'Debug',
    );
  }
  // CS1 THE CASTLE SQUARE: a Debug toggle (device only) while the live flag CASTLE_SQUARE_ENABLED stays off; same as ?square=1.
  // AD7 #8: the square is on for everyone, so the row (it said "off") only shows while the live flag is off.
  if (!CASTLE_SQUARE_ENABLED) {
    menu.addSetting(
      () => `Castle square: ${squareDebug() ? 'on' : 'off'}`,
      () => {
        setSquareDebug(!squareDebug());
        h.toast('Reload the page to apply.');
      },
      'Trial: the market square with its stalls on the Travel map (same as ?square=1). Applies after a reload.',
      'Debug',
    );
  }
  let quickBreak = loadPrefs(storage).quickBreak;
  menu.addSetting(
    () => `Quick break: ${quickBreak ? 'on' : 'off'}`,
    () => {
      quickBreak = !quickBreak;
      savePrefs(storage, { ...loadPrefs(storage), quickBreak });
    },
    'Land blocks break in half the hits (never paid; a setting for comfort)',
    'Controls',
  );
  // SERVING LOOP 4 DEC ONE-TAP CARRY (owner YES, trial, default off; ?autocarry=1 forces it on): the poured mug goes straight to the
  // guest it was poured for (tavern/serveLoop.ts autoCarryTarget, then the existing GameAPI.carryHeld). Read at every pour, no reload.
  menu.addSetting(
    () => `One-tap carry: ${autoCarryOn(pageSearch(), loadPrefs(storage).autoCarry) ? 'on' : 'off'}`,
    () => savePrefs(storage, { ...loadPrefs(storage), autoCarry: !loadPrefs(storage).autoCarry }),
    'Trial: the mug you pour goes straight to the guest you tapped, no second tap (same as ?autocarry=1)',
    'Controls',
  );
  // GP3-5 TOOL SWEEPS: the row shows only while a multi-block kill switch is on (owner 3 Dec: both off, one block per swing, no row).
  let sweep = loadPrefs(storage).sweep;
  if (SWEEP_ENABLED || HOE_ENABLED) menu.addSetting(
    () => `Sweep: ${sweep ? 'On' : 'Off'}`,
    () => {
      sweep = !sweep;
      savePrefs(storage, { ...loadPrefs(storage), sweep });
    },
    'An iron pickaxe also breaks the block behind the one you hit, steel the two behind it (a dotted outline shows them). Off: one block per swing',
    'Controls',
  );
  // TWO THUMBS (?controls=thumbs or stored, docs/PLAN-PHONE-CONTROLS-RUNS.md T6): ONE row 'Move with: Thumbs / Tap only' + 'Left-handed';
  // the 'Controls' row goes. The old choice carries over (moveMode.ts thumbsChoice: 'tap' = Tap only, everything else = Thumbs).
  if (modes.controls() === 'thumbs') addThumbsRows(h);
  else addOldMoveRows(h);
  // FREE ROTATION (owner 2 Dec): Camera: Free (default) / Snap to quarters. Main.ts read the stored value before the rigs were made.
  menu.addSetting(
    () => `Camera: ${cameraSnap() ? 'Snap to quarters' : 'Free'}`,
    () => {
      setCameraSnap(!cameraSnap());
      savePrefs(storage, { ...loadPrefs(storage), cameraSnap: cameraSnap() });
      if (cameraSnap()) h.snapNow();
    },
    'Free: turn the room to any angle (two-finger twist, right-drag, Z / C). Snap: a turn settles on the nearest quarter view',
    'Controls',
  );
  // F1 FISHING VIEW (22 Dec): the camera eases in on the angler and the bobber while a line is out, and back.
  menu.addSetting(
    () => `Fishing close-up: ${loadPrefs(storage).fishCamera ? 'on' : 'off'}`,
    () => savePrefs(storage, { ...loadPrefs(storage), fishCamera: !loadPrefs(storage).fishCamera }),
    'On: the view moves in on you and the bobber while you fish, and back afterwards. Turning and zooming stay yours',
    'Controls',
  );
  // ST3-3 NAMEPLATES: Names: Near / All / Off (default Near).
  menu.addSetting(
    () => h.names.label(),
    () => h.names.cycle(),
    'Near: names of people close to you (guests and sellers only when you walk up or tap them). All: everyone in sight. Off: no name plates',
    'Controls',
  );
  return { quickBreak: () => quickBreak, sweep: () => sweep };
}

/** TWO THUMBS rows: Move with: Thumbs / Tap only, Left-handed. */
function addThumbsRows(h: SettingsRows3dHooks): void {
  const { menu, storage, modes } = h;
  const help = () => thumbHint(modes.leftHand) + ' In runs, floor taps never walk. Tap only: tap the floor to walk.';
  const move = menu.addSetting(
    () => `Move with: ${thumbsChoice(modes.chosen) === 'tap' ? 'Tap only' : 'Thumbs'}`,
    () => {
      modes.chosen = thumbsChoice(modes.chosen) === 'tap' ? null : 'tap';
      savePrefs(storage, { ...loadPrefs(storage), moveWith: modes.chosen });
      h.releaseStick();
      h.thumbsChanged?.();
      window.dispatchEvent(new Event('resize')); // the guide card re-reads the mode
    },
    help(),
    'Controls',
  );
  menu.addSetting(
    () => `Left-handed: ${modes.leftHand ? 'On' : 'Off'}`,
    () => {
      modes.leftHand = !modes.leftHand;
      const hint = move.querySelector('.gm3d-opt-hint');
      if (hint) hint.textContent = help();
      savePrefs(storage, { ...loadPrefs(storage), leftHand: modes.leftHand });
      h.releaseStick();
      h.thumbsChanged?.();
    },
    'On: the stick is on the right and the run buttons on the left (two thumbs)',
    'Controls',
  );
}

/** The trial rows before two thumbs: Controls: By place / Same everywhere, Move with: Auto / Joystick / Tap / Both. */
function addOldMoveRows(h: SettingsRows3dHooks): void {
  const { menu, storage, modes } = h;
  menu.addSetting(
    () => `Controls: ${modes.controls() === 'place' ? 'By place (trial)' : 'Same everywhere'}${modes.controlsFlag === 'place' || modes.controlsFlag === 'same' ? ' (link)' : ''}`,
    () => {
      modes.controlsChosen = modes.controls() === 'place' ? 'same' : 'place';
      savePrefs(storage, { ...loadPrefs(storage), controls: modes.controlsChosen });
      h.releaseStick();
      window.dispatchEvent(new Event('resize'));
    },
    'By place: tavern and hotel = tap to go and do; crypt and mine = a stick and one big action button. Same everywhere: the Move with row below',
    'Controls',
  );
  menu.addSetting(
    () => `Move with: ${MOVE_MODE_LABEL[modes.moveMode()]}${modes.chosen ? '' : ' (auto)'}`,
    () => {
      // Auto -> Joystick -> Tap -> Both -> Auto.
      const c = modes.chosen;
      modes.chosen = c === null ? 'joystick' : c === 'joystick' ? 'tap' : c === 'tap' ? 'both' : null;
      savePrefs(storage, { ...loadPrefs(storage), moveWith: modes.chosen });
      h.releaseStick();
      window.dispatchEvent(new Event('resize')); // the guide card re-reads the mode
    },
    'Joystick: left thumb (or WASD) moves, taps only act. Tap: tap the floor to walk. Both: either',
    'Controls',
  );
}

/**
 * The late Menu rows and watchers (added last, after the guides and the start bar, as before the split): the sound rows, the debug
 * frame stats, the save file rows, the WebGL context-loss card and the cave mine debug toggle. Returns the frame stats (the frame loop
 * feeds them).
 */
export function addMenuExtras3d(menu: GameMenu, renderer: THREE.WebGLRenderer, storage: SaveStorage, halt: () => void, toast: Toast): DebugStats3d {
  audio3d.mountSettings(menu.group('Sound'), menu.group('Effects'));
  menu.addSetting(() => `Ambience: ${audio3d.ambienceOn() ? 'on' : 'off'}`, () => audio3d.setAmbienceOn(!audio3d.ambienceOn()), 'Tavern murmur and hearth, wind, birds and crickets outside', 'Sound');
  const stats = setupDebugStats3d(renderer, menu);
  setupSaveFile3d(menu, storage, halt);
  // 2.1 STEP TIMINGS: when each guide step ticked and the first pour (this session, else the last one).
  // AD4: the last errors of this page (memory only) for the player to copy and send by hand; the game sends nothing.
  menu.addSetting(() => `Copy a problem report (${crashCount()} errors)`, () => {
    void navigator.clipboard?.writeText(problemReport()).then(() => toast('Problem report copied.'), () => toast('Could not copy here.'));
  }, 'Copies a short list of the last errors on this page, to send to us yourself if something broke', 'Debug');
  menu.addSetting(() => 'Tutorial times: tap to show', () => toast(timingsText()), 'When you finished each first step and your first pour. Kept on this device only', 'Debug');
  watchContextLoss3d(renderer.domElement);
  // MINE CAVES slice 2: a Debug toggle; the next mine visit is a cave floor while the live flag (MINE_CAVES_ENABLED) stays off.
  if (!MINE_CAVES_ENABLED) menu.addSetting(() => `Start cave mine: ${caveMineDebug() ? 'on' : 'off'}`, () => setCaveMineDebug(!caveMineDebug()), 'Test: the next mine visit is a cave floor', 'Debug');
  return stats;
}

/**
 * RESET ACCOUNT (owner 18 Dec): the red row at the very bottom of Settings (its own last group 'Start over'). Two confirms
 * (ui/resetAccountSheet.ts), then: halt the game (nothing writes the old state back), archive the save and forget the first-hour device
 * marks (api/accountReset.ts; signed in = signed out on this device, the cloud save untouched), reload into a new game.
 */
export function addResetRow3d(menu: GameMenu, ui: HTMLElement, storage: SaveStorage, raw: SaveStorage, halt: () => void): void {
  const row = menu.addSetting(() => RESET_TEXT.row, () => {
    menu.close(); // one thing at a time: the sheet replaces the menu
    void askResetAccount(ui, sessionToken(storage) !== null).then((yes) => {
      if (!yes) return;
      halt();
      if (!resetForNewGame(storage, raw, Date.now()).ok) {
        alert(RESET_TEXT.failed); // blocking, so it is read before the reload
        location.reload(); // the game was halted: a reload brings the untouched save back
        return;
      }
      location.reload();
    });
  }, RESET_TEXT.rowHint, 'Start over');
  row.classList.add('danger', 'gm3d-danger');
}
