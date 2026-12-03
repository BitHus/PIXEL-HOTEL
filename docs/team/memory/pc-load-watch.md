---
name: pc-load-watch
description: Owner 3 Dec: manager watches PC load and the number of running workers; ~10 at once was too much
metadata:
  type: feedback
---

Owner 3 Dec 2026: about 10 workers at once overloaded the PC (the full check had 5 tests time out at 30 s) and drove usage to 85%. The owner asked the manager to keep an eye on it.

**Why:** machine load causes flaky timeouts and slow screenshots; usage window limits.
**How to apply:** keep at most about 5 workers running at once, and at most ONE browser/screenshot-heavy worker besides the tester; before starting more, check ListAgents and CPU/RAM (PowerShell); run the full check only when few workers run; when over 85% usage stop starting new work. Related: [[standing-orders-team]], [[usage-90-rule]], [[worker-rules]].
