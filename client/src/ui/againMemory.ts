// AGAIN (GP3-2, tavern comforts 23 Dec): the last batch of each stove or barrel, this session only. A machine that made nothing yet
// offers what was made last anywhere, so a second stove repeats the dish of the first.
export interface AgainMemory<T> {
  /** Seen on a machine. The same batch (`key`) counts once. */
  note(uid: number, key: string, made: T): void;
  last(uid: number | null): T | undefined;
}

export function createAgainMemory<T>(): AgainMemory<T> {
  const own = new Map<number, { key: string; made: T }>();
  let latest: T | undefined;
  return {
    note(uid, key, made) {
      if (own.get(uid)?.key === key) return;
      own.set(uid, { key, made });
      latest = made;
    },
    last: (uid) => (uid === null ? undefined : own.get(uid)?.made ?? latest),
  };
}
