'use strict';
// Build explicit dated assumptions from pre-existing canonical XIs only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {canonicalTeam}=require('./champions/current-season-offline');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const calendar=read('data/normalized/champions-league-2026-27.json'),squads=read('data/normalized/champions-registered-squads-2026-27.json'),stats=read('data/normalized/champions-player-stats-2026-27.json');
const cutoff='2026-12-08T00:00:00.000Z',records=[];
for(const name of fs.readdirSync('data/sources').filter(n=>/^champions-(probable|official)-formations-md0[1-5]-2026-27\.json$/.test(n))){const data=read('data/sources/'+name);for(const team of data.teams||[]){const fixture=calendar.fixtures.find(f=>f.id===team.fixtureId);if(fixture&&fixture.date<cutoff.slice(0,10)&&team.starters?.length===11)records.push({team,date:fixture.date,path:'data/sources/'+name});}}
const identity=(p,teamId,rt,ct)=>{const r=rt.players.find(r=>r.id===(p.playerId||p.id));assert(r,'Missing registered identity '+teamId+':'+(p.playerId||p.id));const c=ct.players.find(c=>c.id===r.id);return {sourceName:r.name,canonicalName:r.name,playerId:r.id,registeredPlayerId:r.id,providerPlayerId:r.providerIds?.espn||c?.providerPlayerId||null,stablePlayerId:teamId+':'+r.id,uefaPlayerId:r.uefaPlayerId,uefaRole:r.position,identityStatus:'exact-canonical-registered-id',shirtNumber:p.shirtNumber??null};};
const teams=calendar.fixtures.filter(f=>f.matchday===6).flatMap(f=>['home','away'].map(venue=>{
 const teamName=f[venue+'Team'],rt=squads.teams.find(t=>t.team===teamName);assert(rt,teamName);const teamId=canonicalTeam(rt.id),ct=stats.teams.find(t=>t.id===teamId);assert(ct);
 const previous=records.filter(r=>canonicalTeam(r.team.teamId)===teamId).sort((a,b)=>b.date.localeCompare(a.date)||Number(b.team.status==='official')-Number(a.team.status==='official'))[0];assert(previous,teamId);
 const starters=previous.team.starters.map(p=>identity(p,teamId,rt,ct)),ids=new Set(starters.map(p=>p.playerId));assert.equal(ids.size,11);
 return {fixtureId:f.id,venue,teamId,team:teamName,status:'probable',formation:previous.team.formation,rawLine:previous.team.rawLine,lineupBasis:'last-available-XI-user-authorized-provisional',referenceFixtureId:previous.team.fixtureId,referenceDate:previous.date,referenceInput:previous.path,benchStatus:'full-squad-pending-callups',starters,bench:rt.players.filter(p=>!ids.has(p.id)).map(p=>identity(p,teamId,rt,ct)),unavailable:[],suspended:[],doubtful:[],caution:[],coach:previous.team.coach||null};
}));
const data={schemaVersion:1,competition:'champions',season:'2026-27',matchday:6,status:'probable',generatedAt:new Date().toISOString(),evidenceCutoff:cutoff,source:{provider:'existing-canonical-dated-XI-reference',consultedAt:new Date().toISOString(),note:'Reconstruction requested after some kickoffs. Prior XIs are dated assumptions, never current probable or official XIs. No live information consulted.'},teams};
fs.writeFileSync('data/sources/champions-probable-formations-md06-2026-27.json',JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify({teams:teams.length,referencePlayers:teams.reduce((n,t)=>n+t.starters.length,0),cutoff}));
