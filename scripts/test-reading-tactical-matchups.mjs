import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildTacticalMatchups,documentedProblemMarkup as tacticalMatchupsMarkup,tacticalSample,currentTacticalRecords} from '../js/pages/reading-detail/tactical-matchups.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const fixtures=read('data/normalized/matches.json').filter(f=>f.competition==='serie-a'),styles=read('data/normalized/team-style-profiles.json'),teams=read('data/teams/index.json').teams;
const make=f=>({competition:'serie-a',fixture:f,home:{id:f.homeTeam,name:teams.find(t=>t.id===f.homeTeam)?.name||f.homeTeam},away:{id:f.awayTeam,name:teams.find(t=>t.id===f.awayTeam)?.name||f.awayTeam}});
const currentTactics=read('data/generated/current-tactical-evidence-2026-27.json');
const evidence=f=>({analysis:{match:f,matches:fixtures,styles},lineups:[],currentTactics});
let hypotheses=0,observations=0;
for(const fixture of fixtures){
 const model=make(fixture),e=evidence(fixture),data=buildTacticalMatchups(model,e),html=tacticalMatchupsMarkup(model,e);
 assert.equal(data.fixtureId,fixture.id);assert.equal(data.directions.length,2);
 assert(!/Ipotesi di matchup|Matchup specifico|Caratteristica documentata|data-matchup-status="hypothesis"/.test(html));
 assert(!/<svg|data-spatial-direction|rd-spatial-pitch|https?:|WhoScored|StatMuse|Provenienza|Fonti/.test(html));
 assert(!/2025\/26|profili storici/.test(html));
 for(const d of data.directions){
  assert.notEqual(d.defender.id,d.attacker.id);
  for(const o of d.observations){assert(new Set(o.sampleFixtureIds).size>=2);for(const id of o.evidenceIds){const r=currentTactics.records.find(r=>r.id===id);assert.equal(r.scope,'recurring');assert(new Set(r.fixtureIds).size>=2);}}
  for(const h of d.hypotheses){const o=d.observations.find(o=>o.key===h.key);assert(o);assert.deepEqual(h.evidenceIds,o.evidenceIds);assert(h.opponentEvidenceIds.length);}
  for(const id of d.sample.fixtureIds||[]){const f=fixtures.find(f=>f.id===id);assert(f.date<fixture.date);assert.notEqual(id,fixture.id);}
  hypotheses+=d.hypotheses.length;observations+=d.observations.length;
  assert(d.hypotheses.every(h=>h.status==='hypothesis'));assert(d.observations.every(h=>h.status==='observed'));
 }
 // The result and statistics of the target/future cannot explain its prematch matchup.
 const changed=structuredClone(fixtures);
 for(const f of changed.filter(f=>f.date>=fixture.date)){f.score={home:99,away:88};f.teamStats={home:{shots:999,shotsOnTarget:999},away:{shots:999,shotsOnTarget:999}};}
 assert.equal(tacticalMatchupsMarkup(model,{...e,analysis:{...e.analysis,matches:changed}}),html);
}
const bolognaFixture=fixtures.find(f=>f.id==='bologna-juventus-2026-27-md-17');
const bolognaDirection=buildTacticalMatchups(make(bolognaFixture),evidence(bolognaFixture)).directions.find(d=>d.defender.id==='bologna');
assert.equal(bolognaDirection.observations.length,0,'Single Bologna episode remained visible');
const exampleFixture=fixtures.find(f=>f.id==='fiorentina-lazio-2026-27-md-17');
const example=buildTacticalMatchups(make(exampleFixture),evidence(exampleFixture));
assert.equal(example.directions.find(d=>d.defender.id==='fiorentina').observations.length,0,'Single Fiorentina episode remained visible');
assert(example.directions.find(d=>d.defender.id==='lazio').observations.some(o=>o.key==='left-box-entry'&&o.text.includes('prime 14 giornate')));
assert.equal(bolognaDirection.hypotheses.length,0,'Unsided Juventus crosses were used against Bologna right side');
const model={competition:'serie-a',fixture:{id:'target',date:'2026-12-22',season:'2026-27'},home:{id:'def',name:'Difesa'},away:{id:'att',name:'Attacco'}};
const profiles=[{teamId:'def',season:'2025-26',retrievedAt:'2026-08-03',weaknesses:[{id:'difendersi-da-attacchi-sulle-fasce'},{id:'difendere-sui-contropiede'}]},
 {teamId:'att',season:'2025-26',retrievedAt:'2026-08-03',strengths:[{id:'contropiede'}],playingStyle:[{id:'attaccano-dalla-sinistra'}]}];
