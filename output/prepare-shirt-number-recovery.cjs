const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const dir='data/raw/shirt-number-recovery/2026-12-30',manifest=read(dir+'/manifest.json');
const text=p=>(p.endsWith('.gz')?z.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p)).toString();
const archive=(name,provider,documentDate)=>{const a=manifest.find(r=>r.rawSnapshot===dir+'/'+name+'.gz');assert(a);return {provider,sourceUrl:a.url,rawSnapshot:a.rawSnapshot,sha256:a.sha256,retrievedAt:a.retrievedAt,documentDate};};
function leagueRows(file){return text(file).replace(/\\+"/g,'"').split('{"seasonId":').slice(1).map(c=>{const get=k=>c.match(new RegExp('"'+k+'":"([^"\\n]*)"'))?.[1];return {id:get('playerId'),name:get('shirtName'),number:Number(get('bibNumber'))};}).filter(p=>p.id);}
const canonical=read('data/sources/team-pages/shirt-numbers-2026-27.json'),official=read('data/sources/official-lineups-2026-27.json');
const specs={
 bologna:{enem:['Jay Enem',22],'marco-libra':['Marco Libra',18]},
 cagliari:{sugawara:['Yukinari Sugawara',28],'gennaro-borrelli':['Gennaro Borrelli',29],nzola:["M'Bala Nzola",18]},
 frosinone:{'eldin-lolic':['Eldin Lolic',12]},genoa:{drameh:['Cody Drameh',16]},
 lazio:{patric:['Patric',4],'gudmundsson-a':['Albert Gudmundsson',80],'diogo-leite':['Diogo Leite',2]},
 lecce:{'hjalte-morel-l-rke':['Hjalte Lærke',34]},monza:{zeballos:['Exequiel Zeballos',22]},
 parma:{ghidotti:['Simone Ghidotti',22]},sassuolo:{'alessandro-russo':['Alessandro Russo',64],'rafel-obrador':['Rafel Obrador',33]},
 torino:{'alberto-paleari':['Alberto Paleari',1],'faustino-anjorin':['Faustino Anjorin',14]},udinese:{'edoardo-piana':['Edoardo Piana',99],jovanovic:['Lazar Jovanović',91]}
};
const historical=new Set(['gennaro-borrelli','eldin-lolic','patric','alessandro-russo','alberto-paleari','faustino-anjorin','edoardo-piana']);
const players=[];
for(const t of read('data/teams/index.json').teams)for(const p of read('data/teams/'+t.id+'.json').squad){
 if(canonical.numberHistory.some(r=>r.teamId===t.id&&r.playerId===p.id))continue;
 const spec=specs[t.id]?.[p.id],number=spec?.[1]??p.shirtNumber;assert(Number.isInteger(number)&&number>0&&number<100,p.id);
 const evidence=[],history=[];
 const add=e=>{evidence.push(e);history.push({documentDate:e.documentDate,shirtNumber:number,evidenceIndex:evidence.length-1});};
 const observations=official.fixtures.flatMap(f=>f.teams.filter(q=>q.teamId===t.id).flatMap(q=>[...q.players,...(q.substitutes||[])].filter(q=>q.playerId===p.id&&q.shirtNumber).map(q=>({fixture:f,player:q})))).sort((a,b)=>a.fixture.date.localeCompare(b.fixture.date));
 for(const {fixture,player} of observations){assert.equal(player.shirtNumber,number,p.id+' official conflict');if(history.some(r=>r.documentDate===fixture.date))continue;add({provider:'user-provided',sourceUrl:null,rawSnapshot:'data/sources/official-lineups-2026-27.json',documentDate:fixture.date,fixtureId:fixture.matchId,teamId:t.id,playerId:p.id,sourceName:player.currentName,scope:'User-supplied official match sheet; exact canonical player ID.'});}
 if(spec){
  const file=dir+'/'+t.id+'.html.gz';
  if(fs.existsSync(file)){const matches=leagueRows(file).filter(q=>q.name===spec[0]);if(matches.length){assert.equal(matches.length,1);assert.equal(matches[0].number,number);add({...archive(t.id+'.html','Lega Serie A','2026-12-30'),leaguePlayerId:matches[0].id,sourceName:spec[0]});}}
  if(['gennaro-borrelli','eldin-lolic','patric','alberto-paleari'].includes(p.id)){
   const file='data/raw/team-pages/'+t.id+'/espn-roster-2026-27.json.gz',doc=readGzip(file),matches=[];
   function walk(o){if(!o||typeof o!=='object')return;if(o.id&&String(o.id)===String(p.providerIds.espn)&&(o.fullName||o.displayName))matches.push(o);for(const v of Object.values(o))if(v&&typeof v==='object')walk(v);}
   walk(doc.roster);assert.equal(matches.length,1);assert.equal(Number(matches[0].jersey),number);add({provider:'ESPN',sourceUrl:doc.sourceUrl,rawSnapshot:file,sha256:sha(z.gunzipSync(fs.readFileSync(file))),retrievedAt:doc.retrievedAt,documentDate:doc.retrievedAt.slice(0,10),providerPlayerId:p.providerIds.espn,sourceName:matches[0].fullName||matches[0].displayName});
  }
  if(p.id==='marco-libra'){
   const entry=canonical.documentEntries.find(r=>r.teamId===t.id&&r.name==='MARCO LIBRA ALVARADO "LIBRA"');assert.equal(entry.number,number);add({...archive('numbering-august.pdf','Lega Calcio Serie A','2026-08-21'),sourceName:entry.name,page:entry.page});
  }
  if(p.id==='sugawara'){assert(text(dir+'/sugawara-update.html.gz').includes('YUKINARI SUGAWARA'));add({...archive('sugawara-update.html','Lega Serie A via Agenzia Opinione','2026-09-11'),sourceName:'YUKINARI SUGAWARA'});}
  if(p.id==='hjalte-morel-l-rke'){assert(/34\s+Laerke/.test(text(dir+'/lecce-numbers.html.gz').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')));add({...archive('lecce-numbers.html','LecceSette','2026-08-06'),sourceName:'Laerke'});}
  if(p.id==='faustino-anjorin'){assert(/14 Anjorin/.test(text(dir+'/torino-numbers.html.gz')));add({...archive('torino-numbers.html','Toro.it','2026-09-03'),sourceName:'Anjorin'});}
  if(p.id==='alessandro-russo'){assert(/Portiere #64/.test(text(dir+'/russo.html.gz').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')));add({...archive('russo.html','IamCalcio','2026-12-30'),sourceName:'Alessandro Russo',scope:'Last verified number for the retained historical roster identity; no current registration inferred.'});}
  if(p.id==='edoardo-piana'){const s=text(dir+'/udinese-uefa.html.gz');assert(s.includes('Piana')&&s.includes('99'));add({...archive('udinese-uefa.html','UEFA','2026-12-30'),sourceName:'E. Piana'});}
 }else if(['napoli','parma'].includes(t.id)){
  const file=t.id==='napoli'?'data/raw/player-identities/2026-12-06/napoli-squad.html.gz':'data/raw/player-identities/2026-12-19-parma/league.html';
  const rows=leagueRows(file).filter(q=>q.id===p.providerIds.legaseriea);assert.equal(rows.length,1,p.id);assert.equal(rows[0].number,number);
  const s=p.sources.find(s=>s.rawSnapshot===file);assert(s);
  add({provider:s.provider,sourceUrl:s.url,rawSnapshot:file,sha256:sha(Buffer.from(text(file))),retrievedAt:s.retrievedAt,documentDate:s.retrievedAt.slice(0,10),leaguePlayerId:rows[0].id,sourceName:rows[0].name});
 }
 assert(evidence.length,p.id);history.sort((a,b)=>a.documentDate.localeCompare(b.documentDate));
 players.push({teamId:t.id,playerId:p.id,playerName:p.name,shirtNumber:number,reason:spec?'missing-roster-number':'missing-reading-history',assignmentScope:historical.has(p.id)?'historical-number':'verified-number',history,evidence});
}
function readGzip(p){return JSON.parse(text(p));}
assert.equal(players.filter(p=>p.reason==='missing-roster-number').length,19);assert.equal(players.filter(p=>p.reason==='missing-reading-history').length,15);
const result={schemaVersion:1,competition:'serie-a',season:'2026-27',verifiedAt:'2026-12-30',scope:'Numbering metadata only. Team and player IDs remain canonical. Historical roster identities do not assert current registration. Dates are evidence dates; no backdating from current rosters.',historicalNumberConflicts:[{teamId:'frosinone',shirtNumber:12,playerIds:['eldin-lolic','matteo-pisseri'],note:'Lolic: archived ESPN squad dated 2026-07-27; Pisseri: current official numbering already present. Both identities are retained; concurrent registration is not asserted.'}],players};
fs.writeFileSync('data/sources/team-pages/shirt-number-recovery-2026-12-30.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({players:players.length,numbersRecovered:19,readingHistoriesRecovered:15,evidence:players.reduce((s,p)=>s+p.evidence.length,0)}));
