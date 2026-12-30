const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const definitions=[
 {teamId:'inter',team:'Inter',formation:'3-5-2',coach:'Cristian Chivu',players:[[49,'Provedel','ivan-provedel'],[28,'Pavard','benjamin-pavard'],[6,'Stones','john-stones'],[31,'Bisseck','yann-bisseck'],[99,'Spence','djed-spence'],[7,'Zielinski','piotr-zielinski'],[5,'Stankovic','aleksandar-stankovic'],[22,'Mkhitaryan','henrikh-mkhitaryan'],[17,'Diouf','andy-diouf'],[94,'Esposito','pio-esposito'],[10,'Lautaro','lautaro-martinez']],bench:[[12,'Di Gennaro','raffaele-di-gennaro'],[40,'Taho','alain-taho','400734'],[8,'Sucic','petar-sucic'],[9,'Thuram','marcus-thuram'],[11,'Luis Henrique','luis-henrique'],[21,'Jones','curtis-jones'],[23,'Barella','nicolo-barella'],[25,'Akanji','manuel-akanji'],[30,'Carlos Augusto','carlos-augusto'],[32,'Dimarco','federico-dimarco'],[46,'Bovio','leonardo-bovio','403808'],[53,'Lavelli','matteo-lavelli','402778']]},
 {teamId:'genoa',team:'Genoa',formation:'3-4-2-1',coach:'Daniele De Rossi',players:[[99,'Stolz','franz-stolz'],[3,'Ehizibue','ehizibue'],[27,'Marcandalli','alessandro-marcandalli'],[22,'Vasquez','johan-vasquez'],[76,'Venturino','lorenzo-venturino'],[32,'Frendrup','morten-frendrup'],[97,'Sow','djibril-sow'],[77,'Ellertsson','mikael-ellertsson'],[9,'Vitinha','vitinha'],[92,'El Shaarawy','el-shaarawy'],[18,'Osmajic','milutin-osmajic']],bench:[[1,'Bijlow','justin-bijlow'],[39,'Sommariva','daniele-sommariva'],[4,'Amorim','alexsandro-amorim'],[10,'Messias','junior-messias'],[11,'Meichtry','ethan-meichtry'],[16,'Drameh','drameh'],[17,'Havel','elias-havel'],[20,'Sabelli','stefano-sabelli'],[25,'Traoré','hamed-traore'],[31,'Puczka','david-puczka'],[34,'Otoa','sebastian-otoa'],[71,'Wiafe','samuel-wiafe','418840'],[74,'Doucouré','mamedi-doucoure','419268']]}
];
const aliases=read('data/sources/coppa-player-aliases-2026-27.json');
const teams=definitions.map(team=>{
 const local=read(`data/teams/${team.teamId}.json`).squad,roster=JSON.parse(zlib.gunzipSync(fs.readFileSync(`data/raw/coppa-players/2026-12-01/${team.teamId}-roster-2026.json.gz`)));
 const resolve=([shirtNumber,sourceName,playerId,extraId])=>{
  const member=local.find(p=>p.id===playerId),providerId=String(extraId||member?.providerIds?.espn||aliases.providerSupplements[playerId]||'');
  const verified=roster.athletes.find(p=>String(p.id)===providerId);assert(verified,`Identità non verificata: ${playerId}`);assert.equal(Number(verified.jersey),shirtNumber);
  aliases.teams[team.teamId][sourceName]=playerId;if(extraId)aliases.providerSupplements[playerId]=extraId;
  return {playerId,currentName:member?.name||verified.displayName,sourceName,shirtNumber,providerIds:{espn:providerId},teamId:team.teamId};
 };
 return {...team,status:'official',players:team.players.map(resolve),bench:team.bench.map(resolve)};
});
assert.equal(new Set(teams.flatMap(t=>t.players.map(p=>p.playerId))).size,22);
const result={schemaVersion:1,competition:'coppa-italia',season:'2026-27',provider:'user-provided-official-lineups',retrievedAt:new Date().toISOString(),fixtures:[{matchId:'oct-1',fixtureId:'oct-1',date:'2026-12-01',kickoff:'21:00',status:'official',teams}]};
fs.writeFileSync('data/sources/coppa-official-lineups-2026-27.json',JSON.stringify(result,null,2)+'\n');
fs.writeFileSync('data/sources/coppa-player-aliases-2026-27.json',JSON.stringify(aliases,null,2)+'\n');
console.log('Inter–Genoa: 22 titolari ufficiali e 25 panchinari, ID e numeri verificati.');
