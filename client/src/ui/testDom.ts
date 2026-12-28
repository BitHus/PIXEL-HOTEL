// A tiny DOM for tests that click real UI code without a browser (no layout, no CSS): only what el() and textButton() use.
export class Part extends EventTarget {
  children: Part[] = [];
  parent: Part | null = null;
  tag: string;
  className = '';
  hidden = false;
  disabled = false;
  dataset: Record<string, string> = {};
  style: Record<string, unknown> = { setProperty: () => {} };
  classList = { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false };
  private own = '';
  constructor(tag = 'div') {
    super();
    this.tag = tag;
  }
  get textContent(): string {
    return this.own + this.children.map((c) => c.textContent).join('');
  }
  set textContent(t: string) {
    this.own = t;
    this.children = [];
  }
  setAttribute(): void {}
  append(...nodes: Part[]): void {
    for (const n of nodes) {
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: Part[]): void {
    this.own = '';
    this.children = [];
    this.append(...nodes);
  }
  appendChild(n: Part): Part {
    this.append(n);
    return n;
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  all(): Part[] {
    return this.children.flatMap((n) => [n, ...n.all()]);
  }
  contains(n: unknown): boolean {
    return n === this || this.all().includes(n as Part);
  }
  querySelector(): null {
    return null;
  }
  click(): void {
    if (!this.disabled) this.dispatchEvent(new Event('click'));
  }
  button(text: string): Part | undefined {
    return this.all().find((n) => n.tag === 'button' && n.textContent.includes(text));
  }
}
export const asEl = (p: Part): HTMLElement => p as unknown as HTMLElement;
