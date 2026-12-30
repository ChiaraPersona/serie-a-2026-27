const fs=require('node:fs');
const file='data/sources/player-identity-aliases-2026-27.json';
const data=JSON.parse(fs.readFileSync(file,'utf8'));
const rows=[
 {teamId:'torino',playerId:'pietro-pellegri',canonicalName:'Pietro Pellegri',alias:'Pellegri',sourceUrl:'https://www.torinofc.it/prima-squadra/2026-2027/attaccante/pellegri-pietro'},
 {teamId:'frosinone',playerId:'paulos-abraham',canonicalName:'Paulos Abraham',alias:'Abraham P.',extra:['Paulos Johannes Abraham','Paul Abraham'],sourceUrl:'https://www.sosfanta.com/news/ufficiale-abraham-nuovo-giocatore-del-frosinone-comunicato-cifre-e-durata-del-contratto/'},
 {teamId:'atalanta',playerId:'mattia-sonzogni',canonicalName:'Mattia Sonzogni',alias:'Sonzogni',extra:['Sonzogni M.'],sourceUrl:'https://www.legaseriea.it/team/ATALANTA/squad'},
 {teamId:'lecce',playerId:'paco-esteban',canonicalName:'Paco Esteban',alias:'Esteban',sourceUrl:'https://uslecce.it/i-numeri-di-maglia-per-la-stagione-sportiva-2026-27/'},
 {teamId:'parma',playerId:'abdou-salam-konate',canonicalName:'Abdou Salam Konaté',alias:'Konaté A.',sourceUrl:'https://www.parmacalcio1913.com/en/main-news/abdou-salam-konate-extends-his-contract-until-2029/'},
 {teamId:'juventus',playerId:'neto',canonicalName:'Norberto Neto',alias:'Neto',extra:['Norberto Murara Neto'],sourceUrl:'https://www.juventus.com/it/news/articoli/ufficiale-neto-e-un-giocatore-della-juventus'}
];
for(const r of rows){let p=data.players.find(p=>p.teamId===r.teamId&&p.playerId===r.playerId);if(!p){p={teamId:r.teamId,playerId:r.playerId,canonicalName:r.canonicalName,aliases:[]};data.players.push(p);}p.aliases=[...new Set([...p.aliases,r.alias,...r.extra||[]])];p.identityEvidence=[...p.identityEvidence||[],{sourceName:r.alias,sourceUrl:r.sourceUrl,verifiedAt:'2026-12-30',scope:'SOS Fanta MD17 reserve identity; no statistics inferred'}];}
fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
fs.writeFileSync('data/sources/probable-md17-reserve-identities-2026-12-30.json',JSON.stringify({verifiedAt:'2026-12-30',matchday:17,interpretation:'Exact team-scoped aliases. Existing IDs reused; new IDs registered only where absent. No historical lineups or forecasts modified.',players:rows},null,2)+'\n');
