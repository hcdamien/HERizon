"""HERizon prediction models (synthetic data demo).
Outcomes, all predicted from the baseline survey:
  fall_1y            any fall in the 12 months before the year-1 follow-up        (year-1 survivors)
  osteoporosis_10y   new osteoporosis diagnosis by year 10                         (survivors without osteoporosis at baseline)
  new_chronic_10y    2 or more new chronic conditions by year 10                   (year-10 survivors)
Usage: python herizon_prediction_models.py [data_dir] [out_dir]
"""
import sys, numpy as np, pandas as pd, joblib
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.metrics import roc_auc_score, brier_score_loss

DATA = sys.argv[1] if len(sys.argv) > 1 else "."
OUT = sys.argv[2] if len(sys.argv) > 2 else "."
BASE, Y1, Y10 = [f"{DATA}/HERizon_SYNTHETIC_women65plus_N3000_{s}.csv" for s in ("v3", "year1", "year10")]
SEED = 20261205
NEW_CHRONIC_MIN = 2   # outcome = this many or more new chronic conditions by year 10

def features(df):
    """Baseline survey answers -> numeric model inputs. Works for one new respondent too."""
    X = df.drop(columns=["participant_id", "sex", "age_last_menstrual_period_range", "hip_fracture_age_group",
                         "years_since_baseline", "deceased"], errors="ignore").copy()
    X["diabetes_yes"] = (X["diabetes"] == 1).astype(float)
    X["diabetes_borderline"] = (X["diabetes"] == 2).astype(float)
    X = X.drop(columns=["diabetes"])
    for c in ["ever_used_female_hormones", "ever_used_hormonal_birth_control", "ever_pregnant", "gestational_diabetes"]:
        X[c] = X[c].replace(9, np.nan)                     # 9 = don't know
    X["gestational_diabetes"] = (X["gestational_diabetes"] >= 1).astype(float).where(X["gestational_diabetes"].notna())
    X["osteoporosis_medicine"] = X["osteoporosis_medicine"].fillna(0)   # blank = not diagnosed
    X["fall_injury"] = X["fall_injury"].fillna(0)                       # blank = no fall
    X["weight_change_intentional"] = X["weight_change_intentional"].fillna(0)
    return X.astype(float)

def outcomes(base, y1, y10):
    a1, a10 = y1["deceased"] == 0, y10["deceased"] == 0
    newc = y10["chronic_condition_count"] - base["chronic_condition_count"]
    return {
        "fall_1y": (a1, (y1["falls_past_12m"] > 0)),
        "osteoporosis_10y": (a10 & (base["osteoporosis"] == 0), (y10["osteoporosis"] == 1)),
        "new_chronic_10y": (a10, newc >= NEW_CHRONIC_MIN),
    }

def models():
    return {
        "logistic": make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression(C=0.3, max_iter=2000)),
        "boosting": HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=200, l2_regularization=1.0, random_state=SEED),
    }

def main():
    base, y1, y10 = pd.read_csv(BASE), pd.read_csv(Y1), pd.read_csv(Y10)
    assert (base.participant_id == y1.participant_id).all() and (base.participant_id == y10.participant_id).all()
    Xall = features(base); perf, coefs = [], []
    cv = StratifiedKFold(5, shuffle=True, random_state=SEED)
    for name, (mask, y) in outcomes(base, y1, y10).items():
        X, yy = Xall[mask], y[mask].astype(int)
        if name == "osteoporosis_10y": X = X.drop(columns=["osteoporosis", "osteoporosis_medicine"])
        for mname, mdl in models().items():
            p = cross_val_predict(mdl, X, yy, cv=cv, method="predict_proba")[:, 1]
            dec = pd.qcut(p, 5, labels=False, duplicates="drop")
            perf.append(dict(outcome=name, model=mname, n=len(yy), event_rate_pct=round(100 * yy.mean(), 1),
                             cv_auc=round(roc_auc_score(yy, p), 3), cv_brier=round(brier_score_loss(yy, p), 4),
                             brier_no_model=round(yy.mean() * (1 - yy.mean()), 4),
                             observed_pct_lowest_fifth=round(100 * yy[dec == 0].mean(), 1), observed_pct_highest_fifth=round(100 * yy[dec == dec.max()].mean(), 1)))
            mdl.fit(X, yy); joblib.dump({"model": mdl, "columns": list(X.columns)}, f"{OUT}/herizon_model_{name}_{mname}.joblib")
            if mname == "logistic":
                b = mdl[-1].coef_[0]
                for c, v in sorted(zip(X.columns, b), key=lambda t: -abs(t[1]))[:8]:
                    coefs.append(dict(outcome=name, predictor=c, odds_ratio_per_SD=round(float(np.exp(v)), 2)))
    pd.DataFrame(perf).to_csv(f"{OUT}/herizon_model_performance.csv", index=False)
    pd.DataFrame(coefs).to_csv(f"{OUT}/herizon_model_top_predictors.csv", index=False)
    print(pd.DataFrame(perf).to_string(index=False)); print(pd.DataFrame(coefs).to_string(index=False))

def predict_one(answers: dict, out_dir=".", model="logistic"):
    """answers: baseline survey fields for one person (same names as the CSV). Returns risk in percent per outcome."""
    row = features(pd.DataFrame([answers])); res = {}
    for name in ["fall_1y", "osteoporosis_10y", "new_chronic_10y"]:
        m = joblib.load(f"{out_dir}/herizon_model_{name}_{model}.joblib")
        res[name] = round(100 * float(m["model"].predict_proba(row.reindex(columns=m["columns"]))[0, 1]), 1)
    return res

if __name__ == "__main__":
    main()
