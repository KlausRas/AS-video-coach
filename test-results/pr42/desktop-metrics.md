# PR 42 - Desktop layout verification

## Screenshots

- [1280 x 800](pr42-desktop-1280.png)
- [1440 x 900](pr42-desktop-1440.png)
- [1440 x 900 - detaljerede målinger åbne](pr42-desktop-1440-details.png)
- [1920 x 1080](pr42-desktop-1920.png)

The test video is a clearly identified synthetic QA video. Browser measurements used CSS pixels.

## Measured desktop dimensions

| Viewport | Player width | Video stage | Side panel | Topbar | Controls | Horizontal overflow |
|---|---:|---:|---:|---:|---:|---|
| 1280 x 800 | 1280 px | 910 x 580 px | 308 px | 52 px | 52 px | No |
| 1440 x 900 | 1440 px | 1030 x 680 px | 348 px | 52 px | 52 px | No |
| 1920 x 1080 | 1920 px | 1498 x 860 px | 360 px | 52 px | 52 px | No |

## D01-D20

| ID | Criterion | Result |
|---|---|---|
| D01 | 100% content width, no more than 24 px outer horizontal margin | Passed |
| D02 | 16:9 stage at least 900 px at 1440 x 900 | Passed - 1030 px |
| D03 | Side panel 260-360 px | Passed - 308/348/360 px |
| D04 | Remaining width after side panel and 14 px gap | Passed |
| D05 | Video is contain-fitted without cropping or distortion | Passed |
| D06 | Dark specified desktop palette, no large white panels | Passed |
| D07 | 48-56 px topbar | Passed - 52 px |
| D08 | Event timeline directly below video | Passed |
| D09 | Precision timeline directly below event timeline | Passed |
| D10 | One compact control row below timelines | Passed |
| D11 | Circular blue play control | Passed - 48 px |
| D12 | Still-image capture visible in control row | Passed |
| D13 | Swim data / still images tabs at top of side panel | Passed |
| D14 | Tag, start, breakout, turn and finish registrations remain wired | Passed |
| D15 | One desktop miniature source; still frames remain in the side tab | Passed |
| D16 | No unintended horizontal scrolling | Passed |
| D17 | Closing returns to the shared player at the same position | Passed |
| D18 | Existing analysis and registration data remain preserved | Passed |
| D19 | 1180/390/844 responsive screenshots show no desktop regressions | Passed |
| D20 | Actual screenshots exist for all three desktop viewports | Passed |

## Automated tests

- Node suite: 68 passed.
- Chromium browser suite: 10 passed.
- WebKit browser suite: 10 passed.
- Desktop measurements: 1280 x 800, 1440 x 900 and 1920 x 1080 passed.

## Changed files

- `index.html`: desktop immersive player layout and controls.
- `tests/browser/smoke.spec.mjs`: desktop viewport measurements and screenshots.
- `tests/browser/regression.spec.mjs`: desktop markup assertions.
- `test-results/pr42/*.png`: actual browser screenshots.
- `test-results/pr42/desktop-metrics.md`: this report.

## Preserved functionality

Existing shared video element, playback position, speed, sound, rotation, still capture, swim-data registration, event/precision timelines, still thumbnails and frame selection remain connected to the existing analysis implementation.

## Remaining deviations

No desktop D01-D20 deviations were measured. Mobile and iPad layouts remain separate from the desktop rule and did not participate in desktop approval changes.
