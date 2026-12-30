import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {shirtNumberAt} from '../js/pages/reading-detail/shirt-numbers.mjs';
import {loadEvidence,individualPlayers} from '../js/pages/reading-detail/evidence.mjs';
import {setReadingArtifacts} from '../js/pages/reading-detail/projected-artifacts.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sourceFile='data/sources/team-pages/shirt-numbers-2026-27.json',source=read(sourceFile);
const recovery=read('data/sources/team-pages/shirt-number-recovery-2026-12-30.json');
const official=read('data/sources/official-lineups-2026-27.json');
assert.equal(recovery.players.filter(p=>p.reason==='missing-roster-number').length,19);
assert.equal(recovery.players.filter(p=>p.reason==='missing-reading-history').length,15);
let verifiedEvidence=0;
for(const p of recovery.players){
 for(const e of p.evidence){
  assert(fs.existsSync(e.rawSnapshot),e.rawSnapshot);
  if(e.sha256){const b=fs.readFileSync(e.rawSnapshot),raw=e.rawSnapshot.endsWith('.gz')?zlib.gunzipSync(b):b;assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);}
  if(e.fixtureId){const fixture=official.fixtures.find(f=>f.matchId===e.fixtureId),team=fixture.teams.find(t=>t.teamId===p.teamId);assert.equal(fixture.date,e.documentDate);assert([...team.players,...(team.substitutes||[])].some(q=>q.playerId===p.playerId&&q.shirtNumber===p.shirtNumber));}
  verifiedEvidence++;
 }
 assert.equal(shirtNumberAt(source,p.teamId,p.playerId,'2026-12-30'),p.shirtNumber);
 const first=[...p.history].sort((a,b)=>a.documentDate.localeCompare(b.documentDate))[0];
 const previous=new Date(first.documentDate+'T00:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
 assert.equal(shirtNumberAt(source,p.teamId,p.playerId,previous.toISOString().slice(0,10)),null,'No current-number backdating: '+p.playerId);
 assert.equal(shirtNumberAt(source,'other-team',p.playerId,'2027-01-02'),null);
 if(p.rosterRequired===false)continue;
 const team=read(`data/teams/${p.teamId}.json`),ui=read(`data/generated/team-pages/${p.teamId}-squad.json`),profile=read(`data/players/${p.teamId}/${p.playerId}.json`);
 assert.equal(team.squad.find(q=>q.id===p.playerId).shirtNumber,p.shirtNumber);
 assert.equal(ui.players.find(q=>q.id===p.playerId).shirtNumber,p.shirtNumber);
 assert.equal(profile.shirtNumber,p.shirtNumber);
}
let rosterPlayers=0,projections=0;
for(const t of read('data/teams/index.json').teams)for(const p of read(`data/teams/${t.id}.json`).squad){assert(Number.isInteger(p.shirtNumber)&&p.shirtNumber>0&&p.shirtNumber<100);assert.equal(shirtNumberAt(source,t.id,p.id,'2026-12-30'),p.shirtNumber);rosterPlayers++;}
for(const name of fs.readdirSync('data/generated/readings/matches').filter(n=>n.endsWith('.json'))){
 const ui=read('data/generated/readings/matches/'+name),projected=ui.artifacts?.[sourceFile];if(!projected)continue;
 const match=ui.matches.find(m=>m.id===name.slice(0,-5)),ids=[match.homeTeam,match.awayTeam];
 assert.deepEqual(projected.numberHistory,source.numberHistory.filter(p=>ids.includes(p.teamId)),name);
 for(const id of ids){const roster=ui.artifacts[`data/teams/${id}.json`]?.squad;if(!roster)continue;const team=read(`data/teams/${id}.json`);for(const p of roster)assert.equal(p.shirtNumber,team.squad.find(q=>q.id===p.id)?.shirtNumber,name+' '+p.id);}
 projections++;
}
// Exercise the real join for both starters and bench, including all 15 supplements.
const originalFetch=globalThis.fetch;globalThis.fetch=async url=>({ok:true,json:async()=>read(fileURLToPath(url))});
try{
 setReadingArtifacts(null);
 const directory=read('data/teams/index.json');
 for(const teamId of [...new Set(recovery.players.map(p=>p.teamId))]){
  const side=directory.teams.find(t=>t.id===teamId),opponent=directory.teams.find(t=>t.id!==teamId),players=recovery.players.filter(p=>p.teamId===teamId).map(p=>({playerId:p.playerId,currentName:p.playerName}));
  for(const bench of [false,true]){
   const lineup={status:'reference',players:bench?[]:players,bench:bench?players:[]};
   const model={competition:'serie-a',fixture:{id:'shirt-number-regression',matchday:38,date:null,matchdayDate:'2027-05-30'},home:side,away:opponent,analysis:{teamDirectory:directory,lineups:[{lineup},{lineup:{status:'reference',players:[]}}]}};
   const evidence=await loadEvidence(model,{benchForecasts:false}),rows=individualPlayers(model,evidence);
   for(const p of players){const expected=recovery.players.find(q=>q.teamId===teamId&&q.playerId===p.playerId);assert.equal(rows.find(q=>q.id===p.playerId).number,expected.shirtNumber,teamId+' '+p.playerId+' '+bench);}
  }
 }
}finally{globalThis.fetch=originalFetch;setReadingArtifacts(null);}
console.log(JSON.stringify({rosterPlayers,recoveredNumbers:19,recoveredReadingHistories:15,additionalProbableNumbers:recovery.additionalProbableNumbers,verifiedEvidence,projections,starterAndBenchJoins:'PASS',futureUndatedFixtures:'PASS',dateIsolation:'PASS'}));
