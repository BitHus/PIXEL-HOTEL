// The 2D team page keeps cloud save OFF (O2, docs/PLAN-ONLINE-3D.md): the 3D page owns the account, so two pages never push
// different saves into one account. One place to switch it back on if the 2D page ever needs it.
import { cloudConfig, type CloudConfig } from '../api/cloudSave.ts';

export const CLOUD_2D_ENABLED = false;

export function cloudConfig2d(env: { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }): CloudConfig | null {
  return CLOUD_2D_ENABLED ? cloudConfig(env) : null;
}
