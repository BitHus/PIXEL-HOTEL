---
name: cloud-phone-sessions
description: Owner works from the phone at work via claude.ai/code cloud sessions; they use cloud/ branches, the PC merges and deploys
metadata:
  type: project
---
Owner (30 Nov 2026) wants to work from the phone at work with both accounts, PC off (option 2: cloud sessions in claude.ai/code).
Cloud sessions read docs/team/CLOUD-START.md: work on the branch the harness gives (ccr-*) or cloud/<date>-<topic>, never push to main, never deploy (no SSH key in the cloud). They may use subagents (Sonnet, Haiku for easy tasks). Owner 30 Nov night: keep improving overnight on the cloud branch; the PC publishes everything in ONE big update the next morning.

**Why:** PC is off while the owner is at work; deploy key must never leave the PC.
**How to apply:** at every PC startup git fetch and merge every cloud/* and ccr-* branch, check, push, deploy; copy docs/team/memory changes into both memory folders. At batch end refresh docs/team/ copies (MANAGER-START, WORKERS-RESUME, memory). See [[push-and-deploy]].
