'use strict';
// Add verified observations only; never rebuild a pre-match prediction.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {parseStatmuseGame}=require('./parse-statmuse-game');
const {normalizePlayerName:n,loadPlayerIdentities}=require('./player-identity');
const {normalizeEvent,eventCounts}=require('../js/pages/disciplinary.mjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const dir='output/md15-nd-recovery-2026-12-15';fs.mkdirSync(dir,{recursive:true});
assert(!fs.existsSync(dir+'/report.json'),'Already applied; inspect the saved report');
const results=read('data/sources/match-results-2026-27.json'),before=structuredClone(results),matches=read('data/normalized/matches.json');
const protectedPaths=['data/normalized/predictions.json','data/normalized/predictions-md15.json','data/normalized/readings.json','data/normalized/schedina-md15.json','data/normalized/reading-md15-market-catalog.json','data/normalized/odds/sisal/serie-a.json','data/sources/official-lineups-2026-27.json'];
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const protectedHashes=Object.fromEntries(protectedPaths.map(p=>[p,hash(p)]));
const registry=read('data/sources/player-identity-aliases-2026-27.json');
for(const p of [{teamId:'torino',playerId:'pietro-pellegri',canonicalName:'Pietro Pellegri',aliases:['Pietro Pellegri','Pellegri P.'],providerIds:{espn:'251141'},sourceUrl:'https://www.torinofc.it/prima-squadra/2026-2027/attaccante/pellegri-pietro'}, {teamId:'udinese',playerId:'giulio-vinciati',canonicalName:'Giulio Vinciati',aliases:['Giulio Vinciati','Giulio Vincinati'],providerIds:{statmuse:'63200'},sourceUrl:'https://www.udinese.it/Apps/WebObjects/Udinese.woa/wa/viewPlayer?id=91805&lang=eng'}]){const old=registry.players.find(x=>x.teamId===p.teamId&&x.playerId===p.playerId);if(old){old.aliases=[...new Set([...(old.aliases||[]),...p.aliases])];old.providerIds={...old.providerIds,...p.providerIds};old.sourceUrl=p.sourceUrl;old.verifiedAt='2026-12-15';}else registry.players.push({...p,verifiedAt:'2026-12-15'});}
write('data/sources/player-identity-aliases-2026-27.json',registry);
const identities=loadPlayerIdentities(process.cwd());
const report={protectedHashes,playersEnriched:0,fieldsAdded:{},conflicts:[],unavailableGames:[],identityRepairs:[]};
const fields={rating:'Rating',expectedGoals:'ExpectedGoals',expectedAssists:'ExpectedAssists',tackles:'Tackles',tacklesWon:'TacklesWon',interceptions:'Interceptions',clearances:'Clearances',duelsWon:'DuelsWon',duelsLost:'DuelsLost',offsides:'Offsides',passes:'PassesAttempted',accuratePasses:'PassesCompleted',keyPasses:'KeyPasses',saves:'Saves',recoveries:'BallRecoveries'};
const val=(l,k)=>{const a=l?.[k];if(a==null)return null;const v=Number(a.display??a.value);return Number.isFinite(v)?v:null;};
const add=(o,k,v)=>{if(o[k]==null&&v!=null){o[k]=v;report.fieldsAdded[k]=(report.fieldsAdded[k]||0)+1;}};
for(const m of results.matches.filter(m=>m.matchId.endsWith('md-15'))){for(const side of ['home','away'])for(const p of m.playerStats[side])if(!p.playerId){const team=m.matchId.split('-')[side==='home'?0:1],i=identities.resolve(team,p.player);if(i){report.identityRepairs.push({matchId:m.matchId,from:p.player,to:i.playerId});p.playerId=i.playerId;p.player=i.canonicalName;}}}
const games={112217:'juventus-monza',112218:'napoli-milan',112219:'inter-torino',112220:'lazio-roma',112221:'parma-fiorentina',112222:'udinese-frosinone'};
const exactProviderIds={'monza:65187':'zeballos','inter:61410':'pio-esposito','udinese:52047':'jovanovic','udinese:61396':'bayo-youssouf'};
for(const [id,slug]of Object.entries(games)){
 const file='tmp/md15-nd-recovery/'+id+'.html',d=parseStatmuseGame(file),m=results.matches.find(m=>m.matchId===slug+'-2026-27-md-15');assert.equal(d.gameData.gameStatus,'played');assert.deepEqual(m.score,{home:d.gameData.homeTeam.score,away:d.gameData.awayTeam.score});
 const url='https://www.statmuse.com/fc/match/-'+id;
 for(const side of ['home','away']){const team=d.gameData[side+'Team'],tid=slug.split('-')[side==='home'?0:1],lookup=team.stats.team.statsLookup[team.stats.team.statsLookupKey];add(m.teamStats[side],'expectedGoals',val(lookup,'ExpectedGoals'));add(m.teamStats[side],'expectedAssists',val(lookup,'ExpectedAssists'));
  for(const split of team.stats.player.splits.flatMap(g=>g.splits)){const l=team.stats.player.statsLookup[split.statsLookupKey];if(!(val(l,'GamesPlayed')>0))continue;const name=d.players[split.playerId].longName,pid=exactProviderIds[tid+':'+split.playerId]||identities.resolve(tid,name)?.playerId;
   const candidates=m.playerStats[side].filter(p=>n(p.player)===n(name)||(pid&&p.playerId===pid));assert.equal(candidates.length,1,tid+' '+name);const p=candidates[0];
   const conflicts=Object.entries({goals:'Goals',assists:'Assists',shots:'Shots',shotsOnTarget:'ShotsOnTarget'}).filter(([k,v])=>val(l,v)!=null&&p[k]!==val(l,v));
   if(conflicts.length){report.conflicts.push({matchId:m.matchId,player:p.player,fields:conflicts.map(([k,v])=>({field:k,existing:p[k],supplement:val(l,v)}))});continue;}
   for(const [k,v]of Object.entries(fields))add(p,k,val(l,v));if(p.duelsWon!=null&&p.duelsLost!=null)add(p,'duels',p.duelsWon+p.duelsLost);p.statisticalSupplement={provider:'StatMuse',url,providerPlayerId:String(split.playerId)};report.playersEnriched++;
  }
 }
 const raw='data/raw/results/serie-a/2026-12-15/statmuse-'+id+'.html.gz';fs.writeFileSync(raw,zlib.gzipSync(fs.readFileSync(file)));m.statisticalSupplements=[{provider:'StatMuse',url,rawSnapshot:raw,retrievedAt:'2026-12-15'}];
 m.coverage.note='Statistiche finali integrate; i campi non disponibili restano N/D. Nessuna liquidazione certificata.';
}
const inter=results.matches.find(m=>m.matchId==='inter-torino-2026-27-md-15'),raw=read('tmp/md15-sunday-results/espn-401874766.json');
assert(raw.commentary.some(e=>/Second yellow card to Pietro Comuzzo/.test(e.text)));
for(const e of inter.bookings)if(e.playerId==='pietro-comuzzo'&&e.minute===84){e.card='yellowRedCard';delete e.eventType;delete e.classificationConfidence;Object.assign(e,normalizeEvent(e,{...inter,homeTeam:'inter',awayTeam:'torino'}));e.classificationEvidence='Explicit second yellow card in the full match commentary';}
for(const side of ['home','away']){const counts=eventCounts({...inter,homeTeam:'inter',awayTeam:'torino'},side==='home'?'inter':'torino');Object.assign(inter.teamStats[side],counts.value,{disciplinaryAggregation:counts});}
// ESPN exposes saves even when its advanced match metrics are unavailable.
for(const [slug,event]of Object.entries({'atalanta-genoa':401875032,'cagliari-venezia':401874820,'como-bologna':401874821,'lecce-sassuolo':401874982})){
 const m=results.matches.find(m=>m.matchId===slug+'-2026-27-md-15'),raw=read('tmp/md15-sunday-results/espn-'+event+'.json');
 for(const side of ['home','away'])for(const row of m.playerStats[side]){const r=raw.rosters.find(r=>r.homeAway===side).roster.find(r=>r.athlete.fullName===row.player),v=r?.stats?.find(s=>s.name==='saves');if(v)add(row,'saves',Number(v.value??v.displayValue));}
}
for(const slug of ['atalanta-genoa','cagliari-venezia','como-bologna','lecce-sassuolo'])report.unavailableGames.push(slug);
for(const m of results.matches){const old=before.matches.find(x=>x.matchId===m.matchId);if(!m.matchId.endsWith('md-15'))assert.deepEqual(m,old);else for(const side of ['home','away'])m.playerStats[side].forEach((p,i)=>{for(const k of ['minutes','goals','assists','shots','shotsOnTarget','foulsCommitted','foulsWon','hitWoodwork'])assert.equal(p[k],old.playerStats[side][i][k],m.matchId+' '+p.player+' '+k);});}
write('data/sources/match-results-2026-27.json',results);
for(const m of matches.filter(m=>m.matchday===15)){const r=results.matches.find(r=>r.matchId===m.id);for(const k of ['teamStats','playerStats','bookings'])m[k]=r[k];m.resultCoverage=r.coverage;}
write('data/normalized/matches.json',matches);
for(const [p,h]of Object.entries(protectedHashes))assert.equal(hash(p),h,p);
report.remaining={};const rows=results.matches.filter(m=>m.matchId.endsWith('md-15')).flatMap(m=>[...m.playerStats.home,...m.playerStats.away]);for(const k of ['playerId','rating','expectedGoals','tackles'])report.remaining[k]=rows.filter(p=>p[k]==null).length;
write(dir+'/report.json',report);console.log(JSON.stringify(report,null,2));
