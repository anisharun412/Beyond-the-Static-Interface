# Following a change in DyUI
## Researcher field guide · dyui-interruption-1

**For the facilitator and analyst.** Give participants only the finalized consent form, instructions and task page. Keep this guide, the allocation order, results and tests out of view.

The pilot asks whether people can predict a route after a follow-up interrupts it. Everyone sees three ways to show the change. Compare motion with an immediate change when both keep the layout stable. Use this pilot to find problems with the procedure and see how much responses vary. The study uses fictional routes. It cannot establish whether the whole DyUI application improves learning.

### 1. Prepare a rehearsal

From the repository root with the project dependencies installed, run `npm run pilot` with Node 24. Open the following files locally in separate windows. If you already have the built files, you can use them offline without a project checkout, server, provider or DyUI account.

| File | Use |
| --- | --- |
| `target/interruption-pilot.html` | Participant task. Open a fresh window for each person. |
| `target/pilot-results.html` | Researcher only. Choose **Explore synthetic example** to rehearse analysis. |
| [Consent form](consent-form.docx) and [instructions](participant-instructions.docx) | Editable Word files. Give the participant their own copy of the finalized information. |
| [Allocation sheet](allocation-template.csv) | Copy to restricted storage before filling it in. Use the sequence column. |

Rehearse with staff and invented responses in a separate practice location. Time the full visit including consent. Check both panels, arrow text, choices, zoom, keyboard navigation, reduced motion, pausing, withdrawing, saving and clearing on the intended device. Verify that a saved file can be found by receipt, imported once, then removed and excluded from a fresh report. Confirm the download location is private and does not sync unexpectedly. Remove practice copies. The example inside the results page needs no files.

### 2. Before approaching anyone

