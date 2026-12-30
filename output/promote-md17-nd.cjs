const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),stage=path.join(root,'output/resolve-nd-md17-stage-v2');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')),write=(f,d)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');};
const matches=read(path.join(root,'data/normalized/matches.json')),ids=new Set(matches.filter(m=>m.competition==='serie-a'&&m.matchday===17).map(m=>m.id));
assert.equal(ids.size,10);
const baselineDir=path.join(root,'output/resolve-nd-md17-baseline');assert(!fs.existsSync(baselineDir));fs.mkdirSync(baselineDir);
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
const protectedFiles=['data/normalized/matches.json','data/normalized/odds/sisal/serie-a.json','data/sources/official-lineups-2026-27.json','data/sources/probable-lineups-md17-2026-27.json','data/teams/index.json'];
const protectedHashes=Object.fromEntries(protectedFiles.map(f=>[f,hash(f)]));
const old=read(path.join(root,'data/normalized/predictions.json')),candidate=read(path.join(stage,'data/normalized/predictions.json'));
const next=candidate.predictions.filter(p=>ids.has(p.matchId));assert.equal(next.length,10);
for(const p of next){assert.equal(p.shooters.starterSubstituteBudget.version,'starter-substitute-joint-budget-v1');assert(p.shooters.starterSubstituteBudget.includesShotsOnTarget);assert.deepEqual(p.dataQuality.missing,[]);}
const map=new Map(next.map(p=>[p.matchId,p]));const merged={...old,generatedAt:candidate.generatedAt,predictions:[...old.predictions.map(p=>map.get(p.matchId)||p),...next.filter(p=>!old.predictions.some(q=>q.matchId===p.matchId))]};
assert.deepEqual(merged.predictions.filter(p=>!ids.has(p.matchId)),old.predictions.filter(p=>!ids.has(p.matchId)));
require('../scripts/output-snapshot-fs.cjs').writeFileSync(path.join(baselineDir,'predictions.json'),JSON.stringify(old));
write(path.join(baselineDir,'protected-hashes.json'),protectedHashes);
write(path.join(root,'data/normalized/predictions.json'),merged);
const oldReadings=read(path.join(root,'data/normalized/readings.json')),newReadings=read(path.join(stage,'data/normalized/readings.json')).filter(r=>ids.has(r.matchId));assert.equal(newReadings.length,10);
write(path.join(baselineDir,'readings.json'),oldReadings);
write(path.join(root,'data/normalized/readings.json'),[...oldReadings.filter(r=>!ids.has(r.matchId)),...newReadings]);
const files=['data/analysis/serie-a-md17-statistical-models.json','data/normalized/reading-md17-market-catalog.json','data/normalized/schedina-md17.json',...Array.from(ids,id=>`data/sources/readings/${id}.json`)];
for(const file of files){assert(!fs.existsSync(path.join(root,file)),`Unexpected existing destination: ${file}`);fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.copyFileSync(path.join(stage,file),path.join(root,file));}
for(const f of protectedFiles)assert.equal(hash(f),protectedHashes[f],f);
write(path.join(root,'output/resolve-nd-md17-audit.json'),{fixtures:10,unrelatedPredictionsPreserved:true,protectedHashes,individuals:next.map(p=>({matchId:p.matchId,players:p.shooters.allPlayers.length,shots:p.shooters.allPlayers.filter(x=>Number.isFinite(x.projectedShots)).length,sot:p.shooters.allPlayers.filter(x=>Number.isFinite(x.projectedShotsOnTarget)).length,abstentions:p.shooters.starterSubstituteBudget.teams.filter(t=>t.status!=='COMPLETE').map(t=>({teamId:t.teamId,reason:t.reason,unresolved:t.minutes?.unresolved}))}))});
console.log('Promoted ten MD17 readings, shared catalog and scoped predictions; unrelated records and protected inputs unchanged.');
