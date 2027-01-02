import {esc,number,pct} from './format.mjs?v=20261022-assets-v1';

export function usableExtraCounts(data,model,evidence,now=Date.now()){
 if(!data||model.competition!=='serie-a'||model.fixture.status!=='scheduled'||data.fixtureId!==model.fixture.id||data.date!==model.fixture.date||data.kickoff!==model.fixture.kickoff||!(Date.parse(data.validUntil)>now))return null;
 const ids=(evidence.lineups||[]).flatMap(t=>(t.players||[]).map(p=>p.id).filter(Boolean)).sort();
 if(JSON.stringify(ids)!==JSON.stringify(data.starterIds))return null;
 return data;
}
export async function loadExtraCounts(model,evidence,read){
 if(model.competition!=='serie-a'||model.fixture.status!=='scheduled')return null;
 const index=await read('data/generated/extra-count-forecasts/index.json').catch(()=>null),file=index?.fixtures?.[model.fixture.id];
 if(!file||file!==`data/generated/extra-count-forecasts/${model.fixture.id}.json`)return null;
 return usableExtraCounts(await read(file).catch(()=>null),model,evidence);
}
export function extraCountRows(data,group){
 if(!data)return '';
 // One displayed line per subject and metric: lowest quoted threshold.
 // This is a compact preview, not a promotion/ranking policy for operative bets.
 const rows=(data.evaluations||[]).filter(e=>e.status==='PRELIMINARY'&&(group==='match'?e.scope==='team':group==='risk'?['foulsCommitted','foulsWon','tackles'].includes(e.metric):false));
 const unique=new Map();
 for(const row of rows.sort((a,b)=>a.threshold-b.threshold)){
  const key=`${row.scope}:${row.playerId||row.teamId}:${row.metric}`;
  if(!unique.has(key))unique.set(key,row);
 }
 const selected=[...unique.values()].sort((a,b)=>a.metric.localeCompare(b.metric)||a.teamId.localeCompare(b.teamId)||a.label.localeCompare(b.label,'it'));
 return selected.map(e=>`<tr data-extra-count="${esc(e.metric)}" data-extra-count-id="${esc(e.id)}"><td class="rd-forecast-name">${esc(e.label)}<small class="rd-extra-status">Preliminare · solo consultazione</small></td><td>${pct(e.probabilityPct)}</td><td>${number(e.odds,2)}</td><td><button type="button" disabled aria-label="Stima preliminare non validata: ${esc(e.label)}">+</button></td></tr>`).join('');
}
export function extraCountNote(data,group){
 if(!data)return '';
 if(group==='risk')return '<p class="rd-risk-note">Stime preliminari, non validate · solo consultazione. La sostituzione non annulla questi mercati: contano solo i dati del giocatore fino all’uscita. Rimborso se non entra in campo. Contrasti: N/D finché il campione individuale è insufficiente.</p>';
 if(group!=='match')return '';
 const dates=[...new Set((data.evaluations||[]).map(e=>e.quoteAt?.slice(0,10)).filter(Boolean))].sort();
 const date=dates.length?new Intl.DateTimeFormat('it-IT').format(new Date(dates.at(-1)+'T12:00:00Z')):'N/D';
 return `<p class="rd-risk-note">Parate squadra: stime preliminari, non validate. Quote archiviate al ${esc(date)}.</p>`;
}
