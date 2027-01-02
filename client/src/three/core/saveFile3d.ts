// EXPORT / IMPORT SAVE (code-health slice 6, 1.3): two rows in Menu > Settings. Export downloads the save text as a file. Import reads
// a file, checks it with the same readSave the safe loader uses, asks first, copies the current save away (safeLoad replaceSave) and
// reloads so the game opens the imported save. Nothing changes when the file is not a readable save. No game rules here.
import { readSave, saveSummary, summaryLines, type SaveProblem } from '@pixel-hotel/shared';
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import { laterPlay, laterPlayLoaded, replaceSave } from '../../api/safeLoad.ts';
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

export function setupSaveFile3d(menu: Pick<GameMenu, 'addSetting'>, api: Pick<LocalGameAPI, 'storage' | 'save' | 'halt' | 'exportSave' | 'canStart'>): void {
  const { storage } = api;
  /** Puts `text` in place of the running game and reloads. Refused = the game plays on. */
  const replaceWith = (text: string, done?: () => void): void => {
    const r = readSave(text);
    if (!r.ok || !api.canStart(r.state)) return void alert(PROBLEM_TEXT.invalid + ' Nothing was changed.');
    // The copy of the current game is made from the device: the last changes must be there first.
    if (!api.save() || !replaceSave(storage, text)) return void alert('There is no room to keep your current save, or storage is blocked. Nothing was changed.');
    api.halt(); // the running game may not write over the new save before the reload
    done?.();
    location.reload();
  };
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  input.id = 'save-import3d';
  document.body.append(input);

  // The running game, not the text on the device: that one can miss the last moment, or everything since the storage was full.
  menu.addSetting(() => 'Export save', () => download(api.exportSave()), 'Downloads your save as a file.');

  menu.addSetting(() => 'Import save', () => input.click(), 'Replaces your save with a file (the current one is kept as a copy).');

  menu.addSetting(() => 'Load the game of the older version', () => {
    const text = laterPlay(storage);
    if (text === null) return;
    const side = (t: string): string => summaryLines(saveSummary(t), Date.now()).join(', ');
    if (!confirm(`Older version: ${side(text)}.\n\nYour game now: ${side(api.exportSave())}.\n\nReplace your game now with the one of the older version? Use Export save first if you want to keep both.`)) return;
    replaceWith(text, () => laterPlayLoaded(storage));
  }, 'An older version of the game was opened later on this device. Its save is kept.', undefined, () => laterPlay(storage) !== null);

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const problem = importProblem(text);
      if (problem) return void alert(problem + ' Nothing was changed.');
      if (!confirm('Replace your current save with this file? Your current save is copied away first.')) return;
      replaceWith(text);
    });
  });
}
