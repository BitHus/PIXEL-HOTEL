---
name: cheap-models-first
description: "Owner 30 Nov: use many cheap (Sonnet) workers if useful, Opus only when needed"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 97f21ddd-9352-44ca-9fc5-186a25e84d42
  modified: 2026-11-30T15:45:05.849Z
---

Owner, 30 Nov 2026: "if need put lots of cheap models at work, like the sonnet and only if needed the opus".

**Why:** usage limits (account 2 hit its 5-hour limit with several Opus workers running).
**How to apply:** default workers to sonnet; opus only for risky shared/ rules or hard design. Still only one browser-heavy worker ([[worker-rules]]).
