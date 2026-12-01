// 3D AUDIO: the 2D audio module (client/src/audio Sound + Music, untouched) played by the 3D page. ONE shared instance `audio3d`;
// game files only add one-line calls (audio3d.sfx('chop'), audio3d.tavern(e), audio3d.setPlace(kind)). Music per place, SFX per event
// (mapping: audioMap3d.ts, pure + tested). The audio context starts on the first tap or key (browser autoplay rules) and sleeps in a hidden tab.
// Settings: the device prefs of the 2D game (api/prefs.ts: sound, volume, musicVolume), shown in the 3D More menu (mountSettings).
// HOOK FOR MINE / CRYPT: audio3d.setPlace('mine') / audio3d.setPlace('crypt') when that place opens; audio3d.sfx(...) for events.
import type { BlockResult, Rank, TavernClientEvent } from '@pixel-hotel/shared';
import { loadPrefs, savePrefs, type Prefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { reelTickPitch, reelTickStep } from '../../lakeside/lakeFeel.ts';
import { Sound } from '../../audio/sound.ts';
import { findEffectsOn, setFindEffects, setFindSound } from '../../ui/findMoment.ts';
import { blockMaterial, blockVoice, HOLD_GAP_MS, variation, type BlockMaterial, type BlockSound } from './blockVoice.ts';
import { blockSfx,fishSfx, musicFor3d, SFX3D, STEP_EVERY_S, tavernSfx, type Sfx3d } from './audioMap3d.ts';

class Audio3d {
  private sound: Sound | null = null;
  private prefs: Prefs | null = null;
  private place: string | null = null;
  private guests: Set<number> | null = null;
  private stepT = 0;
  private panelWas = false;
  private reelStep = 0;
  /** K1 slice 3: a tavern night runs: the murmur swells. */
  private nightOn = false;

  /** Makes the sound (once) and listens for the first tap; call before the title. */
  start(): void {
    if (this.sound) return;
    const storage = browserStorage();
    this.prefs = loadPrefs(storage);
    const p = this.prefs;
    this.sound = new Sound(p.sound, p.volume, p.musicVolume);
    this.sound.listenForFirstTap();
    setFindSound((r) => this.find(r));
    // Every button in the HTML UI clicks; a confirm (buy, build) chimes.
    document.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (b) this.sfx(b.classList.contains('confirm-yes') ? 'confirm' : 'click');
    }, true);
  }

  /** The place now: 'title', a room kind, 'mine', 'crypt' (or 'dungeon'). Music crossfades; the tavern adds its murmur. A change of room knocks the door. */
  setPlace(kind: string): void {
    if (kind === this.place) return;
    const before = this.place;
    this.place = kind;
    this.sound?.setMusic(musicFor3d(kind));
    this.sound?.setAmbience(kind === 'shop' ? 'tavern' : null, this.crowd());
    if (before !== null && before !== 'title') this.sfx('door');
  }

  /** One sound event; `pitch` (0 to 1) overrides the table's. */
  sfx(name: Sfx3d, pitch?: number): void {
    const s = SFX3D[name];
    this.sound?.play(s.sound, s.rank ?? 'common', pitch ?? s.pitch ?? 0);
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

  /** The title Play: a short shower of coins. */
  coinBurst(): void {
    for (let i = 0; i < 6; i++) window.setTimeout(() => this.sfx('titleCoins', 0.2 + i * 0.12), 40 + i * 85);
  }

  /** Every tavern event (tavernLife3d onTavern). */
  tavern(e: TavernClientEvent): void {
    const s = tavernSfx(e, this.guests);
    if (s) this.sfx(s);
    if (e.t === 'guests') {
      this.guests = new Set(e.guests.map((g) => g.id));
      if (this.place === 'shop') this.sound?.setAmbience('tavern', this.crowd());
    }
  }

  /** The murmur level: the guests, plus a swell while a tavern night runs. */
  private crowd(): number {
    return Math.min(1, (this.guests?.size ?? 0) / 6 + (this.nightOn ? 0.4 : 0));
  }

  /** K1 slice 3 THE TAVERN NIGHT: 'start' rings the bell and swells the murmur, 'last_round' a two-note call, 'end' lets it settle. */
  night(phase: 'start' | 'last_round' | 'end'): void {
    this.nightOn = phase !== 'end';
    if (phase === 'start') this.tune([[1047, 180], [784, 180], [1047, 320]]);
    if (phase === 'last_round') this.tune([[880, 200], [659, 360]]);
    if (this.place === 'shop') this.sound?.setAmbience('tavern', this.crowd());
  }

  /** A block result (blockPlay3d). */
  block(kind: BlockResult['kind'], info?: { id: string; progress?: number }): void {
    const voice: BlockSound | null = kind === 'cracked' ? 'hit' : kind === 'broken' ? 'break' : kind === 'placed' ? 'place' : kind === 'walk' ? 'tick' : null;
    if (voice && info) {
      this.blockVoice(blockMaterial(info.id), voice, info.progress ?? 0);
      return;
    }
    const s = blockSfx(kind);
    if (s) this.sfx(s);
  }

  private blockAt = -1e9;
  /** B5: one block sound in the voice of its material: pitch rises with progress, +-5% variation, quiet when repeating fast (holding). */
  private blockVoice(m: BlockMaterial, kind: BlockSound, progress: number): void {
    const now = performance.now();
    const gap = now - this.blockAt;
    if (gap < 70) return; // never a machine-gun
    this.blockAt = now;
    this.sound?.playParts(blockVoice(m, kind, progress, variation(Math.random), gap < HOLD_GAP_MS && kind !== 'break'));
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
    }
  }

  /** A fishing event (lakePlay3d). */
  fish(t: string): void {
    const s = fishSfx(t);
    if (s) this.sfx(s);
  }

  /** The catch bar while reeling: a tick each time it passes another tenth, higher as it fills. */
  reel(fill: number): void {
    const step = reelTickStep(fill);
    if (step > this.reelStep) this.sfx('reel', reelTickPitch(fill));
    this.reelStep = step;
  }

  /** Machines that are ready now (tavernFx3d): a ding for each that just became ready. */
  private ready = new Set<number>();
  readyMachines(states: ReadonlyMap<number, string>): void {
    const now = new Set<number>();
    for (const [uid, st] of states) if (st === 'ready') now.add(uid);
    for (const uid of now) if (!this.ready.has(uid)) this.sfx('ready');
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
  }

  /** Sound on/off and the two volumes, in the More menu (saved in the device prefs). */
  mountSettings(sound: HTMLElement, effects: HTMLElement = sound): void {
    const p = this.prefs;
    if (!p) return;
    const box = document.createElement('div');
    box.className = 'audio3d-set';
    box.style.cssText = 'display:flex;flex-direction:column;gap:4px;font-family:var(--font);font-size:14px;color:inherit';
    const save = (): void => void savePrefs(browserStorage(), p);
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
      save();
    });
    const slider = (text: string, value: number, set: (v: number) => void): HTMLElement => {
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
      input.value = String(Math.round(value * 100));
      input.style.cssText = 'flex:1;min-width:0';
      input.setAttribute('aria-label', `${text} volume`);
      input.addEventListener('input', () => set(Number(input.value) / 100));
      input.addEventListener('change', save);
      row.append(input);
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
      p.findEffects = on; // this menu's Prefs object is saved by the sliders too: keep it in step
      findLabel();
    });
    effects.append(finds);
    box.append(
      toggle,
      slider('Sound fx', p.volume, (v) => {
        p.volume = v;
        this.sound?.setVolume(v);
      }),
      slider('Music', p.musicVolume, (v) => {
        p.musicVolume = v;
        this.sound?.setMusicVolume(v);
      }),
    );
    sound.append(box);
  }
}

/** The one 3D audio player. */
export const audio3d = new Audio3d();
