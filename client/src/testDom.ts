// A tiny stand-in for the browser's elements (tests run in plain Node): enough to build a panel and press its buttons.
export class FakeEl extends EventTarget {
  hidden = false;
  disabled = false;
  className = '';
  textContent = '';
  offsetWidth = 0;
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  children: unknown[] = [];
  private readonly names = new Set<string>();
  readonly classList = {
    add: (...n: string[]) => n.forEach((x) => this.names.add(x)),
    remove: (...n: string[]) => n.forEach((x) => this.names.delete(x)),
    toggle: (n: string, on = !this.names.has(n)) => void (on ? this.names.add(n) : this.names.delete(n)),
    contains: (n: string) => this.names.has(n),
  };
  constructor(readonly tag = 'div') {
    super();
  }
  append(...c: unknown[]): void {
    this.children.push(...c);
  }
  replaceChildren(...c: unknown[]): void {
    this.children = c;
  }
  setAttribute(): void {}
  removeAttribute(): void {}
  focus(): void {}
  click(): void {
    this.dispatchEvent(new Event('click'));
  }
  /** Every element under this one, itself first. */
  all(): FakeEl[] {
    return [this, ...this.children.flatMap((c) => (c instanceof FakeEl ? c.all() : []))];
  }
  /** The first element with this class name in its class attribute. */
  find(cls: string): FakeEl {
    const hit = this.all().find((e) => e.className.split(' ').includes(cls));
    if (!hit) throw new Error(`no .${cls}`);
    return hit;
  }
}
export const fakeDocument = () => ({ createElement: (tag: string) => new FakeEl(tag), body: new FakeEl('body') });
