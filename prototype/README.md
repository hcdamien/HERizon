# HERizon Women's Health and Frailty Calculator (prototype site)

| Page | File |
|---|---|
| Landing (video + overview + sources) | `index.html` |
| About Us | `about-us.html` |
| Calculator (6 steps: welcome, about, camera set-up, chair test, survey, results) | `calculator.html` |
| About Frailty | `about-frailty.html` |
| About Health Metrics | `about-health-metrics.html` |

- Shared header, navigation and page styles: `site.css`. The HERizon button links to the landing page.
- **Landing video and logo:** `media/opening.mp4` (H.264 copy of the team's opening video, sound removed so it can autoplay) plays once per browser session, then fades to `media/herizon-logo.jpg`, which stays. With reduced motion, a blocked autoplay or a failed load, the logo shows straight away. `media/herizon-wordmark.png` is the header home button.
- The chair test runs fully in the browser with MediaPipe tasks-vision 1.2.3 (`mp/`). Video never leaves the device. Needs HTTPS (GitHub Pages) or `localhost` for webcam access.
- Models and the calibration report: `calibration/` (`fit_models.py`, `REPORT.md`). Current coefficients are fitted to synthetic data.
