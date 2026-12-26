// LAZY PLACES (coder 27 Dec, docs/NOTES.md FIRST LOAD 3): a part of the game (the mine, the crypt, the land) whose code comes in and which
// is set up only when it is needed. Everyone keeps one object, `part`: until the real part is there it answers with `idle` (the few things
// that are asked every frame or on every tap: "not active"), from then on every read and call goes to the real part. No game rules.

export interface LazyPart<T extends object> {
  /** Hand this out: it is the idle answers now and the real part once load() is done. */
  readonly part: T;
  readonly loaded: boolean;
  /** Gets the code and sets the part up, once. A load that failed (the line dropped) may be tried again. */
  load(): Promise<T>;
}

export function lazyPart<T extends object>(idle: Partial<T>, make: () => Promise<T>): LazyPart<T> {
  let real: T | null = null;
  let coming: Promise<T> | null = null;
  const part = new Proxy({} as T, {
    get(_none, key) {
      if (real) return Reflect.get(real, key);
      if (key in idle) return Reflect.get(idle, key);
      if (typeof key === 'symbol' || key === 'then') return undefined; // `await part` and the console look for these
      throw new Error(`lazyPart: '${key}' was asked before the part was loaded`);
    },
    has: (_none, key) => key in (real ?? idle),
  });
  return {
    part,
    get loaded() {
      return real !== null;
    },
    load() {
      coming ??= make().then(
        (made) => (real = made),
        (e: unknown) => {
          coming = null;
          throw e;
        },
      );
      return coming;
    },
  };
}

/** What the player reads when a place's code could not be fetched (the save is untouched, the player stays where he was). */
export const PLACE_LOAD_FAILED = 'That place could not load. Check your connection and try again.';
