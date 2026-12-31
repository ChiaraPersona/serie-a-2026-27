'use strict';
// Scoped observed-data repair. No forecasts, odds or lineup changes.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,''));
const write=(p,d)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),JSON.stringify(d,null,2)+'\n');};
const evidencePath='data/sources/serie-a-ritardi-completion-2026-12-30.json';
const sourcePath='data/sources/match-results-2026-27.json',normalPath='data/normalized/matches.json';
const source=read(sourcePath),normal=read(normalPath),beforeSource=structuredClone(source),beforeNormal=structuredClone(normal);
const protectedPaths=['data/normalized/predictions.json','data/normalized/schedina-md17.json','data/normalized/reading-md17-market-catalog.json','data/generated/reading-referee-history.json','data/sources/official-lineups-2026-27.json','data/normalized/odds/sisal/serie-a.json'];
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const protectedHashes=Object.fromEntries(protectedPaths.map(p=>[p,hash(p)]));
const observed=read('data/sources/serie-a-assist-observations-2026-27.json');
const registry=read(observed.identityRegistry);assert(registry.players.some(p=>p.teamId==='udinese'&&p.playerId==='bayo-youssouf'&&p.providerPlayerId==='644738'));
const previousEvidence=fs.existsSync(path.join(root,evidencePath))?read(evidencePath):null;
const retrievedAt=previousEvidence?.verifiedAt||new Date().toISOString();
const absences=[
 {matchday:2,kind:'unused-substitute',url:'https://fbref.com/en/players/132f161f/matchlogs/2026-2027/c11/summary/Vakoun-Bayo-Match-Logs',corroboration:'https://www.forzamonza.it/2026/08/29/monza-udinese-le-formazioni-ufficiali-4/',finding:'Panchina senza ingresso; confermata dalla distinta e dagli eventi del referto FotMob archiviato.'},
 {matchday:6,kind:'injured',url:'https://www.udineseblog.it/blog-bianconeri/torino-udinese-2-1-quarta-sconfitta-consecutiva-per-runjaic/',corroboration:'https://www.tuttoudinese.it/notizie/torino-udinese-2-1-tabellino-news-12-ottobre-2026-185506',finding:'Cronaca successiva alla gara: indisponibile per problema muscolare, assente anche dalla panchina.'},
 {matchday:7,kind:'injured',url:'https://www.repubblica.it/sport/calcio/serie-a/2026/10/18/news/udinese_lecce_gol_runjaic_rischio_esonero-425656482/',corroboration:'https://www.infobetting.com/blog/udinese-lecce-18-10-2026-formazioni-quote-pronostici-20262027-serie-a/',finding:'Assenza per infortunio riportata nel resoconto della gara e negli indisponibili delle formazioni ufficiali.'},
 {matchday:8,kind:'injured',url:'https://www.ansa.it/lombardia/notizie/2026/10/22/calcio-udinese-in-ritiro-per-preparare-la-gara-con-il-milan_adff82e3-1536-426b-b8cd-67ca635ca5cb.html',corroboration:'https://www.udineseblog.it/udinese/mondo-udinese/udinese-ce-via-vai-in-infermeria-dentro-solet-e-di-nuovo-zanoli/',finding:'Indisponibilita confermata il 22 e il 24 ottobre, prima della gara del 25; nessuna presenza nel referto.'},
 {matchday:9,kind:'injured',url:'https://football-italia.net/serie-a-official-line-ups-parma-vs-udinese/',corroboration:'https://www.forzaparma.it/2026/10/27/udinese-emergenza-infortuni-verso-il-parma-piotrowski-recupera-solet-e-alaba-out/',finding:'Bayo indicato indisponibile per il flessore nelle notizie delle formazioni ufficiali; non compare tra i partecipanti.'},
 {matchday:10,kind:'injured',url:'https://www.ysscores.com/en/match/5749739/Udinese-Calcio-vs-AS-Roma-lineup',corroboration:'https://www.onelovegl.com/wp-content/uploads/2026/10/TuttoSport-31-Ottobre-2026.pdf',finding:'Segnalato tra gli indisponibili per lesione muscolare; assenza confermata dal giornale del giorno e dal referto.'}
].map(e=>{const m=normal.find(m=>m.matchday===e.matchday&&(m.homeTeam==='udinese'||m.awayTeam==='udinese'));assert(m?.status==='finished');const o=observed.matches.find(o=>o.matchId===m.id);return {...e,matchId:m.id,date:m.date,rawFile:o.source.rawFile,matchUrl:o.source.url,playerId:'bayo-youssouf',teamId:'udinese',providerPlayerId:'644738'};});
const teamXg=[];
for(const m of normal.filter(m=>m.status==='finished'&&(['home','away'].some(side=>m.teamStats?.[side]?.expectedGoals==null)||previousEvidence?.teamXg.some(e=>e.matchId===m.id)))){
 assert.equal(m.matchday,16);const original=observed.matches.find(o=>o.matchId===m.id);assert(original);
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,original.source.rawFile))));const p=raw.payload,g=p.general;
 assert(g.finished&&g.leagueId===55&&g.matchTimeUTCDate.slice(0,10)===m.date);
 assert.equal(g.homeTeam.name.toLowerCase(),m.homeTeam);assert.equal(g.awayTeam.name.toLowerCase(),m.awayTeam);
 assert.deepEqual(p.header.teams.map(t=>t.score),[m.score.home,m.score.away]);
 const stats=Object.fromEntries(p.content.stats.Periods.All.stats.flatMap(s=>s.stats).filter(s=>s.type!=='title').map(s=>[s.key,s]));
 const expectedGoals={};for(const [i,side] of ['home','away'].entries()){
  assert.equal(stats.total_shots.rawStats[i].value,m.teamStats[side].shots);
  const value=stats.expected_goals.rawStats[i].value;assert(Number.isFinite(value)&&value>=0);expectedGoals[side]=value;
 }
 teamXg.push({matchId:m.id,date:m.date,homeTeam:m.homeTeam,awayTeam:m.awayTeam,score:m.score,expectedGoals,provider:'FotMob',url:original.source.url,rawFile:original.source.rawFile,retrievedAt:raw.retrievedAt});
}
assert.equal(teamXg.length,5);
for(const e of absences){
 const n=normal.find(m=>m.id===e.matchId),s=source.matches.find(m=>m.matchId===e.matchId),side=n.homeTeam==='udinese'?'home':'away';
 assert(!(n.playerStats?.[side]||[]).some(p=>p.playerId===e.playerId&&p.minutes>0));
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,e.rawFile)))).payload;
 const pl=raw.content.playerStats?.['644738'];assert(!(pl?.stats||[]).flatMap(s=>Object.values(s.stats||{})).some(s=>s.key==='minutes_played'&&s.stat.value>0));
 if(e.matchday===2){assert(raw.content.lineup[side+'Team'].subs.some(p=>p.id===644738&&!p.performance?.substitutionEvents?.some(e=>e.type==='subIn')));}
 for(const m of [s,n]){
  m.didNotPlay??={home:[],away:[]};m.didNotPlay[side]??=[];
  if(!m.didNotPlay[side].some(p=>p.playerId===e.playerId))m.didNotPlay[side].push({playerId:e.playerId,player:'Bayo Youssouf',absenceType:e.kind,evidenceFile:evidencePath});
 }
}
for(const e of teamXg){const n=normal.find(m=>m.id===e.matchId),s=source.matches.find(m=>m.matchId===e.matchId);
 for(const side of ['home','away'])for(const m of [s,n]){assert(m.teamStats[side].expectedGoals==null||m.teamStats[side].expectedGoals===e.expectedGoals[side]);m.teamStats[side].expectedGoals=e.expectedGoals[side];}
 const supplement={provider:e.provider,url:e.url,retrievedAt:e.retrievedAt,rawFile:e.rawFile,internalSnapshot:evidencePath,fields:['teamStats.home.expectedGoals','teamStats.away.expectedGoals']};
 for(const m of [s,n]){m.statisticalSupplements??=[];if(!m.statisticalSupplements.some(p=>p.internalSnapshot===evidencePath))m.statisticalSupplements.push(supplement);const coverage=m.coverage||m.resultCoverage;if(coverage?.note)coverage.note=coverage.note.replace('xG e valutazioni non disponibili','xG di squadra verificati, xG individuali e valutazioni non disponibili');}
}
// Verify the exact field scope before any canonical write.
const absentIds=new Set(absences.map(e=>e.matchId)),teamIds=new Set(teamXg.map(e=>e.matchId));
function stripped(m,id){const c=structuredClone(m);if(absentIds.has(id))for(const side of ['home','away'])if(c.didNotPlay?.[side])c.didNotPlay[side]=c.didNotPlay[side].filter(p=>!(p.playerId==='bayo-youssouf'&&p.evidenceFile===evidencePath));if(teamIds.has(id)){for(const side of ['home','away'])c.teamStats[side].expectedGoals=null;delete c.statisticalSupplements;const cv=c.coverage||c.resultCoverage;if(cv)delete cv.note;}return c;}
for(const [after,before,key] of [[source.matches,beforeSource.matches,'matchId'],[normal,beforeNormal,'id']])for(let i=0;i<after.length;i++)assert.deepEqual(stripped(after[i],after[i][key]),stripped(before[i],before[i][key]));
for(const [p,h] of Object.entries(protectedHashes))assert.equal(hash(p),h,p);
const evidence={schemaVersion:1,competition:'serie-a',season:'2026-27',verifiedAt:retrievedAt,interpretation:'Assenze documentate, non dedotte da valori null. xG di squadra direttamente osservati, senza stime o modifiche ai motori. Il ritardo riguarda solo la stagione corrente.',identity:{playerId:'bayo-youssouf',provider:'FotMob',providerPlayerId:'644738',canonicalName:'Bayo Youssouf',fullName:'Vakoun Issouf Bayo'},absences,teamXg};
write(evidencePath,evidence);write(sourcePath,source);write(normalPath,normal);
if(!fs.existsSync(path.join(root,'output/ritardi-completion/baseline.json')))write('output/ritardi-completion/baseline.json',{source:beforeSource,normalized:beforeNormal,protectedHashes});
console.log(JSON.stringify({documentedAbsences:absences.length,teamXgFixtures:teamXg.length,teamXgValues:teamXg.length*2,forecastsAndOddsUnchanged:true}));
