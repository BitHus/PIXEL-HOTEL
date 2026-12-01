// EXPORT / IMPORT SAVE (code-health slice 6, 1.3): two rows in Menu > Settings. Export downloads the save text as a file. Import reads
// a file, checks it with the same readSave the safe loader uses, asks first, copies the current save away (safeLoad replaceSave) and
// reloads so the game opens the imported save. Nothing changes when the file is not a readable save. No game rules here.
import { readSave, type SaveProblem } from '@pixel-hotel/shared';
import { replaceSave, savedText } from '../../api/safeLoad.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { GameMenu } from './gameMenu3d.ts';

export const SAVE_FILE_NAME = 'pocketbarrel-save.json';

const PROBLEM_TEXT: Record<SaveProblem, string> = {
  bad_json: 'That file is not a save (it cannot be read).',
  not_a_save: 'That file is not a PocketBarrel save.',
  too_old: 'That save is too old to open.',
  too_new: 'That save is from a newer version of the game.',
  invalid: 'That save is damaged and cannot be opened.',
};

/** Why `text` cannot be imported, or null when it is a readable save. */
export function importProblem(text: string): string | null {
  const r = readSave(text);
  return r.ok ? null : PROBLEM_TEXT[r.problem];
}

function download(text: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = SAVE_FILE_NAME;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** `halt` stops the running game so it cannot write over the imported save before the reload. */
export function setupSaveFile3d(menu: GameMenu, storage: SaveStorage, halt: () => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  input.id = 'save-import3d';
  document.body.append(input);

  menu.addSetting(() => 'Export save', () => {
    const text = savedText(storage);
    if (text === null) alert('There is no save on this device yet.');
    else download(text);
  }, 'Downloads your save as a file.');

  menu.addSetting(() => 'Import save', () => input.click(), 'Replaces your save with a file (the current one is kept as a copy).');

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const problem = importProblem(text);
      if (problem) return void alert(problem + ' Nothing was changed.');
      if (!confirm('Replace your current save with this file? Your current save is copied away first.')) return;
      halt();
      if (!replaceSave(storage, text)) alert('There is no room to keep your current save, or storage is blocked. Nothing was changed.');
      location.reload();
    });
  });
}
