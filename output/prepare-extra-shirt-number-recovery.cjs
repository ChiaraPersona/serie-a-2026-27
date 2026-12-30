const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),dir='data/raw/shirt-number-recovery/2026-12-30';
const file='data/sources/team-pages/shirt-number-recovery-2026-12-30.json',data=read(file);
const manifest=[...read(dir+'/manifest.json'),...read(dir+'/extra-manifest.json')];
const specs=[['cagliari','nicola-grandu','Nicola Grandu',36],['genoa','samuel-wiafe','Samuel Wiafe',71],['torino','pietro-pellegri','Pietro Pellegri',9],['roma','devis-vasquez','D. Vasquez',32],['frosinone','paulos-abraham','Paulos Abraham',19],['sassuolo','laurs-skjellerup','Laurs Skjellerup',19],['udinese','sandi-lovric','Sandi Lovrić',4],['udinese','david-alaba','David Alaba',5],['udinese','giulio-vinciati','Giulio Vinciati',45],['atalanta','mattia-sonzogni','Mattia Sonzogni',51],['atalanta','relja-obric','Relja Obric',40],['lecce','paco-esteban','Paco Esteban',22],['juventus','neto','Norberto Neto',33]];
const probable=read('data/sources/probable-lineups-md17-2026-27.json'),official=read('data/sources/official-lineups-2026-27.json');
for(const [teamId,playerId,label,shirtNumber]of specs){
 if(data.players.some(p=>p.teamId===teamId&&p.playerId===playerId))continue;
 const probablePlayer=probable.teams.find(t=>t.teamId===teamId).players.find(p=>p.playerId===playerId);assert(probablePlayer);
 const evidence=[],history=[],add=e=>{evidence.push(e);history.push({documentDate:e.documentDate,shirtNumber,evidenceIndex:evidence.length-1});};
 const first=official.fixtures.flatMap(f=>f.teams.filter(t=>t.teamId===teamId).flatMap(t=>[...t.players,...(t.substitutes||[])].filter(p=>p.playerId===playerId&&p.shirtNumber).map(p=>({fixture:f,player:p})))).sort((a,b)=>a.fixture.date.localeCompare(b.fixture.date))[0];
 if(first){assert.equal(first.player.shirtNumber,shirtNumber);add({provider:'user-provided',sourceUrl:null,rawSnapshot:'data/sources/official-lineups-2026-27.json',documentDate:first.fixture.date,fixtureId:first.fixture.matchId,teamId,playerId,sourceName:first.player.currentName,scope:'User-supplied official match sheet; exact canonical player ID.'});}
 if(playerId==='paulos-abraham'){
  for(const name of ['abraham-announcement.html','abraham-number.html']){const m=manifest.find(r=>r.rawSnapshot===dir+'/'+name+'.gz');assert(m);const s=z.gunzipSync(fs.readFileSync(m.rawSnapshot)).toString().replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');assert(s.includes('Abraham'));if(name==='abraham-number.html')assert(s.includes('maglia numero 19'));}
  const m=manifest.find(r=>r.rawSnapshot===dir+'/abraham-number.html.gz');add({provider:'DerbyDerbyDerby',sourceUrl:m.url,rawSnapshot:m.rawSnapshot,sha256:m.sha256,retrievedAt:m.retrievedAt,documentDate:'2026-12-29',sourceName:label,identityConfirmation:{sourceUrl:manifest.find(r=>r.rawSnapshot===dir+'/abraham-announcement.html.gz').url,rawSnapshot:dir+'/abraham-announcement.html.gz',provider:'Frosinone Calcio'}});
 }else{
  const name=teamId+'.html',rawSnapshot=dir+'/'+name+'.gz';
  const s=z.gunzipSync(fs.readFileSync(rawSnapshot)).toString().replace(/\\+"/g,'"');
  const matches=s.split('{"seasonId":').slice(1).map(c=>{const get=k=>c.match(new RegExp('"'+k+'":"([^"\\n]*)"'))?.[1];return {id:get('playerId'),name:get('shirtName'),number:Number(get('bibNumber'))};}).filter(p=>p.id&&p.name===label);
  assert.equal(matches.length,1,playerId);assert.equal(matches[0].number,shirtNumber);
  const m=manifest.find(r=>r.rawSnapshot===rawSnapshot);assert(m);add({provider:'Lega Serie A',sourceUrl:m.url,rawSnapshot,sha256:m.sha256,retrievedAt:m.retrievedAt,documentDate:'2026-12-30',leaguePlayerId:matches[0].id,sourceName:label});
 }
 data.players.push({teamId,playerId,playerName:probablePlayer.currentName,shirtNumber,reason:'missing-probable-number',rosterRequired:false,assignmentScope:'verified-number',history,evidence});
}
data.additionalProbableNumbers=13;
fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');console.log({additionalProbableNumbers:13,totalRecoveredIdentities:data.players.length});
