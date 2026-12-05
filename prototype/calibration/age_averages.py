"""Average outcomes by age group in the synthetic files, for the 'Women your age' card.
Usage: python3 age_averages.py <data_dir> <NHATS_synthetic_women65_frailty10y.csv>  -> prints the AGE_AVG JSON for calculator.html"""
import sys, json, pandas as pd
D = sys.argv[1]; f = lambda s: pd.read_csv(f"{D}/HERizon_SYNTHETIC_women65plus_N3000_{s}.csv")
b, y1, y10, n = f("v3"), f("year1"), f("year10"), pd.read_csv(sys.argv[2])
bins, lab = [64, 69, 74, 79, 84, 200], ["65–69", "70–74", "75–79", "80–84", "85+"]
g, gn = pd.cut(b.age_years, bins, labels=lab), pd.cut(n.age, bins, labels=lab)
a1, a10 = y1.deceased == 0, y10.deceased == 0; m = a10 & (b.osteoporosis == 0)
fall = (y1.falls_past_12m > 0)[a1].groupby(g[a1], observed=False).agg(["mean", "size"])
ost = (y10.osteoporosis == 1)[m].groupby(g[m], observed=False).agg(["mean", "size"])
nc = ((y10.chronic_condition_count - b.chronic_condition_count) >= 2)[a10].groupby(g[a10], observed=False).agg(["mean", "size"])
fr = n.frailty_binary_10y.groupby(gn, observed=False).agg(["mean", "size"]); died = (y10.deceased == 1).groupby(g, observed=False).mean()
out = {L: dict(fall=round(100 * fall.loc[L, "mean"], 1), fall_n=int(fall.loc[L, "size"]), osteo=round(100 * ost.loc[L, "mean"], 1), osteo_n=int(ost.loc[L, "size"]),
               chron=round(100 * nc.loc[L, "mean"], 1), chron_n=int(nc.loc[L, "size"]), frail=round(100 * fr.loc[L, "mean"], 1), frail_n=int(fr.loc[L, "size"]),
               died10=round(100 * died.loc[L], 1)) for L in lab}
print(json.dumps(out, ensure_ascii=False))
