"""CampaignIQ: reproducible chronological validation and browser model export.
Run from repo root: python analysis.py
"""
import json, io, zipfile, urllib.request, pathlib, hashlib, sqlite3
import numpy as np, pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import (roc_auc_score, average_precision_score, precision_recall_curve,
    roc_curve, accuracy_score, precision_score, recall_score, f1_score, confusion_matrix,
    brier_score_loss)
from sklearn.inspection import permutation_importance

ROOT=pathlib.Path(__file__).resolve().parent
DATA=ROOT/'data'/'bank-additional-full.csv'
OUT=ROOT/'dist'
OUT.mkdir(exist_ok=True)
URL='https://archive.ics.uci.edu/static/public/222/bank+marketing.zip'
if not DATA.exists():
    DATA.parent.mkdir(exist_ok=True)
    with urllib.request.urlopen(URL) as response:
        z=zipfile.ZipFile(io.BytesIO(response.read()))
    zz=zipfile.ZipFile(io.BytesIO(z.read('bank-additional.zip')))
    DATA.write_bytes(zz.read('bank-additional/bank-additional-full.csv'))
raw=pd.read_csv(DATA,sep=';')
assert raw.shape==(41188,21)
assert set(raw.y)=={'yes','no'}
assert not raw.isna().any().any()
y=(raw.y=='yes').astype(int)
df=raw.copy()
# Keep exact rows; without customer identifiers repeated observations may be legitimate.
# A sentinel of 999 means no prior contact, NOT 999 elapsed days.
df['prior_contacted']=(df.pdays!=999).astype(int)
df['days_since_previous']=df.pdays.where(df.pdays!=999, -1)
# Current call duration only exists after the decision. Do not model it.
# Demographics and household financial attributes are not used in targeting.
num=['campaign','previous','prior_contacted','days_since_previous','emp.var.rate',
     'cons.price.idx','cons.conf.idx','euribor3m','nr.employed']
cat=['contact','month','day_of_week','poutcome']
features=num+cat
X=df[features]
n=len(X); a=int(n*.60); b=int(n*.80)
train,valid,test=np.arange(a),np.arange(a,b),np.arange(b,n)
def make_model(name):
    prep=ColumnTransformer([('num',StandardScaler(),num),
        ('cat',OneHotEncoder(handle_unknown='ignore',sparse_output=False),cat)])
    estimator=LogisticRegression(max_iter=2000,random_state=42) if name=='Logistic regression' else GradientBoostingClassifier(n_estimators=120,max_depth=3,learning_rate=.07,subsample=.85,random_state=42)
    return Pipeline([('prep',prep),('model',estimator)])
def evaluate(y,p,t):
    pred=p>=t
    tn,fp,fn,tp=confusion_matrix(y,pred,labels=[0,1]).ravel()
    return dict(auc=float(roc_auc_score(y,p)),ap=float(average_precision_score(y,p)),
                accuracy=float(accuracy_score(y,pred)),precision=float(precision_score(y,pred,zero_division=0)),
                recall=float(recall_score(y,pred)),f1=float(f1_score(y,pred,zero_division=0)),
                brier=float(brier_score_loss(y,p)),threshold=float(t),tn=int(tn),fp=int(fp),fn=int(fn),tp=int(tp))
def thin(x,z,count=220):
    ids=np.unique(np.linspace(0,len(x)-1,min(count,len(x))).astype(int))
    return [[round(float(x[i]),6),round(float(z[i]),6)] for i in ids]
results=[]; trained={}; probs={}
for name in ['Logistic regression','Gradient boosted trees']:
    model=make_model(name).fit(X.iloc[train],y.iloc[train])
    vp=model.predict_proba(X.iloc[valid])[:,1]
    precision,recall,thresholds=precision_recall_curve(y.iloc[valid],vp)
    f1=2*precision[:-1]*recall[:-1]/np.maximum(precision[:-1]+recall[:-1],1e-12)
    threshold=float(thresholds[np.argmax(f1)])
    val=evaluate(y.iloc[valid],vp,threshold)
    # Refit on the first 80%, test only on the final 20%.
    model=make_model(name).fit(X.iloc[:b],y.iloc[:b])
    p=model.predict_proba(X.iloc[test])[:,1]
    result=evaluate(y.iloc[test],p,threshold)
    fpr,tpr,_=roc_curve(y.iloc[test],p)
    pr,re,_=precision_recall_curve(y.iloc[test],p)
    result.update(name=name,val_ap=val['ap'],val_auc=val['auc'],val_f1=val['f1'],
                  roc=thin(fpr,tpr),pr=thin(re,pr))
    results.append(result); trained[name]=model; probs[name]=p
selected=max(results,key=lambda r:r['val_ap'])
name=selected['name']; model=trained[name]; p=probs[name]
yt=y.iloc[test].to_numpy()
assert len(p)==len(test)
order=np.argsort(-p,kind='stable')
lift=[]
for pct in range(5,101,5):
    k=int(np.ceil(len(test)*pct/100))
    hits=int(yt[order[:k]].sum())
    lift.append(dict(pct=pct,contacts=k,hits=hits,precision=hits/k,
        capture=hits/int(yt.sum()),lift=(hits/k)/yt.mean()))
