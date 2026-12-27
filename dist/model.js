// Mirrors the fitted scikit-learn ColumnTransformer and estimator.
globalThis.CampaignModel = {
 predict(model,raw){
  const input={...raw,prior_contacted:Number(raw.pdays)!==999?1:0,days_since_previous:Number(raw.pdays)===999?-1:Number(raw.pdays)};
  const x=model.numeric.map((key,i)=>(Number(input[key])-model.means[i])/model.scales[i]);
  model.categorical.forEach((key,i)=>model.categories[i].forEach(cat=>x.push(input[key]===cat?1:0)));
  let logit=model.intercept;
  if(model.type==='logistic') model.coef.forEach((c,i)=>logit+=c*x[i]);
  else for(const t of model.trees){
    let k=0;while(t.left[k]!==-1) k=Math.fround(x[t.feature[k]])<=t.threshold[k]?t.left[k]:t.right[k];
    logit+=model.learning_rate*t.value[k];
  }
  return 1/(1+Math.exp(-logit));
 }
};
