// 2.26 EUI9 MONEY FEEDBACK (+ GX7 chips by size): a "+N" chip that flies from where the money came from (a paid table, a gem picked up)
// into the gem pill of the top bar; on arrival the pill pulses once in the chip's colour and a few coin clinks play (more, lower and
// louder for a bigger amount). The chip wears the ground gem of its denomination (fx/moneyChips.ts chipLookOf), so ground, chip and pill
// say the same thing. Display only: the HUD number is set by the caller as before (no rule, no money here).
// One fixed layer over the page, no pointer events (never eats a tap); one rAF loop only while chips fly; reduced motion = pulse only.
import { audio3d } from '../audio/audio3d.ts';
import { addMoney, chipAt, chipLookOf, chipText, flyMs, type ChipFlight, type ChipLook, type ScreenPoint } from './moneyChips.ts';

export interface MoneyFly {
  /** Money `amount` came from screen point `from` (CSS px, page coordinates); after `delayMs` a chip flies into the gem pill. */
  fly(from: ScreenPoint, amount: number, delayMs?: number): void;
  /** No source point (a quest reward, a panel): just pulse the pill and clink. */
  pulse(amount: number): void;
  /** Chips flying now (tests, e2e). */
  inAir(): number;
}

/** The gem pill of the 3D top bar (core/hud.ts), or null when it is hidden or not built. */
function findPill(): HTMLElement | null {
  const p = document.querySelector<HTMLElement>('.hud3d-gems');
  return p && !p.hidden && p.offsetParent !== null ? p : null;
}

interface Flying {
  node: HTMLElement;
  gem: HTMLElement;
  text: HTMLElement;
  flight: ChipFlight;
  from: ScreenPoint;
  born: number;
  dur: number;
}

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Paints a chip's gem and text in a look (the chip can grow while it flies when more money joins it). */
function paint(f: Pick<Flying, 'node' | 'gem' | 'text'>, look: ChipLook, amount: number): void {
  const g = f.gem.style;
  g.width = g.height = `${look.gemPx}px`;
  g.background = `linear-gradient(135deg, ${look.light} 0 32%, ${look.mid} 33% 66%, ${look.dark} 67%)`;
  f.text.textContent = chipText(amount);
  f.text.style.fontSize = `${look.fontPx}px`;
  f.text.style.color = look.light;
}

let shared: MoneyFly | null = null;
/** The page's one money feedback (one layer; tavern, and later the crypt / mine / realm gem pickups, all fly into the same pill). */
export function moneyFly(): MoneyFly {
  shared ??= createMoneyFly();
  return shared;
}

export function createMoneyFly(target: () => HTMLElement | null = findPill): MoneyFly {
  let layer: HTMLElement | null = null;
  const air: ChipFlight[] = [];
  const flying: Flying[] = [];
  let raf = 0;

  const ensureLayer = (): HTMLElement => {
    if (layer?.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'money-fly-layer';
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '60', overflow: 'hidden' });
    document.body.appendChild(layer);
    return layer;
  };

  const pulseNow = (amount: number): void => {
    const look = chipLookOf(amount);
    audio3d.moneyIn(look.clinks, look.pitch);
    const pill = target();
    if (!pill || typeof pill.animate !== 'function') return;
    pill.animate(
      [
        { transform: 'scale(1)', filter: 'brightness(1)', boxShadow: '0 0 0 0 transparent' },
        { transform: `scale(${look.pulseScale})`, filter: 'brightness(1.35)', boxShadow: `0 0 12px 3px ${look.mid}`, offset: 0.3 },
        { transform: 'scale(1)', filter: 'brightness(1)', boxShadow: '0 0 0 0 transparent' },
      ],
      { duration: look.pulseMs, easing: 'ease-out' },
    );
  };

  const pillPoint = (): ScreenPoint | null => {
    const pill = target();
    if (!pill) return null;
    const r = pill.getBoundingClientRect();
    // The gem icon sits at the pill's left end.
    return { x: r.left + Math.min(22, r.width / 2), y: r.top + r.height / 2 };
  };

  const land = (f: Flying): void => {
    f.node.remove();
    flying.splice(flying.indexOf(f), 1);
    air.splice(air.indexOf(f.flight), 1);
    pulseNow(f.flight.amount);
  };

  const frame = (): void => {
    raf = 0;
    const now = performance.now();
    const to = pillPoint();
    for (const f of [...flying]) {
      const k = (now - f.born) / f.dur;
      if (k >= 1 || !to) {
        land(f);
        continue;
      }
      const p = chipAt(f.from, to, k);
      f.node.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%) scale(${p.scale.toFixed(3)})`;
      f.node.style.opacity = p.opacity.toFixed(3);
    }
    if (flying.length > 0) raf = requestAnimationFrame(frame);
  };

  const launch = (from: ScreenPoint, amount: number): void => {
    if (document.hidden) return;
    const to = pillPoint();
    if (!to || reducedMotion()) return pulseNow(amount);
    const now = performance.now();
    const r = addMoney(air, amount, now);
    if (!r) return;
    if (!r.isNew) {
      // More money joined a chip in the air: its label (and look) grow, its flight goes on.
      const f = flying.find((x) => x.flight === r.chip);
      if (f) paint(f, chipLookOf(r.chip.amount), r.chip.amount);
      return;
    }
    const node = document.createElement('div');
    node.className = 'money-chip';
    Object.assign(node.style, { position: 'absolute', left: '0', top: '0', display: 'flex', alignItems: 'center', gap: '3px', willChange: 'transform, opacity', whiteSpace: 'nowrap' });
    const gem = document.createElement('i');
    Object.assign(gem.style, { display: 'block', clipPath: 'polygon(50% 0, 100% 38%, 50% 100%, 0 38%)', imageRendering: 'pixelated', filter: 'drop-shadow(0 1px 0 #181425)' });
    const text = document.createElement('b');
    Object.assign(text.style, {
      fontFamily: 'var(--font)',
      fontWeight: 'normal',
      lineHeight: '1',
      textShadow: '-1px 0 #181425, 1px 0 #181425, 0 -1px #181425, 0 1px #181425, 0 2px #181425',
    });
    node.append(gem, text);
    const look = chipLookOf(amount);
    const f: Flying = { node, gem, text, flight: r.chip, from, born: now, dur: flyMs(Math.hypot(to.x - from.x, to.y - from.y)) };
    paint(f, look, amount);
    node.style.transform = `translate(${Math.round(from.x)}px, ${Math.round(from.y)}px) translate(-50%, -50%) scale(0.6)`;
    ensureLayer().appendChild(node);
    flying.push(f);
    if (!raf) raf = requestAnimationFrame(frame);
  };

  return {
    fly(from, amount, delayMs = 0) {
      if (!(amount >= 1)) return;
      if (delayMs > 0) window.setTimeout(() => launch(from, amount), delayMs);
      else launch(from, amount);
    },
    pulse(amount) {
      if (amount >= 1 && !document.hidden) pulseNow(amount);
    },
    inAir: () => flying.length,
  };
}
