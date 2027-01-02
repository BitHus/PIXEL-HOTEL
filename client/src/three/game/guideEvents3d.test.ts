import { afterEach, expect, it, vi } from 'vitest';
import { bonusGuideV2, GUIDE_V2_NEW, tickGuideV2, type GuideV2State, type Player } from '@pixel-hotel/shared';
import { guideBlocksNews, guideServe, guideWalkFrame } from './guideEvents3d.ts';
import { addOldHandSetting, replayGuide } from './oldHand3d.ts';

afterEach(() => void vi.unstubAllGlobals());

it('a walk of one frame ticks the walk step, once', () => {
  let state: GuideV2State = GUIDE_V2_NEW;
  const send = vi.fn((name: string) => void (state = tickGuideV2(state, name).state));
  for (const walking of [false, true, false, true]) guideWalkFrame(state, () => walking, send);
  expect(send).toHaveBeenCalledTimes(1);
  expect(state.done).toContain('walk');
});

it('a served dish leaves the pour step open; a served drink ticks it and pays the bonus once', () => {
  let state = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
  let gems = 0;
  const send = (name: string) => {
    const t = tickGuideV2(state, name);
    const b = bonusGuideV2(t.state, name);
    state = b.state;
    gems += t.gems + b.gems;
  };
  guideServe('potato_stew', send);
  expect(state.done).not.toContain('pour');
  expect(gems).toBe(0);
  guideServe('root_ale', send);
  expect(state.done).toContain('pour');
  expect(gems).toBe(20);
  guideServe('root_ale', send);
  expect(gems).toBe(20);
});

it('only the quiet brew wait leaves room for a New card', () => {
  expect(guideBlocksNews(true, true, false)).toBe(false);
  expect(guideBlocksNews(true, false, false)).toBe(true);
  expect(guideBlocksNews(true, true, true)).toBe(true);
  expect(guideBlocksNews(false, false, false)).toBe(false);
});

it('Replay guide after a skip sets Settings back to on; without a skip it only replays', async () => {
  vi.stubGlobal('window', new EventTarget());
  let skipped = true;
  const setOldHand = vi.fn(async (v: boolean) => ((skipped = v), true));
  const api = { getPlayer: async () => ({ oldHand: skipped, staged: !skipped }) as Player, setOldHand };
  let label!: () => string;
  addOldHandSetting({ api, menu: { addSetting: (name: () => string) => void (label = name) }, ui: {}, toast: vi.fn() } as unknown as Parameters<typeof addOldHandSetting>[0]);
  await Promise.resolve();
  expect(label()).toContain('skipped');
  const replay = vi.fn();
  window.addEventListener('guide-replay', replay);
  await replayGuide(api);
  await Promise.resolve();
  expect(label()).toContain(': on');
  await replayGuide(api);
  expect(setOldHand.mock.calls).toEqual([[false]]);
  expect(replay).toHaveBeenCalledTimes(2);
});
