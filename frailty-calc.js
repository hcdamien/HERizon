/*
 * frailty-calc.js
 * Midlife/older women physical function + frailty index (FI) projection.
 * No training data needed: every number comes from a published source.
 *
 * Sources
 *  - Chair stand (FTSST), grip, gait norms: Grgic J et al. Reference values for gait
 *    speed, five-times-sit-to-stand test, balance, and handgrip strength (ELSA wave 6).
 *    GeroScience 2026. doi:10.1007/s11357-026-02163-5  (Tables 2 and 3)
 *  - FI growth ~3%/year (log-linear): Mitnitski A, Rockwood K et al. (community-dwelling
 *    older adults; e.g. BMC Geriatr 2002;2:1 and J Am Geriatr Soc 2005).
 *  - ELSA mean FI by age band (31-item harmonised FI, both sexes):
 *    Drijver-Headley S et al. Age Ageing 2026;55:afag242. doi:10.1093/ageing/afag242
 *
 * Caveats
 *  - Percentiles: higher = better for every test (for FTSST, higher percentile = faster).
 *  - Values outside P5-P95 are clipped and flagged.
 *  - ELSA excluded people who could not do a single sit-to-stand, so "unable" is
 *    reported separately, not as a percentile.
 *  - ELSA FTSST 70-74 row is identical for women and men in the paper (possible
 *    typesetting error). Flagged in results.
 *  - 10-year FI is a projection with an average growth rate, not an individual prediction.
 *  - Balance tests are not included: the published balance tables appear to exclude
 *    people who held the full time.
 */
