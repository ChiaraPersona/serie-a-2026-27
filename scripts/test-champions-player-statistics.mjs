import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {playerStatisticsMarkup} from '../js/pages/reading-detail/champions-player-statistics.mjs';
const require=createRequire(import.meta.url),read=p=>JSON.parse(fs.readFileSync(p));
const projection=read('data/generated/champions-player-statistics.json'),source=read('data/normalized/champions-player-stats-2026-27.json'),squads=read('data/normalized/champions-registered-squads-2026-27.json'),fields=['appearances','starts','minutes','goals','assists','shots','shotsOnTarget','foulsCommitted','foulsWon','yellowCards','redCards','saves','goalsConceded','cleanSheets'];
const {canonicalTeam}=require('./champions/current-season-offline');
let players=0,zeros=0,missing=0;
for(const team of projection.teams){const original=source.teams.find(t=>t.id===team.id),roster=squads.teams.find(t=>canonicalTeam(t.id)===team.id);assert(roster,team.id);
 assert.equal(new Set(team.players.map(p=>p.id)).size,team.players.length);
 for(const p of roster.players)assert(team.players.some(r=>r.id===p.id),'Missing registered player '+p.id);
 for(const p of original.players){const row=team.players.find(r=>r.historyPlayerId===p.id);assert(row,p.id);assert.equal(row.current.length,p.currentSeason?.entries?.length||0);
 for(const [i,e]of (p.currentSeason?.entries||[]).entries())for(const k of fields){assert.equal(row.current[i][k],Number.isFinite(e[k])?e[k]:null);if(e[k]===0)zeros++;if(e[k]==null)missing++;}
 if(p.championsObserved?.totals)for(const k of fields)assert.equal(row.champions[k],Number.isFinite(p.championsObserved.totals[k])?p.championsObserved.totals[k]:null);
 players++;}
}
const fixture={date:'2026-12-08',homeTeam:'A',awayTeam:'B'},prediction={teamProjections:[{teamId:'a'},{teamId:'b'}]},data={asOf:'2026-12-07',teams:[{id:'a',name:'A',players:[{id:'p',name:'P',registered:true,position:'goalkeeper',current:[{asOf:'2026-12-07',competition:'Test',season:'2026/27',shots:0,shotsOnTarget:null},{asOf:'2026-12-09',competition:'FUTURE',season:'2026/27',shots:999}],previous:[],champions:{asOf:'2026-11-24',shots:0,shotsOnTarget:null}}]},{id:'b',name:'B',players:[]}]};
const html=playerStatisticsMarkup({fixture,prediction,lineups:[],data,history:null});
assert(html.includes('data-player-summary-shots>0</span>'));assert(html.includes('data-player-summary-sot>—</span>'));assert(!html.includes('FUTURE'));assert(html.includes('Parate'));assert(!/sourceUrl|provider|ESPN|FotMob|data-md3-individual/.test(html));
console.log(JSON.stringify({status:'PASS',teams:36,players,zerosPreserved:zeros,missingPreserved:missing,lookAheadExcluded:true}));
