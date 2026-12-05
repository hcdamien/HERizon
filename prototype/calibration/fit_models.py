"""Fit the HERizon prototype models (logistic regression, no extra packages beyond pandas/numpy).
Outputs coefficients used in prototype/index.html (FRAIL, FALL, OST)."""
import pandas as pd, numpy as np, json, sys
def logit_fit(X,y,ridge=1e-6):
    X=np.column_stack([np.ones(len(X)),X]); b=np.zeros(X.shape[1])
    for _ in range(50):
        p=1/(1+np.exp(-X@b)); W=p*(1-p); H=X.T@(X*W[:,None])+ridge*np.eye(len(b)); g=X.T@(y-p)
        step=np.linalg.solve(H,g); b+=step
        if np.abs(step).max()<1e-9: break
    se=np.sqrt(np.diag(np.linalg.inv(H))); return b,se
def auc(y,p):
    r=pd.Series(p).rank().values; n1=y.sum(); n0=len(y)-n1; return (r[y==1].sum()-n1*(n1+1)/2)/(n1*n0)
def report(name,df,cols,y,seed=1):
    X=df[cols].astype(float).values; y=y.astype(float).values
    rng=np.random.default_rng(seed); idx=rng.permutation(len(y)); k=len(y)*7//10; tr,te=idx[:k],idx[k:]
    b,se=logit_fit(X[tr],y[tr]); pte=1/(1+np.exp(-(np.column_stack([np.ones(len(te)),X[te]])@b)))
    bf,sef=logit_fit(X,y); pall=1/(1+np.exp(-(np.column_stack([np.ones(len(y)),X])@bf)))
    print(f"\n== {name}: n={len(y)}, outcome rate {y.mean():.3f}, held-out AUC {auc(y[te],pte):.3f}, full AUC {auc(y,pall):.3f}")
    for c,bb,s in zip(['intercept']+cols,bf,sef): print(f"  {c:28s} b={bb:+.3f}  OR={np.exp(bb):6.2f}  ({np.exp(bb-1.96*s):.2f}-{np.exp(bb+1.96*s):.2f})")
    dec=pd.qcut(pall,10,labels=False,duplicates='drop'); cal=pd.DataFrame({'d':dec,'p':pall,'y':y}).groupby('d').mean()
    print("  calibration by decile (pred vs obs):",[(round(a,2),round(o,2)) for a,o in zip(cal.p,cal.y)])
    return dict(zip(['intercept']+cols,bf.round(4)))
