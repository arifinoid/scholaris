# ADR 0005 — The delivery loop

Status: accepted
Date: 2026-12-16

## Context

The project ships in phases (ROADMAP) with a written QA gate and test strategy, but the *process between commits* was implicit: an agent would plan, write code, and report. Reviews, verification, and memory were applied unevenly — sometimes by the orchestrator, sometimes not at all. Phase 4 surfaced the cost: the Expo push backend shipped with a delivery path that no scheduled job ever generated, and the duplicate-pending rule was enforced in a handler rather than the database. Both were caught late.

The work is also multi-agent: a lead delegates waves to backend/frontend agents in a shared working tree, so a step skipped by one agent is not automatically caught by another.

## Decision

Every unit of work — a wave, a feature, a fix — goes through the same seven
steps, in order. A step is not done until its evidence exists.

| Step | What it means here | Evidence |
|---|---|---|
| **Plan** | Read the contract/ROADMAP item and the sibling code before writing. Write the contract to a file when more than one agent is involved. | Contract file; list of files to touch. |
| **Test** | Write the failing test first: a feature test through the HTTP stack, a Jest component test, a table-driven parser test. State the expected numbers/status codes. | Test that fails for the right reason. |
| **Implement** | Smallest change that makes the test pass. English only. | Commit. |
| **Review** | A second pair of eyes on the diff — self-review plus a delegated review for security/a11y/domain risks the author cannot see. | Findings triaged; no untriaged high-severity item. |
| **Verify** | Re-run the gates from a clean tree, and reproduce the behaviour live where it matters (real server + DB, real bundle). Do not trust the agent report. | Pasted command output. |
| **Remember** | Store the decision, the resolved error, and the user preference **before** replying. Update ROADMAP/TECH_SPEC/ADR when scope or architecture changes. | ICM entry; doc diff. |
| **Improve** | Convert the finding into the next loop iteration: a follow-up commit, not a note that dies. | Follow-up committed or explicitly deferred in the PR body. |

### Rules that make it stick

- **Verification is the orchestrator's job, not the author's.** An agent report is a claim, not evidence. The lead re-runs `gofmt`/`build`/`vet`/`test`/`lint`/`build:web` and a live smoke.
- **A deferred item is declared, never silent.** Every PR body carries a "Follow-ups" section; `docs/qa/qa-gate.md` §Exceptions forbids silent deferral.
- **Delegated agents do not write git.** They edit inside their own app directory; the lead stages, commits, pushes, and opens the PR. The user merges.
- **Review is scoped to a perspective.** Security, accessibility, API design, and domain correctness each get an explicit pass; a code-quality pass alone is not a review.
- **Memory is written before the reply**, not after — decisions, resolved errors, and preferences (ICM topics `decisions-scholaris`, `errors-resolved`, `preferences`).

## Reasons

- The steps map onto artefacts the repository already has: `docs/qa/qa-gate.md`, `docs/qa/test-strategy.md`, the PR template checklist, and `docs/adr/`.
- Evidence-per-step makes a skipped step visible instead of arguable.
- Making verification the lead's job fixes the specific Phase 4 failure: a delegated wave can be "complete" and still not deliver the feature.
- Naming the review perspectives stops "we reviewed it" from meaning "we read it once".

## Consequences

- Slower per wave, fewer per PR. That is intended: PR #9 and #10 were split the same way.
- Requires the lead to keep the tree clean enough to verify in, which is why agents never write git.
- The loop is a convention, not tooling; it fails if the lead skips verification under time pressure.

## Alternatives considered

- **Checklist in the PR template only:** already existed; it is filled in at the end, from memory, and did not catch the push-generation gap.
- **CI-enforced gates only:** necessary but blind to "the feature is unreachable" and to accessibility/security semantics.
- **Per-agent self-review:** the author is the worst detector of their own missing generation path.