importance=permutation_importance(model,X.iloc[test],y.iloc[test],n_repeats=4,random_state=42,
                                  scoring='average_precision',n_jobs=2)
importance_rows=sorted([dict(feature=f,importance=float(v),std=float(s))
    for f,v,s in zip(features,importance.importances_mean,importance.importances_std)],key=lambda z:-z['importance'])
prep=model.named_steps['prep']; estimator=model.named_steps['model']
s=prep.named_transformers_['num']; enc=prep.named_transformers_['cat']
export=dict(type='logistic' if name=='Logistic regression' else 'gbt',numeric=num,categorical=cat,
    means=s.mean_.tolist(),scales=s.scale_.tolist(),categories=[x.tolist() for x in enc.categories_])
if export['type']=='logistic':
    export.update(coef=estimator.coef_[0].tolist(),intercept=float(estimator.intercept_[0]))
else:
    export.update(intercept=float(np.log(estimator.init_.class_prior_[1]/estimator.init_.class_prior_[0])),
        learning_rate=estimator.learning_rate,trees=[dict(left=t.tree_.children_left.tolist(),
        right=t.tree_.children_right.tolist(),feature=t.tree_.feature.tolist(),threshold=t.tree_.threshold.tolist(),
        value=t.tree_.value.ravel().tolist()) for t in estimator.estimators_.ravel()])
# Actual SQL queries with cross-checks; run on the raw records.
conn=sqlite3.connect(':memory:');raw.to_sql('campaigns',conn,index=False)
queries={
'Channel performance':"SELECT contact, COUNT(*) AS records, SUM(y='yes') AS subscriptions, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY contact ORDER BY conversion_pct DESC;",
'Previous outcome':"SELECT poutcome, COUNT(*) AS records, SUM(y='yes') AS subscriptions, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY poutcome ORDER BY conversion_pct DESC;",
'Contact frequency':"SELECT CASE WHEN campaign=1 THEN '1' WHEN campaign<=3 THEN '2–3' WHEN campaign<=5 THEN '4–5' ELSE '6+' END AS frequency, COUNT(*) AS records, ROUND(100.0*AVG(y='yes'),2) AS conversion_pct FROM campaigns GROUP BY frequency ORDER BY MIN(campaign);",
'Class balance':"SELECT y AS outcome, COUNT(*) AS records FROM campaigns GROUP BY y ORDER BY records DESC;"
}
sql=[dict(title=k,query=q,results=pd.read_sql_query(q,conn).to_dict(orient='records')) for k,q in queries.items()]
assert sum(x['records'] for x in sql[0]['results'])==n
quality=dict(rows=n,columns=len(raw.columns),positives=int(y.sum()),duplicates=int(raw.duplicated().sum()),
    nulls=int(raw.isna().sum().sum()),unknown={c:int((raw[c]=='unknown').sum()) for c in raw.select_dtypes('object').columns if (raw[c]=='unknown').any()},
    sentinel=int((raw.pdays==999).sum()),sha256=hashlib.sha256(DATA.read_bytes()).hexdigest())
splits=[dict(name=label,rows=len(ids),positives=int(y.iloc[ids].sum()),rate=float(y.iloc[ids].mean()))
        for label,ids in [('Train (first 60%)',train),('Validation (next 20%)',valid),('Test (last 20%)',test)]]
score=np.full(n,np.nan);score[test]=p
# Preserve raw source values in browser, not fabricated examples.
rows=raw.values.tolist()
for i,r in enumerate(rows):
    r.append(float(score[i]) if i>=b else None)
meta=dict(quality=quality,models=results,selected=name,selected_metrics=selected,holdout_baseline=float(yt.mean()),
    splits=splits,lift=lift,importance=importance_rows,sql=sql,model=export,features=features,
    test_start=b,example_raw=raw.iloc[b].to_dict(),source_url='https://archive.ics.uci.edu/dataset/222/bank+marketing')
(OUT/'data.json').write_text(json.dumps(dict(columns=raw.columns.tolist()+['holdout_score'],rows=rows),separators=(',',':'),allow_nan=False))
(OUT/'model.json').write_text(json.dumps(meta,separators=(',',':'),allow_nan=False))
# Save exact scores and predictions for independent verification.
predictions=raw.iloc[test].copy()
predictions['source_row']=test+1
predictions['score']=p
predictions['predicted_yes']=(p>=selected['threshold']).astype(int)
(OUT/'downloads').mkdir(exist_ok=True)
predictions.to_csv(OUT/'downloads'/'holdout_predictions.csv',index=False)
(OUT/'downloads'/'queries.sql').write_text('\n\n'.join('-- '+k+'\n'+q for k,q in queries.items()))
print(json.dumps(dict(quality=quality,splits=splits,models=[{k:v for k,v in m.items() if k not in ['roc','pr']} for m in results],selected=name,lift20=lift[3],importance=importance_rows[:5]),indent=2))
