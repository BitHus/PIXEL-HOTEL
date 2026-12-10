// FIXLIST CX-8: in a run on a phone the toast sat at a fixed 84 px and covered the run's Goal line and the twist chip (the top column
// grows: hp, floor title, twist chip, a two-line Goal, the boss bar). The run HUD's top column writes its own bottom edge to
// --run-top-end on #ui; hud3d.css puts a run toast just under it. Look only, no rules.
export function runTopLane(ui: HTMLElement, top: HTMLElement): void {
  if (typeof ResizeObserver === 'undefined') return;
  const write = (): void => {
    const b = top.hidden ? 0 : Math.ceil(top.getBoundingClientRect().bottom);
    ui.style.setProperty('--run-top-end', `${b}px`);
  };
  new ResizeObserver(write).observe(top);
}
