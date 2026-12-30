'use strict';
// Retrospective simulation only: original archived forecasts and production files remain unchanged.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {apply}=require('../predictions/starter-substitute-budget.cjs');
const {toKickoffUtc}=require('../predictions/snapshot-core');
const root=path.resolve(__dirname,'../..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const targets=['venezia-bologna-2026-27-md-13','frosinone-parma-2026-27-md-13','torino-lazio-2026-27-md-13'];
const sum=xs=>xs.reduce((s,x)=>s+x,0),mean=xs=>xs.length?sum(xs)/xs.length:null,round=x=>Number.isFinite(x)?+x.toFixed(6):null;
const protectedFiles=['data/normalized/matches.json','data/normalized/predictions.json','data/normalized/reading-md13-market-catalog.json','data/normalized/schedina-md13.json'];
const receipts=Object.fromEntries(protectedFiles.map(f=>[f,hash(fs.readFileSync(path.join(root,f)))]));
const matches=JSON.parse(fs.readFileSync(path.join(root,protectedFiles[0]))),byId=new Map(matches.map(m=>[m.id,m]));
const git=args=>cp.execFileSync('git',args,{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:128*1024*1024});
const archives=[],cache=new Map();
const read=(commit,file)=>{const id=`${commit}:${file}`;if(cache.has(id))return cache.get(id);const b=git(['show',id]);archives.push({id,sha256:hash(b)});const d=JSON.parse(b);cache.set(id,d);return d;};
const log=git(['log','--since=2026-11-20','--format=%H %cI','--','data/normalized/predictions.json']).toString().trim().split('\n').sort((a,b)=>Date.parse(b.split(' ')[1])-Date.parse(a.split(' ')[1]));
const selected=new Map();
for(const line of log){
 if(selected.size===targets.length)break;
 const [commit,availableAt]=line.split(' '),pending=targets.filter(id=>!selected.has(id)&&Date.parse(availableAt)<toKickoffUtc(byId.get(id)));
 if(!pending.length)continue;
 const data=read(commit,'data/normalized/predictions.json'),official=read(commit,'data/sources/official-lineups-2026-27.json');
 for(const id of pending){const p=data.predictions.find(p=>p.matchId===id),f=official.fixtures.find(f=>f.matchId===id),m=byId.get(id);
  if(!p?.shooters?.allPlayers||!f||Date.parse(p.generatedAt)>=toKickoffUtc(m))continue;
  if(![m.homeTeam,m.awayTeam].every(teamId=>{const pool=p.shooters.allPlayers.filter(p=>p.teamId===teamId),t=f.teams.find(t=>t.teamId===teamId);return pool.length===10&&t?.players?.length===11&&pool.every(p=>t.players.some(q=>q.playerId===p.playerId));}))continue;
  selected.set(id,{commit,availableAt,prediction:p});
 }
}
assert.equal(selected.size,3,'Missing verifiable pre-match official archive');
const games=[];
for(const id of targets){
 const source=selected.get(id),actual=byId.get(id);assert.equal(actual.status,'finished');
 const history=read(source.commit,'data/normalized/matches.json'),match=history.find(m=>m.id===id),official=read(source.commit,'data/sources/official-lineups-2026-27.json');
 const probable=read(source.commit,'data/sources/probable-lineups-md13-2026-27.json');
 const squads=new Map([actual.homeTeam,actual.awayTeam].map(teamId=>[teamId,{players:read(source.commit,`data/teams/${teamId}.json`).squad}]));
 const profiles=read(source.commit,'data/normalized/team-matchup-profiles-2026-27.json');
 const clone=structuredClone(source.prediction),kickoff=toKickoffUtc(actual);
 apply({prediction:clone,match,matches:history,squads,officialLineups:official,probableLineups:probable,teamMatchupProfiles:new Map(profiles.profiles.map(p=>[p.teamId,p])),
   policy:{enabled:true,fixtureIds:[id]},now:new Date(kickoff-1)});
 const rows=[],excluded=[];
 for(const p of source.prediction.shooters.allPlayers){
  const side=p.teamId===actual.homeTeam?'home':'away',hits=(actual.playerStats?.[side]||[]).filter(o=>o.playerId===p.playerId),updated=clone.shooters.allPlayers.find(q=>q.playerId===p.playerId&&q.teamId===p.teamId);
  if(hits.length!==1||hits[0].starter!==true||!Number.isInteger(hits[0].shots)||!Number.isFinite(updated.projectedShots)){excluded.push({playerId:p.playerId,reason:updated.shotsBudgetReason||'NO_UNIQUE_STARTER_OBSERVATION'});continue;}
  const observed=hits[0],original=p.shotProbabilities,revised=updated.shotProbabilities;
  const thresholds=[['over05',1],['over15',2],['over25',3]].map(([key,threshold])=>({threshold,original:original[key],revised:revised[key],y:Number(observed.shots>=threshold)}));
  rows.push({playerId:p.playerId,name:p.name,teamId:p.teamId,actualShots:observed.shots,originalShots:p.projectedShots,revisedShots:updated.projectedShots,
    originalMinutes:p.expectedMinutes,revisedMinutes:updated.expectedMinutes,actualMinutes:observed.minutes,thresholds,
    originalBrier:mean(thresholds.map(t=>(t.original-t.y)**2)),revisedBrier:mean(thresholds.map(t=>(t.revised-t.y)**2))});
 }
 const metrics={players:rows.length,originalMAE:round(mean(rows.map(r=>Math.abs(r.originalShots-r.actualShots)))),revisedMAE:round(mean(rows.map(r=>Math.abs(r.revisedShots-r.actualShots)))),
  originalBrier:round(mean(rows.map(r=>r.originalBrier))),revisedBrier:round(mean(rows.map(r=>r.revisedBrier))),
  thresholds:Object.fromEntries([1,2,3].map(t=>{const rs=rows.flatMap(r=>r.thresholds.filter(q=>q.threshold===t));return [t,{n:rs.length,originalBrier:round(mean(rs.map(r=>(r.original-r.y)**2))),revisedBrier:round(mean(rs.map(r=>(r.revised-r.y)**2)))}];}))};
 games.push({matchId:id,date:actual.date,score:actual.score,archive:{commit:source.commit,availableAt:source.availableAt,predictionGeneratedAt:source.prediction.generatedAt,kickoffAt:new Date(kickoff).toISOString()},
   metrics,excluded,teams:clone.shooters.starterSubstituteBudget.teams.map(t=>({teamId:t.teamId,status:t.status,reason:t.reason,starterShots:t.budget?.starterShots,substituteShots:t.budget?.substituteShots})),
   examples:[...rows].sort((a,b)=>(a.revisedBrier-a.originalBrier)-(b.revisedBrier-b.originalBrier)).slice(0,3),rows});
}
for(const[f,h]of Object.entries(receipts))assert.equal(hash(fs.readFileSync(path.join(root,f))),h);
const report={generatedAt:new Date().toISOString(),productionChanged:false,retrospectiveSimulation:true,independentValidation:false,
 method:'Apply the new current 4.16 conditional-start joint shot budget to the last verifiable pre-match archived forecast matching official XIs. Only archived pre-match history and rosters enter the model; current results are evaluation-only.',
 caveats:['Model was designed after these results existed; this is a counterfactual, not a real published forecast.','Brier averages three correlated individual shot thresholds per player; not betting win rate.','No DUO probabilities or certified settlements, no new selections, odds, or historical replacements.','1X2, exact score, team totals and SOT model are unchanged.'],games,archives,protectedHashes:receipts};
const out=path.join(root,'output/md13-finished-budget-comparison');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'latest.json'),JSON.stringify(report,null,2)+'\n');
const lines=['# Simulazione retrospettiva MD13', '',report.method,'','| Gara | Giocatori | MAE tiri prima | MAE dopo | Brier prima | Brier dopo |','|---|---:|---:|---:|---:|---:|',...games.map(g=>`| ${g.matchId} | ${g.metrics.players} | ${g.metrics.originalMAE} | ${g.metrics.revisedMAE} | ${g.metrics.originalBrier} | ${g.metrics.revisedBrier} |`),'',...report.caveats.map(s=>`- ${s}`),'','Giocatori, soglie, archivi prepartita e controlli di invarianza in latest.json.'];fs.writeFileSync(path.join(out,'latest.md'),lines.join('\n')+'\n');
console.log(JSON.stringify({games:games.map(({rows,...g})=>g),output:'output/md13-finished-budget-comparison/latest.md'}));