(function (root) {
  "use strict";

  const NORMS = {"pcts":[5,10,20,30,40,50,60,70,80,90,95],"data":{"female":{"ftsst":{"50-54":{"n":246,"v":[16.3,14.2,12.2,10.9,9.8,9.1,8.5,7.8,7.3,6.5,5.9]},"55-59":{"n":572,"v":[15.6,13.4,11.5,10.6,10.0,9.4,8.7,7.9,7.3,6.4,5.6]},"60-64":{"n":733,"v":[16.5,14.5,12.5,11.4,10.6,10.0,9.3,8.6,7.9,7.0,6.1]},"65-69":{"n":692,"v":[17.4,14.6,13.0,11.8,10.9,10.2,9.5,8.7,8.0,7.0,6.5]},"70-74":{"n":521,"v":[18.8,16.7,13.9,12.9,11.8,11.1,10.3,9.6,8.9,8.0,7.0]},"75-79":{"n":436,"v":[22.6,19.4,16.4,15.0,13.7,12.7,11.6,10.9,10.0,8.9,8.2]},"80-84":{"n":189,"v":[25.8,23.9,18.7,16.6,15.2,14.3,12.9,11.7,10.3,9.3,8.1]},"85+":{"n":99,"v":[26.3,22.3,19.1,17.8,16.0,15.0,14.1,13.2,12.2,10.7,9.8]}},"grip_standing":{"50-54":{"n":244,"v":[15.0,20.0,22.0,24.0,26.0,28.0,29.0,31.0,33.0,36.0,38.0]},"55-59":{"n":577,"v":[15.0,19.0,22.0,24.0,26.0,27.0,28.0,30.0,31.0,34.0,37.0]},"60-64":{"n":719,"v":[16.0,19.0,21.0,23.0,24.0,26.0,27.0,29.0,30.0,33.0,35.0]},"65-69":{"n":695,"v":[15.0,17.0,20.0,22.0,24.0,25.0,26.0,28.0,29.0,32.0,33.0]},"70-74":{"n":468,"v":[15.0,17.0,19.0,20.0,22.0,23.0,24.0,26.0,27.0,30.0,31.0]},"75-79":{"n":422,"v":[13.0,15.0,17.0,19.0,20.0,21.0,22.0,24.0,25.0,28.0,30.0]},"80-84":{"n":175,"v":[10.0,12.0,15.0,17.0,18.0,19.0,20.0,22.0,23.0,26.0,28.0]},"85+":{"n":112,"v":[9.0,11.0,12.0,14.0,15.0,16.0,17.0,19.0,20.0,22.0,24.0]}},"gait_speed":{"60-64":{"n":796,"v":[0.54,0.7,0.81,0.89,0.96,1.03,1.09,1.15,1.22,1.31,1.46]},"65-69":{"n":750,"v":[0.53,0.64,0.78,0.84,0.91,0.98,1.04,1.1,1.17,1.28,1.4]},"70-74":{"n":556,"v":[0.42,0.55,0.69,0.77,0.83,0.89,0.96,1.03,1.1,1.2,1.32]},"75-79":{"n":488,"v":[0.41,0.48,0.6,0.68,0.75,0.8,0.87,0.95,1.04,1.13,1.21]},"80-84":{"n":236,"v":[0.25,0.34,0.47,0.55,0.6,0.67,0.71,0.81,0.94,1.03,1.08]},"85+":{"n":163,"v":[0.23,0.3,0.41,0.46,0.54,0.59,0.66,0.73,0.77,0.83,0.98]}}},"male":{"ftsst":{"50-54":{"n":203,"v":[14.1,12.8,11.5,10.5,9.7,9.1,8.5,7.7,6.9,5.9,5.5]},"55-59":{"n":461,"v":[15.5,13.6,11.5,10.5,9.7,9.2,8.6,8.0,7.4,6.5,5.8]},"60-64":{"n":585,"v":[15.2,13.5,11.7,10.8,10.1,9.5,8.8,8.1,7.4,6.4,5.7]},"65-69":{"n":592,"v":[16.3,14.4,12.6,11.6,10.9,10.2,9.4,8.7,7.9,6.8,6.0]},"70-74":{"n":435,"v":[18.8,16.7,13.9,12.9,11.8,11.1,10.3,9.6,8.9,8.0,7.0]},"75-79":{"n":367,"v":[19.6,17.0,15.2,13.7,12.7,11.8,10.8,10.1,9.5,8.5,7.2]},"80-84":{"n":165,"v":[23.3,19.1,16.6,15.1,14.2,13.4,12.0,11.3,10.4,9.2,8.4]},"85+":{"n":75,"v":[23.4,22.0,19.1,16.6,15.3,13.5,12.7,11.8,10.7,9.7,8.6]}},"grip_standing":{"50-54":{"n":208,"v":[32.0,34.0,39.0,42.0,44.0,45.0,47.0,49.0,51.0,55.0,58.0]},"55-59":{"n":468,"v":[29.0,33.0,37.0,40.0,42.0,44.0,47.0,49.0,52.0,55.0,58.0]},"60-64":{"n":583,"v":[26.0,31.0,35.0,39.0,41.0,43.0,45.0,47.0,50.0,53.0,56.0]},"65-69":{"n":600,"v":[28.0,30.0,34.0,36.0,38.0,40.0,42.0,45.0,47.0,50.0,54.0]},"70-74":{"n":429,"v":[24.0,27.0,32.0,34.0,36.0,38.0,40.0,42.0,44.0,47.0,50.0]},"75-79":{"n":361,"v":[21.0,25.0,28.0,30.0,32.0,34.0,36.0,37.0,40.0,43.0,47.0]},"80-84":{"n":165,"v":[20.0,20.0,24.0,27.0,29.0,31.0,33.0,36.0,38.0,40.0,44.0]},"85+":{"n":87,"v":[19.0,21.0,24.0,25.0,26.0,27.0,29.0,30.0,33.0,36.0,38.0]}},"gait_speed":{"60-64":{"n":621,"v":[0.6,0.71,0.84,0.91,0.99,1.06,1.12,1.2,1.29,1.44,1.56]},"65-69":{"n":644,"v":[0.52,0.67,0.78,0.88,0.96,1.03,1.08,1.15,1.24,1.38,1.48]},"70-74":{"n":462,"v":[0.53,0.62,0.74,0.83,0.9,0.96,1.03,1.12,1.21,1.33,1.46]},"75-79":{"n":406,"v":[0.42,0.53,0.66,0.74,0.8,0.87,0.94,1.0,1.06,1.21,1.3]},"80-84":{"n":193,"v":[0.39,0.5,0.61,0.7,0.77,0.81,0.86,0.95,1.03,1.13,1.3]},"85+":{"n":125,"v":[0.26,0.31,0.45,0.52,0.57,0.63,0.67,0.73,0.78,0.95,1.05]}}}}};
  const PCTS = NORMS.pcts;
  const AGE_GROUPS = ["50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"];
  const GROUP_MID = { "50-54": 52, "55-59": 57, "60-64": 62, "65-69": 67,
                      "70-74": 72, "75-79": 77, "80-84": 82, "85+": 87 };
  const LOWER_IS_BETTER = { ftsst: true, grip_standing: false, gait_speed: false };
  const UNITS = { ftsst: "s", grip_standing: "kg", gait_speed: "m/s" };

  // Drijver-Headley 2026, Table 1, UK (ELSA), both sexes
  const ELSA_MEAN_FI = [
    { from: 50, to: 59, fi: 0.12 }, { from: 60, to: 69, fi: 0.15 },
    { from: 70, to: 79, fi: 0.19 }, { from: 80, to: 200, fi: 0.27 },
  ];

  const FI_GROWTH_PER_YEAR = 0.03;

  function ageGroup(age) {
    if (age < 50) return null;
    if (age >= 85) return "85+";
    const lo = Math.floor(age / 5) * 5;
    return lo + "-" + (lo + 4);
  }

  // Linear interpolation; xs must be increasing.
  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    for (let i = 1; i < xs.length; i++) {
      if (x <= xs[i]) {
        const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
        return ys[i - 1] + t * (ys[i] - ys[i - 1]);
      }
    }
  }

  function row(sex, test, group) {
    const t = NORMS.data[sex] && NORMS.data[sex][test];
    return t ? t[group] || null : null;
  }

  /** Percentile (5-95) of a value among ELSA people of the same sex and age group. */
  function percentile(sex, test, age, value) {
    const group = ageGroup(age);
    const r = group && row(sex, test, group);
    if (!r) return { available: false, reason: "no ELSA norms for this sex/age/test" };
    const vals = r.v;
    let p, clip = null;
    if (LOWER_IS_BETTER[test]) {
      // values fall as percentile rises -> negate to make increasing
      const xs = vals.map(v => -v);
      p = interp(-value, xs, PCTS);
      if (value > vals[0]) clip = "below_P5";
      if (value < vals[vals.length - 1]) clip = "above_P95";
    } else {
      p = interp(value, vals, PCTS);
      if (value < vals[0]) clip = "below_P5";
      if (value > vals[vals.length - 1]) clip = "above_P95";
    }
    const flags = [];
    if (test === "ftsst" && group === "70-74") flags.push("ELSA 70-74 FTSST row identical for women and men in source paper");
    return { available: true, test, sex, ageGroup: group, n: r.n, value,
             unit: UNITS[test], percentile: Math.round(p), clip, flags };
  }

  /**
   * "Physical age": the age at which the ELSA median (same sex) equals this value,
   * interpolated between age-group midpoints. Bounded at the youngest/oldest group.
   */
  function physicalAge(sex, test, value) {
    const groups = AGE_GROUPS.filter(g => row(sex, test, g));
    if (!groups.length) return { available: false };
    const meds = groups.map(g => row(sex, test, g).v[PCTS.indexOf(50)]);
    const ages = groups.map(g => GROUP_MID[g]);
    // medians worsen with age; express as "badness" increasing with age
    const bad = LOWER_IS_BETTER[test] ? meds : meds.map(m => -m);
    const x = LOWER_IS_BETTER[test] ? value : -value;
    let bound = null;
    if (x <= bad[0]) bound = "at_or_below_youngest";
    if (x >= bad[bad.length - 1]) bound = "at_or_above_oldest";
    // enforce monotonic xs for interpolation
    for (let i = 1; i < bad.length; i++) if (bad[i] <= bad[i - 1]) bad[i] = bad[i - 1] + 1e-6;
    const a = interp(x, bad, ages);
    return { available: true, test, physicalAge: Math.round(a), bound,
             youngestAge: ages[0], oldestAge: ages[ages.length - 1] };
  }

  /**
   * Current FI from questionnaire deficits.
   * deficits: array of numbers in [0,1] (0 = no deficit, 1 = deficit, 0.5 = partial),
   * one per FI item; null/undefined = missing (excluded).
   */
  function currentFI(deficits) {
    const valid = deficits.filter(d => d !== null && d !== undefined && !Number.isNaN(d));
    if (!valid.length) return { available: false };
    const fi = valid.reduce((s, d) => s + d, 0) / valid.length;
    const warnings = [];
    if (valid.length < 30) warnings.push("fewer than 30 items: FI is less stable (Searle 2008 recommends >=30)");
    return { available: true, fi: round(fi, 3), itemsUsed: valid.length, warnings };
  }

  /** Average-rate projection: FI(t+years) = FI * exp(0.03 * years), capped at 1. */
  function projectFI(fi, years) {
    years = years === undefined ? 10 : years;
    return round(Math.min(1, fi * Math.exp(FI_GROWTH_PER_YEAR * years)), 3);
  }

  function elsaMeanFI(age) {
    const b = ELSA_MEAN_FI.find(x => age >= x.from && age <= x.to);
    return b ? b.fi : null;
  }

  function round(x, d) { const k = Math.pow(10, d); return Math.round(x * k) / k; }

  /**
   * One-call summary for the demo screen.
   * input: { sex: "female"|"male", age, ftsstSeconds (number or "unable"),
   *          gripKg?, gaitSpeed?, deficits?: number[] , years?: 10 }
   */
  function assess(input) {
    const sex = input.sex || "female";
    const age = input.age;
    const years = input.years || 10;
    const out = { sex, age, tests: {}, fi: null };

    if (input.ftsstSeconds === "unable") {
      out.tests.ftsst = { available: true, unable: true,
        note: "Could not complete 5 stands: below the ELSA reference range (ELSA excluded these people)." };
    } else if (typeof input.ftsstSeconds === "number") {
      out.tests.ftsst = Object.assign(percentile(sex, "ftsst", age, input.ftsstSeconds),
                                      { physicalAge: physicalAge(sex, "ftsst", input.ftsstSeconds) });
    }
    if (typeof input.gripKg === "number") {
      out.tests.grip = Object.assign(percentile(sex, "grip_standing", age, input.gripKg),
                                     { physicalAge: physicalAge(sex, "grip_standing", input.gripKg) });
    }
    if (typeof input.gaitSpeed === "number") {
      out.tests.gait = Object.assign(percentile(sex, "gait_speed", age, input.gaitSpeed),
                                     { physicalAge: physicalAge(sex, "gait_speed", input.gaitSpeed) });
    }

    if (Array.isArray(input.deficits)) {
      const cur = currentFI(input.deficits);
      if (cur.available) {
        out.fi = {
          current: cur.fi,
          itemsUsed: cur.itemsUsed,
          warnings: cur.warnings,
          projected: projectFI(cur.fi, years),
          years,
          elsaMeanNow: elsaMeanFI(age),
          elsaMeanLater: elsaMeanFI(age + years),
          frailNow: cur.fi >= 0.25,
          note: "Projection uses an average 3%/year growth rate; not an individual prediction. " +
                "ELSA means are both sexes and use a 31-item FI, so comparison is approximate.",
        };
      }
    }
    return out;
  }

  const api = { assess, percentile, physicalAge, currentFI, projectFI, elsaMeanFI,
                ageGroup, NORMS, FI_GROWTH_PER_YEAR };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FrailtyCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
