import { Sound } from '../client/src/audio/sound.ts';
import { RoomMusicPlayer } from '../client/src/three/audio/roomMusicPlayer.ts';
import { zoneCrowd } from '../client/src/three/audio/indoorZones3d.ts';
import { partyCheer } from '../client/src/three/audio/cues3d.ts';
import { SOUND_DEFAULT_VOLUME, AMBIENCE_DEFAULT_VOLUME } from '../shared/src/config/atmosphere.ts';
import { MUSIC_DEFAULT_VOLUME } from '../client/src/api/prefs.ts';
const get = id => document.getElementById(id);
const music = get('music'), room = get('room'), zone = get('zone');
const sound = new Sound(false, SOUND_DEFAULT_VOLUME, MUSIC_DEFAULT_VOLUME, AMBIENCE_DEFAULT_VOLUME);
const band = new RoomMusicPlayer(() => sound.musicGrid());
const seats = Array.from(document.querySelectorAll('[data-guests]'));
let current, timer, cheerAt = -Infinity;
music.value = MUSIC_DEFAULT_VOLUME * 100;
room.value = AMBIENCE_DEFAULT_VOLUME * 100;
function mix() {
  sound.setMusicVolume(music.value / 100);
  sound.setAmbienceVolume(room.value / 100);
  if (!current) return;
  const crowd = Number(current.dataset.guests) / 6;
  sound.setAmbience('tavern', zoneCrowd(zone.value, crowd));
  band.update(+music.value ? crowd : null, zoneCrowd(zone.value, 1));
}
function stop() {
  clearTimeout(timer);
  current = null;
  band.update(null);
  sound.setAmbience(null);
  sound.setMusic(null);
  sound.setEnabled(false);
  for (const button of seats) button.setAttribute('aria-pressed', 'false');
  get('cheer').disabled = get('stop').disabled = true;
  get('status').textContent = 'Kies een zaal om te luisteren.';
}
for (const button of seats) button.onclick = () => {
  sound.setEnabled(true);
  sound.unlock();
  if (!sound.output()) {
    stop();
    get('status').textContent = 'Deze browser kon het geluid niet starten.';
    return;
  }
  current = button;
  for (const choice of seats) choice.setAttribute('aria-pressed', String(choice === button));
  get('cheer').disabled = get('stop').disabled = false;
  get('status').textContent = button.dataset.description;
  sound.setMusic('tavern');
  mix();
  clearTimeout(timer);
  timer = setTimeout(stop, 60000);
};
get('cheer').onclick = () => {
  if (!current || document.hidden || performance.now() - cheerAt < 3000) return;
  cheerAt = performance.now();
  sound.playParts(partyCheer(Math.random));
};
get('stop').onclick = stop;
music.oninput = room.oninput = zone.onchange = mix;
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pagehide', stop);
window.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });
stop();