# usage: python3 fit_models.py HERizon_SYNTHETIC_women65plus_N3000.csv NHATS_synthetic_women65_frailty10y.csv
h=pd.read_csv(sys.argv[1]); n=pd.read_csv(sys.argv[2])
# ---- HER features
d=pd.DataFrame()
# NHANES public files top-code age at 80, so NHANES-based models use age capped at 80
d['age10']=(h.age_years.clip(upper=80)-75)/10
d['bmi_under']=(h.bmi_kg_m2<18.5).astype(int); d['bmi_obese']=(h.bmi_kg_m2>=30).astype(int)
d['bmi_c']=(h.bmi_kg_m2-28)/5
adl=h[['adl_walk_between_rooms','adl_get_in_out_of_bed','adl_eating','adl_dressing']]
d['adl_any']=(adl.max(axis=1)>=1).astype(int); d['adl_n']=(adl>=1).sum(axis=1)
w=h.walking_quarter_mile; d['walk_some']=(w==1).astype(int); d['walk_much']=w.isin([2,3,4]).astype(int)
d['equip']=h.needs_special_equipment_to_walk; d['phq2_3']=(h.phq2_total>=3).astype(int); d['phq2']=h.phq2_total
d['memory']=h.memory_confusion_limitation; d['hosp']=h.hospitalization_past_12m
d['ncond_ex_osteo']=h.chronic_condition_count-h.osteoporosis
d['osteo']=h.osteoporosis; d['hipfx50']=h.hip_fracture_after_50
d['wloss']=((h.weight_1y_ago_lb-h.weight_lb>=10)&(h.weight_change_intentional==0)).astype(int)
for c in ['arthritis','stroke','diabetes','copd_emphysema_chronic_bronchitis','thyroid_problem','weak_or_failing_kidneys','asthma','cancer','congestive_heart_failure']: d[c]=(h[c]==1).astype(int)
d['hrt']=(h.ever_used_female_hormones==1).astype(int)
d['early_meno']=(h.age_last_menstrual_period<45).fillna(h.age_last_menstrual_period_range.isin(['<30','30–34','35–39','40–44'])).astype(int)
fall=(h.falls_past_12m>0).astype(int)
F_full=['age10','bmi_under','bmi_obese','adl_n','walk_some','walk_much','equip','phq2','memory','hosp','ncond_ex_osteo','osteo','hipfx50','wloss','arthritis','stroke','diabetes']
res={}
res['falls_full']=report('FALLS full (HER)',d,F_full,fall)
O_full=['age10','bmi_c','bmi_under','hipfx50','hrt','early_meno','arthritis','copd_emphysema_chronic_bronchitis','thyroid_problem','diabetes','weak_or_failing_kidneys','asthma','cancer','stroke','adl_any','walk_much','memory']
res['osteo_full']=report('OSTEOPOROSIS full (HER)',d,O_full,h.osteoporosis)
# ---- NHATS
e=pd.DataFrame(); e['age10']=(n.age.clip(upper=90)-75)/10; bmi=703*n.weight_lb/n.height_in**2  # NHATS: age capped at 90, its oldest age group
e['bmi_under']=(bmi<18.5).astype(int); e['bmi_obese']=(bmi>=30).astype(int); e['bmi_c']=(bmi-28)/5
e['phq2']=n.phq2_total
for k in range(0,4): e[f'chair{k}']=(n.sppb_chair_score==k).astype(int)
e['chair_score']=n.sppb_chair_score
for k in [2,3,4,5]: e[f'srh{k}']=(n.self_rated_health==k).astype(int)
e['srh']=n.self_rated_health
e['smk1']=(n.smoking_status==1).astype(int); e['smk2']=(n.smoking_status==2).astype(int)
Fr=['age10','bmi_under','bmi_obese','phq2','chair0','chair1','chair2','chair3','srh2','srh3','srh4','srh5','smk1','smk2']
res['frail_full']=report('FRAILTY 10y full (NHATS)',e,Fr,n.frailty_binary_10y)
res['frail_nosmk']=report('FRAILTY 10y without smoking',e,Fr[:-2],n.frailty_binary_10y)
res['frail_lin']=report('FRAILTY 10y linear chair/srh, no smoking',e,['age10','bmi_under','bmi_obese','phq2','chair_score','srh'],n.frailty_binary_10y)
json.dump(res,open('coefficients.json','w'),indent=1)
print("\n\n######## FINAL MODELS")
res['osteo_final']=report('OSTEOPOROSIS final (HER)',d,['age10','bmi_c','hipfx50','copd_emphysema_chronic_bronchitis','hrt','adl_any','walk_much'],h.osteoporosis)
res['falls_final']=report('FALLS final (HER)',d,F_full,fall)
json.dump(res,open('coefficients.json','w'),indent=1)
# BMI/fracture sanity: underweight osteo rate
print('osteo rate by BMI band', h.groupby(pd.cut(h.bmi_kg_m2,[0,18.5,25,30,60])).osteoporosis.mean().round(3).to_dict())
print('osteo rate by hrt', h.groupby('ever_used_female_hormones').osteoporosis.mean().round(3).to_dict(),'early meno',d.groupby('early_meno').apply(lambda g:h.loc[g.index,'osteoporosis'].mean()).round(3).to_dict())
print('osteo by copd', h.groupby('copd_emphysema_chronic_bronchitis').osteoporosis.mean().round(3).to_dict())
