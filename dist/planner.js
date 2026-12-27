'use strict';
// Pure retrospective selection: never uses the target to order or select records.
function calculatePlan(rows, columns, settings) {
 const col=Object.fromEntries(columns.map((k,i)=>[k,i]));
 const scored=rows.map((row,i)=>({row,id:i+1,score:row[col.holdout_score]})).filter(x=>Number.isFinite(x.score));
 const eligible=scored.filter(({row})=>(settings.channel==='all'||row[col.contact]===settings.channel)&&(settings.prior==='all'||row[col.poutcome]===settings.prior)&&row[col.campaign]<=settings.cap);
 const ranked=eligible.slice().sort((a,b)=>b.score-a.score||a.id-b.id);
 const cost=Number(settings.cost),spend=Number(settings.budget),value=Number(settings.value);
 const count=cost>0?Math.min(ranked.length,Math.floor((spend+1e-9)/cost)):0;
 const selected=ranked.slice(0,count);
 // Outcomes are consulted only after selection, for evaluation.
 const hits=selected.reduce((a,x)=>a+(x.row[col.y]==='yes'),0);
 const eligibleHits=eligible.reduce((a,x)=>a+(x.row[col.y]==='yes'),0);
 const baseline=eligible.length?eligibleHits/eligible.length:0;
 const expectedRandom=count*baseline,expense=count*cost;
 return {scored:scored.length,eligible,ranked,selected,hits,eligibleHits,baseline,expectedRandom,expense,
  precision:count?hits/count:NaN,lift:count&&baseline?hits/count/baseline:NaN,
  capture:eligibleHits?hits/eligibleHits:NaN,scenarioMargin:hits*value-expense,
  randomMargin:expectedRandom*value-expense,cpa:hits?expense/hits:NaN};
}
if(typeof module!=='undefined')module.exports={calculatePlan};

const plannerDefaults={name:'Term deposit outreach',budget:3296,cost:2,value:20,channel:'all',prior:'all',cap:56};
let plannerSettings={...plannerDefaults},plannerPageNum=0,plannerResult=null,plannerSaved=false;
try{const saved=JSON.parse(localStorage.getItem('campaigniq-plan-v2')||'null');if(saved&&typeof saved==='object'){plannerSettings={...plannerDefaults,
 name:typeof saved.name==='string'?saved.name.slice(0,80):plannerDefaults.name,
 budget:Number.isFinite(saved.budget)&&saved.budget>=0&&saved.budget<=1000000?saved.budget:plannerDefaults.budget,
 cost:Number.isFinite(saved.cost)&&saved.cost>=.01&&saved.cost<=10000?saved.cost:plannerDefaults.cost,
 value:Number.isFinite(saved.value)&&saved.value>=0&&saved.value<=1000000?saved.value:plannerDefaults.value,
 channel:['all','cellular','telephone'].includes(saved.channel)?saved.channel:'all',
 prior:['all','success','failure','nonexistent'].includes(saved.prior)?saved.prior:'all',
 cap:Number.isInteger(saved.cap)&&saved.cap>=1&&saved.cap<=56?saved.cap:56};plannerSaved=true}}catch{}
