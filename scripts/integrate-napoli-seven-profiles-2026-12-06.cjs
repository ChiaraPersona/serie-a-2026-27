'use strict';
// Descriptive roster integration. No forecast, odds, XI or selection builder.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');process.chdir(root);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,d)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const out='output/napoli-seven-profiles-2026-12-06';fs.mkdirSync(out,{recursive:true});
assert(!fs.existsSync(out+'/verification.json')||process.argv.includes('--refresh'),'Integration already performed; use --refresh after inspecting evidence');
const sourceFile='data/sources/team-pages/verified-roster-supplements-2026-27.json';
const source=read(sourceFile),players=source.teams.napoli.players;
assert.equal(players.length,7);
const protectedPaths=['data/normalized/matches.json','data/normalized/predictions.json','data/normalized/predictions-md14.json','data/normalized/readings.json','data/normalized/reading-md14-market-catalog.json','data/normalized/schedina-md14.json','data/sources/official-lineups-2026-27.json','data/normalized/odds/sisal/serie-a.json'];
const protectedHashes=Object.fromEntries(protectedPaths.map(p=>[p,hash(p)]));
const evidence=(file,url,provider)=>{const raw=fs.readFileSync(file),rawSnapshot=file+'.gz';fs.writeFileSync(rawSnapshot,zlib.gzipSync(raw));return {provider,url,rawSnapshot,sha256:hash(file),retrievedAt:new Date().toISOString()};};
const league=evidence('data/raw/player-identities/2026-12-06/napoli-squad.html','https://www.legaseriea.it/team/napoli/squad','Lega Serie A');
const club=evidence('data/raw/player-identities/2026-12-06/claudio-pugliese.html','https://legacy.sscnapoli.it/dettaglio-giocatore/?id=5043','SSC Napoli');
const appearanceEvidence=evidence('data/raw/player-identities/2026-12-06/napoli-appearances.html','https://www.tuttosport.com/squadra/calcio/napoli/rosa/t459','Tuttosport');
const html=fs.readFileSync('data/raw/player-identities/2026-12-06/napoli-squad.html','utf8').replace(/\\+"/g,'"');
const leaguePlayers=html.split('{"seasonId":').slice(1).map(chunk=>{const get=k=>chunk.match(new RegExp('"'+k+'":"([^"\\n]*)"'))?.[1];return {id:get('playerId'),name:get('shirtName'),birth:get('dateOfBirth'),nationality:get('nationality'),number:Number(get('bibNumber')),role:get('roleLabel')};});
const matches=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.season==='2026-27'&&m.status==='finished'&&(m.homeTeam==='napoli'||m.awayTeam==='napoli'));
assert.equal(matches.length,14);
for(const m of matches){const side=m.homeTeam==='napoli'?'home':'away';assert.equal(m.playerStats[side].filter(p=>p.starter).length,11);assert.equal(m.playerStats[side].length,11+(m.substitutions||[]).filter(s=>s.team==='napoli').length);}
const roles={Goalkeeper:'Portiere',Defender:'Difensore',Midfielder:'Centrocampista',Forward:'Attaccante'};
const nationalities={Italy:'Italia',Argentina:'Argentina',Ukraine:'Ucraina'};
const reports=[];
for(const p of players){
  const found=leaguePlayers.filter(x=>x.name===p.name);assert(found.length);const l=found[0];
  if(p.providerIds.legaseriea)assert.equal(l.id,p.providerIds.legaseriea);
  assert(/^serie-a::Football_Player::/.test(l.id));assert.equal(roles[l.role],p.role);assert(l.number>0&&l.number<100);assert(/^2008-\d\d-\d\d/.test(l.birth));
  const observations=matches.flatMap(m=>m.playerStats[m.homeTeam==='napoli'?'home':'away'].filter(r=>r.playerId===p.id));assert.equal(observations.length,0,p.id+' has played; derive actual stats instead');
  assert(matches.every(m=>!(m.bookings||[]).some(event=>event.playerId===p.id)),p.id+' has a bench card; preserve that observation');
  p.providerIds.legaseriea=l.id;p.shirtNumber=l.number;p.dateOfBirth=l.birth.slice(0,10);p.nationality=nationalities[l.nationality]||l.nationality;p.status='primavera';
  p.age=2026-Number(p.dateOfBirth.slice(0,4))-(p.dateOfBirth.slice(5)>'12-06'?1:0);
  p.heightCm??=null;p.weightKg??=null;p.preferredFoot??=null;p.marketValue??=null;
  p.previousSeason.totalsByCompetition??=null;
  p.sources=[...new Map([...(p.sources||[]),league,...(p.id==='claudio-pugliese'?[club]:[]),appearanceEvidence].map(s=>[s.url,s])).values()];
  const totals={appearances:0,starts:0,minutes:0,goals:0,assists:0,shots:0,shotsOnTarget:0,foulsCommitted:0,foulsWon:0,cards:0,per90:{goals:null,assists:null,shots:null,shotsOnTarget:null,foulsCommitted:null,foulsWon:null,cards:null}};
  p.currentSeasonStatistics={season:'2026/27',competition:'Serie A',asOf:'2026-12-05',totals,coverage:{teamMatches:14,verifiedAppearanceReports:14,matchIds:matches.map(m=>m.id),method:'complete-match-reports-no-appearance',youthCompetitionsIncluded:false},sources:[appearanceEvidence],note:'Nessuna presenza nelle 14 gare di Serie A concluse. Valori /90 N/D senza minuti giocati; competizioni giovanili escluse.'};
  p.dataQuality.note='Anagrafica verificata; nessuna presenza in Serie A al 5 dicembre 2026. Storico giovanile, altezza, peso e altri dati non verificati restano N/D.';
  reports.push({id:p.id,name:p.name,shirtNumber:p.shirtNumber,dateOfBirth:p.dateOfBirth,nationality:p.nationality,appearances:0,shots:0,shotsOnTarget:0});
}
// Preserve the exact existing state of unrelated teams, including ongoing work.
const backups=new Map();for(const dir of ['data/teams','data/generated/team-pages'])for(const name of fs.readdirSync(dir)){const f=dir+'/'+name;if(fs.statSync(f).isFile())backups.set(f,fs.readFileSync(f));}
for(const p of ['data/schemas/player.schema.json','data/schemas/team.schema.json'])backups.set(p,fs.readFileSync(p));
const beforeTeam=read('data/teams/napoli.json');write(sourceFile,source);
try {
  execFileSync(process.execPath,['--experimental-require-module','scripts/team-pages/build.js'],{stdio:'inherit'});
} catch (error) {
  for (const [file, bytes] of backups) fs.writeFileSync(file, bytes);
  throw error;
}
const nextTeam=read('data/teams/napoli.json');
const wantedIds=new Set(players.map(p=>p.id));
// Keep every non-target player, team field and lineup byte-equivalent in meaning.
const finalTeam={...beforeTeam,squad:beforeTeam.squad.map(p=>wantedIds.has(p.id)?nextTeam.squad.find(n=>n.id===p.id):p)};
write('data/teams/napoli.json',finalTeam);
for(const [p,bytes] of backups)if(p!=='data/teams/napoli.json'&&p!=='data/teams/player-leaderboards.json'&&p!=='data/generated/team-pages/napoli-squad.json')fs.writeFileSync(p,bytes);
const oldGenerated=JSON.parse(backups.get('data/generated/team-pages/napoli-squad.json'));
write('data/generated/team-pages/napoli-squad.json',{...oldGenerated,players:oldGenerated.players.map(p=>wantedIds.has(p.id)?finalTeam.squad.find(n=>n.id===p.id):p)});
for(const p of finalTeam.squad.filter(p=>wantedIds.has(p.id)))write('data/players/napoli/'+p.id+'.json',p);
const shells=new Map(fs.readdirSync('statistiche-squadra').filter(f=>f.endsWith('.html')).map(f=>['statistiche-squadra/'+f,fs.readFileSync('statistiche-squadra/'+f)]));
execFileSync(process.execPath,['--experimental-require-module','scripts/build-site.js','--presentation-only','--team-pages-only'],{stdio:'inherit',env:{...process.env,MODEL_PROSPECTIVE_DISABLED:'1',SPATIAL_CAPTURE_DISABLED:'1',PLAYER_SPATIAL_CAPTURE_DISABLED:'1'}});
for(const [p,bytes] of shells)if(p!=='statistiche-squadra/napoli.html')fs.writeFileSync(p,bytes);
for(const [p,digest] of Object.entries(protectedHashes))assert.equal(hash(p),digest,'Protected data changed: '+p);
write(out+'/verification.json',{players:reports,protectedHashes,unrelatedTeamsPreserved:true,forecastsAndOddsUnchanged:true,youthStatisticsImported:false});
console.log('PASS seven canonical profiles, generated roster, numbers, zero senior appearances and protected data');
