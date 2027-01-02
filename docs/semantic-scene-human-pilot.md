# Human pilot before P3 · handoff

Continue on `codex/human-pilot-p2` from P2 commit `3436d19`. Check Git history and local changes first. Read the [research record](design/LIVING-SCENE-RECORD.md), [P2 handoff](semantic-scene-p2.md), [pilot protocol](interruption-pilot.md) and [facilitator guide](pilot/field-guide.md).

**Status — ready for rehearsal.** No one has been recruited and there are no human findings. The study contacts and local terms are intentionally editable. Step 34 and the P3 decision remain open. Keep the previous engineering and DeepSeek evidence separate from evidence of learning.

## Changes

- `0de7b95` adds one private receipt per completed session, an offline researcher dashboard and a synthetic example. The CLI and browser share [validation and scoring](../tools/evaluation/src/pilot-report.mjs). The existing `dyui-interruption-1` tasks, schedule and export schema are unchanged. The receipt lives only in the filename. It is neither a consent record nor proof of identity.
- `b0cca84` adds editable [consent](pilot/consent-form.docx) and [participant instructions](pilot/participant-instructions.docx) with corresponding Markdown, the [36-slot sheet](pilot/allocation-template.csv), field guide and [packaging script](../tools/package-pilot.ps1). Keep Word and Markdown synchronized when revising the templates. Store finalized local forms separately.
- This handoff supersedes the earlier pilot launch instructions. The desktop application, provider, installed profile and database have not been changed in this phase. Existing README, implementation plan, visual research report and IEEE drafts are unrelated local work.

## Reproduce the rehearsal

Use Node 24 with workspace dependencies installed. Run from the repository root. The optional packaging command uses PowerShell 7.

```powershell
npm run pilot
./tools/package-pilot.ps1
```

Extract `target/human-pilot-kit.zip` and open `START-HERE.html`. The ZIP and both generated pages are local build outputs. Only give participants the finalized participant materials. To practice analysis directly, open `target/pilot-results.html` and choose **Explore synthetic example**. Expected invented results are six standard sessions, five without extra pauses and one reduced-motion session. The +16.7 percentage point paired prediction difference comes from one higher score and five ties. No participant benefit can be inferred.

## Checks performed

- `npm run typecheck` passed. All 24 tests passed with `node --experimental-strip-types --test tests/interruption.test.mjs tests/repository.test.mjs`.
- `npm run test:pilot` passed in headless Edge. It exercised a scripted withdrawal, a full six-trial session and delayed recall, repeated receipt download, reset, the dashboard example and reduced-motion view, rejection of duplicate and incomplete files, local import, aggregate export and clearing. No HTTP requests were observed from the pilot pages.
- A separate three-session synthetic CLI run matched the shared scorer. All three participant document pages were visually checked using Microsoft Word output. The archive was checked for integrity, five working local file references, matching binaries and 36 distinct unused assignments.
- These are targeted checks. There was no full desktop regression run, independent accessibility assessment, live provider trial, ethics determination or human data collection in this phase.

## Next session

1. Complete all bracketed fields, local review, recruitment and handling decisions. Rehearse consent, accessibility, timing, private transfer and receipt-based removal on the intended device. Freeze the form version, assignment plan, stopping rule and build before recruiting. The proposed 18+ population and 10–15 minute estimate need confirmation.
2. Keep named consent, allocation records, original filenames, exports and summaries outside Git in approved storage. Never upload them to a provider or use them for training. The ignore rules are only a safeguard. Reconcile withdrawals, duplicate copies and assignment coverage before scoring. The scorer cannot detect an individual returning or an imported practice session.
3. Report only appropriately reviewed group results. Compare within-person prediction for retained motion versus retained instant. Give denominators and direction counts, repeat without flagged sessions, and keep reduced motion separate. Include tracking, delayed recall, ease, timing and feasibility. Replacement combines panel recreation and rearrangement. This pilot concerns controlled fictional routes.
4. Record an approved, non-identifying decision summary and remaining limitations here. Revisit task quality and the need for a larger study before P3. Keep the recorded-workflow baseline and provenance work in the [P2 backlog](semantic-scene-p2.md#next-work). No automatic training or milestone closure follows from a pilot score.
