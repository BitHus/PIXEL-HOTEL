// ONLINE build config (owner 7 Dec late: "skip the test, make the real deal"): online presence is part of EVERY build that has cloud
// save (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL; tools/deploy.sh sets both for pocketbarrel.com). VITE_ONLINE=0 is the client kill switch
// (a build with cloud save but no live socket). The old VITE_ONLINE_TEST flag is no longer needed. The server has its own switches
// (PB_WS, PB_PRESENCE). A build without cloud save (GitHub Pages, e2e, dev) has no online code path at all.
import { LIVE_WS_PATH } from '@pixel-hotel/shared';
import { cloudConfig } from '../../api/cloudSave.ts';

export interface OnlineConfig {
  /** The HTTP base (same as cloud save). */
  baseUrl: string;
  /** ws(s)://<server>/ws */
  wsUrl: string;
}

export interface OnlineEnv {
  VITE_ONLINE?: string;
  VITE_CLOUD_SAVE?: string;
  VITE_SERVER_URL?: string;
}

export function onlineConfig(env: OnlineEnv): OnlineConfig | null {
  if (env.VITE_ONLINE === '0') return null;
  const cloud = cloudConfig(env);
  if (!cloud) return null;
  const ws = cloud.baseUrl.replace(/^http(s?):\/\//, (_m, s: string) => `ws${s}://`);
  if (!/^wss?:\/\//.test(ws)) return null;
  return { baseUrl: cloud.baseUrl, wsUrl: ws + LIVE_WS_PATH };
}
