// A small LRU cache with reference counts (pure, no THREE): entries in use (refs > 0) are never evicted; when the
// cache is over `max`, the least recently used UNREFERENCED entries go first and `onEvict` runs (dispose there).
// If everything is referenced the cache stays over max until a release lets it trim.
export class RefLru<V> {
  private readonly map = new Map<string, { v: V; refs: number }>(); // Map order = recency (oldest first)
  constructor(
    readonly max: number,
    private readonly onEvict: (key: string, v: V) => void,
  ) {}

  get size(): number {
    return this.map.size;
  }
  has(key: string): boolean {
    return this.map.has(key);
  }
  refs(key: string): number {
    return this.map.get(key)?.refs ?? 0;
  }

  /** Gets (or makes) the entry, marks it most recent and takes one reference. */
  acquire(key: string, make: () => V): V {
    let e = this.map.get(key);
    if (e) this.map.delete(key);
    else e = { v: make(), refs: 0 };
    e.refs++;
    this.map.set(key, e);
    this.trim();
    return e.v;
  }

  /** Gives one reference back (never below 0) and trims. */
  release(key: string): void {
    const e = this.map.get(key);
    if (!e) return;
    if (e.refs > 0) e.refs--;
    this.trim();
  }

  private trim(): void {
    if (this.map.size <= this.max) return;
    for (const [k, e] of this.map) {
      if (this.map.size <= this.max) break;
      if (e.refs > 0) continue;
      this.map.delete(k);
      this.onEvict(k, e.v);
    }
  }
}
