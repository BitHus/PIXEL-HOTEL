// W-B7 DC16 UNDO LINE (client): remembers the LAST placed line (shared/src/blockUndo.ts, the pure window rule) and shows ONE small chip above the
// hotbar for BLOCK_UNDO_MS after its last block ("Undo 5"); a tap hands the line to the API (undoBlockLine / realmUndoLine), the blocks go
// back to the bag through the ledger. No HUD button. Rooms (blockPlay3d.ts) and the realm (realm3d.ts) both feed it with note(); a press that
// ends calls close() so the next block starts a new line. Leaving a room or the realm calls clear().
import { BLOCK_UNDO_MS, undoClose, undoLeftMs, undoNote, undoOpen, type UndoCell, type UndoLine, type UndoWhere } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import './blockUndo3d.css';

export interface BlockUndoHooks {
  ui: HTMLElement;
  toast: Toast;
  /** The clock in ms (performance.now by default). */
  now?: () => number;
  /** Takes a line back: how many blocks returned (0 / null = nothing). The caller redraws the room or the realm and the bag. */
  take(line: UndoLine): Promise<number | null>;
}

export function setupBlockUndo3d(h: BlockUndoHooks) {
  const now = h.now ?? (() => performance.now());
  let line: UndoLine | null = null;
  let timer = 0;
  let busy = false;
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'undo-chip3d';
  chip.hidden = true;
  const label = document.createElement('span');
  const bar = document.createElement('i');
  bar.className = 'undo-left';
  chip.append(label, bar);
  h.ui.append(chip);

  const paint = (): void => {
    const t = now();
    if (!undoOpen(line, t)) {
      line = null;
      chip.hidden = true;
      window.clearInterval(timer);
      timer = 0;
      return;
    }
    const n = line.cells.length;
    label.textContent = n === 1 ? 'Undo' : `Undo ${n}`;
    const text = n === 1 ? 'Take back the block you just placed' : `Take back the line of ${n} blocks you just placed`;
    chip.title = text;
    chip.setAttribute('aria-label', text);
    bar.style.setProperty('--undo-left', String(undoLeftMs(line, t) / BLOCK_UNDO_MS));
    chip.hidden = false;
  };
  const run = (): void => {
    paint();
    if (line && !timer) timer = window.setInterval(paint, 100);
  };

  chip.addEventListener('click', () => {
    const l = line;
    if (!l || busy || !undoOpen(l, now())) return;
    busy = true;
    line = null;
    paint();
    void h
      .take(l)
      .then((n) => h.toast(n ? (n === 1 ? 'Took the block back.' : `Took ${n} blocks back.`) : 'Nothing to take back: the blocks changed.'))
      .finally(() => (busy = false));
  });

  return {
    /** One block was placed: `extend` = a hold-line cell after the first (joins the open line); a tap or the first cell starts a new line. */
    note(where: UndoWhere, roomId: number, blockId: string, cell: UndoCell, extend: boolean): void {
      line = undoNote(line, { where, roomId, blockId, cell, at: now(), extend });
      run();
    },
    /** A press ended: the next block starts a new line (the chip stays until its window is over). */
    close(): void {
      line = undoClose(line);
    },
    /** Left the room or the realm, or the world changed under the line: forget it. */
    clear(): void {
      line = null;
      paint();
    },
    get line(): UndoLine | null {
      return line;
    },
  };
}

export type BlockUndo3d = ReturnType<typeof setupBlockUndo3d>;
