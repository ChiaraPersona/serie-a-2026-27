'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {futureFixture,playerEstimate,teamSavesEstimate,thresholdProbability,canonicalProviderMap}=require('./predictions/extra-count-markets.cjs');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const policy=read('data/sources/serie-a-extra-count-market-policy.json'),rules=read('data/sources/sisal-extra-count-rules.json');
const fixture={id:'test',date:'2027-01-03',kickoff:'20:45',timezone:'Europe/Rome',status:'scheduled',matchday:17,homeTeam:'home',awayTeam:'away'};
assert(futureFixture(fixture,'2027-01-03T19:44:59Z'));
assert(!futureFixture(fixture,'2027-01-03T19:45:00Z'));
assert(!futureFixture({...fixture,status:'finished'},'2027-01-02T00:00:00Z'));
assert(!futureFixture({...fixture,date:null},'2027-01-02T00:00:00Z'));
assert(futureFixture({...fixture,date:'2027-08-03'},'2027-08-03T18:44:59Z'));
assert(!futureFixture({...fixture,date:'2027-08-03'},'2027-08-03T18:45:00Z'));
const rows=Array.from({length:5},(_,i)=>({matchId:`past${i}`,date:`2026-12-${10+i}`,season:'2026-27',matchday:15,playerId:'p',starter:true,minutes:90,foulsCommitted:2,tackles:null,tacklesWon:5}));
const estimate=extra=>playerEstimate({rows,fixture,playerId:'p',metric:'foulsCommitted',expectedMinutes:45,policy,...extra});
assert.equal(estimate().expected,1);
assert(Math.abs(thresholdProbability(estimate(),.5,'GT')-63.2121)<.001);
assert.equal(thresholdProbability(estimate(),1,'GTE'),thresholdProbability(estimate(),.5,'GT'));
assert.equal(thresholdProbability(estimate(),1.5,'GTE'),null);
assert.equal(estimate({rows:rows.map(r=>({...r,foulsCommitted:null}))}).expected,null);
assert.equal(estimate({rows:rows.map(r=>({...r,foulsCommitted:0}))}).expected,0);
assert.equal(estimate({metric:'tackles'}).expected,null,'Tackles won cannot replace tackles');
assert.equal(estimate({rows:rows.map(r=>({...r,starter:false}))}).expected,null);
assert.equal(estimate({expectedMinutes:null}).expected,null);
assert.equal(estimate({rows:[...rows,{...rows[0],matchId:fixture.id,foulsCommitted:999},{...rows[0],date:fixture.date,foulsCommitted:999},{...rows[0],matchId:'future',date:'2027-01-04',foulsCommitted:999}]}).expected,1);
assert.equal(teamSavesEstimate({history:[],fixture,teamId:'home',policy}).expected,null);
const markets=[{providerMarketId:'m',providerPlayerIds:['sisal-p']}];
const leg=id=>({playerId:id,betSelection:{identity:{status:'VERIFIED_PROVIDER_IDS',providerMarketId:'m'}}});
assert.equal(canonicalProviderMap({selections:[leg('p')]},markets).get('sisal-p'),'p');
assert.equal(canonicalProviderMap({selections:[leg('p'),leg('other')]},markets).get('sisal-p'),null);
assert.equal(rules.rules['23548'].comparison,'GTE');
for(const code of ['23531','28039','23548','30881']){
 assert.equal(rules.rules[code].noParticipation,'VOID');assert.equal(rules.rules[code].substitution,'COUNTS_UNTIL_EXIT');assert.equal(rules.rules[code].replacementIncluded,false);
}
assert.equal(rules.rules['23560'].scope,'team');assert.equal(rules.rules['23560'].substitution,'TEAM_TOTAL_UNCHANGED');
const artifact=read('data/normalized/serie-a-extra-count-forecasts.json'),fixtures=read('data/normalized/matches.json'),byId=new Map(fixtures.map(f=>[f.id,f]));
let evaluated=0,abstained=0,keepers=0;
for(const m of artifact.matches){
 const f=byId.get(m.fixtureId);assert(futureFixture(f,artifact.generatedAt));
 const projection=read(`data/generated/extra-count-forecasts/${m.fixtureId}.json`);
 assert.equal(projection.fixtureId,m.fixtureId);assert.equal(projection.operative,false);
 for(const p of m.playerSummaries){if(p.metric==='saves'&&p.status==='PRELIMINARY')keepers++;if(p.metric==='tackles'){assert.equal(p.expected,null);assert.equal(p.status,'INSUFFICIENT_DATA')}}
 const {loadEvent}=require('./build-extra-count-forecasts.cjs');
 const index=read('data/normalized/odds/sisal/serie-a.json');
 const event=loadEvent(index.eventIndex.find(e=>e.event.canonicalMatchId===m.fixtureId));
 for(const e of m.evaluations){
  assert.equal(e.operative,false);assert.equal(e.validation,'NOT_VALIDATED');
  const rawMarket=event.markets.find(x=>String(x.providerMarketId)===e.quote.providerMarketId);
  const rawSelection=rawMarket.selections.find(x=>String(x.providerSelectionId)===e.quote.providerSelectionId);
  assert.equal(rawSelection.odds,e.quote.decimal);assert.equal(rawSelection.status,'open');assert.equal(rawMarket.status,'open');assert.equal(Number(rawMarket.threshold),e.threshold);
  if(e.status==='PRELIMINARY'){
   evaluated++;assert(e.probabilityPct>=0&&e.probabilityPct<=100);assert(e.expected>=0);
   for(const id of e.evidence.matchIds){assert.notEqual(id,f.id);const other=byId.get(id);if(other){assert(other.date<f.date);assert(other.matchday<f.matchday)}}
   if(e.scope==='player')assert(m.playerSummaries.some(p=>p.playerId===e.playerId&&p.metric===e.metric&&p.status==='PRELIMINARY'));
  }else{abstained++;assert.equal(e.probabilityPct,null)}
 }
 assert(!/sourceUrl|providerMarketId|https?:|sourcePath/.test(JSON.stringify(projection)),'No provenance in public projection');
}
console.log(JSON.stringify({passed:true,fixtures:artifact.matches.length,evaluated,abstained,goalkeeperEstimates:keepers,missingAndZeroDistinct:true,cutoffsAndQuotesVerified:true,operativePoliciesUnchanged:true}));
