'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
const write=(f,d)=>{fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),JSON.stringify(d,null,2)+'\n');};
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
const ids=new Map([['David Spinelli','david-spinelli'],['Francisco Baridó','francisco-barido'],['Milton Pereyra','milton-pereyra'],['Andrea Chiummariello','andrea-chiummariello'],['Claudio Lieto','claudio-lieto'],['Mykyta Melnyk','mykyta-melnyk']]);
function parsePlayers(html){
 const text=html.replace(/\\+"/g,'"');
 return text.split('{"seasonId":').slice(1).flatMap(chunk=>{
  const get=key=>chunk.match(new RegExp('"'+key+'":"([^"\\n]*)"'))?.[1];
  const name=get('shirtName');if(!ids.has(name)&&name!=='Costantino Favasuli')return [];
  return [{name,playerId:get('playerId'),firstName:get('mediaFirstName'),lastName:get('mediaLastName'),role:get('roleLabel'),dateOfBirth:get('dateOfBirth'),shirtNumber:Number(get('bibNumber')),nationality:get('nationality'),url:get('playerUrl')}];
 });
}
async function main(){
 const protectedFiles=['data/normalized/predictions.json',...fs.readdirSync(path.join(root,'data/generated/readings/catalogs')).filter(f=>f.endsWith('.json')).map(f=>'data/generated/readings/catalogs/'+f)];
 const before=Object.fromEntries(protectedFiles.map(f=>[f,hash(f)]));
 const evidenceFile='output/napoli-identity-correction-2026-11-30/report.json';
 const evidence=read(evidenceFile).evidence.find(e=>e.url==='https://www.legaseriea.it/team/napoli/squad');assert(evidence);
 const html=zlib.gunzipSync(fs.readFileSync(path.join(root,evidence.rawSnapshot))).toString();assert.equal(crypto.createHash('sha256').update(html).digest('hex'),evidence.sha256);
 const players=[...new Map(parsePlayers(html).map(p=>[p.name,p])).values()];assert.equal(players.length,7);
 const clubUrl='https://legacy.sscnapoli.it/dettaglio-giocatore/?id=5223';
 const res=await fetch(clubUrl);assert(res.ok);const clubHtml=await res.text();
 const plain=clubHtml.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');assert(/Costantino\s+Favasuli/.test(plain));assert(/Centrocampista\s*\|\s*#2/.test(plain));
 const rawSnapshot='data/raw/player-identities/2026-11-30/costantino-favasuli.html.gz';fs.writeFileSync(path.join(root,rawSnapshot),zlib.gzipSync(clubHtml));
 const clubEvidence={url:clubUrl,rawSnapshot,retrievedAt:new Date().toISOString(),sha256:crypto.createHash('sha256').update(clubHtml).digest('hex')};
 const roles={Goalkeeper:'Portiere',Defender:'Difensore',Midfielder:'Centrocampista',Forward:'Attaccante'};
 const aliases=read('data/sources/player-identity-aliases-2026-27.json'),profiles=[];
 for(const p of players.filter(p=>ids.has(p.name))){
  assert(p.playerId?.startsWith('serie-a::Football_Player::'));assert(roles[p.role]);assert(/^2008-\d\d-\d\d/.test(p.dateOfBirth));
  const id=ids.get(p.name),names=[...new Set([p.name,p.firstName+' '+p.lastName,...(id==='milton-pereyra'?['Milton Pereyr']:[])])];
  // The truncated alias is accepted only for Napoli, with matching official squad identity.
  const identity={teamId:'napoli',playerId:id,canonicalName:p.name,aliases:names,providerIds:{legaseriea:p.playerId},evidence:[evidence]};
  const previous=aliases.players.find(x=>x.teamId==='napoli'&&x.playerId===id);
  if(previous)Object.assign(previous,identity);else aliases.players.push(identity);
  profiles.push({schemaVersion:1,id,name:p.name,providerIds:identity.providerIds,currentTeam:'Napoli',currentSeason:'2026/27',role:roles[p.role],detailedRole:roles[p.role],detailedRoles:[roles[p.role]],dateOfBirth:p.dateOfBirth.slice(0,10),shirtNumber:p.shirtNumber,nationality:p.nationality,previousSeason:{season:'2025/26',entries:[],totals:null},sources:[{provider:'Lega Serie A',...evidence}],dataQuality:{status:'partial',uncertainAssociation:false,associationMethod:'verified-league-squad-player-id',note:'Anagrafica e ruolo verificati. Nessuna statistica individuale imputata; valori mancanti N/D.'}});
 }
 write('data/sources/player-identity-aliases-2026-27.json',aliases);
 const team=read('data/teams/napoli.json');
 const favasuli=team.squad.find(p=>p.id==='costantino-favasuli');
 const classifications={canonicalRole:favasuli.role,classificationConflict:true,observations:[{role:'Centrocampista',...evidence},{role:'Centrocampista',...clubEvidence}],note:'La classificazione attuale di club e Lega differisce dal ruolo canonico usato dal modello. Non implica equivalenza tattica con tutti i centrocampisti; nessuna riclassificazione automatica.'};
 for(const f of ['data/teams/napoli.json','data/generated/team-pages/napoli-squad.json']){
  const d=read(f),pool=d.squad||d.players;for(const p of profiles)if(!pool.some(x=>x.id===p.id))pool.push(p);
  pool.find(p=>p.id==='costantino-favasuli').roleClassifications=classifications;write(f,d);
 }
 const supplements={schemaVersion:1,season:'2026/27',teams:{napoli:{players:[...profiles,team.squad.find(p=>p.id==='claudio-pugliese')],roleClassifications:{'costantino-favasuli':classifications}}}};
 write('data/sources/team-pages/verified-roster-supplements-2026-27.json',supplements);
 const fixtures=read('data/normalized/matches.json'),byId=new Map(fixtures.map(m=>[m.id,m]));let linked=[];
 const resolver=require('./player-identity').loadPlayerIdentities(root);
 for(const file of ['data/normalized/matches.json','data/sources/match-results-2026-27.json']){
  const data=read(file);for(const m of Array.isArray(data)?data:data.matches)for(const side of ['home','away']){
   if(byId.get(m.id||m.matchId)?.[side+'Team']!=='napoli')continue;
   for(const p of m.didNotPlay?.[side]||[]){const identity=resolver.resolve('napoli',p.player);if(!identity||!profiles.some(x=>x.id===identity.playerId))continue;
    assert(!p.playerId||p.playerId===identity.playerId);if(!p.playerId){p.playerId=identity.playerId;linked.push({file,matchId:m.id||m.matchId,player:p.player,playerId:p.playerId});}
   }
  }write(file,data);
 }
 // Observed substitutions are evidence of changes of formation, not proof that two roles are equivalent.
 const roster=new Map(read('data/teams/napoli.json').squad.map(p=>[p.id,p]));
 const transitions=fixtures.filter(m=>m.status==='finished'&&m.matchday<13).flatMap(m=>(m.substitutions||[]).filter(s=>s.team==='napoli').flatMap(s=>{const a=roster.get(s.playerInId),b=roster.get(s.playerOutId);return a&&b&&a.role!==b.role?[{matchId:m.id,minute:s.minute,playerInId:a.id,inRole:a.role,playerOutId:b.id,outRole:b.role}]:[]}));
 for(const [file,digest]of Object.entries(before))assert.equal(hash(file),digest,`Protected forecast/catalog changed: ${file}`);
 write('output/napoli-roster-completion-2026-11-30/report.json',{profiles:profiles.map(p=>({id:p.id,name:p.name,role:p.role})),linked,roleClassifications:classifications,preMatchCrossRoleSubstitutions:transitions,protectedHashes:before,forecastsAndCatalogsUnchanged:true,remainingUnknownIdentities:[],note:'Christian Garofalo remains a resolved historical identity, not added to the current squad without current membership evidence. No role compatibility or selection criteria changed.'});
 console.log(JSON.stringify({profiles:profiles.length,linked:linked.length,preMatchCrossRoleSubstitutions:transitions.length,forecastsAndCatalogsUnchanged:true}));
}
module.exports={parsePlayers};if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