- Resolve local ethics review and permission requirements with the responsible institution. Complete every bracketed field in the consent form, including team, study and independent contacts, review status, eligibility, payment or costs and early stopping, access, transfer, retention, deletion and the withdrawal deadline. Confirm the proposed adult age range (18+) and 10–15 minute estimate. Date and freeze the final version. Use the agreed consent method. The Begin button records no signature or consent history.
- Define who may invite whom, how to avoid pressure from supervisors or instructors, and what accommodations can be provided. Use the same invitation and instructions. Do not tie payment, grades or access to performance. Offer the choice of reduced motion without asking for medical information.
- Record the study version, Git revision, device/browser settings, recruitment plan, number of invitations or assignments and stopping rule **before** reviewing outcomes. For a small feasibility run, one shuffled block of six assignments is a practical starting point. Another block rotates the first task. Six is a scheduling unit, with no claim of statistical power. Never extend the run just because a difference looks promising.
- Keep named consent records and contact details separate from responses. Set up restricted storage outside the repository for the private allocation sheet, original exports, summaries and any exclusion counts. Limit access as described on the form. Include browser downloads, backups and any transfer copies in the handling plan. Do not send files to a model or use them for training.
- For background, the [U.S. OHRP consent FAQ](https://www.hhs.gov/ohrp/regulations-and-policy/guidance/faq/informed-consent/index.html) describes informed consent in its U.S. context. Check your institution’s own process and wording.

### 3. Run one visit

**Invite and confirm understanding.** Give time to read both documents and ask questions. Explain the approved terms. Say the following in a neutral tone.

> We’re studying how a display communicates a change. Your participation is optional. You can pause, stop or decide against sharing the file. In your own words, what will you do, and what can you do if you want to stop? What would you like me to explain?

Clarify the procedure without teaching a solution. If the person declines or remains unsure, stop. Obtain consent before starting. Keep only approved aggregate flow counts for people who decline.

**Assign the next unused row in order.** Read out the sequence, not the position. For example, the first row of this template assigns sequence 3. Mark it issued. Slots 0–35 cross six presentation orders with six starting tasks. Each person sees all six tasks and two trials per condition. Use one slot per start. Do not replace a stopped visit with a repeat of its slot or change assignments based on motion preference. Document departures from the plan. A new cycle beyond 36 needs a separate, reshuffled block log.

> Please select sequence [number]. Choose Reduce motion if you prefer. A is the reference. Follow B. Read the rules and resume when ready. Work without notes or help. Choose the answer you think fits best. I can explain a control at any time. You can stop instead of answering. Select I agree · Begin when ready.

**During the task.** Check the selected number before Begin. Keep the window visible. Let the person control the pace, including at the interruption. Each trial has a prediction, a station selection and an ease rating. Six memory questions follow. Do not point, time them aloud, explain the route, give correctness feedback or show scores. If asked for an answer, say “Please use your own judgment. You may stop if you prefer.” Stop for distress or a request to end. Avoid audio, screen recording and identifying notes.

**Close the visit.** Ask whether the person wants to share the completed file. Respect either choice. Then say the following.

> Thank you. We are comparing how people follow a change when a display moves, changes immediately or rearranges stations. We’ll look at the results as a group. Please keep your copy of the information sheet. If you shared a file, keep the receipt code private and use the contact and deadline on the form if you want to ask about removal.

### 4. Collect one file or end without data

1. **No sharing or early stop.** Use **Withdraw and clear** during the task or **Clear session** at the end. Close the window. Refreshing also loses unsaved work. If a download already exists, remove copies following the agreed procedure. Do not reconstruct partial answers, require a restart or score a missing session as zero.
2. **Sharing.** Have the participant choose **Export responses**. Confirm the download succeeded and allow them to copy the private receipt. Transfer one original `dyui-pilot-<receipt>.json` using the method on the form. Preserve the name. The code is in the filename only. A second click uses the same code and the browser may add a suffix. Resolve extra copies before analysis.
3. **Reset.** Clear the session, close the window and handle local copies and browser history according to the storage plan. Clearing the page cannot erase downloads. Keep subsequent participants away from prior files.
4. **Reconcile.** On the private sheet change issued to received, ended without file, technical failure or excluded, as permitted. Keep counts of exclusions by reason. Keep names, times, contacts, receipt codes and free text off this sheet. Treat order and sequence as potentially identifying. When local procedures require deleting an assignment record, retain only permitted aggregate counts.
5. **Later withdrawal.** Follow the finalized terms. Use the code to locate all copies, including suffixed downloads. Remove the record from the analysis set, handle backups as agreed, clear any open dashboard, regenerate summaries from the remaining files and retire earlier summaries. If none remain, retire the report. Confirm handling privately. Never guess a match from timing or sequence.

### 5. Analyze the locked batch

1. Resolve consent and withdrawals before opening results. Count assigned, stopped, received, invalid, duplicate copies, removed and included. Count people separately from copies. Check each file’s `slot` against the private sheet. Resolve repeated slots against documented cycles. The software cannot establish identity, detect every repeat visit or distinguish a practice export from a human export.
2. Open `pilot-results.html`, select **Clear results**, then **Choose JSON files**. Select the entire eligible batch together. Each selection replaces the previous one. Check **Local files**, the session count and sequence coverage. Exclude practice files, previous summaries and unrelated JSON. A duplicate or invalid record blocks the entire import. Check the indicated file number against the selection. Retrieve an intact original if possible, otherwise document the exclusion. Leave originals unchanged and reselect the complete batch.
3. Read **Standard motion** first. Record prediction counts and denominators for all three conditions. The primary comparison pairs the two retained conditions within each person. For each session, subtract correct instant predictions from correct motion predictions and divide by two. Average these differences over standard sessions and multiply by 100 for percentage points. Also record how many people scored higher, tied or lower with motion. One person contributes one paired difference.
4. Compare **Standard without extra pauses**. This removes whole standard sessions with any manual playback pause or flagged page hiding. The planned interruption is common to all. Report both counts and estimates even if they disagree. Keep slow or incorrect answers. Inspect **Reduced motion** separately. Motion was suppressed, so the assigned labels cannot estimate the effect of animation there. An empty group has no estimate.
5. Describe station tracking, later recall, ease and response times separately. Prediction and recall have two choices, tracking has six. Ease ranges from 1 to 5. Timing and ease medians pool trials per condition. Inspect recall delay and exposure before interpreting speed or memory. The page shows seconds and JSON stores milliseconds. A dash means no observation. Motion onset comes from a sampled animation frame. Replacement also moves stations, so it combines multiple changes.
6. **Save aggregate JSON** downloads all groups, regardless of the selected view. Archive it privately with the study version and flow counts. Small cells, timings and sequence frequencies may reveal information. Check disclosure risk before sharing any summary. **Clear results** clears the display only.

For a reproducible command-line check from the repository root, substitute explicit paths in a private shell. Command history can retain filenames.

```powershell
npm run --silent pilot:score -- "D:\Study\eligible\file-a.json" "D:\Study\eligible\file-b.json"
```

The terminal prints the same statistics without the dashboard’s source label. Read `standard.meanWithinSessionAccuracyDifference.motionMinusInstant.prediction` as a proportion. Multiply by 100 for percentage points. Use the same path under `standardWithoutExtraPauses` for the sensitivity check. A null value means no estimate.

### 6. Practice interpretation and decide what comes next

**Invented example only.** Choose **Explore synthetic example**. Of seven simulated sessions, six use standard motion and one uses reduced motion. Standard prediction results are 6/12 for replacement, 8/12 for instant and 10/12 for motion. The paired difference is +16.7 percentage points. Just one simulated session improved and five tied. Removing one flagged session leaves five and changes the estimate to +20.0 points. The 36 standard trials come from six sessions. Treating all 36 as independent would overstate the information available.

Use this reporting outline with your own counts. Suppress details that risk identifying someone.

> We assigned ___ visits. ___ ended without a file. Of ___ files received, ___ extra copies, ___ invalid files and ___ withdrawals were removed. Other exclusions were ___ for ___. We analyzed ___ standard and ___ reduced-motion sessions. Sequence coverage was ___ of 36. Standard prediction was ___/___ with motion, ___/___ with instant change and ___/___ with replacement. The mean paired difference was ___ percentage points (___ higher, ___ tied, ___ lower). After excluding flagged sessions, ___ remained and the difference was ___ points. Tracking, recall, timing and ease showed ___. Procedural problems and limitations were ___. Our next decision and rationale are ___.

Pause collection if consent, safe storage, withdrawal, accessibility or assignment errors arise. Resolve them before continuing. If participants frequently stop, response timing varies sharply, or most answers are at ceiling or near guessing, review the task before scaling up. Version changed stimuli or procedures and keep cohorts separate. Report uncertainty from small groups, practice, variable recall delays and the artificial task. Use the pilot to plan the next evaluation and justify any P3 decision separately. A positive pilot difference alone cannot validate a general learning benefit.
