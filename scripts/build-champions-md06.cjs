'use strict';
// MD6 has no fixture-specific XIs: reuse collective engines only.
const crypto=require('node:crypto');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {readJsonFile:read}=require('./sisal/dataset-store.cjs');
async function build(){
 const matchday=6,asOf=new Date().toISOString(),calendar=read('data/normalized/champions-league-2026-27.json'),shared=read('data/generated/champions-shared-scenarios.json'),odds=read('data/normalized/odds/sisal/champions-league.json');
 const fixtures=shared.fixtures.filter(f=>f.matchday===matchday),ids=new Set(fixtures.map(f=>f.fixtureId));
 assert.equal(ids.size,18);
 for(const f of fixtures)assert(require('./champions/shared-scenario.cjs').eligible(calendar.fixtures.find(c=>c.id===f.fixtureId),asOf),'Refuse started fixtures');
 const matches=await require('./champions/team-result-catalog.cjs').buildTeamCatalog({fixtures},odds,matchday);
 const publication=await require('./champions/md3-publication-policy.cjs').buildPublication({matches,fixtures:fixtures.map(f=>({fixtureId:f.fixtureId,date:f.date,kickoff:f.kickoff,forecast:f})),individuals:{fixtures:[]},evidence:{validationRegistry:require('./champions/validation-data.cjs').loadRegistry(),modelIds:{collective:'champions-shared:'+hash('scripts/champions/shared-scenario.cjs'),player:null},officialRegistry:{},preview:{calibrationStatus:'PRELIMINARY_NOT_STATISTICALLY_VALIDATED'},pilot:read('data/normalized/champions-pilot-volume-backtest.json'),calibration:read('data/analysis/champions/model-calibration-audit-2026-10-11.json')}});
 for(const m of publication.matches){const f=fixtures.find(f=>f.fixtureId===m.matchId);m.forecastCoverage={lineupStatus:'unavailable',teamProjections:f.teamProjections.map((t,i)=>({...t,team:[f.homeTeam,f.awayTeam][i]})),matchProjection:f.matchProjection,cards:f.cards,result:f.probabilities,generatedIndividualMarkets:0,marginalVolumeProbabilitiesAvailable:false,teamSampleDates:f.dataQuality.latestMatchDates,missing:['Formazioni specifiche non disponibili; mercati individuali N/D.']};}
 const out={schemaVersion:4,competition:'champions',season:'2026-27',matchday,status:'PRELIMINARY_NOT_STATISTICALLY_VALIDATED',generatedAt:asOf,oddsRetrievedAt:odds.retrievedAt,scope:[...ids],selectionRule:'Stime preliminari di squadra e partita. Formazioni specifiche non disponibili; mercati individuali N/D.',minimumSelectionOdds:1.08,slips:[],summary:{fixtures:18},marketCatalog:{schemaVersion:4,policy:'SHARED_COLLECTIVE_FORECASTS_NO_CURRENT_XI',matchday,matches:publication.matches,myCombo:publication.myCombo}};
 await require('./champions/md04-team-volume-markets.cjs').addTeamVolumeMarkets(out,odds,{fixtureIds:ids,asOf});
 await require('./champions/european-result-policy.cjs').applyEuropeanResults({scenarios:structuredClone(shared),catalog:out,calendar,odds,asOf,fixtureIds:ids});
 await require('./champions/result-preference.cjs').applyResultPreference(out.marketCatalog.matches);
 for(const m of out.marketCatalog.matches){for(const l of m.selections){assert(l.marketScope!=='player');if(l.odds<1.08)l.suggestionAnalysis.suggested=false;}m.suggestions=m.selections.filter(l=>l.suggestionAnalysis?.suggested).map(l=>l.selectionId);}
 const selected=out.marketCatalog.matches.flatMap(m=>m.selections.filter(l=>l.suggestionAnalysis?.suggested));
 out.summary={fixtures:18,selections:selected.length,teamSelections:selected.length,playerSelections:0,approvedSelections:selected.filter(l=>l.qualifiedSelection).length};
 fs.writeFileSync('data/normalized/schedina-champions-md06.json',JSON.stringify(out,null,2)+'\n');console.log(out.summary);
}
build().catch(e=>{console.error(e);process.exitCode=1;});
