import sys, json, subprocess, pandas as pd, numpy as np
sys.path.insert(0, sys.argv[1]); import importlib; m = importlib.import_module("models")
base = pd.read_csv(sys.argv[2]); rows = base.sample(300, random_state=1)
py = [m.predict_one(r.to_dict(), out_dir=sys.argv[3]) for _, r in rows.iterrows()]
recs = [{k: (None if pd.isna(v) else v) for k, v in r.items()} for _, r in rows.iterrows()]
open("/tmp/nhp/rows.json", "w").write(json.dumps(recs, default=lambda o: o.item() if hasattr(o, "item") else str(o)))
js = json.loads(subprocess.check_output(["node", "-e", f"import('{sys.argv[4]}').then(m=>{{const r=require('/tmp/nhp/rows.json');console.log(JSON.stringify(r.map(x=>m.predictNhanes(x))))}})"]))
d = max(abs(p[k] - 100 * j[k]) for p, j in zip(py, js) for k in p)
print("max abs difference (percentage points) over", len(py), "people:", round(d, 6))
