// Scoped Cup readings using the existing forecast engine; no bookmaker contract mutation.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function write(f,d){const p=path.join(root,f),s=JSON.stringify(d)+'\n';fs.mkdirSync(path.dirname(p),{recursive:true});if(!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==s)fs.writeFileSync(p,s);}
function build({targetMatchIds=null}={}){
 const source=read('data/sources/readings/_coppa-ottavi-2026-27.json'),cup=read('data/normalized/coppa-italia-2026-27.json');
 const probable=read('data/sources/coppa-probable-formations-2026-27.json');
 const assignments=read('data/sources/coppa-referee-assignments-2026-27.json');
 const cremonese=read('data/sources/cremonese-pre-como-2026-12-01.json');
 const directory=read('data/teams/index.json');
 const h2h=read('data/generated/head-to-head/first-leg-2026-27.json');
 const buildScenario=require('./coppa-reading-scenario.cjs').createContext({targetMatchIds});
 const officialFile='data/sources/coppa-official-lineups-2026-27.json';
 const official=fs.existsSync(path.join(root,officialFile))?read(officialFile):{fixtures:[]};
 const buildIndividuals=require('./coppa-individual-data.cjs').context();
 const refereeHistory=read('data/normalized/coppa-referee-history-2026-27.json');
 const previousFile=path.join(root,'data/normalized/coppa-readings-2026-27.json');
 const previous=fs.existsSync(previousFile)?read('data/normalized/coppa-readings-2026-27.json').fixtures:[];
 const teams=[...read('data/normalized/teams.json'),...read('data/sources/coppa-opponents-2026-27.json').teams];
 const league=read('data/normalized/matches.json'),byName=new Map(teams.map(t=>[t.name,t]));
 const fixtures=source.fixtures.map(row=>{
  const raw=cup.matches.find(m=>m.id===row.matchId);if(!raw||raw.stage!==source.format.stage)throw Error('Turno Coppa non valido: '+row.matchId);
  const home=byName.get(raw.home),away=byName.get(raw.away);if(!home||!away)throw Error('Identità squadra Coppa mancante');
  const match={...raw,homeTeam:home.id,awayTeam:away.id,matchday:'Ottavi',format:source.format};
  const assignment=assignments.fixtures.find(f=>f.matchId===match.id&&f.date===match.date);
  if(assignment)match.refereeAssignment=assignment;
  const form=[home,away].map(team=>{
   const games=league.filter(m=>m.status==='finished'&&m.score&&m.date<match.date&&[m.homeTeam,m.awayTeam].includes(team.id)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
   return {teamId:team.id,competition:games.length?'serie-a':null,games:games.map(m=>({id:m.id,date:m.date,home:teams.find(t=>t.id===m.homeTeam).name,away:teams.find(t=>t.id===m.awayTeam).name,score:m.score})),wins:games.length?games.filter(m=>m.homeTeam===team.id?m.score.home>m.score.away:m.score.away>m.score.home).length:null};
  });
  let cremoneseProfile;
  if(match.id===cremonese.fixtureId){
   const games=cremonese.matches.filter(m=>m.date<match.date).sort((a,b)=>b.date.localeCompare(a.date));
   const summarize=rows=>({played:rows.length,wins:rows.filter(m=>m.home==='Cremonese'?m.score.home>m.score.away:m.score.away>m.score.home).length,draws:rows.filter(m=>m.score.home===m.score.away).length,losses:rows.filter(m=>m.home==='Cremonese'?m.score.home<m.score.away:m.score.away<m.score.home).length,goalsFor:rows.reduce((n,m)=>n+(m.home==='Cremonese'?m.score.home:m.score.away),0),goalsAgainst:rows.reduce((n,m)=>n+(m.home==='Cremonese'?m.score.away:m.score.home),0)});
   const recent=games.slice(0,5),away=games.filter(m=>m.away==='Cremonese');
   form[1]={teamId:'cremonese',competition:'serie-b',games:recent,wins:summarize(recent).wins};
   cremoneseProfile={...cremonese,recent:summarize(recent),away:summarize(away),seasonEvidence:read('data/normalized/cremonese-season-evidence-2026-27.json')};
  }
  const formation=probable.fixtures.find(f=>f.matchId===match.id);
  if(formation&&(formation.status!=='probable'||formation.teams.length!==2||[home.id,away.id].some(id=>formation.teams.filter(t=>t.teamId===id&&t.status==='probable'&&t.players.length===11&&new Set(t.players).size===11).length!==1)))throw Error('Probabili Coppa non valide: '+match.id);
  const pair=[home.id,away.id].sort().join('|');
  const archivedHistory=h2h.fixtures.find(f=>[f.homeTeamId,f.awayTeamId].sort().join('|')===pair)||null;
  const currentMeetings=league.filter(m=>m.status==='finished'&&m.score&&m.date<match.date&&[m.homeTeam,m.awayTeam].sort().join('|')===pair).map(m=>({...m,competition:'Serie A',homeTeam:{id:m.homeTeam,name:teams.find(t=>t.id===m.homeTeam).name},awayTeam:{id:m.awayTeam,name:teams.find(t=>t.id===m.awayTeam).name}}));
  const priorMeetings=archivedHistory?[]:read('data/normalized/referee-matches/2025-26/serie-a.json').matches.filter(m=>m.score&&m.date<match.date&&[m.homeTeam.slug,m.awayTeam.slug].sort().join('|')===pair).map(m=>({...m,competition:'Serie A',homeTeam:{...m.homeTeam,id:m.homeTeam.slug},awayTeam:{...m.awayTeam,id:m.awayTeam.slug}}));
  const history=archivedHistory||currentMeetings.length||priorMeetings.length?{...archivedHistory,previousMeetings:[...currentMeetings,...(archivedHistory?.previousMeetings||priorMeetings)]}:null;
  const teamDirectory={teams:[home,away].map(t=>{const meta=directory.teams.find(x=>x.id===t.id)||t;return {id:t.id,name:t.name,logo:t.logo,colors:t.colors,coach:t.id==='cremonese'?cremonese.coach:meta.coach,stadium:meta.stadium,preferredFormation:meta.preferredFormation};})};
  const fixture={match,teams:[home,away].map(({id,name,shortName,logo,colors})=>({id,name,shortName:shortName||name,logo,colors})),teamDirectory,history,paragraphs:row.paragraphs,form,format:source.format,sources:source.sources,updatedAt:source.updatedAt,...(cremoneseProfile?{cremoneseProfile}:{}),...(formation?{probableFormation:formation}:{})};
  const confirmed=official.fixtures.find(f=>f.matchId===match.id&&f.status==='official');
  if(confirmed)fixture.formation={...confirmed,teams:confirmed.teams.map(t=>({...t,playerRecords:t.players,players:t.players.map(p=>p.sourceName),playerIds:t.players.map(p=>p.playerId)}))};
  fixture.individualData=buildIndividuals(fixture);
  const recentHistory=read('data/generated/serie-a-team-history.json');
  fixture.recentTeamHistory={schemaVersion:1,season:match.season,teams:Object.fromEntries([home,away].map(team=>{
   let rows=recentHistory.teams[team.id]||[];
   if(team.id==='cremonese')rows=cremoneseProfile.seasonEvidence.matches.map(m=>{
    const side=m.homeTeam===team.id?'home':'away',other=side==='home'?'away':'home',goalsFor=m.score[side],goalsAgainst=m.score[other];
    return {id:m.id,date:m.date,competition:m.competition,competitionLabel:'Serie B',season:m.season,venue:side==='home'?'Casa':'Trasferta',opponent:cremoneseProfile.seasonEvidence.teamNames[m[other+'Team']],goalsFor,goalsAgainst,result:goalsFor>goalsAgainst?'V':goalsFor<goalsAgainst?'S':'P',stats:m.teamStats[side],statsAgainst:m.teamStats[other]};
   });
   return [team.id,rows.filter(r=>r.date.slice(0,10)<match.date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10)];
  }))};
  fixture.refereeHistory=refereeHistory.fixtures.find(f=>f.fixtureId===match.id);
  fixture.scenario=buildScenario(fixture,previous.find(f=>f.match.id===match.id)?.scenario);
  return fixture;
 });
 const schedina=require('./build-coppa-schedina.cjs').build({readings:{competition:source.competition,fixtures}});
 for(const fixture of fixtures)fixture.marketCatalog={schemaVersion:4,matches:schedina.marketCatalog.matches.filter(m=>m.matchId===fixture.match.id)};
 write('data/normalized/coppa-readings-2026-27.json',{competition:source.competition,fixtures});
 const index=read('data/generated/readings/index.json');
 index.matches=index.matches.filter(m=>m.competition!=='coppa-italia');
 index.fixtureIds=index.fixtureIds.filter(id=>!cup.matches.some(m=>m.id===id));
 for(const fixture of fixtures){const m=fixture.match;index.matches.push(m);index.fixtureIds.push(m.id);for(const team of fixture.teams){const previous=index.teams.find(t=>t.id===team.id);if(!previous)index.teams.push(team);else if(team.id==='cremonese')Object.assign(previous,team);}write(`data/generated/readings/matches/${m.id}.json`,{cupReading:fixture});}
 write('data/generated/readings/index.json',index);
 console.log(`Coppa Italia: ${fixtures.length} Letture degli ottavi, gara unica.`);
}
module.exports={build};if(require.main===module){const i=process.argv.indexOf('--fixtures');build({targetMatchIds:i<0?null:process.argv[i+1].split(',')});}
