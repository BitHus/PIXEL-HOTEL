// ONLINE TEST build flag (S0, docs/PLAN-ONLINE-TEST-2ACC.md 2): VITE_ONLINE_TEST=1 on top of the cloud flags (VITE_CLOUD_SAVE=1 +
// VITE_SERVER_URL). Without all three no online-test code runs: no tile, no socket. Default OFF; the live build never sets it.
import { LIVE_WS_PATH } from '@pixel-hotel/shared';
import { cloudConfig } from '../../api/cloudSave.ts';

export interface OnlineTestConfig {
  /** The HTTP base (same as cloud save). */
  baseUrl: string;
  /** ws(s)://<server>/ws */
  wsUrl: string;
}

export function onlineTestConfig(env: { VITE_ONLINE_TEST?: string; VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }): OnlineTestConfig | null {
  if (env.VITE_ONLINE_TEST !== '1') return null;
  const cloud = cloudConfig(env);
  if (!cloud) return null;
  const ws = cloud.baseUrl.replace(/^http(s?):\/\//, (_m, s: string) => `ws${s}://`);
  if (!/^wss?:\/\//.test(ws)) return null;
  return { baseUrl: cloud.baseUrl, wsUrl: ws + LIVE_WS_PATH };
}
