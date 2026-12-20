const fs=require('./output-snapshot-fs.cjs'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const ids=['sassuolo-parma-2026-27-md-16','milan-como-2026-27-md-16','roma-juventus-2026-27-md-16'];
for(const p of ['data/normalized/predictions.json','data/normalized/readings.json','data/normalized/schedina-md16.json','data/normalized/reading-md16-market-catalog.json']){
 const old=JSON.parse(execFileSync('git',['show','HEAD:'+p],{maxBuffer:100*1024*1024})),now=JSON.parse(fs.readFileSync(p,'utf8'));
 const rows=d=>Array.isArray(d)?d:d.predictions||d.marketCatalog?.matches||d.matches;
 assert.deepEqual(rows(now).filter(x=>ids.includes(x.matchId||x.id)),rows(old).filter(x=>ids.includes(x.matchId||x.id)),p+' completed fixtures forecasts changed');
}
console.log('PASS yesterday fixtures forecasts/readings/selections identical to original committed snapshots');
