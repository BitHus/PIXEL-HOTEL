// 3D AUDIO: the 2D audio module (client/src/audio Sound + Music, untouched) played by the 3D page. ONE shared instance `audio3d`;
// game files only add one-line calls (audio3d.sfx('chop'), audio3d.tavern(e), audio3d.setPlace(kind)). Music per place, SFX per event
// (mapping: audioMap3d.ts, pure + tested). The audio context starts on the first tap or key (browser autoplay rules) and sleeps in a hidden tab.
// Settings: the device prefs of the 2D game (api/prefs.ts: sound, volume, musicVolume), shown in the 3D More menu (mountSettings).
// HOOK FOR MINE / CRYPT: audio3d.setPlace('mine') / audio3d.setPlace('crypt') when that place opens; audio3d.sfx(...) for events.
import { isDrinkId } from '../../../../shared/src/materials.ts';
import { AMBIENCE_DEFAULT_VOLUME, noteHz, type BlockResult, type CaskTier, type Rank, type SurpriseTier, type TavernClientEvent } from '@pixel-hotel/shared';
import { loadPrefs, savePrefs, type Prefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { reelTickPitch, reelTickStep } from '../../lakeside/lakeFeel.ts';
import { Sound, type SoundBus } from '../../audio/sound.ts';
import { findEffectsOn, setFindEffects, setFindSound } from '../../ui/findMoment.ts';
import { CHAIN_BRIGHT_TOP, chainHit, chainPitch, newChain } from './chainPitch.ts';
import { blockMaterial, blockVoice, HOLD_GAP_MS, variation, type BlockMaterial, type BlockSound } from './blockVoice.ts';
import { blockSfx,fishSfx, musicFor3d, SFX3D, STEP_EVERY_S, tavernSfx, type Sfx3d } from './audioMap3d.ts';
import { ambienceGain, scaleParts, type BedWeather } from '../../audio/ambienceMix.ts';
import { ACT_GAP_MS, actCue, landing, ORGAN_BAR_MS, organBar, organLevel, type ActCue } from './actionCues3d.ts';
import { AmbienceClock, ambienceScene, hotelAmbience, sceneBed, type AmbientCue } from './ambience3d.ts';
import { areaSoundOn } from './areaSoundFlag.ts';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { realmSkyNow } from '../realm/realmSkyNow.ts';
import { soundZoneAt, ZoneHold, areaLandOf, type SoundZone } from './soundZone3d.ts';
import { ceremonyTone, drumRoll, fightCue, rankBangCue, rareDropCue, type FightCue } from './feelCues3d.ts';
import { surpriseCue } from './surpriseCues3d.ts';
import { bungPop, caskFill, caskKnock, caskPlop, tapOpen, tapShut, tapSputter } from './barCues3d.ts';
import { DAY_GAP_MS, dayParts, type DayCue } from './dayCues3d.ts';
import { ballKick, birdChirp, bubble, callBellDing, catPurr, caveDrip, plantPat, unripeNope, chatter, cheer, coinShower, cricket, crowCaw, type CuePart, deepRumble, dogWoof, errorBuzz, fanfare, fireCrackle, frogCroak, frogVoice, guestYay, gullCry, kaChing, laugh, millCreak, mugClink, nightBell, orderKnock, pageTurn, partyCheer, pillClink, pourGurgle, ripeChime, setDown, shatter, sizzle, songChime, springBoing, squish, stoneHum, toastChime, toastClink, toyDoor, uiTick, whoosh, windGust } from './cues3d.ts';
import { bitePlunge, fishSplash, landedFlourish, lineZing, nibblePlip, rodClick, rodCreak, strikeZing } from './fishCues3d.ts';
import { footstep, placeSurface, type Surface } from './surfaces3d.ts';
import { toastCue, watchToasts } from './uiCues3d.ts';
import { MINE_GAP_MS, MINE_TOAST, mineCue, type MineCue } from './mineCues3d.ts';
import { FightMix, type MixRank } from './fightMix.ts';
import { cueMs, VoiceLimiter, type StartOpts } from './voiceLimiter.ts';
import { TownBed } from './townBed.ts';
import { barrelReady, BurstLadder, buyChime, caskDrip, caskThunk, clickCue, cropPluck, Ducker, emberTick, emptyTapKnock, gemTick, lastDrip, panClank, pickupClink, pluckSizeOf, potBurble, questDone, stationOf, stoveReady, unhappyHuff, woodCreak, type DuckKind, type PluckSize } from './eventCues3d.ts';
import { zoneCrowd, type IndoorZone } from './indoorZones3d.ts';
import { RoomMusicPlayer } from './roomMusicPlayer.ts';
import { pickRing } from './pickRing.ts';
import type { RodTier } from '../fx/toolTiers3d.ts';
import type { SweepTier } from '@pixel-hotel/shared';
import { chipLookOf } from '../fx/moneyChips.ts';
import { CampfireLoop, campfireLevel, FIRE_LOOP_GAIN, popGapMs } from './campfireLoop3d.ts';
import { anvilTaps, canalPlop, surfWash, tavernSpill, waterDrop } from './townCues.ts';
import { TOWN_PANEL_DUCK, TownClock, townCues, townHearing, townLoopTargets, type TownCue, type TownSoundMap } from './townMix.ts';

/** Device key of the Settings > Sound 'Ambience' toggle ('0' = off; default on). */
const AMBIENCE_KEY = 'pixelhotel.ambience3d';
/** A9: the music level while the travelling bard plays (his notes lead). */
const BARD_MUSIC_DUCK = 0.4;
/** A mine cue speaks for its own toast (MINE_TOAST): that toast's note stays quiet if it shows within this long (ms). */
const TOAST_QUIET_MS = 250;
/** Length a plain 2D sound counts for in the voice limiter. */
const PLAIN_SFX_MS = 250;
/** SQ8: no town frame for this long = the square is gone (a run or the land opened over it): silence. */
const TOWN_STALE_MS = 600;
/** The town clock at night: this much of its daytime strength. */
const CLOCK_NIGHT = 0.45;

/** FISHING FEEL 17 DEC cue throttle gaps in ms (fishCues3d.ts). */
const FISH_CUE_GAP_MS = { nibble: 150, plunge: 300, strike: 300, zing: 380, creak: 700, leap: 250, landed: 800 } as const;
/** THE LIVING TAVERN cue names (cues3d.ts) with their throttle gap in ms. */
const CUE_GAP_MS = { order: 250, pop: 60, pet: 600, gurgle: 70, clink: 120, kaching: 180, yay: 600, cheer: 900, party: 3000, laugh: 1500, bell: 1500, tick: 40, whoosh: 120, toast: 350, fanfare: 1200, error: 250, step: 110, pill: 90, ripe: 700, buy: 300, quest: 1500, unhappy: 2500, empty: 1200, dry: 800, ready: 1500, kitchenOne: 250, crows: 2500, unripe: 300 } as const;

class Audio3d {
  private sound: Sound | null = null;
  private prefs: Prefs | null = null;
  private place: string | null = null;
  private guests: Set<number> | null = null;
  /** Seated guests in the last guest list (the murmur scales by them). */
  private seated = 0;
  private stepT = 0;
  private stepFlip = false;
  private panelWas = false;
  private reelStep = 0;
  /** K1 slice 3: a tavern night runs: the murmur swells. */
  private nightOn = false;
  private kitchenNow = { cooking: false, brewing: false };
  private readonly voices = new VoiceLimiter();
  /** D19 T1: the musical layer that grows with the room (roomMusic.ts). */
  private readonly roomMusic = new RoomMusicPlayer(() => this.sound?.musicGrid() ?? null);
  private readonly clock = new AmbienceClock();
  private ambience = true;
  /** LW4: where the avatar stands on the island (soundWire3d), null outside the realm. */
  private areaAt: () => { gen: number; seed: number; x: number; z: number } | null = () => null;
  private readonly zoneHold = new ZoneHold();
  private zone: SoundZone | null = null;
  private zoneT = 0;
  /** How dark it is outdoors, 0 day .. 1 night (soundWire3d: the clock that lights the world; default day). */
  private darkness: () => number = () => 0;
  private readonly isNight = (): boolean => this.darkness() > 0.5;
  /** The surface under the feet when a place knows it (the realm's block), else null = the place's own (surfaces3d placeSurface). */
  private surfaceAt: () => Surface | null = () => null;

  /** SQ8 TOWN SOUND: the square's loops, one-shots, and the ground under the feet there. */
  private readonly townBed = new TownBed();
  private readonly townClock = new TownClock();
  private townSteps: Surface | null = null;
  private townStale = 0;

  /** The town smith strikes: the delays (s) of his strokes (main.ts throws the sparks). */
  onAnvil: ((delays: readonly number[]) => void) | null = null;

  /** Every frame on the castle square (square/townSound3d.ts): (x, y) = where you stand in cells. */
  town(map: TownSoundMap, x: number, y: number, surface: Surface, panelOpen: boolean, dt: number): void {
    window.clearTimeout(this.townStale);
    this.townStale = window.setTimeout(() => this.townStop(), TOWN_STALE_MS);
    this.townSteps = surface;
    const gain = this.ambience ? ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME) : 0;
    const out = this.sound?.output();
    const dark = this.darkness();
    const hearing = townHearing(map, x, y);
    // The clock runs with the sound off too: the smith's sparks follow his strokes (onAnvil).
    const cues = document.hidden ? [] : this.townClock.tick(townCues(hearing, dark), Math.min(dt, 0.25) * 1000, Math.random).map(({ cue, level }) => ({ cue, level, parts: this.townVoice(cue) }));
    for (const c of cues) if (c.cue === 'anvil') this.onAnvil?.([...new Set(c.parts.map((p) => ('delay' in p && p.delay) || 0))]);
    if (!out || gain <= 0 || document.hidden) return this.townHush();
    this.townBed.set(out.ctx, out.master, townLoopTargets(hearing, dark, panelOpen), gain);
    const duck = panelOpen ? TOWN_PANEL_DUCK : 1;
    for (const { cue, level, parts } of cues) {
      this.cue(scaleParts(parts, level * gain * duck), { key: `town_${cue}`, priority: 'ambient' });
    }
  }

  /** D19 CAMPFIRE: every room frame (game/blockPlay3d.ts) with the campfire cells and the avatar (cells): a roar + crackles by distance.
   *  Silent with Sound off, Ambience off or 0, Settings 'Reduce effects', or a hidden tab; stops when the frames stop (another place). */
  campfire(fires: readonly { c: number; r: number }[], x: number, z: number): void {
    window.clearTimeout(this.fireStale);
    const level = fires.length > 0 ? campfireLevel(fires, x, z) : 0;
    const gain = this.ambience && !this.prefs?.reduceEffects ? ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME) : 0;
    const out = this.sound?.output();
    if (!out || level <= 0 || gain <= 0 || document.hidden) return this.fireLoop.stop();
    this.fireStale = window.setTimeout(() => this.fireLoop.stop(), TOWN_STALE_MS);
    this.fireLoop.set(out.ctx, out.master, FIRE_LOOP_GAIN * level * gain);
    const now = performance.now();
    if (now < this.firePopAt) return;
    this.firePopAt = now + popGapMs(level, Math.random);
    this.cue(scaleParts(fireCrackle(Math.random), level * gain), { key: 'campfire', priority: 'ambient' });
  }
  /** BIG-BEACH-1: a wave washing up the town beach (square/beachPlay3d.ts, once per wave), `near` 0..1 by distance to the water.
   *  Follows the Ambience slider; silent with Sound off, Ambience 0, 'Reduce effects' or a hidden tab. */
  surf(near: number): void {
    const gain = this.ambience && !this.prefs?.reduceEffects ? ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME) : 0;
    if (near <= 0.05 || gain <= 0 || document.hidden) return;
    this.cue(scaleParts(surfWash(near, Math.random), gain), { key: 'surf', gapMs: 3000, priority: 'ambient' });
  }

  private readonly fireLoop = new CampfireLoop();
  private fireStale = 0;
  private firePopAt = 0;

  /** Leaving the square: the loops fade out. */
  townStop(): void {
    window.clearTimeout(this.townStale);
    this.townSteps = null;
    this.townClock.reset();
    this.townHush();
  }

  private townHush(): void {
    this.townBed.stop();
  }

  private townVoice(c: TownCue): CuePart[] {
    switch (c) {
      case 'bird': return birdChirp(Math.random);
      case 'cricket': return cricket(Math.random);
      case 'chatter': return chatter(0.4, Math.random);
      case 'drop': return waterDrop(Math.random);
      case 'plop': return canalPlop(Math.random);
      case 'anvil': return anvilTaps(Math.random);
      case 'creak': return millCreak(Math.random);
      case 'spill': return tavernSpill(Math.random);
    }
  }

  /** The town clock strikes the hour (square/townClock3d.ts, the only hour bell there is). A town sound: it follows the Ambience slider. */
  strikeHour(strokes: number): void {
    const gain = this.ambience ? Math.min(1, ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME)) : 0;
    if (gain > 0) this.cue(scaleParts(nightBell(Math.max(1, Math.min(12, strokes))), gain * (this.isNight() ? CLOCK_NIGHT : 1)), { key: 'clock', gapMs: 2000, bus: 'amb' });
  }

  /** Makes the sound (once) and listens for the first tap; call before the title. */
  start(): void {
    if (this.sound) return;
    const storage = browserStorage();
    this.prefs = loadPrefs(storage);
    const p = this.prefs;
    this.ambience = readAmbience();
    this.sound = new Sound(p.sound, p.volume, p.musicVolume, p.ambienceVolume);
    this.sound.setAmbienceOn(this.ambience);
    this.sound.listenForFirstTap();
    // Mobile: some browsers (iOS) only let a touchend or click resume a suspended or interrupted context; unlock() is a no-op when running.
    const wake = (): void => this.sound?.unlock();
    window.addEventListener('touchend', wake, { capture: true, passive: true });
    window.addEventListener('click', wake, { capture: true, passive: true });
    setFindSound((r) => this.find(r));
    // Every button in the HTML UI ticks; a confirm (buy, build) chimes.
    document.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (!b) return;
      const c = clickCue(b.classList.contains('confirm-yes'), b.textContent ?? ''); // D19 LF15: a priced confirm = the buy cue
      if (c === 'buy') this.cue(buyChime(), { key: 'buy', gapMs: CUE_GAP_MS.buy });
      else this.sfx(c);
    }, true);
    // Toasts: a chime, a soft buzz when refused, a fanfare on a level or rank up (uiCues3d.ts).
    watchToasts((text) => this.toastSound(text));
  }

  /** soundWire3d: how dark it is outdoors, 0..1 (birds or crickets, the market or a quiet square). */
  setDarkSource(f: () => number): void {
    this.darkness = f;
  }

  /** soundWire3d: the surface under the feet (realm blocks), null = the place's own. */
  setSurfaceSource(f: () => Surface | null): void {
    this.surfaceAt = f;
  }

  /** soundWire3d (LW4): the avatar's gen, seed and column in the realm, or null elsewhere. Only read while AREA_SOUND_ENABLED / ?life=1. */
  setAreaSource(f: () => { gen: number; seed: number; x: number; z: number } | null): void {
    this.areaAt = f;
  }

  /** D19 INDOOR ZONE BEDS (indoorZones3d.ts): the tavern zone under the avatar (kitchen build: indoorZoneAt(rects, x, y)); null = the hall. */
  setIndoorSource(f: () => IndoorZone | null): void {
    this.indoorAt = f;
  }
  private indoorAt: () => IndoorZone | null = () => null;
  private readonly indoorHold = new ZoneHold<IndoorZone>();
  private indoor: IndoorZone | null = null;

  /** LW4: the area zone now (re-read 4 times a second, held 700 ms before a change), null when off / outside the realm. */
  private updateZone(dtS: number): void {
    this.zoneT -= dtS;
    if (this.zoneT > 0) return;
    this.zoneT = 0.25;
    // D19: the indoor zone, only in the tavern, held like the land's zones (no flapping on a zone edge).
    const inTavern = ambienceScene(this.place) === 'tavern';
    if (!inTavern) this.indoorHold.reset();
    const indoor = inTavern ? this.indoorHold.update(this.indoorAt(), performance.now()) : null;
    if (indoor !== this.indoor) {
      this.indoor = indoor;
      this.applyAmbience();
    }
    let raw: SoundZone | null = null;
    const p = areaSoundOn() ? this.areaAt() : null;
    const land = p ? areaLandOf(p.gen, p.seed) : null;
    if (p && land) raw = soundZoneAt(land, p.x, p.z);
    else this.zoneHold.reset();
    const next = land ? this.zoneHold.update(raw, performance.now()) : null;
    // LW4 RAIN BED: the realm weather (lifeFlags sound AND sky), amount in 0.05 steps so a slow fade does not rebuild the bed 4x a second.
    const sky = areaSoundOn() && lifeFlags().sky && land ? realmSkyNow() : null;
    const w: BedWeather | null = sky && sky.weather !== 'clear' ? { kind: sky.weather, amount: Math.round(sky.weatherAmount * 20) / 20 } : null;
    const wChanged = (w?.kind ?? null) !== (this.weather?.kind ?? null) || (w?.amount ?? 0) !== (this.weather?.amount ?? 0);
    if (next !== this.zone || wChanged) {
      this.zone = next;
      this.weather = w;
      this.applyAmbience();
    }
  }

  /** Settings > Sound 'Ambience': the beds (murmur, hearth, wind, birds) on or off; saved on the device. */
  ambienceOn(): boolean {
    return this.ambience;
  }
  setAmbienceOn(on: boolean): void {
    this.ambience = on;
    this.sound?.setAmbienceOn(on);
    try {
      localStorage.setItem(AMBIENCE_KEY, on ? '1' : '0');
    } catch {
      // no storage: the choice holds for this session
    }
    this.applyAmbience();
  }

  /** The looping bed of the place (tavern: rumble, hearth, murmur; outdoors incl. the realm: wind), while Ambience is on and above 0. */
  private applyAmbience(): void {
    this.bedNight = this.isNight();
    const { bed, zone } = sceneBed(ambienceScene(this.place), this.zone);
    this.sound?.setAmbience(this.ambience ? bed : null, zoneCrowd(this.indoor, this.crowd()), this.bedNight, zone, this.weather);
  }
  private bedNight = false;
  private weather: BedWeather | null = null;

  /** The place now: 'title', a roomSound (audioMap3d.ts), 'mine', 'crypt' (or 'dungeon'). Music crossfades; the tavern adds its murmur. A change of room knocks the door. */
  /** `fadeS` (WG3 seamless door): a shorter music crossfade for this change only. */
  setPlace(kind: string, fadeS?: number): void {
    if (kind === this.place) return;
    const before = this.place;
    this.place = kind;
    this.ground = null;
    this.mineDepth = 1;
    this.sound?.setMusic(musicFor3d(kind), fadeS);
    if (ambienceScene(kind) !== 'tavern') this.roomMusic.update(null);
    this.applyAmbience();
    if (before !== null && before !== 'title') this.sfx('door');
  }

  /** Plays a built cue when a voice is free (voiceLimiter.ts); noise parts with a start offset are scheduled. */
  private cue(parts: readonly CuePart[], opts: StartOpts & { bus?: SoundBus }): void {
    this.tryCue(parts, opts);
  }

  /** As cue(); false when no voice was free or the gap had not passed. */
  private tryCue(parts: readonly CuePart[], opts: StartOpts & { bus?: SoundBus }): boolean {
    if (!this.sound || !this.voices.tryStart(performance.now(), cueMs(parts), opts)) return false;
    // Everything of the surroundings (Ambience and the barrel organ) has its own output: Sound fx at 0 leaves it playing.
    const bus = opts.bus ?? (opts.priority === 'ambient' ? 'amb' : 'fx');
    const now = parts.filter((p) => !p.at);
    if (now.length > 0) this.sound.playParts(now, bus);
    for (const p of parts) if (p.at) window.setTimeout(() => this.sound?.playParts([p], bus), p.at * 1000);
    return true;
  }

  private readonly mix = new FightMix();
  /** A cue of one blow, laid out after what already sounds of it (fightMix.ts). */
  private blow(parts: readonly CuePart[], rank: MixRank, opts: StartOpts): void {
    const { delayS, gain } = this.mix.place(performance.now(), rank);
    const scaled = gain === 1 ? parts : scaleParts(parts, gain);
    this.cue(delayS ? scaled.map((p) => ({ ...p, at: (p.at ?? 0) + delayS })) : scaled, opts);
  }

  /** One sound event; `pitch` (0 to 1) overrides the table's. Some events play the richer 3D cues (cues3d.ts). */
  sfx(name: Sfx3d, pitch?: number): void {
    switch (name) {
      case 'pourTick':
        return this.cue(pourGurgle(pitch ?? 0, Math.random), { key: 'gurgle', gapMs: CUE_GAP_MS.gurgle });
      case 'serve':
        return this.cue(mugClink(Math.random), { key: 'clink', gapMs: CUE_GAP_MS.clink });
      case 'coins':
        return this.cue(kaChing(), { key: 'kaching', gapMs: CUE_GAP_MS.kaching });
      case 'click':
        return this.cue(uiTick(), { key: 'tick', gapMs: CUE_GAP_MS.tick });
      case 'uiOpen':
      case 'uiClose':
        return this.cue(whoosh(name === 'uiOpen'), { key: 'whoosh', gapMs: CUE_GAP_MS.whoosh });
      case 'step':
        return this.step();
      case 'order':
        return this.cue(orderKnock(Math.random), { key: 'order', gapMs: CUE_GAP_MS.order });
      case 'place':
        return this.cue(setDown(pitch ?? 0, Math.random), { key: 'place', gapMs: CUE_GAP_MS.pop });
      // A pot-like foe breaks on the blow that fells it, so it is part of that blow (alone it plays at once, as it is).
      case 'break':
        return this.blow(shatter(pitch ?? 0.3, Math.random), 'fall', { key: 'break', gapMs: CUE_GAP_MS.pop });
      case 'plant':
        return this.cue(plantPat(Math.random), { key: 'plant', gapMs: CUE_GAP_MS.pop });
      case 'unripe':
        return this.cue(unripeNope(), { key: 'unripe', gapMs: CUE_GAP_MS.unripe });
      case 'purr':
        return this.cue(catPurr(Math.random), { key: 'purr', gapMs: CUE_GAP_MS.pet });
      case 'woof':
        return this.cue(dogWoof(Math.random), { key: 'woof', gapMs: CUE_GAP_MS.pet });
      case 'squish':
      case 'squishSplit':
        return this.blow(squish(name === 'squishSplit', Math.random), 'impact', { key: name, gapMs: CUE_GAP_MS.pop });
      case 'chop':
        return this.act('axe');
      case 'treeFall':
        return this.act('treeFall');
      default: {
        if (!this.voices.tryStart(performance.now(), PLAIN_SFX_MS)) return;
        const s = SFX3D[name];
        const own = name === 'hurt' ? 0.05 + Math.random() * 0.95 : s.pitch; // a blow never sounds the same twice
        this.sound?.play(s.sound, s.rank ?? 'common', pitch ?? own ?? 0);
      }
    }
  }

  /** A footstep on the surface under the feet. */
  private step(): void {
    this.stepFlip = !this.stepFlip;
    this.cue(footstep(this.surfaceNow(), this.stepFlip, Math.random), { key: 'step', gapMs: CUE_GAP_MS.step });
  }

  private surfaceNow(): Surface {
    return this.townSteps ?? this.surfaceAt() ?? this.ground ?? placeSurface(this.place);
  }

  /** The ground under the feet in a place that knows it (the beach's pier and quay); null = the place's own. Forgotten on a change of place. */
  underfoot(s: Surface | null): void {
    this.ground = s;
  }
  private ground: Surface | null = null;

  /** The mine's depth now: deeper sounds deeper (ambience3d.ts). */
  depth(n: number): void {
    this.mineDepth = n;
  }
  private mineDepth = 1;

  /** R22-AUDIO-1: an action with a sound of its own (actionCues3d.ts); `k` moves its pitch. */
  act(kind: ActCue, k = 1): void {
    this.cue(actCue(kind, Math.random, k), { key: `act_${kind}`, gapMs: ACT_GAP_MS[kind] });
  }

  /** Both feet come down after a jump or a drop, on the ground that is there. */
  land(): void {
    this.cue(landing(this.surfaceNow(), Math.random), { key: 'land', gapMs: 160 });
  }

  /** Every frame on the OPEN carnival, `dist` = cells to the carousel: its barrel organ plays (actionCues3d.ts), louder close by. It is
   *  music, so it follows the Music slider; it waits while a panel is open (the games have their own tunes) and stops with the frames. */
  carnival(dist: number): void {
    const now = performance.now();
    this.fairAt = now;
    if (now < this.organNext - 120) return;
    const late = now > this.organNext + 250; // just arrived, or the frames stood still
    const start = late ? now + 40 : this.organNext;
    this.organNext = start + ORGAN_BAR_MS;
    const gain = organLevel(dist);
    if (this.panelWas || document.hidden || gain <= 0 || !this.prefs?.musicVolume) return;
    const parts = organBar(this.organBarN++);
    if (parts.length === 0) return;
    const lead = Math.max(0, start - now) / 1000;
    this.cue(scaleParts(parts, gain).map((p) => (p.t === 'tone' ? { ...p, delay: (p.delay ?? 0) + lead } : p)), { key: 'organ', priority: 'ambient', bus: 'organ' });
  }
  private organNext = 0;
  private organBarN = 0;
  private fairAt = -Infinity;

  /** A toast's sound (uiCues3d toastCue). */
  private toastSound(text: string): void {
    const c = toastCue(text);
    if (performance.now() < this.quietNoteUntil && this.quietToast?.test(text)) return;
    if (c === 'fanfare') this.sting(fanfare(), 'fanfare', CUE_GAP_MS.fanfare);
    else if (c === 'quest') this.sting(questDone(), 'quest', CUE_GAP_MS.quest);
    else if (c === 'step') this.cue(pageTurn(), { key: 'toast', gapMs: CUE_GAP_MS.toast });
    else if (c === 'error') this.cue(errorBuzz(), { key: 'error', gapMs: CUE_GAP_MS.error });
    else this.cue(toastChime(c), { key: 'toast', gapMs: CUE_GAP_MS.toast });
  }

  /** Guests cheer (On the house, a perfect pour); a bigger room cheers louder and sometimes laughs after. */
  private cheer(): void {
    const voices = 1 + Math.min(2, Math.floor(this.seated / 3));
    this.cue(cheer(voices, Math.random), { key: 'cheer', gapMs: CUE_GAP_MS.cheer });
    if (this.seated >= 2) window.setTimeout(() => this.cue(laugh(Math.random), { key: 'laugh', gapMs: CUE_GAP_MS.laugh }), 380);
  }

  /** One ambient one-shot (ambience3d.ts), on the voices above the event reserve. */
  private ambient(c: AmbientCue): void {
    const parts =
      c === 'crackle' ? fireCrackle(Math.random)
      : c === 'hallVoices' || c === 'hallSteps' || c === 'hallBell' ? hotelAmbience(c, Math.random)
      : c === 'chatter' ? chatter(this.place === 'carnival' ? 0.5 : this.crowd(), Math.random)
      : c === 'laugh' ? laugh(Math.random)
      : c === 'wind' ? windGust(this.isNight() ? 0.6 : 0.4, Math.random)
      : c === 'bird' ? birdChirp(Math.random)
      : c === 'frog' ? frogCroak(Math.random)
      : c === 'gull' ? gullCry(Math.random)
      : c === 'creak' ? millCreak(Math.random)
      : c === 'hum' ? stoneHum(Math.random)
      : c === 'sizzle' ? sizzle(Math.random)
      : c === 'bubble' ? bubble(Math.random)
      : c === 'pot' ? potBurble(Math.random)
      : c === 'embers' ? emberTick(Math.random)
      : c === 'drip' ? caskDrip(Math.random)
      : c === 'woodcreak' ? woodCreak(Math.random)
      : c === 'cavedrip' ? caveDrip(Math.random)
      : c === 'draft' ? windGust(0, Math.random)
      : c === 'deep' ? deepRumble(Math.random)
      : cricket(Math.random);
    const factor = ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME);
    if (factor <= 0) return;
    this.cue(scaleParts(parts, factor), { key: `amb_${c}`, priority: 'ambient' });
  }

  /** C3 TOY BLOCKS: 'song' plays note `v` (0..7) of the scale, 'spring' boings for a throw of `v` blocks, 'bell' dings. */
  /** D7: 'door' creaks open (v 1) or knocks shut (v 0), 'ball' thumps and rolls `v` cells (0 = a dull bump), 'fire' crackles once. */
  toy(kind: 'song' | 'spring' | 'bell' | 'door' | 'ball' | 'fire', v = 0): void {
    if (kind === 'song') this.cue(songChime(noteHz(v)), { key: `song${v}`, gapMs: 60 });
    else if (kind === 'spring') this.cue(springBoing(v), { key: 'spring', gapMs: 120 });
    else if (kind === 'door') this.cue(toyDoor(v > 0), { key: 'toydoor', gapMs: 120 });
    else if (kind === 'ball') this.cue(ballKick(v), { key: 'ball', gapMs: 100 });
    else if (kind === 'fire') this.cue(fireCrackle(Math.random), { key: 'fire', gapMs: 200 });
    else this.cue(callBellDing(), { key: 'callbell', gapMs: 150 });
  }

  /** D27 SMALL JOYS 2: 'clock' = a bell struck `v` times (a race start); 'frog' = the park frog croaks as it plops. */
  joy(kind: 'clock' | 'frog', v = 1): void {
    if (kind === 'clock') this.cue(nightBell(Math.max(1, Math.min(12, v))), { key: 'clock', gapMs: 2000 });
    else this.cue(frogCroak(Math.random), { key: 'joyfrog', gapMs: 400 });
  }

  /** ARTIST 18 DEC: the guide frog's voice (cues3d frogVoice): a happy ribbit, an 'oops' hrm, a hello croak. */
  frog(kind: 'happy' | 'oops' | 'hello'): void {
    this.cue(frogVoice(kind, Math.random), { key: 'guidefrog', gapMs: 350 });
  }

  /** C1 FIGHT 2: the crypt's own fight sounds (feelCues3d fightCue); step = the combo step (the pitch climbs). */
  fight(kind: FightCue, step = 1): void {
    const parts = fightCue(kind, step);
    const opts = { key: `fight_${kind}`, gapMs: kind === 'wake' || kind === 'clear' ? 400 : kind === 'wind' ? 120 : 40 };
    const rank: MixRank | null = kind === 'swing' ? 'swing' : kind === 'hit' || kind === 'finisher' ? 'impact' : kind === 'kill' ? 'fall' : kind === 'clear' ? 'after' : null;
    if (rank) this.blow(parts, rank, opts);
    else this.cue(parts, opts);
  }

  private quietNoteUntil = 0;
  private quietToast: RegExp | null = null;
  /** GELUID34: the mine's finds and fixtures (mineCues3d.ts); `share` 0..1 = lanterns burning. */
  mine(kind: MineCue, share = 0): void {
    if (!this.tryCue(mineCue(kind, Math.random, share), { key: `mine_${kind}`, gapMs: MINE_GAP_MS[kind] })) return;
    this.quietNoteUntil = performance.now() + TOAST_QUIET_MS;
    this.quietToast = MINE_TOAST[kind];
  }

  /** C7: a rare or better drop appears in the crypt. */
  rareDrop(rank: Rank): void {
    this.cue(rareDropCue(rank), { key: 'raredrop', gapMs: 250 });
  }

  /** D18 FEEL PASS: a rare block's bang per rank, the precious ceremony's one tone, the drum roll before a new seed's name. */
  feel(kind: 'bang' | 'ceremony' | 'roll', rank: Rank = 'common'): void {
    if (kind === 'bang') this.cue(rankBangCue(rank), { key: 'rankbang', gapMs: 120 });
    else if (kind === 'ceremony') this.cue(ceremonyTone(), { key: 'ceremony', gapMs: 600 });
    else this.cue(drumRoll(), { key: 'drumroll', gapMs: 1200 });
  }

  /** 19 DEC: small calm cues for things that were silent (dayCues3d.ts): fitting, elders, weigh-in mark, stream drying, mine find, Midwinter stall. */
  day(kind: DayCue, mark: 'bronze' | 'silver' | 'gold' = 'bronze'): void {
    this.cue(dayParts(kind, Math.random, mark), { key: `day_${kind}`, gapMs: DAY_GAP_MS[kind] });
  }

  /** FV18: a plant you can see just ripened (quiet; one chime at most every 0.7 s, so a ripe row is not a siren). */
  ripe(): void {
    this.cue(ripeChime(), { key: 'ripe', gapMs: CUE_GAP_MS.ripe });
  }

  /** FV10: crows on your field burst up as you walk up (one caw at most every 2.5 s, however many go up). */
  crows(): void {
    this.cue(crowCaw(Math.random), { key: 'crows', gapMs: CUE_GAP_MS.crows });
  }

  /** A9: one note of the travelling bard's lute (the tune voice: Sound off and volume 0 mute it). */
  bardNote(hz: number, ms: number): void {
    this.sound?.playTune([[hz, ms]], 'organ');
  }

  /** A short tune of [Hz, ms] notes (a music box, the bard's stool; 2D Sound.playTune). */
  tune(notes: readonly (readonly [number, number])[]): void {
    this.sound?.playTune(notes);
  }

  /** F1 THE TAVERN CLAW: motor hum going down / up, a clack when it closes, a thud in the chute, a soft "almost" on a near miss. */
  claw(phase: 'down' | 'close' | 'up' | 'chute' | 'almost'): void {
    if (phase === 'down') this.tune([[196, 90], [185, 90], [175, 140]]);
    else if (phase === 'up') this.tune([[175, 90], [185, 90], [208, 140]]);
    else if (phase === 'close') this.sfx('punch', 0.75);
    else if (phase === 'chute') this.sfx('collect');
    else this.tune([[392, 90], [349, 160]]);
  }

  /** 2.26 EUI9: a money chip lands in the gem pill (fx/moneyFly3d.ts): `clinks` 1..4 and `low` 0..1 from fx/moneyChips.ts chipLookOf. */
  moneyIn(clinks: number, low: number, rich = false, semis = 0, gain = 1): void {
    // RJ2: `semis` / `gain` = the pitch ladder of quick payments (fx/gemBeat.ts landingClink).
    this.cue(pillClink(clinks, low, semis, gain), { key: 'pill', gapMs: CUE_GAP_MS.pill });
    // LF3: a perfect-pour tip or a big payment adds the quiet coin shower on top (its own key: one per 400 ms).
    if (rich) this.cue(coinShower(), { key: 'shower', gapMs: 400 });
  }

  /** The title Play: a short shower of coins. */
  coinBurst(): void {
    for (let i = 0; i < 6; i++) window.setTimeout(() => this.sfx('titleCoins', 0.2 + i * 0.12), 40 + i * 85);
  }

  /** TAVERN 10 DEC: what the kitchen is doing (tavernLife3d, on every view refresh): a cooking stove sizzles, a working barrel bubbles. */
  kitchen(cooking: boolean, brewing: boolean): void {
    this.kitchenNow = { cooking, brewing };
  }

  /** TAVERN 10 DEC: mugs meet in a toast (n mugs); the whole room's toast round also cheers. */
  toast(n: number, round: boolean): void {
    this.cue(toastClink(n, Math.random), { key: 'toastClink', gapMs: 400 });
    if (round) window.setTimeout(() => this.cheer(), 220);
  }

  /** Every tavern event (tavernLife3d onTavern). */
  tavern(e: TavernClientEvent): void {
    const s = tavernSfx(e, this.guests);
    if (s) this.sfx(s);
    if (e.t === 'guests') {
      this.guests = new Set(e.guests.map((g) => g.id));
      this.seated = e.guests.filter((g) => g.seated).length;
      this.applyAmbience();
    }
    // MOMENTS 24 DEC: the served guest's own thanks (perfect pour or dish), a beat after the mug or plate lands.
    if (e.t === 'served' && (e.perfect || !isDrinkId(e.item))) window.setTimeout(() => this.cue(guestYay(Math.random), { key: 'yay', gapMs: CUE_GAP_MS.yay }), 160);
    // The room cheers a free mug (2.27 On the house) and a perfect pour.
    if (e.t === 'treat' || (e.t === 'poured' && e.grade === 'perfect')) this.cheer();
    if (e.t === 'poured' && e.grade === 'perfect') this.duckMusic('perfect'); // EON5: the music dips under the perfect-pour ping
    // D19 LF15: a guest who waited too long huffs; an empty tap knocks hollow; the last mug of a tap drips once.
    if (e.t === 'unhappy') this.cue(unhappyHuff(Math.random), { key: 'unhappy', gapMs: CUE_GAP_MS.unhappy });
    if (e.t === 'tap_empty' || e.t === 'stash_empty') this.cue(emptyTapKnock(Math.random), { key: 'empty', gapMs: CUE_GAP_MS.empty });
    if (e.t === 'ran_dry') this.cue(lastDrip(Math.random), { key: 'dry', gapMs: CUE_GAP_MS.dry });
    // The full-house party (D-TR15): a short quiet flourish.
    if (e.t === 'party') this.cue(partyCheer(Math.random), { key: 'party', gapMs: CUE_GAP_MS.party });
  }

  /** The murmur level: the SEATED guests (6 = full), standing ones count half, plus a swell while a tavern night runs. */
  private crowd(): number {
    const standing = Math.max(0, (this.guests?.size ?? 0) - this.seated);
    return Math.min(1, (this.seated + standing * 0.5) / 6 + (this.nightOn ? 0.4 : 0));
  }

  /** K1 slice 3 THE TAVERN NIGHT: 'start' rings the bell three times and swells the murmur, 'last_round' one strike and a call, 'end' lets it settle. */
  night(phase: 'start' | 'last_round' | 'end'): void {
    this.nightOn = phase !== 'end';
    if (phase === 'start') this.cue(nightBell(3), { key: 'bell', gapMs: CUE_GAP_MS.bell });
    if (phase === 'last_round') {
      this.cue(nightBell(1), { key: 'bell', gapMs: CUE_GAP_MS.bell });
      this.tune([[880, 200], [659, 360]]);
    }
    this.applyAmbience();
  }

  /** A block result (blockPlay3d). */
  block(kind: BlockResult['kind'], info?: { id: string; progress?: number }): void {
    const voice: BlockSound | null = kind === 'cracked' ? 'hit' : kind === 'broken' ? 'break' : kind === 'placed' ? 'place' : kind === 'walk' ? 'tick' : null;
    if (voice && info) {
      this.blockVoice(blockMaterial(info.id), voice, info.progress ?? 0);
      return;
    }
    // H4: a row of harvests climbs in pitch; FV18: info.id = the harvested plant's SEED, a heavy crop plucks lower (pluckSizeOf)
    if (kind === 'harvested') return this.pluck(pluckSizeOf(info?.id));
    const s = blockSfx(kind);
    if (s) this.sfx(s);
  }

  /** MINE LADDER: the metal of the pickaxe rings over the rock's own voice. */
  pick(tier: SweepTier): void {
    const parts = pickRing(tier, Math.random);
    if (parts.length) this.cue(parts, { key: 'pick', gapMs: 70 });
  }

  private readonly harvestLadder = new BurstLadder(4, 300, 1500);
  /** FV18: a plant pulled out of the ground, pitched by size (a giant is one deep event, no ladder step). */
  pluck(size: PluckSize): void {
    const step = size === 'giant' ? 0 : this.harvestLadder.next(performance.now());
    if (step !== null) this.cue(cropPluck(size, step), { key: 'harvest' });
  }

  /** GS3: one ROOM DROP flew into the bag (game/roomDrops3d.ts): a clink by rank, climbing in a quick row, at most 6 per 300 ms. */
  private readonly pickupLadder = new BurstLadder(6, 300, 600);
  pickup(rank: Rank): void {
    const step = this.pickupLadder.next(performance.now());
    if (step !== null) this.cue(pickupClink(rank, step), { key: 'pickup' });
  }

  /** GS3: one run gem reached the hand (fx/gems3d.ts GemField arrive): a tiny tick at its denomination's pitch (the pill clinks on landing). */
  private readonly gemLadder = new BurstLadder(6, 300, 600);
  gemPickup(value: number): void {
    if (this.prefs?.gemTink === false) return; // G4: Settings 'Gem tinks: off'
    const step = this.gemLadder.next(performance.now());
    if (step !== null) this.cue(gemTick(chipLookOf(value).pitch, step), { key: 'gemtick' });
  }

  /** G3 merge: the same tink five semitones up and half as loud (-6 dB), at most one per 200 ms (vault gem spec, Geluid). */
  gemMerge(): void {
    if (this.prefs?.gemTink === false) return;
    const now = performance.now();
    if (now - this.gemMergeAt < 200) return;
    this.gemMergeAt = now;
    this.cue(gemTick(0, 5).map((p) => ('g' in p && typeof p.g === 'number' ? { ...p, g: p.g / 2 } : p)), { key: 'gemmerge' });
  }
  private gemMergeAt = -Infinity;

  /** SURPRISE LADDER V2: a pouch or chest opens (wood and bell, never coins); follows the 'Gem tinks' switch. */
  surprise(tier: SurpriseTier): void {
    if (this.prefs?.gemTink === false) return;
    this.cue(surpriseCue(tier), { key: 'surprise' });
  }

  /** D19 kitchen one-shots for the kitchen build: the pass bell, a swing gate, a cask thunk on a collected brew, a pan clank on a batch start. */
  kitchenCue(kind: 'passBell' | 'gate' | 'cask' | 'pan'): void {
    if (ambienceScene(this.place) !== 'tavern') return;
    const parts = kind === 'passBell' ? callBellDing() : kind === 'gate' ? toyDoor(true) : kind === 'cask' ? caskThunk() : panClank(Math.random);
    this.cue(parts, { key: `kitchen_${kind}`, gapMs: CUE_GAP_MS.kitchenOne });
  }

  /** 24 DEC THE BAR: the tap under the finger (barCues3d.ts): it opens, spits air when nearly empty, and shuts the moment you let go. */
  tap(kind: 'open' | 'sputter' | 'shut' | 'away'): void {
    const parts = kind === 'open' ? tapOpen(Math.random) : kind === 'sputter' ? tapSputter(Math.random) : tapShut(Math.random, kind === 'shut');
    this.cue(parts, { key: `tap_${kind}`, gapMs: kind === 'sputter' ? 90 : 60 });
  }

  /** 24 DEC THE CASKS: knuckles on a head (null = empty), the bung out, mugs in. */
  cask(kind: 'knock' | 'pop' | 'fill', tier: CaskTier | null = null): void {
    this.cue(kind === 'knock' ? caskKnock(tier, Math.random) : kind === 'pop' ? bungPop(Math.random) : caskFill(Math.random), { key: `cask_${kind}`, gapMs: 250 });
  }

  /** A cask lets go of a bubble, `near` 0..1; a room sound: it follows the Ambience switch and slider. */
  caskPlop(tier: CaskTier, near: number): void {
    const gain = this.ambience && !document.hidden ? ambienceGain(this.prefs?.ambienceVolume ?? AMBIENCE_DEFAULT_VOLUME) * near : 0;
    if (gain > 0) this.cue(scaleParts(caskPlop(tier, Math.random), gain), { key: 'cask_plop', gapMs: 200, priority: 'ambient' });
  }

  /** EON5: a sting = its cue plus a short music dip (Ducker; frame() applies it). */
  private sting(parts: CuePart[], kind: DuckKind, gapMs: number): void {
    if (!this.voices.tryStart(performance.now(), cueMs(parts), { key: `sting_${kind}`, gapMs })) return;
    this.duckMusic(kind);
    const now = parts.filter((p) => !p.at);
    if (now.length > 0) this.sound?.playParts(now);
    for (const p of parts) if (p.at) window.setTimeout(() => this.sound?.playParts([p]), p.at * 1000);
  }

  private readonly ducker = new Ducker();
  private duckNow = 1;
  private duckMusic(kind: DuckKind): void {
    if (!this.prefs?.sound || !this.prefs.volume) return;
    this.ducker.duck(performance.now(), kind);
  }

  /** Applies the music dip (only when it moved, about 25 small steps per sting). */
  /** A9: the travelling bard is playing in the tavern: the room's band rests and the music steps back (his tune leads). */
  private bardOn = false;
  bardPlaying(on: boolean): void {
    this.bardOn = on;
  }

  private applyDuck(): void {
    const dip = this.prefs?.sound && this.prefs.volume ? this.ducker.level(performance.now()) : 1;
    const f = dip * (this.bardOn ? BARD_MUSIC_DUCK : 1);
    if (Math.abs(f - this.duckNow) < 0.02 && !(f === 1 && this.duckNow !== 1)) return;
    this.duckNow = f;
    if (this.prefs) this.sound?.setMusicVolume(this.prefs.musicVolume, f);
  }

  private blockAt = -1e9;
  private chain = newChain();
  /** B5: one block sound in the voice of its material: pitch rises with progress, +-5% variation, quiet when repeating fast (holding). */
  private blockVoice(m: BlockMaterial, kind: BlockSound, progress: number): void {
    const now = performance.now();
    const gap = now - this.blockAt;
    if (gap < 70) return; // never a machine-gun
    this.blockAt = now;
    const v = variation(Math.random);
    if (kind === 'break') { this.chain = chainHit(this.chain, now); v.pitch *= chainPitch(this.chain.step, m === 'glass' || m === 'metal' ? CHAIN_BRIGHT_TOP : undefined); } // GP3-6
    this.sound?.playParts(blockVoice(m, kind, progress, v, gap < HOLD_GAP_MS && kind !== 'break'));
  }

  /** FIND MOMENT chime (ui/findMoment.ts): rare = a soft ping, ultra rare = a brighter two-note ping, legendary = a rising run. */
  find(rank: Rank): void {
    if (rank === 'rare') this.sfx('findRare');
    else if (rank === 'ultra_rare') {
      this.sfx('findUltra');
      this.tune([[1175, 70], [1568, 130]]);
    } else if (rank === 'legendary') {
      this.sfx('findUltra');
      this.tune([[784, 70], [988, 70], [1175, 70], [1568, 80], [1976, 90], [2349, 260]]);
      this.duckMusic('legendary');
    }
  }

  /** A fishing event (lakePlay3d). */
  fish(t: string): void {
    const s = fishSfx(t);
    if (s) this.sfx(s);
  }

  /** FISHING FEEL 17 DEC (fishCues3d.ts): the nibble tick, the bite's plunge, the strike zing, the line singing on a tug (`x` = tension 0..1), the rod creak,
   *  a fish breaking the surface (`x` = size 0..1) and the landed flourish (`rank`). */
  fishCue(kind: 'nibble' | 'plunge' | 'strike' | 'zing' | 'creak' | 'leap' | 'landed', x = 0, rank: Rank = 'common'): void {
    const parts = kind === 'nibble' ? nibblePlip(Math.random) : kind === 'plunge' ? bitePlunge() : kind === 'strike' ? strikeZing() : kind === 'zing' ? lineZing(x, Math.random)
      : kind === 'creak' ? rodCreak(Math.random) : kind === 'leap' ? fishSplash(x, Math.random) : landedFlourish(rank);
    this.cue(parts, { key: `fish_${kind}`, gapMs: FISH_CUE_GAP_MS[kind] });
  }

  /** FISHING LADDER: one tick of this rod's reel (the crank decides when: game/rodFeel.ts). */
  rodClick(tier: RodTier): void {
    this.cue(rodClick(tier, Math.random), { key: 'rod_click', gapMs: 45 });
  }

  /** The catch bar while reeling: a tick each time it passes another tenth, higher as it fills. */
  reel(fill: number): void {
    const step = reelTickStep(fill);
    if (step > this.reelStep) this.sfx('reel', reelTickPitch(fill));
    this.reelStep = step;
  }

  /** Machines that are ready now (tavernFx3d): an earcon for each that just became ready, per station (EON2: stove lid ding, barrel knock). */
  private ready = new Set<number>();
  readyMachines(states: ReadonlyMap<number, string>, typeOf: (uid: number) => string | undefined = () => undefined): void {
    const now = new Set<number>();
    for (const [uid, st] of states) if (st === 'ready') now.add(uid);
    for (const uid of now) {
      if (this.ready.has(uid)) continue;
      const station = stationOf(typeOf(uid));
      if (station === 'stove') this.cue(stoveReady(), { key: 'ready_stove', gapMs: CUE_GAP_MS.ready });
      else if (station === 'barrel') this.cue(barrelReady(), { key: 'ready_barrel', gapMs: CUE_GAP_MS.ready });
      else this.sfx('ready');
    }
    this.ready = now;
  }

  /** Every frame: footsteps while walking, the panel open / close swish. */
  frame(dt: number, walking: boolean, panelOpen: boolean): void {
    if (walking) {
      this.stepT += dt;
      if (this.stepT >= STEP_EVERY_S) {
        this.stepT -= STEP_EVERY_S;
        this.sfx('step');
      }
    } else this.stepT = STEP_EVERY_S * 0.6; // the first step comes soon after starting
    if (panelOpen !== this.panelWas) this.sfx(panelOpen ? 'uiOpen' : 'uiClose');
    this.panelWas = panelOpen;
    this.applyDuck();
    // D19 T1: the room plays along (a music layer, so it follows Sound and the Music slider, not Ambience); quieter in the back rooms.
    const inTavern = ambienceScene(this.place) === 'tavern' && !document.hidden;
    this.roomMusic.update(inTavern && !this.bardOn ? this.crowd() : null, zoneCrowd(this.indoor, 1));
    // The ambient one-shots (hearth, chatter, wind, birds or crickets); nothing while Ambience is off or the tab sleeps.
    if (this.ambience && this.sound && !document.hidden) {
      this.updateZone(dt);
      if (this.isNight() !== this.bedNight) this.applyAmbience(); // dusk and dawn change the wind
      const due = this.clock.tick({ scene: ambienceScene(this.place), crowd: zoneCrowd(this.indoor, this.crowd()), night: this.isNight(), zone: this.zone, kitchen: this.kitchenNow, indoor: this.indoor, depth: this.mineDepth, fair: performance.now() - this.fairAt < TOWN_STALE_MS }, Math.min(dt, 0.25) * 1000, Math.random);
      for (const c of due) this.ambient(c);
    }
  }

  /** Sound on/off and the two volumes, in the More menu (saved in the device prefs). */
  mountSettings(sound: HTMLElement, effects: HTMLElement = sound): void {
    const p = this.prefs;
    if (!p) return;
    const box = document.createElement('div');
    box.className = 'audio3d-set';
    box.style.cssText = 'display:flex;flex-direction:column;gap:4px;font-family:var(--font);font-size:14px;color:inherit';
    type Volume = 'volume' | 'ambienceVolume' | 'musicVolume';
    const save = (key: Volume | 'sound' | 'gemTink'): void => {
      const storage = browserStorage();
      savePrefs(storage, { ...loadPrefs(storage), [key]: p[key] });
    };
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn small';
    const label = (): void => {
      toggle.textContent = p.sound ? 'Sound: on' : 'Sound: off';
    };
    label();
    toggle.addEventListener('click', () => {
      p.sound = !p.sound;
      this.sound?.setEnabled(p.sound);
      label();
      save('sound');
    });
    const slider = (text: string, key: Volume, set: (v: number) => void): HTMLElement => {
      const row = document.createElement('label');
      row.style.cssText = 'display:flex;align-items:center;gap:6px;min-height:44px';
      const name = document.createElement('span');
      name.textContent = text;
      name.style.cssText = 'flex:0 0 76px';
      row.append(name);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = '100';
      input.value = String(Math.round(p[key] * 100));
      input.style.cssText = 'flex:1;min-width:0';
      input.setAttribute('aria-label', `${text} volume`);
      const percent = document.createElement('span');
      percent.style.cssText = 'flex:0 0 4em;text-align:right';
      percent.setAttribute('aria-hidden', 'true');
      const display = (): void => {
        percent.textContent = input.value + '%';
        input.setAttribute('aria-valuetext', percent.textContent);
      };
      display();
      input.addEventListener('input', () => {
        display();
        p[key] = Number(input.value) / 100;
        set(p[key]);
      });
      input.addEventListener('change', () => {
        save(key);
        if (key === 'volume' && p.sound && p.volume > 0) this.sound?.play('click');
      });
      row.append(input, percent);
      return row;
    };
    const finds = document.createElement('button');
    finds.type = 'button';
    finds.className = 'btn small';
    const findLabel = (): void => {
      finds.textContent = findEffectsOn() ? 'Find effects: on' : 'Find effects: off';
    };
    findLabel();
    finds.addEventListener('click', () => {
      const on = !findEffectsOn();
      setFindEffects(on);
      findLabel();
    });
    effects.append(finds);
    // G4: the tiny gem tink on every stone you pick up (rising in a quick row); quiet, on by default.
    const tinks = document.createElement('button');
    tinks.type = 'button';
    tinks.className = 'btn small';
    const tinkLabel = (): void => {
      tinks.textContent = p.gemTink ? 'Gem sounds on' : 'Gem sounds off';
    };
    tinkLabel();
    tinks.addEventListener('click', () => {
      p.gemTink = !p.gemTink;
      tinkLabel();
      save('gemTink');
    });
    effects.append(tinks);
    box.append(
      toggle,
      slider('Sound fx', 'volume', (v) => this.sound?.setVolume(v)),
      slider('Ambience', 'ambienceVolume', (v) => this.sound?.setAmbienceVolume(v)),
      slider('Music', 'musicVolume', (v) => this.sound?.setMusicVolume(v, this.duckNow)),
    );
    sound.append(box);
  }
}

/** The saved Ambience toggle (default on; no storage = on). */
function readAmbience(): boolean {
  try {
    return localStorage.getItem(AMBIENCE_KEY) !== '0';
  } catch {
    return true;
  }
}

/** The one 3D audio player. */
export const audio3d = new Audio3d();
