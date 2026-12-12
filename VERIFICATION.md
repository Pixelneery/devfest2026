# Sekos polish verification

Checked on 12 December 2026 using the production standalone build and Playwright Chromium. Mutation and fault tests used local memory storage. The final regression run passed all 29 cases, left its 10 test reports resolved, preserved seeded reports, and recorded no uncaught browser errors.

## Checks performed

- `npm run build`: passed, including TypeScript.
- `npm run lint` and `git diff --check`: passed.
- `node scripts/verify-api.mjs http://localhost:3001`: passed private filtering, creation, role and room validation, owner updates, refresh persistence, and idempotent joins.
- Workflow regression: seven scenarios at 360, 390, 768, and 1440 pixels, plus a delayed owner-save response after resizing and switching to resident B. All 29 passed.
- Craft checks: those four widths with normal and 200% text, labelled fields at least 16px, keyboard navigation, dialog interruption, and reduced motion passed.
- State checks: empty and held-loading views, native and inline validation, both report scopes, close buttons, completed filter, resident tabs, and notice dismissal passed.
- Contrast: all 15 checked text/background pairs passed 4.5:1. The current-stage accent on its tinted background measured 4.57:1; the refresh warning measured 7.34:1.

Local evidence is saved under `/tmp/opencode/sekos-polish-final-regression`, `/tmp/opencode/sekos-polish-craft`, `/tmp/opencode/sekos-polish-verified`, and `/tmp/opencode/sekos-states-check.json` on the verification machine.

## Live deployment

Cloud Run revision `sekos-00003-8p6` is Ready and serves 100% of traffic at https://sekos-816667783039.asia-southeast2.run.app. Post-deployment checks passed desktop/mobile rendering without console errors or horizontal overflow, Firestore reads and private filtering for all three profiles, the mobile detail sheet and repair stages, Escape focus return, report form, and owner draft retention after resizing. These live checks did not change reports.

Fresh desktop, mobile, and detail screenshots are saved in `Pictures/Sekos-Polished` on the verification machine. Live check results are in `/tmp/opencode/sekos-polish-live-api.json`, `/tmp/opencode/sekos-polish-live-ui.json`, and the screenshot directory's `sekos-browser-report.json`.

## Recorded interactions

- Profile selector: loads A, B, and owner queues. Late owner responses do not replace resident B's reports or notices.
- Resident tabs and completed checkbox: change the list and selected state; completed reports cannot be joined.
- Report rows: select desktop details or open the compact native sheet. Escape, backdrop click, and the return button close the sheet and restore focus. If completion removes the opener, focus returns to a remaining row or the profile selector.
- Report form: both entry buttons open it; scope changes the location fields; empty submission focuses the required field; short titles show associated inline feedback. Escape and the close button work.
- Create submission: errors retain the draft; retry creates the report. A failed follow-up GET leaves the returned record visible with a separate refresh warning and retry button.
- Join: pending labels and errors stay attached to the target report. Successful retry updates the affected count once and disables duplicate joins; failed refresh retains the result.
- Owner form: validation retains status and note; error retry saves successfully. Progress reflects reported, in-progress, and resolved states. Drafts and pending save state survive compact/desktop resizing and report selection.
- Notifications: the close button dismisses success feedback. Initial-load retry restores the queue; background-refresh retry clears its warning without repeating the mutation.
- Keyboard and motion: the skip link has a visible focus indicator; keyboard opens the form; native dialogs retain keyboard access and return focus. Immediate close/reopen remains modal. Reduced motion removes transitions.

## Antislop delivery gate

### Hard gate

