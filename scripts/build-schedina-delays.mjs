import fs from 'node:fs';
import {analyseDelays} from '../js/pages/betting-delays.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
export function buildDelays(){
 const matches=read('data/normalized/matches.json'),official=read('data/sources/official-lineups-2026-27.json').fixtures,teams=read('data/teams/index.json').teams,rounds={};
 const refereeHistory=read('data/generated/reading-referee-history.json');
 const assistSource=read('data/sources/serie-a-assist-observations-2026-27.json');
 const goalObservations=read('data/sources/serie-a-goal-xg-observations-2026-27.json');
 const assistById=new Map(assistSource.matches.map(m=>[m.matchId,m]));
 // Keep every historical fixture, including gaps, so a missing report interrupts
 // the assist drought instead of silently shortening its denominator.
 const assistMatches=matches.map(m=>{const observed=assistById.get(m.id);return {...m,playerStats:observed?.playerStats||{home:[],away:[]},didNotPlay:Object.fromEntries(['home','away'].map(side=>[side,[...(m.didNotPlay?.[side]||[]),...(observed?.didNotPlay?.[side]||[])]]))};});
 const days=[...new Set(matches.filter(m=>m.competition==='serie-a'&&m.status==='scheduled').map(m=>m.matchday))];
 for(const matchday of days){
  const probablePath=`data/sources/probable-lineups-md${String(matchday).padStart(2,'0')}-2026-27.json`;
  if(!fs.existsSync(probablePath)||!fs.existsSync(`data/normalized/schedina-md${String(matchday).padStart(2,'0')}.json`))continue;
  const fixtures=matches.filter(m=>m.competition==='serie-a'&&m.matchday===matchday),probable=read(probablePath).teams;
  const lineups=fixtures.flatMap(f=>{const confirmed=official.find(o=>o.matchId===f.id&&o.status==='official');return confirmed?confirmed.teams.map(t=>({...t,matchId:f.id,status:'official'})):probable.filter(t=>t.matchId===f.id).map(t=>({...t,status:'probable'}));});
  rounds[matchday]={matchday,...analyseDelays({fixtures,lineups,matches,assistMatches,goalObservations,teams,refereeHistory})};
 }
 const target='data/generated/schedina-ritardi-2026-27.json',content=JSON.stringify({schemaVersion:1,rounds})+'\n';
 if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)fs.writeFileSync(target,content);
 return rounds;
}
