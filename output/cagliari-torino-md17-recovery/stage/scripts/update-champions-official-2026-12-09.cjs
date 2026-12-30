'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.chdir(root);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,d)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');};
const evidence='data/sources/official-lineup-evidence/champions-md06-2026-12-09';
const out='output/champions-md06/official-2026-12-09';
const baseline=['data/sources/champions-official-formations-md06-2026-27.json','data/normalized/champions-md06-probable-individuals-2026-27.json','data/normalized/champions-md06-player-database-2026-27.json','data/normalized/schedina-champions-md06.json','data/generated/champions-shared-scenarios.json','data/normalized/official-starter-registry.json'];
for(const p of baseline){const dest=path.join(out,'before',p);fs.mkdirSync(path.dirname(dest),{recursive:true});assert(!fs.existsSync(dest),'Baseline already exists');fs.copyFileSync(p,dest);}
fs.mkdirSync(evidence,{recursive:true});
for(const [i,id] of ['cbbf4859-bc0c-4f22-8923-734f1969796f','ba744b86-1db5-4f5d-82c8-60b46cd6eb74','14cd480e-c4cf-4432-bf7b-97a2026486e0','50ded499-076a-4ec7-b474-36c058a32b21'].entries())fs.copyFileSync('C:/Users/utente/AppData/Local/Temp/codex-clipboard-'+id+'.png',evidence+'/'+(i+1)+'.png');
const specs=[
 ['real-betis','10','home','4-2-3-1', [['alvaro-valles'],['aitor-ruibal','diego-llorente','natan','fran-garcia'],['facundo-bernal','dani-ceballos'],['antony','isco','abde-ezzalzouli'],['troy-parrott']], ['marc-bartra','diego-conde','nelson-deossa','alvaro-fidalgo','junior-firpo','pablo-fornals','valentin-gomez','cucho-hernandez','jose-antonio-morante','angel-ortiz','rodrigo-riquelme','marc-roca']],
 ['como','10','away','4-2-3-1', [['jean-butez'],['yan-couto','jacobo-ramon','marc-oliver-kempf','alex-valle'],['trevoh-chalobah','maximo-perrone'],['lucas-da-cunha','nico-paz','maxence-caqueret'],['assane-diao']], ['martin-baturina','alberto-dossena','tasos-douvikas','lorenzo-luigi-ginelli','kaiki-bruno','mattia-liberali',['Panaccioli M.',54],'samuele-ricci','robert-sanchez','ivan-smolcic']],
 ['slovan-bratislava','11','home','4-3-3', [['aleksandar-popovic'],['daiki-matsuoka','kenan-bajric','svetozar-markovic','sandro-cruz'],['artur-gajdos','peter-pokorny','rahim-ibrahim'],['suleiman-camara',['Griger',30],'nino-marcelli']], ['tigran-barseghyan','cesar-blackman','sahmkou-camara','roman-cerepkai','leo-hofstadter','samuel-kozlovsky','matus-macik','alexej-maros','cristian-martinez','dominik-takac','robert-tomanek','kevin-wimmer']],
 ['shakhtar-donetsk','11','away','4-1-4-1', [['dmytro-riznyk'],['vinicius-tobias','alaa-ghram','mykola-matviyenko','pedro-henrique'],['yehor-nazaryna'],['alisson-santana','oleh-ocheretko','marlon-gomes','gleiker-mendoza'],['luca-meirelles']], ['irakli-azarov','valeriy-bondar','kiril-fesiun','gabriel-carvalho','isaque','oleksandr-karavaiev','dmytro-kryskiv','lucas-ferreira','marlon-santos','newertton',['Obah P.',68],'lassina-traore']]
];
const probable=read('data/sources/champions-probable-formations-md06-2026-27.json');
const rosterPath='data/normalized/champions-registered-squads-2026-27.json',roster=read(rosterPath),slovan=roster.teams.find(t=>t.id==='slovan-bratislava');
fs.copyFileSync(rosterPath,path.join(out,'registered-squads-before.json'));
const identityEvidence={url:'https://en.skslovan.com/players/A-Adam_Griger',consultedAt:new Date().toISOString(),verifiedFields:['name','team','shirtNumber','position'],registrationVerified:false};
if(!slovan.players.some(p=>p.id==='adam-griger')){
 const member={...structuredClone(slovan.players.find(p=>p.id==='suleiman-camara')),id:'adam-griger',uefaPlayerId:null,name:'Adam Griger',registered:null,shirtNumber:30,identityEvidence,historicalUnmatchedReason:'No verified individual statistical evidence imported',historicalSourceMode:null};
 slovan.players.push(member);slovan.playerIdentities.push({name:member.name,playerId:member.id,uefaPlayerId:null});slovan.counts.total++;slovan.counts.forward++;write(rosterPath,roster);
}
const griger={sourceName:'Griger',canonicalName:'Adam Griger',playerId:'adam-griger',registeredPlayerId:'adam-griger',providerPlayerId:null,stablePlayerId:'slovan-bratislava:adam-griger',uefaPlayerId:null,uefaRole:'forward',identityStatus:'verified-official-club-name-number',shirtNumber:30,identityEvidence};
const official=read(baseline[0]);const source={provider:'user-supplied-official-screenshots',consultedAt:new Date().toISOString(),evidenceDirectory:evidence};
const teams=specs.map(([teamId,n,venue,formation,units,bench])=>{
 const old=probable.teams.find(t=>t.teamId===teamId);assert(old);const pool=[...old.starters,...old.bench];
 if(teamId==='slovan-bratislava')pool.push(griger);
 const resolve=id=>{if(Array.isArray(id)){if(id[0]==='Griger')return {...griger};return {sourceName:id[0],canonicalName:null,playerId:null,registeredPlayerId:null,providerPlayerId:null,shirtNumber:id[1],identityStatus:'unresolved-user-name-number',reason:'IDENTITY_UNRESOLVED'};}const p=pool.find(p=>p.playerId===id);assert(p,id);return {...p};};
 const starters=units.flat().map(resolve);assert.equal(starters.length,11);
 return {fixtureId:'ucl-2026-27-md06-'+n,venue,teamId,team:old.team,status:'official',formation,rawLine:old.team+': '+units.map(u=>u.map(id=>{const p=resolve(id);return p.canonicalName||p.sourceName;}).join(', ')).join('; '),lineupBasis:source.provider,benchStatus:'official',source,starters,bench:bench.map(resolve),unavailable:[],suspended:[],doubtful:[]};
});
const ids=new Set(teams.map(t=>t.fixtureId));
official.teams=[...official.teams.filter(t=>!ids.has(t.fixtureId)),...teams];
official.fixtures=[...(official.fixtures||[]).filter(f=>!ids.has(f.fixtureId)),...[...ids].map(fixtureId=>({fixtureId,status:'official',source,home:{players:teams.find(t=>t.fixtureId===fixtureId&&t.venue==='home').starters},away:{players:teams.find(t=>t.fixtureId===fixtureId&&t.venue==='away').starters}}))];
official.source={...official.source,updates:[...(official.source.updates||[]),source]};write(baseline[0],official);
console.log(JSON.stringify({fixtures:[...ids],starters:44,bench:teams.reduce((n,t)=>n+t.bench.length,0),unresolved:teams.flatMap(t=>[...t.starters,...t.bench]).filter(p=>!p.playerId).map(p=>p.sourceName)}));
