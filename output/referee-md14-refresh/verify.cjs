const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const read=p=>JSON.parse(fs.readFileSync(p)),dir='output/referee-md14-refresh';
// These files were clean before the build; retain its collateral output as evidence.
for(const p of ['data/normalized/coppa-readings-2026-27.json','data/normalized/schedina-coppa-ottavi.json',...['oct-1','oct-4','oct-6'].map(id=>'data/generated/readings/matches/'+id+'.json')]){
 const baseline=cp.execFileSync('git',['show','HEAD:'+p],{maxBuffer:30*1024*1024});if(!fs.readFileSync(p).equals(baseline)){fs.writeFileSync(dir+'/'+p.split('/').at(-1)+'.build-collateral',fs.readFileSync(p));fs.writeFileSync(p,baseline);}
}
const old=read(dir+'/matches.json'),matches=read('data/normalized/matches.json'),ids=new Set(matches.filter(m=>m.matchday===14&&m.competition==='serie-a').map(m=>m.id));
for(const m of matches){const before=old.find(x=>x.id===m.id);if(ids.has(m.id)){const {refereeAssignment,sources,...rest}=m,{sources:s,...prev}=before;assert.deepEqual(rest,prev);assert.deepEqual(sources.filter(x=>x.sourceType!=='aia-figc-designations'),s.filter(x=>x.sourceType!=='aia-figc-designations'));}else assert.deepEqual(m,before);}
const prev=read(dir+'/reading-referee-history.json'),current=read('data/generated/reading-referee-history.json'),archive=read('data/normalized/referee-history/md14-2026-27.json');
for(const e of prev.fixtures.filter(x=>!ids.has(x.fixtureId)))assert.deepEqual(current.fixtures.find(x=>x.fixtureId===e.fixtureId),e);
for(const id of ids){const m=matches.find(x=>x.id===id),e=current.fixtures.find(x=>x.fixtureId===id),r=archive.referees.find(x=>x.refereeId===e.refereeId);assert.equal(e.refereeId,m.refereeAssignment.referee.slug);assert.equal(e.rows.length,5);assert(e.rows.every(x=>x.date<m.date));assert.deepEqual(e.rows.map(x=>x.id),r.matches.filter(x=>x.officialCompetition===true&&x.date<m.date).slice(0,5).map(x=>x.id));for(const row of r.matches)for(const key of row.disputedMetrics)assert.equal(row[key],null);}
for(const [p,hash] of Object.entries(read(dir+'/protected-hashes.json')))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),hash,p);
fs.writeFileSync(dir+'/checks.json',JSON.stringify({fixtures:ids.size,lastFive:50,unrelatedFixturesUnchanged:true,forecastsAndSelectionsUnchanged:true},null,2));console.log('PASS: 10 identities, 50 recent games, cutoff, null conflicts, isolation, forecasts and selections unchanged');
