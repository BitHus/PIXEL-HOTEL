// The end of a drag of a placed piece: it goes down where it is let go, or back where it stood (the system broke the drag off, a second
// finger landed, the spot does not fit, or the GameAPI said no).
export interface DropPlacer {
  readonly active: boolean;
  readonly uid: number | null;
  readonly valid: boolean;
  place(): Promise<boolean>;
  cancel(): void;
}

export async function dropPiece(placer: DropPlacer, uid: number, cancelled: boolean, toast: (text: string) => void, missedWall = false): Promise<void> {
  if (cancelled) return placer.cancel();
  if (!missedWall && placer.valid && (await placer.place())) return;
  if (!placer.active || placer.uid !== uid) return; // the answer came late: something else is in the hand
  placer.cancel();
  toast('Does not fit: it stays put.');
}
