const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base='data/raw/coppa-players/2026-12-01',read=f=>JSON.parse(fs.readFileSync(path.join(root,f))),raw=f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,base,f+'.json.gz'))));
async function main(){
 const officialOnly=process.argv.includes('--official'),previous=officialOnly?read('data/raw/coppa-players/2026-12-01/individual-manifest.json'):{players:[],requests:[]};
 const aliases=read('data/sources/coppa-player-aliases-2026-27.json'),lineups=officialOnly?{fixtures:read('data/sources/coppa-official-lineups-2026-27.json').fixtures.map(f=>({...f,teams:f.teams.map(t=>({...t,players:[...t.players,...t.bench].filter(p=>p.playerId).map(p=>p.sourceName)}))}))}:read('data/sources/coppa-probable-formations-2026-27.json'),tasks=[],players=[];
 for(const f of lineups.fixtures)for(const t of f.teams){
  const roster=raw(t.teamId+'-roster-2026');assert.equal(roster.season.year,2026);
  const localFile=path.join(root,'data/teams/'+t.teamId+'.json'),local=fs.existsSync(localFile)?read('data/teams/'+t.teamId+'.json').squad:[];
  for(const name of t.players){const id=aliases.teams[t.teamId][name];assert(id);const historical=local.find(p=>p.id===id),espn=String(aliases.providerSupplements[id]||historical?.providerIds?.espn||'');assert(espn,'ID ESPN mancante '+id);
   const member=roster.athletes.find(p=>String(p.id)===espn);assert(member,`Associazione club/ID non verificata: ${t.teamId}/${id}/${espn}`);
   players.push({fixtureId:f.matchId,teamId:t.teamId,name,playerId:id,providerPlayerId:espn,canonicalName:member.displayName,position:member.position.abbreviation,shirtNumber:member.jersey?Number(member.jersey):null});
   if(!previous.requests.some(r=>r.id===id&&r.season===2026&&!r.error))tasks.push({id,teamId:t.teamId,espn,season:2026,league:t.teamId==='cremonese'?'ita.2':'ita.1'});
   if(!historical?.previousSeason?.totals?.minutes&&!previous.requests.some(r=>r.id===id&&r.season===2025&&!r.error))tasks.push({id,teamId:t.teamId,espn,season:2025,league:'ita.1'});
  }
 }
 let next=0;const results=[];
 await Promise.all(Array.from({length:4},async()=>{while(next<tasks.length){const t=tasks[next++],key=`${t.id}-${t.league}-${t.season}`,file=`${base}/${key}.json.gz`,url=`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${t.league}/seasons/${t.season}/types/1/athletes/${t.espn}/statistics/0?lang=en&region=us`;try{
   let payload;if(fs.existsSync(path.join(root,file)))payload=raw(key);else{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);payload=await r.json();fs.writeFileSync(path.join(root,file),zlib.gzipSync(JSON.stringify(payload)));}
   results.push({...t,key,url,file,retrievedAt:new Date().toISOString(),sha256:crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')});
  }catch(e){results.push({...t,key,url,error:e.message});}
  if(results.length%20===0)console.log(`${results.length}/${tasks.length} statistiche consultate`);
 }}));
 const missing=results.filter(r=>r.error&&r.season===2025);
 for(const t of missing){try{const url=`https://sports.core.api.espn.com/v2/sports/soccer/athletes/${t.espn}/leagues?lang=en&region=us&limit=100`,r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)continue;const payload=await r.json();fs.writeFileSync(path.join(root,base,`${t.id}-leagues.json.gz`),zlib.gzipSync(JSON.stringify(payload)));
  const leagues=[...new Set((payload.items||[]).map(v=>v.$ref?.match(/\/leagues\/([^?]+)/)?.[1]).filter(v=>v&&/^[a-z]{3}\.[12]$/.test(v)&&v!==t.league))];
  for(const league of leagues){try{const key=`${t.id}-${league}-2025`,url=`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${league}/seasons/2025/types/1/athletes/${t.espn}/statistics/0?lang=en&region=us`,res=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!res.ok)continue;const d=await res.json(),stats=Object.fromEntries((d.splits?.categories||[]).flatMap(c=>c.stats||[]).map(s=>[s.name,s.value]));if(!(stats.appearances>0))continue;const file=`${base}/${key}.json.gz`;fs.writeFileSync(path.join(root,file),zlib.gzipSync(JSON.stringify(d)));results.push({...t,key,league,url,file,error:undefined,retrievedAt:new Date().toISOString(),sha256:crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex')});break;}catch{}}
 }catch{}}
 const result={asOf:'2026-12-01',players:[...new Map([...previous.players,...players].map(p=>[`${p.fixtureId}:${p.teamId}:${p.playerId}`,p])).values()],requests:[...new Map([...previous.requests,...results].map(r=>[r.key,r])).values()]};fs.writeFileSync(path.join(root,base,'individual-manifest.json'),JSON.stringify(result,null,2)+'\n');console.log(`Identità verificate: ${result.players.length}; nuovi snapshot: ${results.filter(r=>!r.error).length}; mancanti: ${results.filter(r=>r.error&&!results.some(q=>q.id===r.id&&q.season===r.season&&!q.error)).length}`);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