const euro=n=>Number.isFinite(n)?new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(n):'—';
function plannerPage(){
 const v=plannerSettings;
 const opt=(value,label,current)=>'<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(label)+'</option>';
 $('view').innerHTML=
 '<div class="planner-banner"><div><div class="planner-mode">CAMPAIGN REPLAY</div><h2>Turn predictive scores into an outreach plan.</h2><p>Allocate call capacity to historical records from the final test window. No customer contact or live banking access is provided.</p></div><div class="planner-banner-stat"><strong>'+fmt(meta.splits[2].rows)+'</strong><span>Scored holdout records</span></div></div>'+
 '<div class="planner-layout"><article class="card planner-setup"><div class="card-header"><div><h2>Plan configuration</h2><p>Set eligibility and hypothetical economics.</p></div></div><div class="field plan-field"><label for="planName">Campaign name</label><input id="planName" type="text" maxlength="80" value="'+esc(v.name)+'"></div><div class="plan-fields"><div class="field"><label for="planBudget">Contact budget (€)</label><input id="planBudget" type="number" min="0" max="1000000" step="1" value="'+v.budget+'"></div><div class="field"><label for="planCost">Cost per contact (€)</label><input id="planCost" type="number" min=".01" max="10000" step=".01" value="'+v.cost+'"></div></div><div class="field plan-field"><label for="planValue">Contribution per subscription (€)</label><input id="planValue" type="number" min="0" max="1000000" step="1" value="'+v.value+'"><small>Assumed contribution before contact cost, not recorded revenue.</small></div><hr><div class="field plan-field"><label for="planChannel">Historical channel</label><select id="planChannel">'+opt('all','All channels',v.channel)+opt('cellular','Cellular',v.channel)+opt('telephone','Telephone',v.channel)+'</select></div><div class="field plan-field"><label for="planPrior">Previous outcome</label><select id="planPrior">'+opt('all','Any previous outcome',v.prior)+opt('success','Success',v.prior)+opt('failure','Failure',v.prior)+opt('nonexistent','No previous campaign outcome',v.prior)+'</select></div><div class="field plan-field"><label for="planCap">Maximum campaign contact count <span id="capLabel">'+v.cap+'</span></label><input id="planCap" type="range" min="1" max="56" step="1" value="'+v.cap+'"><small>Historical count includes the contact being evaluated.</small></div><div class="plan-buttons"><button class="primary" id="savePlan">Save draft</button><button class="secondary" id="resetPlan">Reset</button></div><div id="planStatus" class="plan-status" role="status">'+(plannerSaved?'Saved draft restored on this device.':'Draft is not saved yet.')+'</div></article>'+
 '<div class="planner-results"><div id="plannerKpis"></div><div id="plannerImpact"></div><div id="plannerDistribution"></div></div></div>'+
 '<article class="card"><div class="card-header planner-list-header"><div><h2>Ranked outreach worklist</h2><p>Anonymous source row IDs; ranked by model score before outcomes are inspected.</p></div><button id="exportPlan" class="primary">Export worklist CSV</button></div><div id="planTable"></div><div class="pagination"><span id="planPageInfo"></span><div><button class="secondary" id="planPrev">Previous</button> <button class="secondary" id="planNext">Next</button></div></div></article>'+
 '<div class="card governance-panel"><h2>Before launching a real campaign</h2><div><span>✓</span><p><strong>Consent and eligibility</strong><br>Verify marketing permission, opt-outs and deduplicate using a real customer ID.</p></div><div><span>✓</span><p><strong>Recent validation</strong><br>Recalibrate on current campaigns and set a realistic contact capacity.</p></div><div><span>✓</span><p><strong>Controlled experiment</strong><br>Compare model-ranked and random assignments before claiming incremental conversions or profit.</p></div></div>';
 const settingsFields={planName:'name',planBudget:'budget',planCost:'cost',planValue:'value',planChannel:'channel',planPrior:'prior',planCap:'cap'};
 Object.entries(settingsFields).forEach(([id,key])=>$(id).addEventListener('input',e=>{
  const el=e.target;if(el.type==='number'||el.type==='range'){if(el.value===''||!el.validity.valid){$('planStatus').textContent='Enter valid nonnegative assumptions.';return;}plannerSettings[key]=Number(el.value)}else plannerSettings[key]=el.value;
  plannerSaved=false;plannerPageNum=0;$('planStatus').textContent='Unsaved draft changes.';$('capLabel').textContent=plannerSettings.cap;plannerUpdate();
 }));
 $('savePlan').onclick=()=>{
  if(!plannerSettings.name.trim()){$('planStatus').textContent='Enter a campaign name before saving.';return}
  if(['planBudget','planCost','planValue'].some(k=>$(k).value===''||!$(k).validity.valid)){$('planStatus').textContent='Correct numeric assumptions before saving.';return}
  try{localStorage.setItem('campaigniq-plan-v2',JSON.stringify(plannerSettings));plannerSaved=true;$('planStatus').textContent='Draft saved on this device.'}catch{$('planStatus').textContent='Browser storage is unavailable. Export the worklist instead.'}
 };
 $('resetPlan').onclick=()=>{plannerSettings={...plannerDefaults};plannerPageNum=0;plannerSaved=false;try{localStorage.removeItem('campaigniq-plan-v2')}catch{}plannerPage()};
 $('planPrev').onclick=()=>{plannerPageNum--;plannerTable()};$('planNext').onclick=()=>{plannerPageNum++;plannerTable()};
 $('exportPlan').onclick=()=>{if(!plannerResult?.selected.length)return;const v=plannerSettings;
 const headers=['source_row','rank','model_score','historical_channel','prior_outcome','campaign_contact_count','previous_contact_count','planned_contact_cost_eur'];
 const entries=plannerResult.selected.map((x,i)=>[x.id,i+1,x.score,get(x.row,'contact'),get(x.row,'poutcome'),get(x.row,'campaign'),get(x.row,'previous'),v.cost]);
 const csv=[headers,...entries].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='campaigniq-historical-worklist.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 plannerUpdate();
}
function plannerUpdate(){
 const p=plannerResult=calculatePlan(all,data.columns,plannerSettings),count=p.selected.length;
 $('plannerKpis').innerHTML='<div class="grid planner-kpis">'+kpi('Eligible records',fmt(p.eligible.length),'Of '+fmt(p.scored)+' scored records','▤')+kpi('Planned contacts',fmt(count),euro(p.expense)+' hypothetical contact cost','✓')+kpi('Observed subscriptions',fmt(p.hits),pct(p.precision)+' replay precision','◉')+kpi('Lift vs eligible baseline',fmt(p.lift,2)+(Number.isFinite(p.lift)?'×':''),'Same eligibility and contact budget','⌁')+'</div>';
 const max=Math.max(p.hits,p.expectedRandom,1);
 $('plannerImpact').innerHTML=card('Budget performance','Historical outcomes revealed only after ranking and selection',
 '<div class="planner-comparison"><div><span>Model-ranked cohort</span><b>'+fmt(p.hits)+'</b><div class="comparison-track"><div style="width:'+p.hits/max*100+'%"></div></div></div><div><span>Random selection expectation</span><b>'+fmt(p.expectedRandom,1)+'</b><div class="comparison-track baseline"><div style="width:'+p.expectedRandom/max*100+'%"></div></div></div></div>'+mini([['Eligible base rate',pct(p.baseline)],['Eligible subscriptions captured',pct(p.capture)],['Scenario contact cost / observed subscription',euro(p.cpa)],['Illustrative ranked contribution less contact cost',euro(p.scenarioMargin)],['Illustrative random contribution less contact cost',euro(p.randomMargin)],['Unused contact budget',euro(plannerSettings.budget-p.expense)]])+note('All monetary values use your assumptions. The comparison is a retrospective arithmetic scenario, not a forecast or causal return estimate.',true));
 const selectedRows=p.selected.map(x=>x.row);
 const groups=group(selectedRows,'contact').sort((a,b)=>b.n-a.n);
 $('plannerDistribution').innerHTML=card('Worklist channel breakdown','Selected records grouped by their historical contact channel',groups.length?summaryTable(groups):'<div class="empty">No records match the eligibility and budget settings.</div>');
 plannerTable();
}
function plannerTable(){
 const p=plannerResult,size=12,max=Math.max(0,Math.ceil(p.selected.length/size)-1);
 plannerPageNum=Math.min(max,Math.max(0,plannerPageNum));
 const from=plannerPageNum*size,to=Math.min(from+size,p.selected.length);
 $('planTable').innerHTML=p.selected.length?table(['Rank','Source record','Model score','Channel','Prior outcome','Contact count'],p.selected.slice(from,to).map((x,i)=>[fmt(from+i+1),'<span class="record-id">REC-'+String(x.id).padStart(5,'0')+'</span>','<span class="score-cell"><span class="score-track"><i style="width:'+x.score*100+'%"></i></span><b>'+pct(x.score,1)+'</b></span>',esc(human(get(x.row,'contact'))),esc(human(get(x.row,'poutcome'))),fmt(get(x.row,'campaign'))])):'<div class="empty">Adjust the campaign budget or eligibility to generate a test worklist.</div>';
 $('planPageInfo').textContent=p.selected.length?fmt(from+1)+'–'+fmt(to)+' of '+fmt(p.selected.length)+' ranked historical records':'0 records';
 $('planPrev').disabled=plannerPageNum===0;$('planNext').disabled=plannerPageNum>=max;$('exportPlan').disabled=!p.selected.length;
}
