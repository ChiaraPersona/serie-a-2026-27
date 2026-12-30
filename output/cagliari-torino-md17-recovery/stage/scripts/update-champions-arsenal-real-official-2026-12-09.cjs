'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.chdir(root);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),fixtureId='ucl-2026-27-md06-12';
const out='output/champions-md06/arsenal-real-official-2026-12-09';
const evidence='data/sources/official-lineup-evidence/champions-md06-arsenal-real-2026-12-09';
const sourcePath='data/sources/champions-official-formations-md06-2026-27.json';
for(const p of [sourcePath,'data/normalized/champions-md06-probable-individuals-2026-27.json','data/normalized/champions-md06-player-database-2026-27.json','data/normalized/schedina-champions-md06.json','data/generated/champions-shared-scenarios.json','data/normalized/official-starter-registry.json']){
 const target=path.join(out,'before',p);assert(!fs.existsSync(target),'Baseline already exists');fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(p,target);
}
fs.mkdirSync(evidence,{recursive:true});
for(const [i,id] of ['5dba1619-1475-400a-8a05-3c57c6cbd87b','546141ab-edd4-4182-bf62-86c189165e09'].entries())fs.copyFileSync('C:/Users/utente/AppData/Local/Temp/codex-clipboard-'+id+'.png',evidence+'/'+(i+1)+'.png');
const specs=[
 ['arsenal','home', [['david-raya'],['jurrien-timber','ezri-konsa','gabriel','piero-hincapie'],['declan-rice','myles-lewis-skelly'],['noni-madueke','martin-degaard','christos-tzolis'],['viktor-gyokeres']], ['kepa-arrizabalaga','riccardo-calafiori','max-dowman','eberechi-eze','bruno-guimaraes','kai-havertz','mikel-merino','illan-meslier','cristhian-mosquera','william-saliba','ben-white']],
 ['real-madrid','away', [['thibaut-courtois'],['federico-valverde','ibrahima-konate','dean-huijsen','marc-cucurella'],['aurelien-tchouameni','eduardo-camavinga'],['arda-guler','jude-bellingham','yan-diomande'],['kylian-mbappe']], ['trent-alexander-arnold','alvaro-carreras','brahim-diaz','denzel-dumfries','eder-militao','endrick','carlos-espi','andriy-lunin','thiago-pitarch','antonio-rudiger','bernardo-silva','vinicius-junior']]
];
const probable=read('data/sources/champions-probable-formations-md06-2026-27.json'),official=read(sourcePath);
const source={provider:'user-supplied-official-screenshots',consultedAt:new Date().toISOString(),evidenceDirectory:evidence};
const teams=specs.map(([teamId,venue,units,bench])=>{
 const old=probable.teams.find(t=>t.fixtureId===fixtureId&&t.teamId===teamId);assert(old);const pool=[...old.starters,...old.bench];
 const resolve=id=>{const p=pool.find(p=>p.playerId===id);assert(p,id);return {...p};};
 const starters=units.flat().map(resolve),reserves=bench.map(resolve);assert.equal(starters.length,11);assert.equal(new Set([...starters,...reserves].map(p=>p.playerId)).size,11+bench.length);
 return {fixtureId,venue,teamId,team:old.team,status:'official',formation:'4-2-3-1',rawLine:old.team+': '+units.map(u=>u.map(id=>resolve(id).canonicalName).join(', ')).join('; '),lineupBasis:source.provider,benchStatus:'official',source,lineupEvidence:source,starters,bench:reserves,unavailable:[],suspended:[],doubtful:[]};
});
official.teams=[...official.teams.filter(t=>t.fixtureId!==fixtureId),...teams];
official.fixtures=[...(official.fixtures||[]).filter(f=>f.fixtureId!==fixtureId),{fixtureId,status:'official',source,home:{players:teams[0].starters},away:{players:teams[1].starters}}];
official.source={...official.source,updates:[...(official.source.updates||[]),source]};fs.writeFileSync(sourcePath,JSON.stringify(official,null,2)+'\n');
console.log(JSON.stringify({fixtureId,officialStarters:22,officialBench:23,unresolved:0}));
