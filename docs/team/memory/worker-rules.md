---
name: worker-rules
description: "Workers: sonnet or opus; no hard cap on code/art workers (owner 29 Nov), but only ONE tester/browser-heavy worker with one tab; lean usage"
metadata:
  type: feedback
---

Default workers are sonnet; opus only when needed (design-heavy, risky or shared/game work). Owner 30 Nov confirmed: "only one tester but coders and artists and other workers are not limited". Owner 29 Nov: "only keep the testers limited, more workers is no problem": no fixed cap on coder/artist workers; keep ONE tester (browser-heavy) at a time, one tab, closed afterwards. Other workers check visuals with short headless scripts, not long browser sessions. Separate file ownership; one coder at a time on shared/ rules; main.ts hooks kept tiny and re-read before editing.

**Why:** the owner's PC lags with many browsers/tabs; usage should still be spent on real work ("work efficient, dont waste claude coins").
**How to apply:** start parallel workers on independent folders; never two testers. See [[usage-90-rule]].

Owner 1 Dec 2026: "you decide where you need more workers and where not, you are the manager, just keep the model rules". So add or skip workers without asking. Model rules stay: Haiku for simple tasks, Sonnet by default, Opus only when needed; still one tester/browser-heavy worker and one coder at a time on shared/ and game/.
3 Dec (cloud): the cloud container has 4 cores; 15+ workers each running the full `npm run check` pushed load to ~80 and made timing tests (balance gates, gen2 world) time out. Rule: workers run only typecheck + their own test files; the manager runs the full check once per merge; keep about 8-10 workers at a time in the cloud.
