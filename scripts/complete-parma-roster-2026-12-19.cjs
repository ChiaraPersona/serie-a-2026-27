'use strict';
process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');};
const out='output/parma-roster-completion-2026-12-19';fs.mkdirSync(out,{recursive:true});
const html=fs.readFileSync('data/raw/player-identities/2026-12-19-parma/league.html','utf8').replace(/\\+"/g,'"');
const league=html.split('{"seasonId":').slice(1).map(chunk=>{const get=k=>chunk.match(new RegExp('"'+k+'":"([^"\\n]*)"'))?.[1];return {id:get('playerId'),name:get('shirtName'),birth:get('dateOfBirth'),nationality:get('nationality'),number:Number(get('bibNumber')),role:get('roleLabel')};}).filter(p=>p.id);
const specs=[['abdou-salam-konate','Abdou-Salam Konaté','Abdou Salam Konaté'],['vincent-sierro','Vincent Sierro','Vincent Sierro'],['alessandro-mazzocchi','Alessandro Mazzocchi','Alessandro Mazzocchi'],['djibril-diallo','Djibril Diallo','Djibril Diallo'],['ludovico-varali','Ludovico Varali','Ludovico Varali'],['karlo-pajsar','Karlo Pajsar','Karlo Pajsar'],['gabriele-casentini','Gabriele Casentini','Gabriele Casentini']];
const roles={Goalkeeper:'Portiere',Defender:'Difensore',Midfielder:'Centrocampista',Forward:'Attaccante'},nationalities={Italy:'Italia',Switzerland:'Svizzera',Croatia:'Croazia',Senegal:'Senegal'};
const matches=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.season==='2026-27'&&m.status==='finished'&&m.date<'2026-12-19'&&[m.homeTeam,m.awayTeam].includes('parma'));
assert.equal(matches.length,15);
for(const m of matches){const side=m.homeTeam==='parma'?'home':'away';assert.equal(m.playerStats[side].filter(p=>p.starter===true).length,11);assert.equal(m.playerStats[side].length,11+(m.substitutions||[]).filter(s=>s.team==='parma').length);assert(m.playerStats[side].every(p=>Number.isFinite(p.shots)&&Number.isFinite(p.shotsOnTarget)));}
const sourceFile='data/sources/team-pages/verified-roster-supplements-2026-27.json',source=read(sourceFile);
const evidence={provider:'Lega Serie A',url:'https://www.legaseriea.it/team/PARMA/squad',rawSnapshot:'data/raw/player-identities/2026-12-19-parma/league.html',retrievedAt:new Date().toISOString()};
const fields=['goals','assists','shots','shotsOnTarget','foulsCommitted','foulsWon','tackles','interceptions','clearances','duels','duelsWon','saves','offsides','keyPasses'];
const players=specs.map(([id,label,name])=>{
 const rows=league.filter(p=>p.name===label);assert.equal(rows.length,1,label);const l=rows[0];
 const observations=matches.flatMap(m=>m.playerStats[m.homeTeam==='parma'?'home':'away'].filter(p=>p.playerId===id));
 const totals={appearances:observations.length,starts:observations.filter(p=>p.starter===true).length,substituteAppearances:observations.filter(p=>p.starter===false).length,minutes:observations.reduce((s,p)=>s+p.minutes,0)};
 for(const field of fields)totals[field]=observations.every(p=>Number.isFinite(p[field]))?observations.reduce((s,p)=>s+p[field],0):null;
 totals.per90=Object.fromEntries(fields.map(k=>[k,totals.minutes&&totals[k]!==null?Number((totals[k]*90/totals.minutes).toFixed(2)):null]));
 const sources=[evidence,...matches.filter(m=>m.playerStats[m.homeTeam==='parma'?'home':'away'].some(p=>p.playerId===id)).map(m=>({provider:m.resultSource?.provider||'archived-match-report',url:m.resultSource?.url||m.resultSource?.sourceUrl||null,matchId:m.id,retrievedAt:m.resultSource?.retrievedAt||null}))];
 return {schemaVersion:1,id,name,providerIds:{legaseriea:l.id},currentTeam:'Parma',currentSeason:'2026/27',role:roles[l.role],detailedRole:roles[l.role],detailedRoles:[roles[l.role]],dateOfBirth:l.birth.slice(0,10),age:2026-Number(l.birth.slice(0,4))-(l.birth.slice(5,10)>'12-19'?1:0),nationality:nationalities[l.nationality]||l.nationality||null,shirtNumber:l.number,heightCm:null,weightKg:null,preferredFoot:null,marketValue:null,status:observations.length?'da verificare':'primavera',previousSeason:{season:'2025/26',entries:[],totals:null,totalsByCompetition:null},currentSeasonStatistics:{season:'2026/27',competition:'Serie A',asOf:'2026-12-18',totals,coverage:{teamMatches:15,verifiedAppearanceReports:15,matchIds:matches.map(m=>m.id),method:'complete-canonical-match-reports',youthCompetitionsIncluded:false},sources},sources,dataQuality:{status:'partial',uncertainAssociation:false,associationMethod:'exact-league-squad-player-id-and-canonical-match-id',note:'Identità verificata e statistiche Serie A ricavate dai 15 referti prepartita. Storico 2025/26 e dati anagrafici non verificati restano N/D.'}};
});
source.teams.parma={...(source.teams.parma||{}),players:[...(source.teams.parma?.players||[]).filter(p=>!players.some(n=>n.id===p.id)),...players]};write(sourceFile,source);
const protectedPaths=['data/normalized/predictions.json','data/normalized/reading-md16-market-catalog.json','data/normalized/schedina-md16.json','data/normalized/matches.json'];
const protectedBytes=new Map(protectedPaths.map(p=>[p,fs.readFileSync(p)]));
const oldTeam=read('data/teams/parma.json'),oldUi=read('data/generated/team-pages/parma-squad.json');
// Invoke the canonical integration builder, then retain only Parma's requested delta.
const backups=new Map(),walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else backups.set(p,fs.readFileSync(p));}};
for(const d of ['data/teams','data/players','data/generated/team-pages','data/schemas'])walk(d);
try{cp.execFileSync(process.execPath,['--experimental-require-module','scripts/team-pages/build.js'],{stdio:'inherit'});}finally{for(const [p,b]of backups)fs.writeFileSync(p,b);}
const merge=require('./team-pages/verified-roster-supplements.cjs').mergeVerifiedRoster;
const squad=merge('parma',oldTeam.squad,source);write('data/teams/parma.json',{...oldTeam,squad});write('data/generated/team-pages/parma-squad.json',{...oldUi,players:squad});for(const p of players)write('data/players/parma/'+p.id+'.json',p);
const officialFile='data/sources/official-lineups-2026-27.json',official=read(officialFile),fixture=official.fixtures.find(f=>f.matchId==='sassuolo-parma-2026-27-md-16');
for(const p of fixture.teams.find(t=>t.teamId==='parma').substitutes){const id=p.shirtNumber===70?'djibril-diallo':p.shirtNumber===73?'ludovico-varali':null;if(!id)continue;const member=players.find(p=>p.id===id);p.playerId=id;p.currentName=member.name;p.identityStatus='resolved-canonical';p.role=member.role;}
fixture.identityNotes=[];write(officialFile,official);
const indexFile='data/teams/index.json',index=read(indexFile);index.officialLineups[fixture.matchId+':parma'].substitutes=fixture.teams.find(t=>t.teamId==='parma').substitutes.map(p=>p.currentName);write(indexFile,index);
// Current leaderboards already contain match totals; restore the missing role
// association without changing rankings, totals or other teams.
const leaderFile='data/teams/player-leaderboards.json',leaders=read(leaderFile);
function enrich(value){if(!value||typeof value!=='object')return;if(Array.isArray(value)){for(const row of value)enrich(row);return;}const player=players.find(p=>p.id===value.id);if(player&&value.currentTeamId==='parma')value.role=player.role;for(const child of Object.values(value))enrich(child);}
enrich(leaders);write(leaderFile,leaders);
for(const [p,b]of protectedBytes)assert(fs.readFileSync(p).equals(b),'Protected data changed: '+p);
write(out+'/audit.json',{asOf:'2026-12-18',teamMatches:15,players:players.map(p=>({id:p.id,role:p.role,totals:p.currentSeasonStatistics.totals})),rosterPlayers:squad.length,allMatchShotsAndSotObserved:true,unrelatedTeamsRestored:true,forecastsAndOddsUnchanged:true,individualBudgetLimitation:'Individual projections require complete role-minute and rate budgets; observed totals remain factual. See output/parma-defensive-substitutes-2026-12-19/audit.json for verified bench history and dismissal-aware replaceable-minute conditioning.'});
console.log('PASS Parma: seven missing canonical profiles integrated; other squads and forecasts preserved');
