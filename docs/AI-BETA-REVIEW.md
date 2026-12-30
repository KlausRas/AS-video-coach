# SWIM ANALYTICS 1.0 Beta: isolated AI review board

## Start a review

In GitHub Actions, manually start **SWIM AI Beta Review** on the branch to evaluate. The workflow reuses the existing `npm run qa` suite, the pinned Playwright 1.66.1 browser image, and the project's existing `AS_DATA_DIR` isolation.

The workflow has a 15-minute job limit, bounded install/browser/QA steps, verifies that its data directory is inside the runner's temporary directory and outside `/var/data`, then removes that directory. The QA runner binds the separate app server to loopback; no production database, API, storage, or deployment is configured. Node and browser test fixtures use synthetic profiles and feedback. Browser tests use the synthetic clips already documented as FFmpeg-generated in `TESTRAPPORT.md`; no identifiable minors or real user data are part of the dataset.

## Artifacts and evidence

The run uploads `SWIM_ANALYTICS_BETA_EXPERT_REVIEW_REPORT.md`, ten separate perspective reports under `review-board/personas/`, Playwright JSON, test/server logs, PNG screenshots under `screenshots/`, and failure traces. The perspective reports link to their screenshots. Screenshots are captured from actual browser states for the trainer workflow, saved feedback, and portal/dashboard at 320, 375, 768, and 1440 pixels in Chromium and WebKit.

Each report is generated from actual test results. Passed, failed, skipped, missing, and not-run tests are distinguished; the workflow fails when QA, browser preparation, report generation, or coverage completeness fails. A test is not treated as passed merely because its UI control exists.

The ten perspectives are simulated review lenses, not independent AI agents or human participants. Their reports summarize mapped automated evidence and label improvement suggestions as hypotheses. No conflicts between independent experts are invented.

## Coverage limits

Existing browser tests execute the primary trainer workflow, a swimmer workflow, upload/playback, still images, comparison, saving, feedback status/read, and responsive layout. The added browser test registers a pending trainer and checks that the approved trainer workflow remains unavailable. Existing Node/API tests cover additional role, ownership, and persistence behavior but are not browser simulations.

Accuracy against ground truth, physical iPhone/Safari, real users, real minor data, administrator/hold-leader role (not present in the current role form), concurrent sessions, some save failure/idempotency cases, and several reset/edit edge cases are not claimed as completed unless a future run contains explicit test evidence.

The existing `SWIM QA`, `SWIM QA – Manuel test`, and their configuration are unchanged. This workflow does not deploy or access Render.
