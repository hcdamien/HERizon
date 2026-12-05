# Webcam chair-stand prototype

Six-screen clickable prototype: welcome, about the test, camera setup,
five-times-sit-to-stand with MediaPipe Pose Landmarker (Google AI Edge),
survey, and result mapped to Clinical Frailty Scale words.

- Runs fully in the browser. Video never leaves the device.
- Needs HTTPS (GitHub Pages) or `localhost` for webcam access.
- `mp/` holds MediaPipe tasks-vision 1.2.3 (bundle + WASM) and the
  pose_landmarker_lite model, stored as base64 text in `pose_model.b64.txt`.
- Placeholders: `SURVEY` array (sample questions), `renderResults()` (sample
  logistic formula), `CFS` array (guessed band thresholds). These should be
  replaced by `frailty-calc.js` and the 30-question FI survey in the main app.
