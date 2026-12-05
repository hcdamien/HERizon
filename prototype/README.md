# HERizon Women's Health and Frailty Calculator (prototype site)

| Page | File |
|---|---|
| Landing (video + overview + sources) | `index.html` |
| About Us | `about-us.html` |
| Calculator (6 steps: welcome, about, camera set-up, chair test, survey, results) | `calculator.html` |
| About Frailty | `about-frailty.html` |
| About Health Metrics | `about-health-metrics.html` |

- Shared header, navigation and page styles: `site.css`. The HERizon button links to the landing page.
- **Landing video:** add a horizontal 16:9 MP4 as `media/landing.mp4`. Until then a placeholder shows. The video is muted, loops, and drifts up as the page scrolls over it (no motion if the user prefers reduced motion).
- The chair test runs fully in the browser with MediaPipe tasks-vision 1.2.3 (`mp/`). Video never leaves the device. Needs HTTPS (GitHub Pages) or `localhost` for webcam access.
- Models and the calibration report: `calibration/` (`fit_models.py`, `REPORT.md`). Current coefficients are fitted to synthetic data.
