// FIRST LOAD 2 (26 Dec): the title's sound comes in right AFTER the title shows (the sound code brings music, cues and area rules along).
// Until it is there the title is silent; the first tap after that wakes the music, as before.
type Audio3d = (typeof import('../audio/audio3d.ts'))['audio3d'];
let audio: Audio3d | null = null;

export async function loadTitleSound(): Promise<void> {
  audio = (await import('../audio/audio3d.ts')).audio3d;
  audio.start();
  // The game may already be past the title on a slow line: then its own place stays.
  if (document.querySelector('.title3d:not(.gone)')) audio.setPlace('title');
}

export const titleSound = {
  coinBurst: (): void => audio?.coinBurst(),
  frog: (): void => audio?.frog('happy'),
};
