const assert=require('node:assert/strict');
const fs=require('node:fs');
require('./dist/model.js');
const m=JSON.parse(fs.readFileSync('./dist/model.json')),d=JSON.parse(fs.readFileSync('./dist/data.json'));
assert.equal(d.rows.length,41188);assert.equal(d.columns.length,22);
let max=0,conf={tp:0,tn:0,fp:0,fn:0};
for(let i=m.test_start;i<d.rows.length;i++){
 const row=Object.fromEntries(d.columns.map((k,j)=>[k,d.rows[i][j]]));
 const p=CampaignModel.predict(m.model,row);max=Math.max(max,Math.abs(row.holdout_score-p));
 const positive=p>=m.selected_metrics.threshold,actual=row.y==='yes';
 conf[positive?(actual?'tp':'fp'):(actual?'fn':'tn')]++;
}
assert(max<1e-6,'Export mismatch '+max);
for(const k of Object.keys(conf))assert.equal(conf[k],m.selected_metrics[k]);
console.log('PASS: '+(d.rows.length-m.test_start)+' held-out predictions; maximum absolute JS/Python difference '+max);
console.log(conf);
