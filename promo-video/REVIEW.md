# Review — CalcVol 3D Launch Film

## Creative Calls & Rejected Storylines
- **Built**: Hybrid **C Opening → A Studio Editorial Development** (`36.0s`, `1920×1080`, `30 fps`, no voiceover, 100% real captured CalcVol 3D UI & live WebGL renders + official `logo.svg` + 130 BPM music bed + timed UI SFX).
- **Not built**:
  - *Pure Option A* (opened straight into 3D result without the static paper-vs-3D contrast).
  - *Option B* (single continuous Obsidian Precision Lab tour without studio light contrast).
  - *Pure Option C* (beat-cut montage across all 5 modules with less breathing room on each proof).

## Measured vs. Visually Checked
- **Measured (`node $HF check --json`)**: `0` lint errors, `0` lint warnings, `0` runtime/layout/audio errors, `25/25` contrast checks passing, `288/288` craft samples clean.
- **Visually checked (`snapshot --review`)**: Inspected `review-beats.jpg`, `review-phone.jpg` (360px phone legibility), and seam contact strips (`review-seam-01`, `02`, `06`).
  - Fixed two P1 seam holds (`t=9.0s` solid studio wipe hold and `t=31.5s` empty frame before endcard emblem) so every cut lands directly in motion.
- **Not heard**: All audio (`bgm.wav` 130 BPM, `sfx-key.mp3`, `sfx-whoosh.mp3`, `sfx-tap.mp3`, `sfx-riser.mp3`) was measured via `beats --json` and `audio --json` (peak timing and LUFS/dBTP) rather than listened to by ear.

## Weakest Shot & Future Iteration
- `s06-library-practice` packs two upright phones side by side (`Biblioteca` + `Práctica`) to cover both workflows in 5 seconds; with an extra 4 seconds in a future cut, giving `Práctica` its own dedicated beat showing a wrong limit caught by the diagnostic checker would make the educational payoff even clearer.

## Warnings Kept on Purpose
- None (`0` errors, `0` warnings after fixing the cursor baseline `immediateRender` and `s06-video-prac` `data-playback-rate="0.95"`).