const e={analysis:{styles:{profiles},matches:[]}};
const direction=buildTacticalMatchups(model,e).directions[0];
assert.equal(direction.observations.length,0);assert.equal(direction.hypotheses.length,0,'Historical profiles must not masquerade as current tactical evidence');
const fact=(id,teamId,kind,category)=>({id,teamId,kind,category,season:'2026-27',claim:'Episodio verificato',scope:'single-match',matchDate:'2026-12-10',availableFrom:'2026-12-11',fixtureIds:[id],competition:'serie-a',evidenceType:'primary-tactical-analysis',mechanisms:category==='wide-right'?['left-box-entry']:category==='wide-left'?['left-box-entry']:[]});
e.currentTactics={season:'2026-27',mechanisms:{'left-box-entry':{title:'Accessi dalla sinistra offensiva',action:'attaccare dalla propria sinistra la destra difensiva avversaria'}},records:[fact('weak','def','weakness','wide-right'),fact('strong','att','strength','wide-left')]};
assert.equal(buildTacticalMatchups(model,e).directions[0].observations.length,0,'An isolated episode became a weakness');
const twoEpisodes=structuredClone(e);twoEpisodes.currentTactics.records.push({...fact('weak-second','def','weakness','wide-right'),matchDate:'2026-12-09'});
assert.equal(buildTacticalMatchups(model,twoEpisodes).directions[0].observations.length,0,'Grouping two single-match records invented recurrence');
const fakeSample=structuredClone(e);fakeSample.currentTactics.records[0].scope='recurring';
assert.equal(buildTacticalMatchups(model,fakeSample).directions[0].observations.length,0,'Recurring label without a multi-match sample was accepted');
e.currentTactics.records[0].scope='recurring';e.currentTactics.records[0].fixtureIds=['weak','weak-second'];
e.currentTactics.records[0].claim='Tendenza documentata su più gare';
const mirrored=buildTacticalMatchups(model,e).directions[0];
assert.match(mirrored.hypotheses[0].text,/propria sinistra la destra difensiva/);
assert.match(mirrored.observations[0].limit,/su più gare/);
// Equal broad categories, unsided crosses and aggregate volumes cannot create a matchup.
const generic=structuredClone(e);generic.currentTactics.records[1].category='wide';generic.currentTactics.records[1].mechanisms=[];
assert.equal(buildTacticalMatchups(model,generic).directions[0].hypotheses.length,0);
const unrelated=structuredClone(e);unrelated.currentTactics.records[1].mechanisms=['other-mechanism'];
assert.equal(buildTacticalMatchups(model,unrelated).directions[0].hypotheses.length,0);
const context=structuredClone(e);context.currentTactics.records[0].evidenceType='reconciled-commentary';
assert.equal(buildTacticalMatchups(model,context).directions[0].observations.length,0);
const otherCompetition=structuredClone(e);otherCompetition.currentTactics.records[1].competition='champions-league';
assert.equal(buildTacticalMatchups(model,otherCompetition).directions[0].hypotheses.length,0);
const stale=structuredClone(e);for(const r of stale.currentTactics.records){r.matchDate='2026-08-01';r.availableFrom='2026-08-02';}
assert.equal(buildTacticalMatchups(model,stale).directions[0].observations.length,0,'Recency must use target date, not latest evidence');
assert.deepEqual(mirrored.hypotheses[0].evidenceIds,mirrored.observations[0].evidenceIds);
assert.deepEqual(mirrored.hypotheses[0].opponentEvidenceIds,['strong']);
assert(mirrored.hypotheses[0].text.includes('Caratteristica documentata di Attacco: Episodio verificato'));
const onlyStats=buildTacticalMatchups(model,{analysis:{matches:Array.from({length:5},(_,i)=>({id:'vol'+i,date:'2026-12-'+(10+i),status:'finished',competition:'serie-a',season:'2026-27',homeTeam:'def',awayTeam:'att',teamStats:{home:{shots:20},away:{shots:20}}}))}});
assert(onlyStats.directions.every(d=>!d.observations.length&&!d.hypotheses.length),'Volumes became a weakness or fallback matchup');
const later=structuredClone(e);later.currentTactics.records[0].availableFrom='2026-12-23';
assert.equal(buildTacticalMatchups(model,later).directions[0].hypotheses.length,0);
const ownFixture=structuredClone(e);ownFixture.currentTactics.records[0].fixtureIds=['target'];
assert.equal(currentTacticalRecords(model,ownFixture,model.home,'weakness').length,0);
const changedCoach=structuredClone(e);changedCoach.spatial={fixtureId:'target',teams:[{teamId:'def',continuity:{changeObserved:true,cycleStart:'2026-12-15'}}]};
assert.equal(currentTacticalRecords(model,changedCoach,model.home,'weakness').length,0);
const undated={...model,fixture:{id:'target',date:null,status:'scheduled',matchday:17}};
const reference=structuredClone(e);reference.currentTactics.verifiedAsOf='2026-12-22';reference.currentTactics.completedMatchdays={'serie-a':16};
assert.equal(buildTacticalMatchups(undated,reference).directions[0].referenceOnly,true);
assert.match(tacticalMatchupsMarkup(undated,reference),/Data della partita N\/D/);
assert.equal(currentTacticalRecords({...undated,fixture:{...undated.fixture,status:'finished'}},reference,model.home,'weakness').length,0);
assert.equal(currentTacticalRecords({...undated,fixture:{...undated.fixture,matchday:16}},reference,model.home,'weakness').length,0);
const poisoned={...model,home:{id:'def',name:'<img src=x onerror=alert(1)>'}};
assert(!tacticalMatchupsMarkup(poisoned,e).includes('<img'));assert(tacticalMatchupsMarkup(poisoned,e).includes('&lt;img'));
const nullMatches=Array.from({length:5},(_,i)=>({id:'m'+i,date:'2026-12-'+(10+i),status:'finished',competition:'serie-a',season:'2026-27',homeTeam:'def',awayTeam:'att',teamStats:{home:{shots:0},away:{shots:null}}}));
const sample=tacticalSample(model,{analysis:{matches:nullMatches}},model.home);
assert.equal(sample.metrics.shotsAgainst.mean,null);assert.equal(sample.metrics.shots.mean,0);
const cl=read('data/normalized/champions-league-2026-27.json'),tactics=read('data/generated/champions-tactical-profiles-2026-27.json');
let champions=0;
for(const f of cl.fixtures){
 const tactical=tactics.fixtures.find(t=>t.fixtureId===f.id),side=name=>({id:tactical?.teams.find(t=>t.team===name)?.teamId||name,name});
 const m={competition:'champions',fixture:f,home:side(f.homeTeam),away:side(f.awayTeam)},ev={analysis:{styles,matches:cl.fixtures},championsTactics:tactical,currentTactics};
 const data=buildTacticalMatchups(m,ev);
 assert.equal(data.directions.length,2);for(const d of data.directions)for(const h of d.hypotheses){assert(d.observations.some(o=>o.key===h.key));assert(h.opponentEvidenceIds.length);}
 assert.equal(!!tacticalMatchupsMarkup(m,ev),data.directions.some(d=>d.observations.length>0));
 for(const d of data.directions)if(d.sample.to)assert(d.sample.to<f.date);
 champions++;
}
console.log(JSON.stringify({passed:true,serieAFixtures:fixtures.length,championsFixtures:champions,observations,hypotheses,
 checks:['single-match and duplicate-sample exclusion','no recurrence inferred by grouping episodes','Lazio multi-match evidence retained, Fiorentina episode excluded','target/future exclusion for every Serie A fixture','no historical-style fallback','left/right mirror from current evidence only','single-match scope and current coach cycle','source availability cutoff','null vs zero','escaped HTML','no public provenance or map','separate Champions samples']},null,2));
