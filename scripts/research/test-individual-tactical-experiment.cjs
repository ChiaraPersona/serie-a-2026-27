'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {POLICY,roster,leftRecipient,forecast,actualRows,metrics,summarize}=require('./individual-tactical-experiment.cjs');
const rows=[
  {playerId:'left',teamId:'a',expectedStarter:true,role:'W',side:'left',detailedRole:'Ala sinistra',expectedMinutes:75,shots:2,sot:1},
  {playerId:'right',teamId:'a',expectedStarter:true,role:'W',side:'right',detailedRole:'Ala destra',expectedMinutes:80,shots:3,sot:1},
  {playerId:'central',teamId:'a',expectedStarter:true,role:'CF',side:'central',detailedRole:'Centravanti',expectedMinutes:70,shots:3,sot:1},
  {playerId:'bench',teamId:'a',expectedStarter:false,role:null,side:null,detailedRole:null,expectedMinutes:20,shots:1,sot:0.3},
  {playerId:'other',teamId:'b',expectedStarter:true,role:'W',side:'left',detailedRole:'Ala sinistra',expectedMinutes:75,shots:2,sot:1},
  {playerId:'other2',teamId:'b',expectedStarter:true,role:'CF',side:'central',detailedRole:'Centravanti',expectedMinutes:75,shots:2,sot:0.5}
];
const features={signals:[{mechanism:'left-box-entry',teamId:'b',opponentId:'a',matched:false,evidenceIds:['weak']}]};
test('only explicit left positional proxy; no generic central/CF or left CB',()=>{
  assert.equal(leftRecipient(rows[0]),true);
  for(const delta of [{role:'CB'},{side:'central'},{detailedRole:'Attaccante'},{expectedStarter:false},{role:null}])assert.equal(leftRecipient({...rows[0],...delta}),false);
});
test('left-entry weakness reallocates starters, preserves bench/minutes/SOT and team budget',()=>{
  const out=forecast(rows,features,'weakness');
  assert(out.rows[0].adjustedShots>rows[0].shots);assert(out.rows[1].adjustedShots<rows[1].shots);
  assert.equal(out.rows[3].adjustedShots,rows[3].shots);assert.equal(out.rows[4].adjustedShots,rows[4].shots);
  for(let i=0;i<rows.length;i++){assert.equal(out.rows[i].expectedMinutes,rows[i].expectedMinutes);assert.equal(out.rows[i].adjustedSot,rows[i].sot);assert(out.rows[i].adjustedShots>=rows[i].sot);}
  assert(Math.abs(out.rows.filter(p=>p.teamId==='a').reduce((s,p)=>s+p.adjustedShots,0)-9)<1e-10);
});
test('matchup gate, unknown mechanisms and duplicate weaknesses do not invent effects',()=>{
  assert.deepEqual(forecast(rows,features,'matchup').rows.map(p=>p.adjustedShots),rows.map(p=>p.shots));
  const matched={signals:features.signals.map(s=>({...s,matched:true}))};
  assert.deepEqual(forecast(rows,matched,'matchup').rows.map(p=>p.adjustedShots),forecast(rows,features,'weakness').rows.map(p=>p.adjustedShots));
  assert.deepEqual(forecast(rows,{signals:[...features.signals,...features.signals]},'weakness').rows.map(p=>p.adjustedShots),forecast(rows,features,'weakness').rows.map(p=>p.adjustedShots));
  for(const mechanism of ['turnover-counter','compact-block','unknown'])assert.deepEqual(forecast(rows,{signals:[{...features.signals[0],mechanism}]},'weakness').rows.map(p=>p.adjustedShots),rows.map(p=>p.shots));
});
test('generic role control independent of tactical availability; probability response monotone',()=>{
  const a=forecast(rows,features,'roleControl'),b=forecast(rows,{signals:[]},'roleControl');
  assert.deepEqual(a.rows,b.rows);assert.deepEqual(a.teams.map(t=>t.evidenceIds),[[],[]]);
  const base=forecast(rows,features,'baseline');assert(a.rows[0].probabilities.over15>base.rows[0].probabilities.over15);
});
test('SOT cap and unknown SOT preserved',()=>{
  const capped=rows.map(p=>({...p,sot:p.shots}));
  const out=forecast(capped,features,'weakness');assert(out.rows.every(p=>Math.abs(p.adjustedShots-p.shots)<1e-10));
  const unknown=rows.map(p=>({...p,sot:null}));assert(forecast(unknown,features,'weakness').rows.every(p=>p.adjustedSot===null));
});
test('exact canonical outcomes: zero played, DNP, missing and conflicts',()=>{
  const f={homeTeam:'a',awayTeam:'b',playerStats:{home:[{playerId:'left',minutes:70,shots:0,starter:true}]},didNotPlay:{home:[{playerId:'bench'}]}};
  const a=actualRows(f,rows);assert.equal(a[0].shots,0);assert.equal(a[3].shots,0);assert.equal(a[1].shots,null);
  const m=metrics(forecast(rows,features,'baseline'),a);assert.equal(m.players,2);assert(Number.isFinite(m.shotsCountLoss));
  f.playerStats.home.push({playerId:'left',minutes:70,shots:1});assert.equal(actualRows(f,rows)[0].shots,null);
  assert.equal(metrics(forecast(rows,features,'baseline'),[]).shotsCountLoss,null);
});
test('joint roster forbids legacy fallback; null SOT is preserved and incomplete shots excluded',()=>{
  const members=Array.from({length:10},(_,i)=>({playerId:'p'+i,projectedShots:1,expectedMinutes:70}));
  const p={shooters:{allPlayers:[],starterSubstituteBudget:{version:'starter-substitute-joint-budget-v1',includesShotsOnTarget:true,teams:['a','b'].map(teamId=>({teamId,target:10,status:'COMPLETE',budget:{status:'COMPLETE',starters:members,bench:[]}}))}}};
  const valid=roster(p);assert.equal(valid.available,true);assert(valid.rows.every(p=>p.sot===null));
  assert.equal(roster({shooters:{allPlayers:[{projectedShots:99}]}}).available,false);
  p.shooters.starterSubstituteBudget.teams[0].budget.status='ABSTAIN';assert.equal(roster(p).available,false);
});
test('empty sample remains N/D and insufficient matchdays do not produce confidence interval',()=>{
  const a=summarize([]);assert.equal(a.models.baseline.shotsCountLoss,null);assert.equal(a.affected.deltaVsBaseline,null);assert.equal(a.uncertainty.interval,null);assert.equal(POLICY.promotionAllowed,false);
});
