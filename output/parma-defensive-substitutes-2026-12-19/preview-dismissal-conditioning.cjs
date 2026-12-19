'use strict';
// Isolated review proposal. No production module or canonical history is edited.
const path=require('node:path'),fs=require('node:fs');
const core=require('../../scripts/predictions/starter-substitute-budget-core.cjs'),original=core.rotationEvidence;
const excluded=[];
core.rotationEvidence=function(history,teamId,playerId,md,availableAt){
 const result=original(history,teamId,playerId,md,availableAt);
 const games=history.filter(m=>m.status==='finished'&&m.matchday<md&&m.date<availableAt.slice(0,10)&&[m.homeTeam,m.awayTeam].includes(teamId)).sort((a,b)=>a.matchday-b.matchday||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const observed=m=>{const side=m.homeTeam===teamId?'home':'away',rows=(m.playerStats?.[side]||[]).filter(p=>p.playerId===playerId);return rows.length===1&&rows[0].starter===true&&Number.isFinite(rows[0].minutes)&&rows[0].minutes>0&&rows[0].minutes<=90?rows[0]:null;};
 const dismissed=m=>(m.bookings||[]).some(e=>e.playerId===playerId&&(e.team===teamId||e.teamId===teamId)&&!e.postMatchEvent&&e.onPitchAtEvent!==false&&e.benchEvent!==true&&['redcard','red','secondyellowcard','secondyellow','yellowred'].includes(String(e.eventType||e.card||'').replace(/[-_ ]/g,'').toLowerCase()));
 const censored=games.filter(m=>observed(m)&&dismissed(m));
 if(!censored.length)return result;
 const valid=games.filter(m=>observed(m)&&!dismissed(m)),recent=games.slice(-5).filter(m=>observed(m)&&!dismissed(m));
 for(const m of censored)excluded.push({matchId:m.id,playerId,observedMinutes:observed(m).minutes,reason:'VERIFIED_ON_PITCH_DISMISSAL_NOT_REPLACEABLE_SUBSTITUTION'});
 return {...result,current:{...result.current,starterAppearances:valid.length,starterMinutes:valid.reduce((s,m)=>s+observed(m).minutes,0),recentTeamMatches:recent.length,recentStarts:recent.length,recentAverageMinutes:recent.length?recent.reduce((s,m)=>s+observed(m).minutes,0)/recent.length:null,minuteConditioning:'STARTER_MINUTES_WITHOUT_VERIFIED_ON_PITCH_DISMISSALS'}};
};
process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
process.env.SERIE_A_PREDICTION_PREVIEW_MATCHDAY='16';process.env.SERIE_A_PREDICTION_MATCH_ID='sassuolo-parma-2026-27-md-16';process.env.SERIE_A_PREDICTION_OUTPUT=path.resolve(__dirname,'dismissal-conditioned-preview.json');
require('../../scripts/build-predictions.js');
fs.writeFileSync(path.join(__dirname,'dismissal-exclusions-preview.json'),JSON.stringify([...new Map(excluded.map(r=>[r.matchId+':'+r.playerId,r])).values()],null,2)+'\n');
