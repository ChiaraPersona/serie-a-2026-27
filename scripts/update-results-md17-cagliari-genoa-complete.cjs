'use strict';
const { readJsonFile: storageReadJson } = require('./sisal/dataset-store.cjs');
// Observed reports only: preserve every published forecast and provider quote.
const fs=require('./output-snapshot-fs.cjs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {parseStatmuseGame}=require('./parse-statmuse-game');
const {importStatmuseResult}=require('./import-statmuse-result');
const {loadPlayerIdentities,normalizePlayerName}=require('./player-identity');
const root=path.resolve(__dirname,'..'),dir='output/md17-results-cagliari-genoa-complete-2027-01-02';process.chdir(root);
const read=p=>storageReadJson(p),write=(p,d)=>{fs.writeFileSync(p+'.tmp',JSON.stringify(d,null,2)+'\n');try{fs.renameSync(p+'.tmp',p);}catch(e){if(e.code!=='EPERM')throw e;fs.copyFileSync(p+'.tmp',p);fs.unlinkSync(p+'.tmp');}};
const runtime='C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe';
const run=(p,args=[])=>execFileSync(require('node:fs').existsSync(runtime)?runtime:process.execPath,['--experimental-require-module',p,...args],{stdio:'inherit'});
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const games=[['cagliari','CAG','genoa','GEN',401875057,2,1]];
const protectedFiles=['data/normalized/predictions.json','data/normalized/predictions-md17.json','data/normalized/readings.json','data/normalized/schedina-md17.json','data/normalized/reading-md17-market-catalog.json','data/normalized/odds/sisal/serie-a.json','data/sources/official-lineups-2026-27.json'];
fs.mkdirSync(dir,{recursive:true});
assert(!fs.existsSync(dir+'/import-report.json'),'Import already completed');
// These inputs are also rewritten by the shared presentation build; preserve their exact bytes.
const preservePaths=['champions-league.html','coppa-italia.html','data/generated/champions-booking-hypotheses.json','data/generated/champions-readings/champions-reading-build-manifest.json','data/normalized/coppa-readings-2026-27.json','data/normalized/schedina-coppa-ottavi.json','data/generated/readings/matches/oct-1.json','data/generated/readings/matches/oct-4.json','data/generated/readings/matches/oct-6.json','data/generated/team-pages/napoli-squad.json'];
for(const m of read('data/normalized/matches.json').filter(m=>m.matchday===17&&!games.some(g=>m.id===g[0]+'-'+g[2]+'-2026-27-md-17'))){for(const kind of ['matches','catalogs'])preservePaths.push('data/generated/readings/'+kind+'/'+m.id+'.json');}
for(const f of fs.readdirSync('data/generated/reading-production'))if(f.endsWith('.json'))preservePaths.push('data/generated/reading-production/'+f);
for(const teamId of fs.readdirSync('data/players'))if(!games.some(g=>g[0]===teamId||g[2]===teamId)&&fs.statSync('data/players/'+teamId).isDirectory())for(const f of fs.readdirSync('data/players/'+teamId))if(f.endsWith('.json'))preservePaths.push('data/players/'+teamId+'/'+f);
for(const f of fs.readdirSync('statistiche-squadra'))if(f.endsWith('.html')&&!games.some(g=>g[0]+'.html'===f||g[2]+'.html'===f))preservePaths.push('statistiche-squadra/'+f);
preservePaths.push('lettura.html','css/pages/champions-detail.css','css/pages/readings-detail.css','css/reading-detail.css','data/generated/current-tactical-evidence-2026-27.json');
for(const f of fs.readdirSync('data/generated/team-pages'))if(f.endsWith('.json'))preservePaths.push('data/generated/team-pages/'+f);
const preserved=new Map(preservePaths.filter(p=>fs.existsSync(p)).map(p=>[p,fs.readFileSync(p)]));
const before=fs.existsSync(dir+'/matches-before.json')?read(dir+'/matches-before.json'):read('data/normalized/matches.json'),teamsBefore=Object.fromEntries(fs.readdirSync('data/teams').filter(f=>f.endsWith('.json')).map(f=>[f,read('data/teams/'+f)]));
const baseline={protectedHashes:Object.fromEntries(protectedFiles.map(p=>[p,hash(p)])),matchIds:[],rawHashes:{}};
const official=read('data/sources/official-lineups-2026-27.json'),identities=loadPlayerIdentities(root),staged=[];
const aliases={'Kaiki Bruno':'Kaiki','Rolando Mandragora':'Mandragora','Daniel Bragança':'Braganca','Vakoun Bayo':'Bayo Youssouf','Matteo Chichella':'Matteo Cichella','Jon Rowe':'Jonathan Rowe','Francesco Esposito':'Pio Esposito','Yann Aurel Bisseck':'Yann Bisseck','André-Frank Zambo Anguissa':'Frank Anguissa','Oliver Nielsen':'Oliver Provstgaard','Nicolás Paz':'Nico Paz','Kialonda':'Kialonda Gaspar','Amar Ahmed':'Amar Fatah','Juan David Cabal':'Juan Cabal'};
const providerNames=new Map();for(const [home,,away,,eventId]of games){const raw=read('tmp/md17-saturday-results/espn-'+eventId+'.json');for(const r of raw.rosters){const team=r.homeAway==='home'?home:away;for(const p of r.roster)providerNames.set(team+':'+p.athlete.fullName,String(p.athlete.id));}}
const resolve=(team,name)=>{const providerId=providerNames.get(team+':'+name),exact=providerId?teamsBefore[team+'.json'].squad.filter(p=>String(p.providerIds?.espn)===providerId):[];if(exact.length===1)return exact[0].id;name=aliases[name]||name;return identities.resolve(team,name)?.playerId||teamsBefore[team+'.json'].squad.find(p=>normalizePlayerName(p.name)===normalizePlayerName(name))?.id||null;};
for(const [home,ha,away,aa,n,hg,ag]of games){
 const config={matchId:home+'-'+away+'-2026-27-md-17',file:'md17-saturday-results/espn-'+n+'.json',url:'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/summary?event='+n,home:{slug:home,abbr:ha},away:{slug:away,abbr:aa}};
 const {result,overlay,unresolved}=require('./import-serie-a-espn-final.cjs').importFinal({config,resolve,teamsBefore});
 assert.deepEqual(result.score,{home:hg,away:ag});
 const lineup=official.fixtures.find(f=>f.matchId===config.matchId);
 for(const side of ['home','away']){const team=config[side].slug;const expected=lineup?.teams.find(t=>t.teamId===team);if(expected)assert.deepEqual(result.playerStats[side].filter(p=>p.starter).map(p=>p.playerId).sort(),expected.players.map(p=>p.playerId).sort(),team+' official XI');}
 baseline.matchIds.push(config.matchId);baseline.rawHashes[config.file]=hash('tmp/'+config.file);staged.push({config,result,overlay,unresolved});
}
// All reports validated before the first canonical mutation.
for(const {config,result}of staged){const rawDir='data/raw/results/serie-a/2027-01-02';fs.mkdirSync(rawDir,{recursive:true});const rawSnapshot=rawDir+'/'+config.matchId+'.json.gz';fs.writeFileSync(rawSnapshot,require('node:zlib').gzipSync(fs.readFileSync('tmp/'+config.file)));result.rawSnapshot=rawSnapshot;result.retrievedAt=new Date().toISOString();}
write(dir+'/baseline.json',baseline);write(dir+'/matches-before.json',before);write(dir+'/teams-before.json',teamsBefore);
write(dir+'/official-before.json',read('data/sources/official-lineups-2026-27.json'));
write('data/sources/official-lineups-2026-27.json',official);
const results=read('data/sources/match-results-2026-27.json'),overlays=read('data/sources/statmuse-player-stats-2026-27.json');
write(dir+'/results-before.json',results);
write(dir+'/overlays-before.json',overlays);
const old=results.matches.find(m=>m.matchId===baseline.matchIds[0]);
if(old?.sourceUrl)overlays.matches=overlays.matches.filter(r=>r[0]!==old.sourceUrl);

for(const {config,result,overlay}of staged){const i=results.matches.findIndex(r=>r.matchId===config.matchId);if(i<0)results.matches.push(result);else results.matches[i]=result;const oi=overlays.matches.findIndex(r=>r[0]===config.url);if(oi<0)overlays.matches.push(overlay);else overlays.matches[oi]=overlay;if(!results.sources.some(s=>s.url===config.url))results.sources.push({url:config.url,provider:'ESPN',sourceType:'match-report-stats',retrievedAt:'2027-01-02'});}
results.retrievedAt='2027-01-02';overlays.updatedAt='2027-01-02';write('data/sources/match-results-2026-27.json',results);fs.writeFileSync('data/sources/statmuse-player-stats-2026-27.json',JSON.stringify(overlays)+'\n');
run('scripts/import-official-calendar.js',['--result-fixtures',baseline.matchIds.join(',')]);
const imported=read('data/normalized/matches.json');write('data/normalized/matches.json',before.map(m=>baseline.matchIds.includes(m.id)?imported.find(n=>n.id===m.id):m));
assert.deepEqual(read('data/normalized/matches.json').filter(m=>!baseline.matchIds.includes(m.id)),before.filter(m=>!baseline.matchIds.includes(m.id)));
run('scripts/team-pages/build.js');
const affected=games.flatMap(g=>[g[0],g[2]]);
for(const [file,original]of Object.entries(teamsBefore)){if(['index.json','player-leaderboards.json'].includes(file))continue;if(!affected.includes(file.replace('.json',''))){write('data/teams/'+file,original);continue;}const next=read('data/teams/'+file);for(const key of ['probableLineup','projectedLineup']){if(key in original)next[key]=original[key];else delete next[key];}write('data/teams/'+file,next);}
const index=read('data/teams/index.json');index.teams=teamsBefore['index.json'].teams.map(t=>affected.includes(t.id)?{...t,lastUpdated:read('data/teams/'+t.id+'.json').lastUpdated}:t);index.officialLineups=teamsBefore['index.json'].officialLineups;
write('data/teams/index.json',index);
process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';run('scripts/apply-official-starter-policy.js');
try {run('scripts/build-site.js',['--presentation-only','--matchday','17']);}
finally {
 for(const [p,bytes] of preserved)fs.writeFileSync(p,bytes);
 write('data/sources/official-lineups-2026-27.json',official);
 const restoredIndex=read('data/teams/index.json');restoredIndex.officialLineups=teamsBefore['index.json'].officialLineups;write('data/teams/index.json',restoredIndex);

}
run('scripts/prepare-pages-readings.cjs');
for(const [p,d]of Object.entries(baseline.protectedHashes))if(!p.endsWith('official-lineups-2026-27.json'))assert.equal(hash(p),d,p+' changed');
write(dir+'/import-report.json',staged.map(({config,result,unresolved})=>({matchId:config.matchId,score:result.score,players:result.playerStats.home.length+result.playerStats.away.length,bookings:result.bookings.length,substitutions:result.substitutions.length,unresolved,certifiedProviderSettlement:false})));
console.log('Final md17 reports integrated; forecasts, odds and unrelated fixtures preserved.');
