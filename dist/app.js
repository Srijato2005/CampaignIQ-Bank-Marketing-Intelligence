'use strict';
const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const pct=(n,d=1)=>Number.isFinite(n)?fmt(n*100,d)+'%':'—';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const human=x=>String(x).replaceAll('.',' ').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const DAYS=['mon','tue','wed','thu','fri'];
const colors={teal:'#0b8d80',navy:'#23495d',blue:'#6689b7',light:'#d2e6e7',amber:'#d9a343'};
let data,meta,idx,all,filtered,page='overview',pageNum=0,search='',sortKey='',sortDir=1;
let budget=20,threshold,scenario;
const names={
 overview:['Executive overview','Campaign performance, conversion drivers and opportunities','BUSINESS PERFORMANCE'],
 segments:['Campaign & customer segments','Explore channel efficiency, contact fatigue and customer characteristics.','SEGMENT ANALYTICS'],
 planner:['Campaign planner','Build a ranked outreach plan and test the economics against the historical holdout.','CAMPAIGN OPERATIONS'],
 model:['Predictive modeling','Evaluate out-of-time performance and simulate campaign prioritization.','MACHINE LEARNING'],
 explorer:['Data explorer','Inspect original UCI observations, filter records and export your own analysis.','DATA WORKBENCH'],
 method:['Methodology & SQL','Inspect data quality, reproducible Python, executed SQL and modeling decisions.','TECHNICAL DOCUMENTATION']
};
function get(r,c){return r[idx[c]]}
const isYes=r=>get(r,'y')==='yes';
function stats(rows){const n=rows.length,yes=rows.reduce((s,r)=>s+isYes(r),0);return {n,yes,rate:n?yes/n:NaN,avgCalls:n?rows.reduce((s,r)=>s+get(r,'campaign'),0)/n:NaN}}
function group(rows,key,ordered){
 const m=new Map();
 for(const row of rows){const k=typeof key==='function'?key(row):get(row,key);if(!m.has(k))m.set(k,{name:k,n:0,yes:0});const z=m.get(k);z.n++;z.yes+=isYes(row)}
 let out=[...m.values()].map(x=>({...x,rate:x.yes/x.n}));
 if(ordered)out=ordered.map(k=>out.find(x=>x.name===k)||{name:k,n:0,yes:0,rate:NaN});
 return out;
}
function table(headers, rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
function card(title,subtitle,body,extra=''){return '<article class="card"><div class="card-header"><div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div>'+extra+'</div>'+body+'</article>'}
function kpi(title,value,note,icon){return '<div class="card kpi"><div class="metric-name">'+esc(title)+'<span class="metric-icon" aria-hidden="true">'+icon+'</span></div><div class="value">'+esc(value)+'</div><div class="note">'+note+'</div></div>'}
function mini(items){return '<div class="mini-kpis">'+items.map(([label,val])=>'<div><strong>'+esc(val)+'</strong><small>'+esc(label)+'</small></div>').join('')+'</div>'}
function note(text,warn=false){return '<div class="mini-note '+(warn?'warn':'')+'">'+text+'</div>'}
function summaryTable(arr){return table(['Segment','Records','Subscriptions','Conversion'],arr.map(x=>[esc(human(x.name)),fmt(x.n),fmt(x.yes),pct(x.rate)]))}
function bars(arr,{metric='rate',limit=99,max=null,sort=false}={}){
 let list=arr.filter(x=>x.n>0);if(sort)list.sort((a,b)=>b[metric]-a[metric]);list=list.slice(0,limit);
 max=max??Math.max(0.001,...list.map(x=>x[metric]));
 return list.length?list.map(x=>'<div class="barrow" title="'+esc(human(x.name)+' · '+fmt(x.n)+' records · '+pct(x.rate)+' converted')+'"><div class="name">'+esc(human(x.name))+'</div><div class="barbg"><div class="bar" style="width:'+Math.max(0,Math.min(100,x[metric]/max*100))+'%"></div></div><div class="num">'+(metric==='rate'?pct(x.rate):fmt(x[metric]))+'<small>'+fmt(x.n)+' rows</small></div></div>').join(''):'<div class="empty">No records match these filters.</div>';
}
function trend(rows){
 const a=group(rows,'month',MONTHS),W=700,H=285,l=48,r=55,t=24,b=37,iw=W-l-r,ih=H-t-b;
 const maxN=Math.max(1,...a.map(d=>d.n)),maxRate=Math.max(.2,Math.ceil(Math.max(0,...a.filter(d=>d.n).map(d=>d.rate))*5)/5);
 const X=i=>l+(i+.5)*iw/a.length,Y=n=>t+ih*(1-n/maxN),R=v=>t+ih*(1-v/maxRate);
 let svg='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Monthly contact volume and conversion rate">';
 for(let i=0;i<=4;i++){let y=t+ih*i/4;svg+='<line class="axis" x1="'+l+'" y1="'+y+'" x2="'+(W-r)+'" y2="'+y+'"/><text text-anchor="end" x="'+(l-8)+'" y="'+(y+4)+'">'+fmt(maxN*(1-i/4))+'</text><text x="'+(W-r+8)+'" y="'+(y+4)+'">'+pct(maxRate*(1-i/4),0)+'</text>'}
 a.forEach((d,i)=>{const width=iw/a.length*.58;svg+='<rect x="'+(X(i)-width/2)+'" y="'+Y(d.n)+'" width="'+width+'" height="'+(t+ih-Y(d.n))+'" fill="#bcdedb" rx="3"><title>'+esc(d.name+' '+fmt(d.n)+' records')+'</title></rect><text text-anchor="middle" x="'+X(i)+'" y="'+(H-11)+'">'+esc(human(d.name))+'</text>'});
 // Break lines at missing months instead of inventing values.
 for(let i=1;i<a.length;i++)if(a[i-1].n&&a[i].n)svg+='<line x1="'+X(i-1)+'" y1="'+R(a[i-1].rate)+'" x2="'+X(i)+'" y2="'+R(a[i].rate)+'" stroke="'+colors.teal+'" stroke-width="3" stroke-linecap="round"/>';
 a.forEach((d,i)=>{if(d.n)svg+='<circle cx="'+X(i)+'" cy="'+R(d.rate)+'" r="4.5" fill="'+colors.teal+'" stroke="white" stroke-width="2"><title>'+esc(human(d.name)+' '+pct(d.rate))+'</title></circle>'});
 return svg+'</svg><div class="legend"><span><i class="swatch" style="background:#bcdedb"></i>Contact records (left)</span><span><i class="swatch" style="background:'+colors.teal+'"></i>Conversion (right)</span></div>';
}
function lineChart(series,{width=510,height=280,xlabel='',ylabel='',maxX=1,maxY=1,percent=true,baseline=null}={}){
 const W=width,H=height,l=52,r=16,t=15,b=48,iw=W-l-r,ih=H-t-b;
 const X=x=>l+x/maxX*iw,Y=y=>t+ih-y/maxY*ih;
 let svg='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(ylabel+' by '+xlabel)+'">';
 for(let i=0;i<=4;i++){let x=i*maxX/4,y=i*maxY/4;svg+='<line class="axis" x1="'+l+'" y1="'+Y(y)+'" x2="'+(W-r)+'" y2="'+Y(y)+'"/><text text-anchor="end" x="'+(l-7)+'" y="'+(Y(y)+4)+'">'+(percent?pct(y,0):fmt(y,1))+'</text><text text-anchor="middle" x="'+X(x)+'" y="'+(H-b+17)+'">'+(percent?pct(x,0):fmt(x,1))+'</text>'}
 if(baseline!==null)svg+='<line stroke="#9eafb7" stroke-dasharray="6 5" stroke-width="2" x1="'+X(0)+'" x2="'+X(maxX)+'" y1="'+Y(baseline==='diagonal'?0:baseline)+'" y2="'+Y(baseline==='diagonal'?maxY:baseline)+'"/>';
 for(const s of series){svg+='<polyline fill="none" stroke="'+s.color+'" stroke-width="2.7" stroke-linejoin="round" points="'+s.data.map(([x,y])=>X(x)+','+Y(y)).join(' ')+'"/>'}
 svg+='<text text-anchor="middle" x="'+(l+iw/2)+'" y="'+(H-6)+'">'+esc(xlabel)+'</text></svg>';
 return svg+'<div class="legend">'+series.map(s=>'<span><i class="swatch" style="background:'+s.color+'"></i>'+esc(s.name)+'</span>').join('')+(baseline!==null?'<span><i class="swatch" style="background:#9eafb7"></i>Random baseline</span>':'')+'</div>';
}
function filters(){
 filtered=all.filter(r=>['month','contact','job','poutcome'].every(k=>!$(k).value||get(r,k)===$(k).value)&&(!$('outcome').value||get(r,'y')===$('outcome').value));
 pageNum=0;render();
}
function go(p){
 page=p;pageNum=0;search='';sortKey='';sortDir=1;
 document.querySelectorAll('.nav-btn').forEach(x=>x.classList.toggle('active',x.dataset.page===p));
 $('crumb').textContent=names[p][0];render();window.scrollTo({top:0,behavior:'smooth'});
}
function render(){
 if(!meta)return;
 const [title,sub,eyebrow]=names[page];
 $('pageIntro').innerHTML='<div class="intro"><div><div class="eyebrow">'+eyebrow+'</div><h1>'+title+'</h1><p class="sub">'+sub+'</p></div><span class="tag">'+(page==='planner'?'Historical replay · 8,238 scored records':page==='model'?'8,238 out-of-time test rows':page==='method'?'Reproducible analysis':fmt(filtered.length)+' of '+fmt(all.length)+' records')+'</span></div>';
 $('filterBar').hidden=page==='model'||page==='method'||page==='planner';
 $('downloadData').hidden=page==='planner'||page==='method'||page==='model';$('downloadData').disabled=!filtered.length;
 if(page==='overview')overview();
 if(page==='segments')segments();
 if(page==='model')modelPage();
 if(page==='planner')plannerPage();
 if(page==='explorer')explorer();
 if(page==='method')methodology();
}
function overview(){
 const s=stats(filtered),full=stats(all),byChannel=group(filtered,'contact'),byPrev=group(filtered,'poutcome'),months=group(filtered,'month',MONTHS);
 const best=byChannel.slice().sort((a,b)=>b.rate-a.rate)[0];
 const hist=byPrev.find(x=>x.name==='success');
 const benchmark=meta.lift.find(x=>x.pct===20);
 const reportContext='<div class="report-context"><div><strong>Bank term deposit campaign</strong><span>UCI Bank Marketing · May 2008–Nov 2010 · All records in source order</span></div><div class="report-actions"><button class="primary" data-goto="planner">Build campaign plan</button></div></div>';
 const kpis='<div class="grid kpis">'+kpi('Campaign records',fmt(s.n),pct(s.n/full.n)+' of dataset','▤')+kpi('Subscriptions',fmt(s.yes),fmt(s.n-s.yes)+' not subscribed','✓')+kpi('Conversion rate',pct(s.rate),'Overall benchmark: '+pct(full.rate),'◉')+kpi('Mean campaign contacts',fmt(s.avgCalls,2),'Contact count per observation','⌁')+'</div>';
 const hero='<div class="card hero"><div><div class="eyebrow">Executive takeaway</div><h2>'+(best?esc(human(best.name))+' has the strongest observed channel conversion ('+pct(best.rate)+').':'No records selected.')+'</h2><p>'+(best?fmt(best.n)+' records in this channel. '+(hist?'Prior successful contact converts at '+pct(hist.rate)+'. ':'')+'Compare like-for-like segments before attributing causality.':'Change filters to explore campaign outcomes.')+'</p></div><div class="hero-metric"><div><span class="big">'+fmt(benchmark.lift,2)+'×</span><small>Holdout top-20% lift</small></div><div><span class="big">'+pct(benchmark.capture)+'</span><small>Holdout conversions captured</small></div></div></div>';
 $('view').innerHTML=reportContext+kpis+hero+
 '<div class="grid cols">'+card('Campaign activity by calendar month','Month-of-year aggregate, not continuous monthly time series',trend(filtered))+card('Conversion by contact channel','Observed subscriptions / records',bars(byChannel,{sort:true,max:Math.max(.01,...byChannel.map(x=>x.rate))})+'<div class="response-composition"><div class="composition-title"><strong>Response mix</strong><span>'+fmt(s.n)+' observations</span></div><div class="composition-track" role="img" aria-label="'+pct(s.rate)+' subscribed"><div style="width:'+((s.n?s.rate:0)*100)+'%"></div></div><div class="composition-legend"><span><i></i>Subscribed <b>'+fmt(s.yes)+'</b></span><span><i></i>Not subscribed <b>'+fmt(s.n-s.yes)+'</b></span></div></div>'+note('Volume and conversion should be considered together. Channels may have very different customer mixes.'))+'</div>'+
 '<div class="grid equal">'+card('Previous campaign outcome','Conversion rate by known historical result',bars(byPrev,{sort:true,max:Math.max(.01,...byPrev.map(x=>x.rate))})+summaryTable(byPrev))+card('Contact frequency vs conversion','Campaign count includes the latest contact',bars(group(filtered,frequency,['1','2–3','4–5','6+']))+summaryTable(group(filtered,frequency,['1','2–3','4–5','6+'])))+'</div>'+
 '<div class="grid equal">'+card('Top occupations by records','Volume and conversion for the selected records',summaryTable(group(filtered,'job').sort((a,b)=>b.n-a.n).slice(0,6)))+card('Recommended business actions','Observational findings, not causal estimates','<ul class="details"><li><strong>Prioritize contact history:</strong> use prior campaign response as an input to ranking, with consent and contact rules.</li><li><strong>Control contact fatigue:</strong> test frequency caps; repeated contact is associated with lower conversion in many segments.</li><li><strong>Measure incrementality:</strong> run randomized campaigns with a holdout group before claiming additional subscriptions.</li><li><strong>Monitor temporal drift:</strong> refresh and validate scores on recent campaigns before operational use.</li></ul><button class="primary" data-goto="model">Explore model and budget simulator</button> <button class="secondary" data-goto="planner">Open campaign planner</button>')+'</div>';
}
const frequency=r=>get(r,'campaign')===1?'1':get(r,'campaign')<=3?'2–3':get(r,'campaign')<=5?'4–5':'6+';
const ages=r=>get(r,'age')<25?'Under 25':get(r,'age')<35?'25–34':get(r,'age')<45?'35–44':get(r,'age')<55?'45–54':get(r,'age')<65?'55–64':'65+';
function heat(rows){
 const cells={};for(const r of rows){const k=get(r,'day_of_week')+'|'+get(r,'month');const z=cells[k]??={n:0,yes:0};z.n++;z.yes+=isYes(r)}
 const present=MONTHS.filter(m=>rows.some(r=>get(r,'month')===m));if(!present.length)return '<div class="empty">No observations.</div>';
 return '<div class="table-wrap"><table class="heatmap"><thead><tr><th>Weekday</th>'+present.map(m=>'<th>'+human(m)+'</th>').join('')+'</tr></thead><tbody>'+DAYS.map(d=>'<tr><th>'+human(d)+'</th>'+present.map(m=>{
 let z=cells[d+'|'+m];if(!z)return '<td style="background:#f4f7f8;color:#8b9ba4">—</td>';let rate=z.yes/z.n;
 const sat=Math.min(1,rate/.45),bg='rgba(0,135,121,'+(.08+.82*sat)+')';
 return '<td title="'+fmt(z.n)+' records" style="background:'+bg+';color:'+(sat>.64?'white':'#183e3b')+'">'+pct(rate,0)+'<small>n='+fmt(z.n)+'</small></td>';
 }).join('')+'</tr>').join('')+'</tbody></table></div>'+note('Small cells are noisy; months aggregate across years and this is not a causal scheduling recommendation.');
}
function segments(){
 const s=stats(filtered),j=group(filtered,'job'),a=group(filtered,ages,['Under 25','25–34','35–44','45–54','55–64','65+']),freq=group(filtered,frequency,['1','2–3','4–5','6+']);
 const education=group(filtered,'education').sort((a,b)=>b.n-a.n),dur=group(filtered,r=>get(r,'duration')<60?'< 1 min':get(r,'duration')<180?'1–3 min':get(r,'duration')<300?'3–5 min':get(r,'duration')<600?'5–10 min':'10+ min',['< 1 min','1–3 min','3–5 min','5–10 min','10+ min']);
 $('view').innerHTML='<div class="grid kpis">'+kpi('Selected records',fmt(s.n),'All charts honor filters','▤')+kpi('Conversion rate',pct(s.rate),fmt(s.yes)+' subscribed','✓')+kpi('Mean age',fmt(s.n?filtered.reduce((sum,r)=>sum+get(r,'age'),0)/s.n:NaN,1),'Years, descriptive only','◉')+kpi('Avg. call duration',fmt(s.n?filtered.reduce((sum,r)=>sum+get(r,'duration'),0)/s.n:NaN,0)+' s','Post-contact outcome','⌁')+'</div>'+
 card('Conversion heatmap','Weekday × calendar month • conversion rate and record count',heat(filtered))+
 '<div class="grid equal">'+card('Occupation conversion','Descriptive, not a model input',bars(j,{sort:true})+note('Occupation is intentionally excluded from propensity scoring.'))+card('Age-band conversion','Descriptive demographic segmentation',bars(a)+summaryTable(a))+'</div>'+
 '<div class="grid equal">'+card('Contact frequency analysis','Campaign contacts per observation',summaryTable(freq)+bars(freq))+card('Call duration analysis','After-call diagnostic, not available before outreach',bars(dur)+note('Duration is deliberately excluded from ML training. Including it would create target leakage.',true))+'</div>'+
 '<div class="grid equal">'+card('Education distribution','Observed records, ordered by volume',bars(education,{metric:'n'})+summaryTable(education))+card('Housing and personal loans','Describe group-level rates; not scoring inputs',summaryTable(group(filtered,r=>'Housing '+get(r,'housing')).sort((a,b)=>b.n-a.n))+ '<hr>'+summaryTable(group(filtered,r=>'Personal loan '+get(r,'loan')).sort((a,b)=>b.n-a.n)))+'</div>';
}
function modelPage(){
 const m=meta.selected_metrics,baseline=meta.holdout_baseline,l=meta.lift.find(x=>x.pct===20),modelRows=meta.models.map(z=>[esc(z.name)+(z.name===meta.selected?' <span class="pill">Selected</span>':''),fmt(z.val_ap,3),fmt(z.auc,3),fmt(z.ap,3),pct(z.accuracy),pct(z.precision),pct(z.recall),fmt(z.brier,3)]);
 const drift=meta.splits;
 const importance=meta.importance.map(x=>({name:human(x.feature),n:8238,importance:x.importance})).filter(x=>x.importance>0).slice(0,10);
 const impMax=Math.max(...importance.map(x=>x.importance),.01);
 const imp=importance.map(x=>'<div class="barrow"><div class="name" title="'+esc(x.name)+'">'+esc(x.name)+'</div><div class="barbg"><div class="bar" style="width:'+x.importance/impMax*100+'%"></div></div><div class="num">'+fmt(x.importance,3)+'</div></div>').join('');
 $('view').innerHTML='<div class="grid kpis">'+kpi('Holdout ROC-AUC',fmt(m.auc,3),'Random baseline: 0.500','⌁')+kpi('Average precision',fmt(m.ap,3),'Random baseline: '+fmt(baseline,3),'◉')+kpi('Top 20% lift',fmt(l.lift,2)+'×','Precision: '+pct(l.precision),'↑')+kpi('Test observations',fmt(drift[2].rows),fmt(drift[2].positives)+' actual subscriptions','▤')+'</div>'+
 '<div class="grid equal">'+card('Chronological validation','60% train / 20% validation / 20% untouched final window at selection','<div class="splitbar"><div style="width:60%;background:#1d615e">Train 60%</div><div style="width:20%;background:#639ca3">Val 20%</div><div style="width:20%;background:#3e6d9c">Test 20%</div></div><div class="splitrow">'+drift.map(x=>'<div><strong>'+pct(x.rate)+'</strong>'+esc(x.name)+'<br>'+fmt(x.rows)+' records</div>').join('')+'</div>'+note('Large base-rate drift; the last window cannot be treated as IID. Random splitting would mask this risk.',true))+card('Model selection','Both models use exactly the same pre-contact inputs','<div class="model-top"><div><div class="small-label">Chosen by validation AP</div><h2>'+esc(meta.selected)+'</h2></div><span class="metric-chip">AP '+fmt(m.val_ap,3)+'</span></div><p class="details">Gradient boosting is nonlinear, handles interactions and supports ranking. Logistic regression provides an interpretable baseline. Selection uses validation AP, not the final test leaderboard.</p>'+note('Rank ordering is useful, but probability calibration and threshold transfer are weak under drift.',true))+'</div>'+
 card('Model comparison','Final 20% holdout • thresholds fixed by validation-window F1',table(['Estimator','Val AP','Test AUC','Test AP','Accuracy','Precision','Recall','Brier ↓'],modelRows)+note('Always-negative majority baseline accuracy: '+pct(1-baseline)+'. Accuracy alone is not a useful objective for budget prioritization. Logistic regression had higher test AUC/AP, but the boosted model was selected before test evaluation.'))+
 '<div class="grid equal">'+card('ROC curve','True positive rate vs false positive rate',lineChart(meta.models.map((z,i)=>({name:z.name,color:i?colors.teal:colors.blue,data:z.roc})),{xlabel:'False positive rate',ylabel:'True positive rate',baseline:'diagonal'}))+card('Precision-recall curve','Precision vs recall; class imbalance-aware',lineChart(meta.models.map((z,i)=>({name:z.name,color:i?colors.teal:colors.blue,data:z.pr})),{xlabel:'Recall',ylabel:'Precision',baseline:baseline}))+'</div>'+
 '<div class="grid equal">'+card('Campaign budget simulator','Rank the actual held-out records by fitted model score','<div class="slider-title">Contact the highest-scored <span id="budgetLabel">'+budget+'%</span></div><input class="slider" id="budget" type="range" min="5" max="100" step="5" value="'+budget+'" aria-label="Contact budget percentage"><div id="budgetStats"></div>'+lineChart([{name:'Model ranking',color:colors.teal,data:[[0,0],...meta.lift.map(z=>[z.pct/100,z.capture])]}],{xlabel:'Share of test records contacted',ylabel:'Share of subscriptions captured',baseline:'diagonal'})+note('Retrospective ranking benchmark. Actual outreach uplift and acquisition cost require an experiment.'))+card('Threshold explorer','Change decision threshold on the final holdout','<div class="slider-title">Score threshold <span id="threshLabel"></span></div><input class="slider" id="threshold" type="range" min="0" max="1" step="0.001" value="'+threshold+'" aria-label="Score threshold"><div id="thresholdStats"></div><button class="secondary" id="thresholdReset">Use validation threshold</button>'+note('The threshold is exploratory, not a retuned or prospective performance claim.'))+'</div>'+
 '<div class="grid equal">'+card('Permutation importance','Change in holdout average precision after feature shuffling',imp+note('Positive values indicate that a feature helped ranking in this specific holdout. Correlated features can share or mask importance.'))+card('Model input policy','13 engineered/pre-contact features','<p class="details"><strong>Included:</strong> campaign and prior contact counts, previous outcome, planned channel and month/weekday, macroeconomic context. Days-since-previous uses a dedicated sentinel and flag.</p><p class="details"><strong>Excluded:</strong> call duration (leakage), age, job, marital status, education, credit default, housing or personal loan status (unnecessary demographic/financial profiling).</p><p class="details">Scores are not guaranteed calibrated and must not be used for credit approval or adverse decisions.</p>')+'</div>'+
 card('Live propensity scoring','Real exported estimator — browser inference, no API or fabricated score','<div class="formgrid" id="scoringForm"></div><div class="score-display"><strong id="liveScore">—</strong><div><b>Estimated subscription score</b><p id="scoreRec">Enter a valid scenario to score it.</p><p>Not a guaranteed probability; validate calibration before use.</p></div></div><div class="downloadlinks" style="margin-top:12px"><button class="secondary" id="sampleScore">Load another actual test record</button><a href="downloads/holdout_predictions.csv" download>Download holdout predictions</a></div>');
 $('budget').addEventListener('input',e=>{budget=Number(e.target.value);budgetRender()});
 $('threshold').addEventListener('input',e=>{threshold=Number(e.target.value);thresholdRender()});
 $('thresholdReset').onclick=()=>{threshold=m.threshold;$('threshold').value=threshold;thresholdRender()};
 budgetRender();thresholdRender();scoreForm();
 $('sampleScore').onclick=()=>{const row=all[meta.test_start+Math.floor(Math.random()*(all.length-meta.test_start))];scenario=Object.fromEntries(data.columns.map((k,i)=>[k,row[i]]));scoreForm()};
}
function budgetRender(){const d=meta.lift.find(x=>x.pct===budget),baseline=meta.holdout_baseline;$('budgetLabel').textContent=budget+'%';$('budgetStats').innerHTML=mini([['Contact records',fmt(d.contacts)],['Actual conversions found',fmt(d.hits)],['Response precision',pct(d.precision)],['Conversions captured',pct(d.capture)],['Lift over random',fmt(d.lift,2)+'×'],['Random expected hits',fmt(d.contacts*baseline)]]);}
function thresholdRender(){const test=all.slice(meta.test_start);let tp=0,tn=0,fp=0,fn=0;for(const r of test){const pred=get(r,'holdout_score')>=threshold;if(pred&&isYes(r))tp++;else if(pred)fp++;else if(isYes(r))fn++;else tn++}const pre=tp/(tp+fp||1),rec=tp/(tp+fn||1);$('threshLabel').textContent=pct(threshold,2);$('thresholdStats').innerHTML=mini([['Precision',pct(pre)],['Recall',pct(rec)],['F1',fmt(2*pre*rec/(pre+rec||1),3)]])+'<div class="cm"><div><small>True positive</small><strong>'+fmt(tp)+'</strong></div><div class="bad"><small>False positive</small><strong>'+fmt(fp)+'</strong></div><div class="bad"><small>False negative</small><strong>'+fmt(fn)+'</strong></div><div><small>True negative</small><strong>'+fmt(tn)+'</strong></div></div>'}
const scoreFields=[
 ['contact','Contact channel',['cellular','telephone']],['month','Planned contact month',MONTHS],['day_of_week','Planned weekday',DAYS],['poutcome','Prior campaign outcome',['nonexistent','failure','success']],
 ['campaign','Contacts incl. planned call',1,56,1],['previous','Previous campaign contacts',0,7,1],['pdays','Days since prior contact (999 = none)',0,999,1],
 ['emp.var.rate','Employment variation rate',-3.4,1.4,.1],['cons.price.idx','Consumer price index',92,95,.001],['cons.conf.idx','Consumer confidence index',-51,-26,.1],['euribor3m','3-month Euribor',.6,5.1,.001],['nr.employed','Employment index',4900,5300,.1]];
function scoreForm(){
 scenario??={...meta.example_raw};const form=$('scoringForm');
 form.innerHTML=scoreFields.map(([key,label,a,b,step])=>'<label class="field"><span class="small-label">'+esc(label)+'</span>'+(Array.isArray(a)?'<select data-score="'+key+'">'+a.filter(v=>key!=='month'||meta.model.categories[1].includes(v)).map(v=>'<option value="'+esc(v)+'" '+(scenario[key]===v?'selected':'')+'>'+esc(human(v))+'</option>').join('')+'</select>':'<input data-score="'+key+'" type="number" value="'+esc(scenario[key])+'" min="'+a+'" max="'+b+'" step="'+step+'">')+'</label>').join('');
 form.querySelectorAll('[data-score]').forEach(el=>el.addEventListener('input',()=>{scenario[el.dataset.score]=el.tagName==='INPUT'?Number(el.value):el.value;scoreUpdate()}));scoreUpdate();
}
function scoreUpdate(){
 const fields=[...$('scoringForm').querySelectorAll('input')];if(fields.some(el=>el.value===''||!el.validity.valid)){$('liveScore').textContent='—';$('scoreRec').textContent='Correct the numeric inputs to calculate a score.';return;}
 const p=CampaignModel.predict(meta.model,scenario);$('liveScore').textContent=pct(p,2);$('scoreRec').textContent='Computed by '+meta.selected+' from the 13-feature pre-contact representation.';
}
function explorer(){
 const options=data.columns.map(k=>'<option value="'+esc(k)+'" '+(k===sortKey?'selected':'')+'>'+esc(human(k))+'</option>').join('');
 $('view').innerHTML=card('Original observations','All 21 original columns plus a model score for the final test window only','<div class="tools"><input id="search" type="search" placeholder="Search records, occupations, outcomes…" value="'+esc(search)+'" aria-label="Search records"><div class="downloadlinks"><label><span class="small-label">Sort column</span><select id="sortKey"><option value="">Source order</option>'+options+'</select></label><button class="secondary" id="sortDir">'+(sortDir===1?'Ascending':'Descending')+'</button><button class="primary" id="exportSearch">Export current search</button></div></div><div id="dataTable"></div><div class="pagination"><span id="pageInfo"></span><div><button class="secondary" id="prev">Previous</button> <button class="secondary" id="next">Next</button></div></div>');
 $('search').oninput=e=>{search=e.target.value;pageNum=0;tableUpdate()};
 $('sortKey').onchange=e=>{sortKey=e.target.value;pageNum=0;tableUpdate()};
 $('sortDir').onclick=()=>{sortDir*=-1;$('sortDir').textContent=sortDir===1?'Ascending':'Descending';pageNum=0;tableUpdate()};
 $('prev').onclick=()=>{pageNum--;tableUpdate()};$('next').onclick=()=>{pageNum++;tableUpdate()};
 $('exportSearch').onclick=()=>downloadCSV(searchRows(),'campaigniq-search.csv');tableUpdate();
}
function searchRows(){const query=search.trim().toLowerCase();let r=query?filtered.filter(x=>x.some(v=>String(v??'').toLowerCase().includes(query))):filtered.slice();if(sortKey){let i=idx[sortKey];r.sort((a,b)=>{if(a[i]==null)return 1;if(b[i]==null)return -1;return sortDir*(typeof a[i]==='number'?a[i]-b[i]:String(a[i]).localeCompare(String(b[i])))})}return r;}
function tableUpdate(){const rows=searchRows(),size=25,max=Math.max(0,Math.ceil(rows.length/size)-1);pageNum=Math.max(0,Math.min(max,pageNum));$('dataTable').innerHTML=rows.length?table(data.columns.map(human),rows.slice(pageNum*size,(pageNum+1)*size).map(r=>r.map((v,i)=>i===idx.y?'<span class="status-'+v+'">'+esc(v)+'</span>':i===idx.holdout_score?(v==null?'—':pct(v,2)):esc(v)))):'<div class="empty">No records match your search.</div>';$('pageInfo').textContent=rows.length?fmt(pageNum*size+1)+'–'+fmt(Math.min((pageNum+1)*size,rows.length))+' of '+fmt(rows.length)+' records':'0 records';$('prev').disabled=pageNum===0;$('next').disabled=pageNum>=max}
function downloadCSV(rows,filename){const protect=v=>{if(v==null)return '';const str=String(v);return '"'+str.replaceAll('"','""')+'"'};const csv=[data.columns.map(protect).join(','),...rows.map(r=>r.map(protect).join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));let a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function methodology(){
 let q=meta.quality;
 const unknown=Object.entries(q.unknown).map(([k,v])=>[esc(human(k)),fmt(v),pct(v/q.rows)]);
 const sql=meta.sql.map((z,i)=>card(z.title,'Executed against the full source table in SQLite','<pre class="sql">'+esc(z.query)+'</pre>'+table(Object.keys(z.results[0]).map(human),z.results.map(row=>Object.values(row).map(esc)))+'<button class="secondary copySql" data-sql="'+i+'" style="margin-top:12px">Copy SQL</button>')).join('');
 $('view').innerHTML='<div class="grid kpis">'+kpi('Original records',fmt(q.rows),'No sampling or synthetic data','▤')+kpi('Original columns',fmt(q.columns),'20 input fields + outcome','◇')+kpi('Null values',fmt(q.nulls),'Explicit unknown categories retained','✓')+kpi('Exact duplicate rows',fmt(q.duplicates),'Retained: no customer ID available','◉')+'</div>'+
 '<div class="grid equal">'+card('Source and provenance','UCI Machine Learning Repository, Bank Marketing','<p class="details">Source: <b>bank-additional-full.csv</b>, 41,188 rows in date order, May 2008–November 2010. Observations describe direct marketing calls for a Portuguese bank term deposit. Target = whether a client subscribed.</p><p class="details">Citation: Moro, S., Cortez, P. & Rita, P. (2014). A data-driven approach to predict the success of bank telemarketing. <i>Decision Support Systems, 62</i>, 22–31. Dataset DOI: 10.24432/C5K306. Licensed CC BY 4.0 per UCI.</p><a href="'+esc(meta.source_url)+'" target="_blank" rel="noopener">View source and data dictionary</a>')+card('Data quality audit','Missingness is semantic, not just nulls',table(['Field','Unknown count','Share of records'],unknown)+note(fmt(q.sentinel)+' records have pdays=999 (never previously contacted). Treating 999 as a numeric elapsed-day value would be misleading.'))+'</div>'+
 '<div class="grid equal">'+card('Pipeline & reproducibility','Python / pandas / NumPy / scikit-learn / SQLite / JavaScript','<ol class="details"><li>Download original UCI ZIP, parse semicolon-separated CSV and verify dimensions/type constraints.</li><li>Preserve unknown values and exact duplicate rows; engineer prior-contact flag and elapsed days.</li><li>Compute descriptive analytics and SQL aggregates without using post-outcome predictors.</li><li>Fit a standardized numeric + one-hot categorical pipeline to first 60%; select by validation AP and threshold by F1.</li><li>Refit each model on first 80%, evaluate on final 20%; export fitted parameters and row-level holdout scores.</li><li>Serve full records and trained estimator locally for interactive analytics and browser inference.</li></ol>')+card('Limitations and ethical use','Real limitations that matter in production','<ul class="details"><li>Historical campaign data; no current banking market claim, exact contact date or unique customer ID.</li><li>Repeated observations may belong to the same client. This is a record-level, not customer-level split.</li><li>Temporal drift is substantial; no claim of production-ready probability calibration.</li><li>Observed segment associations are not causal effects; no counterfactual campaign exposure or true cost fields.</li><li>Demographic fields used only for descriptive insights; no individual credit decisions.</li><li>Validate fairness, contact consent and recent cohorts before use.</li></ul>')+'</div>'+
 card('Project downloads','Reproduce the analysis and use the verified results','<div class="downloadlinks"><a href="downloads/CampaignIQ-source.zip" download>Full reproducible project ZIP</a><a href="downloads/analysis.py" download>Python analysis</a><a href="downloads/queries.sql" download>SQL queries</a><a href="downloads/bank-additional-full.csv" download>Original CSV</a><a href="downloads/holdout_predictions.csv" download>Holdout predictions</a><a href="downloads/README.md" download>README</a></div><p class="details">Original data SHA-256: <code style="overflow-wrap:anywhere">'+esc(q.sha256)+'</code></p>')+
 '<div class="section-header"><h2>SQL analysis workbench</h2><p class="sub">Queries and their actual results on the original 41,188 records.</p></div><div class="grid equal">'+sql+'</div>';
 document.querySelectorAll('.copySql').forEach(btn=>btn.onclick=async()=>{try{await navigator.clipboard.writeText(meta.sql[Number(btn.dataset.sql)].query);btn.textContent='Copied'}catch{btn.textContent='Select the SQL to copy'}});
}
async function boot(){
 try{
  const responses=await Promise.all([fetch('data.json'),fetch('model.json')]);if(responses.some(r=>!r.ok))throw new Error('Unable to load the data files.');
  [data,meta]=await Promise.all(responses.map(r=>r.json()));idx=Object.fromEntries(data.columns.map((k,i)=>[k,i]));all=data.rows;filtered=all;threshold=meta.selected_metrics.threshold;
  for(const field of ['month','contact','job','poutcome']){let values=[...new Set(all.map(r=>get(r,field)))];values=field==='month'?MONTHS.filter(m=>values.includes(m)):values.sort();$(field).innerHTML='<option value="">All '+({month:'months',contact:'channels',job:'occupations',poutcome:'prior outcomes'}[field])+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(human(v))+'</option>').join('');$(field).onchange=filters}
  $('outcome').onchange=filters;$('reset').onclick=()=>{for(const k of ['month','contact','job','poutcome','outcome'])$(k).value='';filters()};$('nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page)};$('view').onclick=e=>{const b=e.target.closest('[data-goto]');if(b)go(b.dataset.goto)};
  $('downloadData').onclick=()=>downloadCSV(filtered,'campaigniq-filtered.csv');$('loading').hidden=true;$('app').hidden=false;render();
 }catch(e){$('loading').hidden=true;$('error').hidden=false;$('error').textContent='Unable to start CampaignIQ: '+e.message;console.error(e)}
}
boot();
