// INTRO POLISH (ui 15 Dec): the FIRST arrival of a brand-new game in the tavern. The camera starts a little wider than the framed first
// view and glides in (ease-out, frame time so a busy boot never makes it jump); then a regular's short warm line shows under the top bar
// at reading pace (tap = gone). Any press, key or wheel hands the camera to the player at once; reduced motion = no glide. Only for a
// game made THIS start (main.ts calls it when game.fresh); a returning player never sees it. No rules.
import { pageSearch } from '../../api/pageQuery.ts';
import { reducedMotion } from '../kit.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { arrivalGlide, glideScale, welcomeLine, welcomeMs, welcomeSpeaker } from './introCopy.ts';
import './arrival3d.css';

/** Glides the room camera in and shows the welcome line for `tavern` (the player's innName). */
export function playArrival3d(rig: CameraRig, ui: HTMLElement, tavern: string, welcome = true): void {
  if (new URLSearchParams(pageSearch()).has('e2e')) return; // the smoke tests frame and tap at once
  const g = arrivalGlide(reducedMotion());
  const goal = rig.camera.zoom;
  let t = 0;
  let last = performance.now();
  let raf = 0;
  let gliding = g.ms > 0;
  const stop = (): void => {
    if (!gliding) return;
    gliding = false;
    cancelAnimationFrame(raf);
    for (const ev of ['pointerdown', 'keydown', 'wheel'] as const) removeEventListener(ev, stop, true);
  };
  if (gliding) {
    rig.zoomBy(g.fromScale);
    for (const ev of ['pointerdown', 'keydown', 'wheel'] as const) addEventListener(ev, stop, { capture: true, passive: true });
    const step = (): void => {
      const now = performance.now();
      t += Math.min(50, now - last); // frame time: a long boot frame does not skip the glide
      last = now;
      const want = goal * glideScale(g, t);
      if (rig.camera.zoom > 0) rig.zoomBy(want / rig.camera.zoom);
      if (t >= g.ms) return stop();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  if (welcome) setTimeout(() => showWelcome(ui, tavern), g.welcomeAtMs); // STORY 23 DEC: with the story the frog speaks first, alone
}

function showWelcome(ui: HTMLElement, tavern: string): void {
  const line = welcomeLine(tavern, Math.random());
  const who = welcomeSpeaker();
  const card = document.createElement('div');
  card.className = 'arr3d-welcome ui-panel';
  card.setAttribute('role', 'status');
  const name = document.createElement('span');
  name.className = 'arr3d-who';
  name.textContent = who.role ? `${who.name}, the ${who.role.toLowerCase()}` : who.name;
  const say = document.createElement('span');
  say.className = 'arr3d-say';
  say.textContent = line;
  card.append(name, say);
  let gone = false;
  const close = (): void => {
    if (gone) return;
    gone = true;
    card.classList.add('out');
    setTimeout(() => card.remove(), 400);
  };
  card.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    close();
  });
  ui.appendChild(card);
  setTimeout(close, welcomeMs(line));
}