- R-02 PASS: scanned authored source and documentation for em dashes; none found.
- R-03 PASS: checked four viewport widths and 200% text without horizontal overflow; buttons and labelled checkbox/radio targets use at least 44px sizing.
- R-17 PASS: displayed counts derive from the returned reports; failed loading displays unavailable status instead of zero.
- R-18 PASS: no testimonials or invented customer identities are displayed.
- R-23 PASS: the existing direction uses a text wordmark and labelled demo profiles; no new logo, portrait, or illustration was generated.
- R-24 PASS: resident navigation changes real report views; the skip link targets the existing main landmark.
- R-25 PASS: computed the 15 text/background pairs; all meet AA. Controls use a darker border and a visible 3px focus ring.
- R-26 PASS: the recorded interaction list covers each shipped control, including retries and close buttons.
- R-27 PASS: exercised empty, loading, initial error, mutation error, and background-refresh error states.
- R-28 PASS: no FAQ is present.
- R-32 PASS: keyboard checks and native dialog focus restoration passed, including the removed-opener case.
- R-33 PASS: changes were made directly in source using patches; no source-rewriting helper was added.
- R-34 PASS: the declared fixed light surface is consistent across the shipped states; no theme toggle is present.
- R-35 PASS: built and ran the standalone app; completed the recorded interactions and 29 regressions with no uncaught page errors.
- R-36 PASS: the interface makes no compliance, performance, customer, or security claims.
- R-37 PASS: `DESIGN.md` defines the repair queue, palette, system typography, and energy/rhythm/motion values of 2/2/2.
- R-38 PASS: profiles and fictional records are visibly labelled as demo content; counts reflect that content.
- R-39 PASS: native controls, visible labels, pointer affordances, page landmarks, document language/title, focus styles, and reduced-motion rules were inspected and exercised.
- R-40 PASS: no UI image, video, iframe, external font, or third-party blocking script was introduced; no unmeasured performance score is reported.

### Purpose gate

- R-01 PASS: pine anchors repair records and terracotta identifies the reporting action, as documented in `DESIGN.md`.
- R-04 PASS: no decorative icon library or unrelated glyph was added; progress numbers/checkmarks communicate the actual stage.
- R-06 PASS: system typography avoids a font download and supports readable Indonesian labels; heading tracking varies with size.
- R-07 PASS: no decorative grid, graph-paper, or dot background is present.
- R-08 PASS: action buttons use direct labels without decorative arrows.
- R-09 PASS: compact labels show actual repair statuses or demo context.
- R-10 PASS: no backdrop-filter layer was introduced.
- R-12 PASS: shadows separate modal surfaces; list records stay flat and selection uses an inset boundary.
- R-13 PASS: no glow treatment was introduced.
- R-14 PASS: records are grouped by facility location; no marketing feature-card grid was added.
- R-19 PASS: short enter/exit transitions explain the modal surface; press feedback is immediate and reduced motion disables transitions.
- R-22 PASS: no decorative illustration is present.

### Liveliness

- Dials PASS: energy 2, rhythm 2, motion 2 are explicit in `DESIGN.md`.
- Consistency PASS: the grouped queue, compact sheet, desktop detail, and short transitions follow those values.
- Focal point PASS: residents have a clear report action; owners have the unresolved queue and selected repair.
- Whitespace PASS: location groups and detail sections are separated; related status and location fields stay together.
- Accent PASS: terracotta marks reporting, focus, and the current repair stage.
- Motif PASS: repeated location labels connect the queue and selected repair.
- Design read PASS: the existing direction describes a calm repair queue for Indonesian kos residents and owners.

### Craftsmanship and quality locks

- C-1 PASS: major visual and interaction decisions have written reasons in `DESIGN.md`.
- C-2 PASS: each shipped interaction has a recorded result above.
- C-3 PASS: the page contains the repair queue, details, and report form needed for the task.
- C-4 PASS: tested empty/error/loading states, four widths, enlarged text, keyboard, resize, and delayed responses.
- C-5 PASS: demo labels identify fictional records; displayed counts come from those records.
- R-05 PASS: composition follows locations and repair tasks, with a real three-status indicator.
- R-11 PASS: controls, record groups, status labels, and modal surfaces use distinct consistent radii.
- R-15 PASS: action labels name reporting, joining, saving, retrying, or returning.
- R-16 PASS: product copy describes concrete repair actions without marketing buzzwords.
- R-20 PASS: location-led records, pine typography, terracotta reporting, and Indonesian repair language retain the existing identity.
- R-21 PASS: the documented fixed light operational surface is preserved.
- R-29 PASS: pine, terracotta, and amber status tones form the active palette alongside neutral surfaces.
- R-30 PASS: Apple principles inform typography, feedback, and focus while the established Sekos composition and palette remain.
- R-31 PASS: color, typography, spacing, record grouping, status, and modal decisions have written reasons.

## Limits

Real iPhone/Safari behavior, the physical on-screen keyboard, screen-reader speech, and field performance were not measured. Profile selection remains demo navigation and is not production authentication.
