'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p)),digest=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const data=read('data/generated/champions-shared-scenarios.json'),calendar=read('data/normalized/champions-league-2026-27.json');
const before=read('output/champions-md06-initial/baseline.json');
const fixtures=data.fixtures.filter(f=>f.matchday===6);assert.equal(fixtures.length,18);
for(const f of data.fixtures.filter(f=>f.matchday!==6))assert.equal(digest(f),before.scenarios.find(p=>p.fixtureId===f.fixtureId)?.sha256,f.fixtureId+' outside scope');
for(const item of before.protectedFiles)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(item.path)).digest('hex'),item.sha256,item.path);
for(const f of fixtures){
 const match=calendar.fixtures.find(c=>c.id===f.fixtureId);assert(match&&match.status==='scheduled');
 assert.equal(f.resultModel.type,'OPTA_CLUB_RATING_RESULT');assert.equal(f.resultModel.statisticallyValidated,false);
 assert.equal(f.resultModel.features.extraLeagueBonus,false);assert.equal(f.provenance.lineupsApplied,false);
 assert(f.europeanReading.applied);assert.equal(f.status,'preliminary');
 assert(Math.abs(Object.values(f.probabilities).reduce((a,b)=>a+b,0)-100)<1e-8);
 assert(Math.abs(f.scoreDistribution.reduce((n,s)=>n+s.probability,0)-1)<1e-8);
 for(const [key,fn]of [['home',s=>s.home>s.away],['draw',s=>s.home===s.away],['away',s=>s.home<s.away]])assert(Math.abs(f.scoreDistribution.filter(fn).reduce((n,s)=>n+s.probability,0)*100-f.probabilities[key])<1e-8);
 for(const side of ['home','away'])assert(Math.abs(f.scoreDistribution.reduce((n,s)=>n+s[side]*s.probability,0)-f.expectedGoals[side])<=.0051);
 assert(f.dataQuality.latestMatchDates.every(d=>!d||d<data.generatedAt));
}
const report={status:'PASS',matchday:6,fixtures:18,asOf:data.generatedAt,unrelatedScenariosPreserved:data.fixtures.length-18,protectedFiles:before.protectedFiles.length,
 readings:fixtures.map(f=>({fixtureId:f.fixtureId,fixture:`${f.homeTeam} – ${f.awayTeam}`,date:f.date,kickoff:f.kickoff,status:f.status,expectedGoals:{home:f.expectedGoals.home,away:f.expectedGoals.away},centralScore:f.scoreForecast.display[0]?.score,missing:f.dataQuality.missing,teamSamples:f.dataQuality.teamSamples}))};
fs.writeFileSync('output/champions-md06-initial/verification.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,fixtures:18,unrelatedScenariosPreserved:report.unrelatedScenariosPreserved,protectedFiles:report.protectedFiles}));
