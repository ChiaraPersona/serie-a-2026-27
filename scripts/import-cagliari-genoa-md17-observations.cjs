'use strict';
// Partial final report: never convert unavailable individual counts to zero.
exports.importFinal=({config,official})=>{
 const fixture=official.fixtures.find(f=>f.matchId===config.matchId);
 const observations=require('../data/sources/result-evidence/cagliari-genoa-md17-2027-01-02.json');
 const players=Object.fromEntries(fixture.teams.flatMap(t=>[...t.players,...t.substitutes].filter(p=>p.playerId).map(p=>[p.playerId,{playerId:p.playerId,player:p.currentName,team:t.teamId}])));
 const substitutions=observations.substitutions.map(([team,minute,playerOutId,playerInId])=>({team,minute,playerOutId,playerInId,playerOut:players[playerOutId].player,playerIn:players[playerInId].player}));
 const scorers=[['genoa',24,'djibril-sow'],['cagliari',28,'alessandro-sugamele'],['cagliari',47,'alessandro-sugamele']].map(([team,minute,id])=>({...players[id],team,minute,assist:null,assistPlayerId:null,ownGoal:false,penalty:false}));
 const bookings=[['adam-obert',32],['elia-caprile',89]].map(([id,minute])=>({...players[id],minute,card:'yellow',period:minute<=45?'firstHalf':'secondHalf',postMatchEvent:false}));
 const playerStats={},didNotPlay={};
 for(const side of ['home','away']){
  const team=config[side].slug,t=fixture.teams.find(t=>t.teamId===team),appeared=new Set([...t.players.map(p=>p.playerId),...substitutions.filter(s=>s.team===team).map(s=>s.playerInId)]);
  playerStats[side]=[...appeared].map(id=>{const starter=t.players.some(p=>p.playerId===id),start=starter?0:substitutions.find(s=>s.playerInId===id).minute,end=substitutions.find(s=>s.playerOutId===id)?.minute??90;return {...players[id],starter,minutes:end-start,minutesStatus:'estimated-regulation-time',rating:null,goals:scorers.filter(s=>s.playerId===id).length,assists:null,shots:null,shotsOnTarget:null,foulsCommitted:null,foulsWon:null,expectedGoals:null,saves:id==='elia-caprile'?3:id==='justin-bijlow'?2:null,hitWoodwork:null};});
  didNotPlay[side]=t.substitutes.filter(p=>p.playerId&&!appeared.has(p.playerId)).map(p=>players[p.playerId]);
 }
 const result={matchId:config.matchId,status:'finished',score:{home:2,away:1},halfTimeScore:{home:1,away:1},formations:{home:fixture.teams[0].formation,away:fixture.teams[1].formation},scorers,bookings,substitutions,didNotPlay,teamStats:observations.teamStats,playerStats,sourceUrl:config.url,attendance:null,mvp:null,coverage:{teamStats:'partial',playerStats:'partial',participation:'available',bookings:'partial',substitutions:'complete',teamMarketSubjects:'canonical',note:'Risultato finale e partecipazioni verificati. Tiri, tiri in porta, falli e pali/traverse individuali N/D; ammonizioni individuali parziali. Minuti stimati sui 90 regolamentari. Nessuna liquidazione certificata.'}};
 return {result,overlay:[config.url,'CAG',playerStats.home.map(p=>[p.player,null,null,null,null]),'GEN',playerStats.away.map(p=>[p.player,null,null,null,null])],unresolved:[]};
};
