// O3 chat filter numbers (CLAUDE.md 13, docs/PLAN-ONLINE.md 4; shared/src/net/chatFilter.ts).

/** A chat line is at most this many characters after cleaning. */
export const CHAT_TEXT_MAX = 120;
/** This many digits in one run (spaces, dashes, dots, brackets between them) reads as a phone number. */
export const CHAT_PHONE_DIGITS = 9;
/** At most this many short pieces (1 or 2 letters each) are joined to catch spaced-out words ("f u ..."). */
export const CHAT_SPACED_RUN_MAX = 8;

/** Owner 1 Dec: the chat (peek + drawer) is for ONLINE players only. False = no chat bar and no drawer offline; set true (or wire the lobby) when the server chat exists. */
export const CHAT_OFFLINE_ENABLED = false;
