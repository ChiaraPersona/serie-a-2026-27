// Import observed results only; retain pre-match forecasts, selections and odds.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function build(){
 const rawFile='data/raw/coppa-results/2026-12-03/juventus-sassuolo-espn-summary.json',raw=read(rawFile);
 assert.equal(raw.header.id,'401912261');assert(raw.header.competitions[0].status.type.completed);
 const competitors=raw.header.competitions[0].competitors;
 assert.deepEqual(competitors.map(c=>[c.id,c.homeAway,c.score]),[['111','home','2'],['3997','away','1']]);
 const official=read('data/sources/coppa-official-lineups-2026-27.json').fixtures.find(f=>f.matchId==='oct-6');
 const identities=new Map(official.teams.flatMap(t=>[...t.players,...t.bench].filter(p=>p.providerIds?.espn).map(p=>[String(p.providerIds.espn),{...p,teamId:t.teamId}])));
 const resolve=id=>{const p=identities.get(String(id));assert(p,`Unmapped ESPN ID ${id}`);return p;};
 const playerStats={home:[],away:[]},didNotPlay={home:[],away:[]};
 assert.equal(raw.commentary.filter(e=>/\bhits the (?:bar|(?:left|right) post)\b/i.test(e.text)).length,0);
 for(const team of raw.rosters)for(const row of team.roster){
  if(!row.starter&&!row.subbedIn){const p=identities.get(String(row.athlete.id));didNotPlay[team.homeAway].push({playerId:p?.playerId??null,player:p?.currentName||row.athlete.displayName});continue;}
  const p=resolve(row.athlete.id),stats=Object.fromEntries(row.stats.map(s=>[s.name,s.value]));
  assert.equal(row.starter,official.teams.find(t=>t.teamId===p.teamId).players.some(q=>q.playerId===p.playerId));
  const result={playerId:p.playerId,player:p.currentName,teamId:p.teamId,starter:row.starter,hitWoodwork:0};
  for(const [field,key] of Object.entries({shots:'totalShots',shotsOnTarget:'shotsOnTarget',foulsCommitted:'foulsCommitted',foulsWon:'foulsSuffered',goals:'totalGoals',assists:'goalAssists'})){assert(Number.isInteger(stats[key]),`${p.playerId}/${key}`);result[field]=stats[key];}
  playerStats[team.homeAway].push(result);
 }
 assert.equal(playerStats.home.length,16);assert.equal(playerStats.away.length,16);
 const substitutions=raw.keyEvents.filter(e=>e.type?.type==='substitution').map(e=>{const incoming=resolve(e.participants[0].athlete.id),outgoing=resolve(e.participants[1].athlete.id);assert.equal(incoming.teamId,outgoing.teamId);return {team:incoming.teamId,minute:parseInt(e.clock.displayValue),playerOut:outgoing.currentName,playerOutId:outgoing.playerId,playerIn:incoming.currentName,playerInId:incoming.playerId};});
 assert.equal(substitutions.length,10);
 const event=e=>{const p=resolve(e.participants[0].athlete.id);return {team:p.teamId==='juventus'?'Juventus':'Sassuolo',player:p.currentName,playerId:p.playerId,minute:e.clock.displayValue};};
 const scorers=raw.keyEvents.filter(e=>['goal','own-goal','penalty---scored'].includes(e.type?.type)).map(e=>({...event(e),...(e.type.type==='own-goal'?{team:'Sassuolo',ownGoal:true,detail:'autogol'}:{}),...(e.type.type==='penalty---scored'?{detail:'rigore'}:{}),...(e.participants[1]?{assist:resolve(e.participants[1].athlete.id).currentName,assistId:resolve(e.participants[1].athlete.id).playerId}:{})}));
 const bookings=raw.keyEvents.filter(e=>e.type?.type==='yellow-card').map(event);
 assert.equal(scorers.length,3);assert.equal(bookings.length,3);
 const teamStats={};
 for(const team of raw.boxscore.teams){const side=team.team.id==='111'?'home':'away',stats=Object.fromEntries(team.statistics.map(s=>[s.name,Number(s.displayValue)]));teamStats[side]={};for(const [field,key] of Object.entries({shots:'totalShots',shotsOnTarget:'shotsOnTarget',corners:'wonCorners',foulsCommitted:'foulsCommitted',possession:'possessionPct',yellowCards:'yellowCards',redCards:'redCards',offsides:'offsides'})){assert(Number.isFinite(stats[key]));teamStats[side][field]=stats[key];}teamStats[side].hitWoodwork=0;for(const field of ['shots','shotsOnTarget','foulsCommitted'])assert.equal(playerStats[side].reduce((n,p)=>n+p[field],0),teamStats[side][field],`${side}/${field}`);}
 assert.deepEqual([teamStats.home.shots,teamStats.away.shots,teamStats.home.shotsOnTarget,teamStats.away.shotsOnTarget],[12,16,5,3]);
 const file='data/sources/coppa-italia-2026-27.json',source=read(file),match=source.matches.find(m=>m.id==='oct-6');
 Object.assign(match,{status:'finished',score:{home:2,away:1},halfTimeScore:{home:2,away:1},winner:'Juventus',scorers,bookings,redCards:[],teamStats,playerStats,substitutions,didNotPlay,resultCoverage:{teamMarketSubjects:'canonical',playerStats:'available',participation:'available',bookings:'complete',substitutions:'complete',woodwork:'complete',statisticalSettlement:true,bookmakerCertified:false},resultSource:{label:'Sky Sport · Juventus-Sassuolo risultato e statistiche',url:'https://www.skysports.com/football/juventus-vs-sassuolo/stats/577549',sourceType:'editorial-match-report',retrievedAt:'2026-12-03'},eventsSource:{label:'ESPN · Juventus-Sassuolo match report and player statistics',url:'https://www.espn.com/soccer/matchstats/_/gameId/401912261/sassuolo-juventus',sourceType:'match-provider-boxscore',retrievedAt:'2026-12-03',rawFile,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,rawFile))).digest('hex')},resultVerification:{checkedAt:'2026-12-03',woodworkUrl:'https://www.skysports.com/football/juventus-vs-sassuolo/stats/577549',note:'Sky conferma zero legni per entrambe le squadre. Statistiche osservate, esiti non certificati dal bookmaker.'}});
 // Preserve formatting outside the updated match and its next-round slot.
 let text=fs.readFileSync(path.join(root,file),'utf8');const start=text.search(/\{\s*"id"\s*:\s*"oct-6"/);let depth=0,string=false,escape=false,last=-1;for(let i=start;i<text.length;i++){const c=text[i];if(string){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')string=false;}else if(c==='"')string=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){last=i+1;break;}}
 assert(last>start);text=text.slice(0,start)+JSON.stringify(match,null,2).replaceAll('\n','\n    ')+text.slice(last);
 text=text.replace('"updatedAt": "2026-12-02"','"updatedAt": "2026-12-03"');
 const quarter=source.matches.find(m=>m.id==='qf-3');assert(['Vincente percorso 6','Juventus'].includes(quarter.away));
 text=text.replace(/("id": "qf-3"[^\n]*"away": )"Vincente percorso 6"/,'$1"Juventus"');
 const parsed=JSON.parse(text);assert.equal(parsed.matches.find(m=>m.id==='qf-3').away,'Juventus');
 fs.writeFileSync(path.join(root,file),text);
 console.log('Juventus–Sassuolo 2–1: 32 presenze, 10 cambi; tiri 12–16 e SOT 5–3 riconciliati.');
}
module.exports={build};if(require.main===module)build();
