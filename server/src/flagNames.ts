// The server feature flags of the online test (S0, docs/PLAN-ONLINE-TEST-2ACC.md 2). Every one is OFF unless the env or the
// server_flags table turns it on. PB_WS = the socket at all; PB_PRESENCE = shared spaces (S1); PB_CHAT (S3); PB_POUCH (S4); PB_TRADE (S5);
// PB_WATCH = read-only watching of the square / Grand Hotel without an account (owner L20); PB_GIFTS = player gifts (owner L20).
export const SERVER_FLAGS = ['PB_WS', 'PB_PRESENCE', 'PB_CHAT', 'PB_POUCH', 'PB_TRADE', 'PB_WATCH', 'PB_GIFTS'] as const;
export type ServerFlag = (typeof SERVER_FLAGS)[number];

export const isServerFlag = (v: unknown): v is ServerFlag => typeof v === 'string' && (SERVER_FLAGS as readonly string[]).includes(v);
