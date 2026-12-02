// Observed match data only: never regenerate prices, selections or forecasts.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function build(){
 const rawFile='data/raw/coppa-results/2026-12-01/inter-genoa-espn-summary.json',raw=read(rawFile);
 assert.equal(raw.header.id,'401912257');assert(raw.header.competitions[0].status.type.completed);
 const official=read('data/sources/coppa-official-lineups-2026-27.json').fixtures.find(f=>f.matchId==='oct-1');
 const identities=new Map(official.teams.flatMap(t=>[...t.players,...t.bench].map(p=>[String(p.providerIds.espn),{...p,teamId:t.teamId}])));
 const resolve=id=>{const p=identities.get(String(id));assert(p,`Unmapped ESPN ID ${id}`);return p;};
 const woodwork=raw.commentary.filter(e=>/\bhits the (?:bar|(?:left|right) post)\b/i.test(e.text));
 assert.equal(woodwork.length,2);
 const woodworkIds=new Map([['aleksandar-stankovic',1],['john-stones',1]]);
 assert(woodwork.some(e=>e.text.startsWith('Aleksandar Stankovic ')));assert(woodwork.some(e=>e.text.startsWith('John Stones ')));
 const playerStats={home:[],away:[]},didNotPlay={home:[],away:[]};
 for(const team of raw.rosters)for(const row of team.roster){
  const p=resolve(row.athlete.id),stats=Object.fromEntries(row.stats.map(s=>[s.name,s.value]));
  if(!row.starter&&!row.subbedIn){didNotPlay[team.homeAway].push({playerId:p.playerId,player:p.currentName});continue;}
  assert.equal(row.starter,official.teams.find(t=>t.teamId===p.teamId).players.some(q=>q.playerId===p.playerId));
  for(const key of ['totalShots','shotsOnTarget'])assert(Number.isInteger(stats[key]));
  playerStats[team.homeAway].push({playerId:p.playerId,player:p.currentName,teamId:p.teamId,starter:row.starter,shots:stats.totalShots,shotsOnTarget:stats.shotsOnTarget,hitWoodwork:woodworkIds.get(p.playerId)||0});
 }
 assert.equal(playerStats.home.length,15);assert.equal(playerStats.away.length,16);
 const substitutions=raw.keyEvents.filter(e=>e.type?.type==='substitution').map(e=>{
  assert.equal(e.participants.length,2);const incoming=resolve(e.participants[0].athlete.id),outgoing=resolve(e.participants[1].athlete.id);assert.equal(incoming.teamId,outgoing.teamId);
  const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');assert(fold(e.text).includes(fold(`${e.participants[0].athlete.displayName} replaces ${e.participants[1].athlete.displayName}`)));
  return {team:incoming.teamId,minute:parseInt(e.clock.displayValue),playerOut:outgoing.currentName,playerOutId:outgoing.playerId,playerIn:incoming.currentName,playerInId:incoming.playerId};
 });assert.equal(substitutions.length,9);
 const file='data/sources/coppa-italia-2026-27.json',source=read(file),match=source.matches.find(m=>m.id==='oct-1');
 const protectedMatches=JSON.stringify(source.matches.filter(m=>m.id!=='oct-1'));
 Object.assign(match,{playerStats,substitutions,didNotPlay,eventsSource:{label:'ESPN · Inter-Genoa match report and player statistics',url:'https://www.espn.com/soccer/matchstats/_/gameId/401912257/genoa-internazionale',sourceType:'match-provider-boxscore',retrievedAt:'2026-12-02',rawFile,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,rawFile))).digest('hex')},resultCoverage:{...match.resultCoverage,playerStats:'available',participation:'available',substitutions:'complete',woodwork:'complete',statisticalSettlement:true,bookmakerCertified:false}});
 for(const [side,total,sot] of [['home',14,2],['away',10,3]]){assert.equal(playerStats[side].reduce((n,p)=>n+p.shots,0),total);assert.equal(playerStats[side].reduce((n,p)=>n+p.shotsOnTarget,0),sot);match.teamStats[side].shots=total;}
 assert.equal(JSON.stringify(source.matches.filter(m=>m.id!=='oct-1')),protectedMatches);
 // Preserve formatting outside the one fixture object.
 const text=fs.readFileSync(path.join(root,file),'utf8'),start=text.search(/\{\s*"id"\s*:\s*"oct-1"/);
 let depth=0,string=false,escape=false,last=-1;for(let i=start;i<text.length;i++){const c=text[i];if(string){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')string=false;}else if(c==='"')string=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){last=i+1;break;}}
 assert(last>start);fs.writeFileSync(path.join(root,file),text.slice(0,start)+JSON.stringify(match,null,2).replaceAll('\n','\n    ')+text.slice(last));
 fs.mkdirSync(path.join(root,'data/technical-archive/coppa-results'),{recursive:true});
 fs.writeFileSync(path.join(root,'data/technical-archive/coppa-results/inter-genoa-2026-12-01-evidence.json'),JSON.stringify({fixtureId:match.id,source:match.eventsSource,crossCheckUrl:'https://www.shotifystats.com/match/inter-vs-genoa-2026-12-01/report',clubReportUrl:'https://www.inter.it/it/match_center/5416',woodwork,substitutions,playerStats},null,2)+'\n');
 console.log('Inter–Genoa: 31 presenze, 9 cambi, 2 legni; tiri 14–10 e SOT 2–3 riconciliati.');
}
module.exports={build};if(require.main===module)build();
