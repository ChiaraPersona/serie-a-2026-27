'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const specs=[
 ['13','borussia-dortmund','home','3-4-2-1',[['gregor-kobel'],['kouakou-gadou','filippo-mane','nico-schlotterbeck'],['julian-ryerson','felix-nmecha','joey-veerman','ramy-bensebaini'],['ethan-nwaneri','carney-chukwuemeka'],['serhou-guirassy']],['miguel-adje','mathis-albert','maximilian-beier','jobe-bellingham','enzo-duarte','patrick-drewes','alexander-meyer','kaua-prates','jan-luca-riedl','fabio-silva']],
 ['13','inter','away','3-5-2',[['josep-martinez'],['benjamin-pavard','manuel-akanji','yann-bisseck'],['andy-diouf','nicolo-barella','petar-sucic','piotr-zielinski','federico-dimarco'],['lautaro-martinez','marcus-thuram']],['ange-yoan-bonny','leonardo-bovio','raffaele-di-gennaro','pio-esposito','curtis-jones','luis-henrique','henrikh-mkhitaryan','ivan-provedel','djed-spence','aleksandar-stankovic','francesco-stante','john-stones']],
 ['14','lask','home','3-4-3',[['tobias-schutzenauer'],['xavier-mbuyamba','joao-victor-tornich','miguel-freckleton'],['kasper-j-rgensen','sascha-horvath','melayro-bogarde','yvan-dibango'],['moses-usor','robert-ljubicic','samuel-adeniran']],['george-bello','krystof-danek','daniel-elfadli','florian-flecker','sasa-kalajdzic','nael-kane','christof-katzmayr','christoph-lang','fabian-schillinger']],
 ['14','fenerbahce','away','4-3-3',[['ederson'],['mert-muldur','milan-skriniar','nathan-ake','archie-brown'],['matteo-guendouzi','ismail-yuksek','n-golo-kante'],['mason-greenwood','vedat-muriqi','dorgeles-nene']],['kerem-akturkoglu','oguz-ayd-n','tar-k-cetin','yigit-efe-demir','bartug-elmaz','mert-gunok','irfan-can-kahveci','romelu-lukaku','levent-mercan','kojo-peprah-oppong','nelson-semedo']],
 ['15','liverpool','home','4-2-3-1',[['alisson-becker'],['ronald-araujo','jeremy-jacquet','joe-gomez','kostas-tsimikas'],['trey-nyoni','alexis-mac-allister'],['rio-ngumoha','florian-wirtz','bradley-barcola'],['lewis-koumas']],['luke-chambers','jayden-danns','jeremie-frimpong','cody-gakpo','alexander-isak','milos-kerkez','giorgi-mamardashvili','james-mcconnell','victor-munoz','dominik-szoboszlai','freddie-woodman']],
 ['15','porto','away','4-3-3',[['diogo-costa'],['alberto-costa','jan-bednarek','jakub-kiwior','zaidu-sanusi'],['victor-froholdt','pablo-rosario','gabriel-veiga'],['william-gomes','samu','pepe']],['andre-silva','claudio-ramos','joao-costa','martim-fernandes','seko-fofana','inbeom-hwang','francisco-moura','nehuen-perez','oskar-pietuszewski','borja-sainz','souza','alan-varela']],
 ['16','psv-eindhoven','home','4-3-3',[['matej-kovar'],['sergino-dest','lutsharel-geertruida','armando-obispo','yarek-gasiorowski'],['kodai-sano','guus-til','paul-wanner'],['ivan-perisic','ricardo-pepi','ruben-van-bommel']],['esmir-bajraktarevic','noah-fernandez','ryan-flamingo','filip-kostic','sam-lammers','dennis-man','nick-olij','ayoni-santos','kiliann-sildillia','tijn-smolenaars']],
 ['16','atletico-de-madrid','away','4-4-2',[['jan-oblak'],['marcos-llorente','marc-pubill','robin-le-normand','alejandro-grimaldo'],['giuliano-simeone','koke','johnny-cardoso','pablo-barrios'],['alex-baena','julian-alvarez']],['jonathan-david','salvador-esquivel','david-hancko','morten-hjulmand','romeo-hueso','kang-in-lee','dani-martinez','rodrigo-mendoza','juan-musso','arnau-ortiz','obed-vargas']],
 ['17','lens','home','3-4-3',[['robin-risser'],['ismaelo-ganiou','samson-baidoo','jean-clair-todibo'],['saud-abdulhamid','andrija-bulatovic','yacine-titraoui','matthieu-udol'],['florian-thauvin','franjo-ivanovic','florian-sotoca']],['ruben-aguilar','kyllian-antonio','mickael-cuisance','mathieu-gorgelin','jonathan-gradit','regis-gurtner','amadou-haidara','thorgan-hazard','junior-kadile','mezian-mesloub-soares','abdallah-sima','micha-skoras']],
 ['17','bodo-glimt','away','4-3-3',[['nikita-haikin'],['fredrik-sj-vold','odin-bj-rtuft','haitam-aleesami','fredrik-bj-rkan'],['sondre-auklend','patrick-berg','sondre-brunstad-fet'],['ole-didrik-blomberg','ola-brynhildsen','jens-petter-hauge']],['martin-lund-andersen','jostein-gundersen','andreas-helmersen','joshua-kitolano','isak-maatta','joel-mvuka','villads-nielsen','magnus-riisn-s','ulrik-saltnes','isak-sjong']],
 ['18','stuttgart','home','4-2-3-1',[['dennis-seimen'],['josha-vagnoman','ameen-al-dakhil','luca-jaquez','ramon-hendriks'],['nikolas-nartey','angelo-stiller'],['bilal-el-khannouss','deniz-undav','chris-fuhrich'],['ermedin-demirovic']],['lorenz-assignon','fabian-bredlow','marius-funk','finn-jeltsch','atakan-karazor','jamie-leweling','dzenan-pejcinovic','grischa-promel','leo-sauer','tiago-tomas']],
 ['18','lille','away','4-3-3',[['berke-ozer'],['nathan-ngoy','alexsandro','isaac-cossier','romain-perraud'],['ngal-ayel-mukau','nabil-bentaleb','benjamin-andre'],['soriba-diaoune','ayase-ueda','hakon-haraldsson']],['dilane-bakwa','orlando-gill','olivier-giroud','maxima-goffi','maurits-kj-rgaard','ethan-mbappe','gaetan-perrin','osame-sahraoui','thomas-sajous','loun-srdanovic','calvin-verdonk']]
];
const images={
 '13':['f1f0d09c-fb37-4af7-85b8-4f73074b8380','efa90a70-ab4c-4514-a854-61dc8338de05'],
 '14':['f6d446f5-647b-46c6-a82b-aa8f063418f1','53e985f7-9db2-413d-a915-329c5f6a2f6b'],
 '15':['311ef614-28cb-403a-a7cf-f4e0cb7cb37d','f0d8bbc1-bf2c-464c-aea6-40eb28f82262'],
 '16':['fe74151d-3aa8-4770-9a53-a95a2d7cb55a','82879ea1-be2b-4705-9170-b9c3f00af3a3'],
 '17':['9fced386-1ed3-4da8-8c42-02b279262651','2798cee7-e080-4cfc-a2f2-9b4d9255048e'],
 '18':['ce78919e-1b7c-49af-bd7a-1c0e947fa3e1','c1636d89-a5bd-4dac-a9af-aaaf95adc3fb']
};
const probable=read('data/sources/champions-probable-formations-md06-2026-27.json'),file='data/sources/champions-official-formations-md06-2026-27.json',official=read(file),sources={};
for(const [n,pictures] of Object.entries(images)){
 const evidenceDirectory='data/sources/official-lineup-evidence/champions-md06-evening-2026-12-09/'+n;fs.mkdirSync(evidenceDirectory,{recursive:true});
 pictures.forEach((id,i)=>fs.copyFileSync('C:/Users/utente/AppData/Local/Temp/codex-clipboard-'+id+'.png',evidenceDirectory+'/'+(i+1)+'.png'));
 sources[n]={provider:'user-supplied-official-screenshots',consultedAt:new Date().toISOString(),evidenceDirectory};
}
const teams=specs.map(([n,teamId,venue,formation,units,bench])=>{
 const fixtureId='ucl-2026-27-md06-'+n,old=probable.teams.find(t=>t.fixtureId===fixtureId&&t.teamId===teamId);assert(old,teamId);const pool=[...old.starters,...old.bench];
 const resolve=id=>{const p=pool.find(p=>p.playerId===id);assert(p,id);const result={...p};
  if(id==='enzo-duarte')Object.assign(result,{sourceName:'dos Santos E.',identityEvidence:{fullName:'Enzo de Pina Duarte dos Santos',urls:['https://www.bvb.de/de/en/teams/football/player/enzo-dos-santos.html','https://datencenter.dfb.de/en/competitions/dfb-pokal/seasons/2026-27/teams/borussia-dortmund'],method:'verified-full-name-and-number-existing-canonical-id'}});
  if(id==='kasper-j-rgensen')Object.assign(result,{sourceName:'Molgaard',identityEvidence:{fullName:'Kasper Poul Mølgaard Jørgensen',urls:['https://www.lask.at/de/m/player/kasper-joergensen','https://campo.dk/player/k-joergensen-3/'],method:'verified-full-name-and-number-existing-canonical-id'}});
  return result;
 };
 const starters=units.flat().map(resolve),reserves=bench.map(resolve);assert.equal(starters.length,11);assert.equal(new Set([...starters,...reserves].map(p=>p.playerId)).size,11+bench.length);
 return {fixtureId,venue,teamId,team:old.team,status:'official',formation,rawLine:old.team+': '+units.map(u=>u.map(id=>resolve(id).canonicalName).join(', ')).join('; '),lineupBasis:sources[n].provider,benchStatus:'official',source:sources[n],lineupEvidence:sources[n],starters,bench:reserves,unavailable:[],suspended:[],doubtful:[]};
});
const ids=new Set(teams.map(t=>t.fixtureId));official.teams=[...official.teams.filter(t=>!ids.has(t.fixtureId)),...teams];
official.fixtures=[...(official.fixtures||[]).filter(f=>!ids.has(f.fixtureId)),...[...ids].map(fixtureId=>({fixtureId,status:'official',source:sources[fixtureId.slice(-2)],home:{players:teams.find(t=>t.fixtureId===fixtureId&&t.venue==='home').starters},away:{players:teams.find(t=>t.fixtureId===fixtureId&&t.venue==='away').starters}}))];
official.source={...official.source,updates:[...(official.source.updates||[]),...Object.values(sources)]};fs.writeFileSync(file,JSON.stringify(official,null,2)+'\n');
console.log(JSON.stringify({fixtureIds:[...ids],starters:teams.length*11,bench:teams.reduce((n,t)=>n+t.bench.length,0),unresolved:0}));
