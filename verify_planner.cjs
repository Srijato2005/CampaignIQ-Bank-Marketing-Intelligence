'use strict';
const assert=require('node:assert/strict');
const {calculatePlan}=require('./dist/planner.js');
const data=require('./dist/data.json');
const s={channel:'all',prior:'all',cap:56,cost:2,budget:3296,value:20};
const p=calculatePlan(data.rows,data.columns,s);
assert.equal(p.scored,8238);assert.equal(p.selected.length,1648);assert.equal(p.hits,988);
assert(Math.abs(p.lift-1.9444098310526716)<1e-12);
assert.equal(p.expense,s.budget);
assert.equal(calculatePlan(data.rows,data.columns,{...s,budget:0}).selected.length,0);
const limited=calculatePlan(data.rows,data.columns,{...s,channel:'telephone',cap:2,budget:100,cost:3});
assert(limited.expense<=100);
for(const {row} of limited.selected){assert.equal(row[data.columns.indexOf('contact')],'telephone');assert(row[data.columns.indexOf('campaign')]<=2);}
const flipped=data.rows.map(row=>{const copy=row.slice();const i=data.columns.indexOf('y');copy[i]=copy[i]==='yes'?'no':'yes';return copy});
const p2=calculatePlan(flipped,data.columns,s);assert.deepEqual(p.selected.map(x=>x.id),p2.selected.map(x=>x.id));
assert.equal(p2.hits,p.selected.length-p.hits);
console.log('PASS: campaign-plan ranking, budget, eligibility, known top-20% replay and target-independent selection.');
