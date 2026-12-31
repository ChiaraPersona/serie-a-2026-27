const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const evidence=read('data/sources/serie-a-ritardi-completion-2026-12-30.json'),source=read('data/sources/match-results-2026-27.json'),matches=read('data/normalized/matches.json');
assert.equal(evidence.absences.length,6);assert.equal(evidence.teamXg.length,5);
const udinese=matches.filter(m=>m.status==='finished'&&[m.homeTeam,m.awayTeam].includes('udinese'));
assert.equal(udinese.length,16);let appearances=0,absences=0;
for(const m of udinese){const side=m.homeTeam==='udinese'?'home':'away',p=m.playerStats[side].find(p=>p.playerId==='bayo-youssouf');if(p){assert(p.minutes>0);assert.equal(p.goals,0);appearances++;}else{assert(m.didNotPlay[side].some(p=>p.playerId==='bayo-youssouf'));absences++;}}
assert.equal(appearances,10);assert.equal(absences,6);
for(const e of evidence.absences){const n=matches.find(m=>m.id===e.matchId),s=source.matches.find(m=>m.matchId===e.matchId),side=n.homeTeam==='udinese'?'home':'away';for(const m of [s,n])assert(m.didNotPlay[side].some(p=>p.playerId==='bayo-youssouf'));assert(e.url&&e.corroboration&&e.rawFile);}
for(const e of evidence.teamXg)for(const side of ['home','away']){assert.equal(matches.find(m=>m.id===e.matchId).teamStats[side].expectedGoals,e.expectedGoals[side]);assert.equal(source.matches.find(m=>m.matchId===e.matchId).teamStats[side].expectedGoals,e.expectedGoals[side]);}
const teams=new Set(matches.map(m=>m.homeTeam));assert.equal(teams.size,20);
for(const id of teams){const history=matches.filter(m=>m.status==='finished'&&(m.homeTeam===id||m.awayTeam===id));assert.equal(history.length,16);assert(history.every(m=>Number.isFinite(m.teamStats[m.homeTeam===id?'away':'home'].expectedGoals)));}
const profiles=read('data/generated/schedina-ritardi-2026-27.json').rounds['17'].categories.goals;
const bayo=profiles.find(p=>p.playerId==='bayo-youssouf');assert.equal(bayo.drought.appearances,10);assert.equal(bayo.drought.status,'season');assert.equal(bayo.drought.evidence.length,10);
for(const p of profiles){assert.equal(p.opponentXg.coveredMatches,16);assert.equal(p.opponentXg.playedMatches,16);assert.equal(p.opponentXg.goalsCoveredMatches,16);}
const baseline=read('output/ritardi-completion/baseline.json');
for(const [p,h] of Object.entries(baseline.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),h,p);
function stripped(m,id){const c=structuredClone(m);if(evidence.absences.some(e=>e.matchId===id))for(const side of ['home','away'])if(c.didNotPlay?.[side])c.didNotPlay[side]=c.didNotPlay[side].filter(p=>!(p.playerId==='bayo-youssouf'&&p.evidenceFile==='data/sources/serie-a-ritardi-completion-2026-12-30.json'));if(evidence.teamXg.some(e=>e.matchId===id)){for(const side of ['home','away'])c.teamStats[side].expectedGoals=null;delete c.statisticalSupplements;const cv=c.coverage||c.resultCoverage;if(cv)delete cv.note;}return c;}
for(const [after,before,key] of [[matches,baseline.normalized,'id'],[source.matches,baseline.source.matches,'matchId']])for(let i=0;i<after.length;i++)assert.deepEqual(stripped(after[i],after[i][key]),stripped(before[i],before[i][key]));
console.log('PASS Bayo: 10 presenze senza gol, 6 assenze documentate; tutte le 20 squadre a 16/16; scope canonico, pronostici, quote e formazioni preservati');
