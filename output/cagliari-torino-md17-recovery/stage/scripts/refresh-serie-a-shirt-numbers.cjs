'use strict';
// Offline metadata integration. Never invokes a forecast, lineup or market builder.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),numberFile='data/sources/team-pages/shirt-numbers-2026-27.json';
const recoveryFile='data/sources/team-pages/shirt-number-recovery-2026-12-30.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function write(file,data,compact=false){const text=JSON.stringify(data,null,compact?0:2)+'\n',target=path.join(root,file);if(fs.readFileSync(target,'utf8')!==text)fs.writeFileSync(target,text);}

function refreshReadingNumbers(){
 const numbers=read(numberFile),folder='data/generated/readings/matches',changed=[];
 const squads=new Map(read('data/teams/index.json').teams.map(t=>[t.id,read(`data/teams/${t.id}.json`)]));
 for(const name of fs.readdirSync(path.join(root,folder)).filter(f=>f.endsWith('.json'))){
  const file=folder+'/'+name,data=read(file),before=JSON.stringify(data),artifacts=data.artifacts;
  if(!artifacts?.[numberFile])continue;
  // Keep the original artifact's exact team scope, including archived fixtures.
  const match=data.matches?.find(m=>m.id===name.slice(0,-5));
  const ids=new Set(match?[match.homeTeam,match.awayTeam]:artifacts[numberFile].numberHistory.map(p=>p.teamId));
  artifacts[numberFile]={numberHistory:numbers.numberHistory.filter(p=>ids.has(p.teamId))};
  for(const id of ids){
   const roster=artifacts[`data/teams/${id}.json`]?.squad;if(!roster)continue;
   const byId=new Map((squads.get(id)?.squad||[]).map(p=>[p.id,p]));
   for(const p of roster){const canonical=byId.get(p.id);if(canonical&&Object.hasOwn(canonical,'shirtNumber'))p.shirtNumber=canonical.shirtNumber;}
  }
  if(JSON.stringify(data)!==before){write(file,data,true);changed.push(name.slice(0,-5));}
 }
 const shared=require('./build-reading-shared-data.cjs').build();
 return {fixturesUpdated:changed.length,fixtureIds:changed,shared};
}

function integrate(){
 const recovery=read(recoveryFile),numbers=read(numberFile),teamIds=[...new Set(recovery.players.map(p=>p.teamId))];
 const squads=new Map(teamIds.map(id=>[id,read(`data/teams/${id}.json`)]));
 const checkedEvidence=new Set();
 for(const p of recovery.players){
  if(p.rosterRequired===false){
   const probable=read('data/sources/probable-lineups-md17-2026-27.json');
   assert(probable.teams.some(t=>t.teamId===p.teamId&&t.players.some(q=>q.playerId===p.playerId)),`${p.teamId}:${p.playerId}`);
  }else assert.equal(squads.get(p.teamId).squad.filter(q=>q.id===p.playerId).length,1,`${p.teamId}:${p.playerId}`);
  assert(Number.isInteger(p.shirtNumber)&&p.shirtNumber>=1&&p.shirtNumber<=99);
  assert(p.history.length&&p.evidence.length);
  for(const e of p.evidence)if(e.sha256&&!checkedEvidence.has(e.rawSnapshot)){
   const bytes=fs.readFileSync(path.join(root,e.rawSnapshot)),raw=e.rawSnapshot.endsWith('.gz')?zlib.gunzipSync(bytes):bytes;
   assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256,e.rawSnapshot);checkedEvidence.add(e.rawSnapshot);
  }
  for(const row of p.history)assert(p.evidence[row.evidenceIndex]?.documentDate===row.documentDate);
  const dates=[...p.history].sort((a,b)=>a.documentDate.localeCompare(b.documentDate));
  // Store the first dated proof for each distinct number. All confirmations stay internal.
  const seen=new Set();
  for(const h of dates){
   if(seen.has(h.shirtNumber))continue;seen.add(h.shirtNumber);
   const e=p.evidence[h.evidenceIndex],row={teamId:p.teamId,playerId:p.playerId,playerName:p.playerName,shirtNumber:h.shirtNumber,documentDate:h.documentDate,provider:e.provider,sourceUrl:e.sourceUrl,sourceName:e.sourceName||p.playerName,rawSnapshot:e.rawSnapshot,...(e.page?{page:e.page}:{}),...(e.fixtureId?{fixtureId:e.fixtureId}:{}),assignmentScope:p.assignmentScope,evidenceFile:recoveryFile};
   const existing=numbers.numberHistory.find(q=>q.teamId===p.teamId&&q.playerId===p.playerId&&q.documentDate===h.documentDate);
   if(existing)assert.equal(existing.shirtNumber,h.shirtNumber);else numbers.numberHistory.push(row);
  }
  const latest=[...numbers.numberHistory].filter(q=>q.teamId===p.teamId&&q.playerId===p.playerId).sort((a,b)=>b.documentDate.localeCompare(a.documentDate))[0];
  const current=numbers.players.findIndex(q=>q.teamId===p.teamId&&q.playerId===p.playerId);
  if(current<0)numbers.players.push({...latest});else {assert.equal(numbers.players[current].shirtNumber,p.shirtNumber);}
 }
 const known=new Set(numbers.players.map(p=>`${p.teamId}:${p.playerId}`));
 numbers.rosterPlayersWithoutMatch=numbers.rosterPlayersWithoutMatch.filter(p=>!known.has(`${p.teamId}:${p.playerId}`));
 numbers.unmatchedDocumentPlayers=numbers.unmatchedDocumentPlayers.filter(p=>!recovery.players.some(q=>q.teamId===p.teamId&&q.evidence.some(e=>e.sourceName===p.name&&e.sourceUrl===numbers.players.find(r=>r.teamId===q.teamId&&r.playerId===q.playerId)?.sourceUrl)));
 numbers.lastRecovery={verifiedAt:recovery.verifiedAt,evidenceFile:recoveryFile,recoveredNumbers:19,recoveredReadingHistories:15,additionalProbableNumbers:recovery.additionalProbableNumbers||0};
 numbers.historicalNumberConflicts=recovery.historicalNumberConflicts;
 write(numberFile,numbers);
 for(const id of teamIds){
  const team=squads.get(id),rows=recovery.players.filter(p=>p.teamId===id&&p.rosterRequired!==false),byId=new Map(rows.map(p=>[p.playerId,p.shirtNumber]));
  if(!rows.length)continue;
  for(const p of team.squad)if(byId.has(p.id)){
   assert(p.shirtNumber==null||p.shirtNumber===byId.get(p.id),`Conflicting roster number: ${id}:${p.id}`);
   p.shirtNumber=byId.get(p.id);
  }
  write(`data/teams/${id}.json`,team);
  const uiFile=`data/generated/team-pages/${id}-squad.json`,ui=read(uiFile);
  for(const p of ui.players)if(byId.has(p.id))p.shirtNumber=byId.get(p.id);
  write(uiFile,ui);
  for(const row of rows){const file=`data/players/${id}/${row.playerId}.json`;if(!fs.existsSync(path.join(root,file)))continue;const p=read(file);p.shirtNumber=row.shirtNumber;write(file,p);}
 }
 return {recoveredNumbers:19,recoveredReadingHistories:15,additionalProbableNumbers:recovery.additionalProbableNumbers||0,...refreshReadingNumbers()};
}
module.exports={integrate,refreshReadingNumbers};
if(require.main===module){const {fixtureIds,...summary}=integrate();console.log(JSON.stringify(summary));}
