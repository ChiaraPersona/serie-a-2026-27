'use strict';
// Identity-only repair. Never rebuild forecasts for completed fixtures.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const save = (f, value) => { fs.mkdirSync(path.dirname(path.join(root, f)), {recursive:true}); fs.writeFileSync(path.join(root, f), JSON.stringify(value, null, 2)+'\n'); };
const digest = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
async function main() {
  const protectedFiles = ['data/normalized/predictions.json', ...fs.readdirSync(path.join(root,'data/predictions')).filter(f=>f.endsWith('.json')).map(f=>'data/predictions/'+f)];
  const before = Object.fromEntries(protectedFiles.map(f=>[f,digest(f)]));
  const retrievedAt = new Date().toISOString();
  const evidence = [];
  for (const [name,url,pattern] of [
    ['claudio-pugliese','https://legacy.sscnapoli.it/dettaglio-giocatore/?id=5043',/Claudio\s+Pugliese/i],
    ['napoli-squad','https://www.legaseriea.it/team/napoli/squad',/Contini/i]
  ]) {
    const response = await fetch(url); assert(response.ok, `${url}: ${response.status}`);
    const html = await response.text(); assert(pattern.test(html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')), `Missing identity in ${url}`);
    const rawSnapshot = `data/raw/player-identities/2026-11-30/${name}.html.gz`;
    fs.mkdirSync(path.dirname(path.join(root,rawSnapshot)),{recursive:true});
    fs.writeFileSync(path.join(root,rawSnapshot),zlib.gzipSync(html));
    evidence.push({url,rawSnapshot,retrievedAt,sha256:crypto.createHash('sha256').update(html).digest('hex')});
  }
  const registry = read('data/sources/player-identity-aliases-2026-27.json');
  for (const identity of [
    {teamId:'napoli',playerId:'claudio-pugliese',canonicalName:'Claudio Pugliese',aliases:['Claudio Pugliese','Pugliese C.'],providerIds:{sscnapoli:'5043'},evidence:[evidence[0]]},
    {teamId:'napoli',playerId:'nikita-contini',canonicalName:'Nikita Contini',aliases:['Nikita Contini','Nikita Contini Baranovsky'],evidence:[evidence[1]]}
  ]) {
    const old=registry.players.find(p=>p.teamId===identity.teamId&&p.playerId===identity.playerId);
    if(old) {old.aliases=[...new Set([...old.aliases,...identity.aliases])];old.evidence=identity.evidence;}
    else registry.players.push(identity);
  }
  save('data/sources/player-identity-aliases-2026-27.json',registry);
  const profile = {schemaVersion:1,id:'claudio-pugliese',name:'Claudio Pugliese',providerIds:{sscnapoli:'5043'},currentTeam:'Napoli',currentSeason:'2026/27',role:'Portiere',detailedRole:'Portiere',detailedRoles:['Portiere'],shirtNumber:12,dateOfBirth:'2008-04-15',previousSeason:{season:'2025/26',entries:[],totals:null},sources:[{provider:'SSC Napoli',...evidence[0]}],dataQuality:{status:'partial',uncertainAssociation:false,associationMethod:'verified-club-profile',note:'Identità, ruolo, numero e nascita verificati. Statistiche individuali N/D; nessun valore imputato.'}};
  for(const file of ['data/teams/napoli.json','data/generated/team-pages/napoli-squad.json']) {
    const payload=read(file), players=payload.squad||payload.players;
    if(!players.some(p=>p.id===profile.id))players.push(profile);
    save(file,payload);
  }
  const official=read('data/sources/official-lineups-2026-27.json');
  const fixture=official.fixtures.find(f=>f.matchId==='sassuolo-napoli-2026-27-md-13');
  const bench=fixture.teams.find(t=>t.teamId==='napoli').substitutes;
  const keeper=bench.find(p=>p.sourceName==='Pugliese C.'); assert(keeper);
  Object.assign(keeper,{playerId:profile.id,currentName:profile.name,identityStatus:'resolved-canonical',role:'Portiere'});
  fixture.identityNotes=(fixture.identityNotes||[]).filter(n=>!n.includes('Pugliese C. unresolved'));
  fixture.identityUpdatedAt=retrievedAt;
  save('data/sources/official-lineups-2026-27.json',official);
  const index=read('data/teams/index.json');
  const entry=index.officialLineups[fixture.matchId+':napoli'];
  entry.substitutes=entry.substitutes.map(n=>n==='Pugliese C.'?profile.name:n);
  save('data/teams/index.json',index);
  const linked=[];
  const fixturesById=new Map(read('data/normalized/matches.json').map(m=>[m.id,m]));
  for(const file of ['data/normalized/matches.json','data/sources/match-results-2026-27.json']) {
    const payload=read(file), matches=Array.isArray(payload)?payload:payload.matches;
    for(const match of matches)for(const side of ['home','away']) {
      const fixtureIdentity=fixturesById.get(match.id||match.matchId);
      if((match[side+'Team']||fixtureIdentity?.[side+'Team'])!=='napoli')continue;
      for(const player of [...(match.didNotPlay?.[side]||[]),...(match.playerStats?.[side]||[])]) {
        const id=player.player==='Claudio Pugliese'?'claudio-pugliese':player.player==='Nikita Contini Baranovsky'?'nikita-contini':null;
        if(!id||player.playerId===id)continue;
        assert(!player.playerId||player.playerId==='nikita-contini-baranovsky');
        linked.push({file,matchId:match.id||match.matchId,previousId:player.playerId,playerId:id}); player.playerId=id;
      }
    }
    save(file,payload);
  }
  require('./player-identity').loadPlayerIdentities(root);
  for(const [file,hash]of Object.entries(before))assert.equal(digest(file),hash,`Forecast changed: ${file}`);
  save('output/napoli-identity-correction-2026-11-30/report.json',{retrievedAt,evidence,linked,protectedHashes:before,forecastsUnchanged:true,remainingLimitation:'UNASSIGNED_ROLE_MINUTES: no canonical midfielder on the official bench. Giovane replacing Anguissa is an observed cross-role change; roles and forecast formulas are unchanged.'});
  console.log(JSON.stringify({linked:linked.length,forecastsUnchanged:true}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
