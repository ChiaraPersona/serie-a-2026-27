'use strict';
const fs=require('node:fs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function build(){
 const europe=read('data/sources/european-player-week-md15-2026-27.json');
 const targets=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.matchday===15);
 const names=new Map(read('data/normalized/teams.json').map(t=>[t.id,t.name]));
 const predictions=read('data/normalized/predictions.json');
 for(const fixture of targets){
  const file=`data/sources/readings/${fixture.id}.json`,reading=read(file);
  const matches=europe.matches.filter(m=>[fixture.homeTeam,fixture.awayTeam].includes(m.teamId)&&m.date<fixture.date);
  const labels={'champions-league':'Champions League','europa-league':'Europa League','conference-league':'Conference League'};
  const prediction=predictions.predictions.find(p=>p.matchId===fixture.id);
  if(prediction)prediction.europeanRecentMatches=matches.map(m=>({teamId:m.teamId,team:names.get(m.teamId),competition:labels[m.competition],date:m.date,opponent:m.opponent,score:m.score,daysBetweenMatches:Math.round((Date.parse(fixture.date)-Date.parse(m.date))/86400000),players:m.players.filter(p=>p.playerId)}));
  reading.sections.form.signals=reading.sections.form.signals.filter(s=>!s.startsWith('Impegno europeo:'));
  for(const m of matches){
   const days=Math.round((Date.parse(fixture.date)-Date.parse(m.date))/86400000);
   reading.sections.form.signals.push(`Impegno europeo: ${names.get(m.teamId)}, ${labels[m.competition]} del ${m.date}, ${m.opponent} (${m.score.team}-${m.score.opponent}); ${days} giorni tra le date delle gare. ${m.players.length} presenze; minuti individuali N/D ove non disponibili. Nessuna rotazione presunta.`);
   reading.sections.form.signals.push(`Impegno europeo: ${names.get(m.teamId)}, tiri/tiri in porta individuali: ${m.players.filter(p=>p.playerId).map(p=>`${p.name} ${p.shots??'N/D'}/${p.shotsOnTarget??'N/D'}`).join('; ')}. Dati descrittivi separati dal campionato, senza correttivi aggiuntivi alle probabilità.`);
  }
  reading.internalSources=reading.internalSources.filter(s=>s.kind!=='european-md15').concat(matches.map(m=>({kind:'european-md15',url:m.sourceUrl,retrievedAt:m.sourceRetrievedAt,rawSnapshot:m.rawPath})));
  fs.writeFileSync(file,JSON.stringify(reading,null,2)+'\n');
 }
 fs.writeFileSync('data/normalized/predictions.json',JSON.stringify(predictions,null,2)+'\n');
}
module.exports={build};if(require.main===module)build();
