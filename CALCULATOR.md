# Frailty calculator (HERizon)

`frailty-calc.js` turns a chair stand time (plus optional grip, gait speed and a
frailty-index questionnaire) into percentiles, a "physical age", and a 10-year
frailty index (FI) projection. No training data: every number comes from a
published source (listed at the top of the file).

## Use

```html
<script src="frailty-calc.js"></script>
<script>
  const result = FrailtyCalc.assess({
    sex: "female", age: 62,
    ftsstSeconds: 11.0,          // total time for 5 stands, or "unable"
    gripKg: 26,                  // optional
    gaitSpeed: 1.03,             // optional, m/s, age 60+ only
    deficits: [1,0,0, /* ... one 0/1 per FI item, 30+ items */],
  });
</script>
```

From the MediaPipe code, pass the measured time as `ftsstSeconds`.
Timing must match ELSA: arms folded, stop when fully standing after the 5th stand.

`demo.html` is a manual-input page for checking numbers or as a backup demo.
Open it through GitHub Pages or a local server (`python3 -m http.server`).

## Notes

- Ages 50+ only (ELSA norms). Gait speed norms start at 60.
- The FI questionnaire items still need to be filled in from the harmonised
  30-item FI paper (J Gerontol A, "A Harmonized Frailty Index Using Global Aging Data").
- The 10-year FI is an average-rate projection (3%/year), not an individual prediction.
