'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
function build(){
 const source=JSON.parse(fs.readFileSync(path.join(root,'data/sources/serie-a-attack-directions-2026-27.json'),'utf8'));
 const teams=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/teams.json'),'utf8'));
 const shots=JSON.parse(fs.readFileSync(path.join(root,'data/sources/serie-a-shot-distributions-2026-27.json'),'utf8'));
 assert.equal(shots.competition,source.competition);assert.equal(shots.season,source.season);assert.equal(shots.retrievedAt,source.retrievedAt);
 assert.equal(shots.profiles.length,20);assert.equal(new Set(shots.profiles.map(p=>p.teamId)).size,20);
 assert.deepEqual(shots.directionOrder,['left','central','right']);assert.deepEqual(shots.zoneOrder,['sixYardBox','penaltyArea','outsideBox']);
 assert.equal(source.competition,'serie-a');assert.equal(source.season,'2026-27');
 assert.equal(source.metric,'touch-channels');assert.equal(source.view,'overall');
 assert.deepEqual(source.columnOrder,['left','central','right']);
 assert.equal(source.profiles.length,20);assert.equal(new Set(source.profiles.map(p=>p.teamId)).size,20);
 assert.equal(new Set(source.profiles.map(p=>p.providerTeamId)).size,20);
 function channels(values,keys=['left','central','right']){
  if(values===null)return null;
  assert.equal(values.length,3);assert(values.every(v=>Number.isInteger(v)&&v>=0&&v<=100));
  assert(Math.abs(values.reduce((a,b)=>a+b,0)-100)<=1);
  const out=Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  out.dominant=keys.reduce((a,b)=>out[a]>=out[b]?a:b);return out;
 }
 const profiles=source.profiles.map(p=>{
  assert(teams.some(t=>t.id===p.teamId),`Unknown canonical team: ${p.teamId}`);
  assert.equal(p.against,null,'Against touch channels need separately verified evidence before integration');
  const shot=shots.profiles.find(s=>s.teamId===p.teamId);assert(shot,`Missing shot distributions: ${p.teamId}`);
  return {teamId:p.teamId,attackChannels:channels(p.percentages),attackChannelsAgainst:channels(p.against),shotDirections:{for:channels(shot.directionsFor),against:channels(shot.directionsAgainst)},shotZones:{for:channels(shot.zonesFor,shots.zoneOrder),against:channels(shot.zonesAgainst,shots.zoneOrder)}};
 });
 const output={schemaVersion:1,competition:source.competition,season:source.season,observedAt:source.retrievedAt,metric:source.metric,view:source.view,roundingTolerancePct:1,predictionEligible:false,coverage:{teams:20,for:20,against:0,shotDirections:20,shotZones:20},profiles};
 const file=path.join(root,'data/generated/serie-a-attack-directions-2026-27.json'),text=JSON.stringify(output)+'\n';
 if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==text)fs.writeFileSync(file,text);
 console.log('Direzioni Serie A 2026/27: 20/20 prodotte, 0/20 contro; sola presentazione.');return output;
}
module.exports={build};if(require.main===module)build();
