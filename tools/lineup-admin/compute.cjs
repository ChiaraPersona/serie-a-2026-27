'use strict';
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const {draft, current} = JSON.parse(fs.readFileSync(path.join(root, 'input.json'), 'utf8'));
const {readJsonFile} = require('../../scripts/sisal/dataset-store.cjs');
const read = file => readJsonFile(path.join(root, file));
const write = (file, data) => {const target = path.join(root, file); fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, JSON.stringify(data, null, 2));};
const asOf = new Date().toISOString();
const {fullAnalysis} = require('./full-analysis.cjs');
const progress = phase => write('progress.json', {phase, updatedAt: new Date().toISOString()});
const snapshot = (p, home, away) => p ? ({home, away, expectedGoals: p.expectedGoals,
  probabilities: {home: p.probabilities?.home ?? p.probabilities?.final?.['1'] ?? null, draw: p.probabilities?.draw ?? p.probabilities?.final?.X ?? null, away: p.probabilities?.away ?? p.probabilities?.final?.['2'] ?? null},
  score: p.scoreForecast?.primary?.score ?? null, teamProjections: p.teamProjections,
  limits: p.dataQuality?.missing || []}) : null;
async function main() {
  let before, after, analysis;
  if (draft.competition === 'serie-a') {
    progress('Preparazione degli undici scelti');
    const index = read('data/teams/index.json');
    const official = read('data/sources/official-lineups-2026-27.json');
    const rows = draft.teams.map(t => {
      const roster = current.teams.find(c => c.id === t.teamId);
      const player = id => {const p = roster.players.find(p => p.id === id); return {playerId: id, currentName: p.name, sourceName: p.name, role: p.role, lineupStatus: 'starter'};};
      const players = t.starters.map(player), substitutes = t.benchConfirmed ? t.bench.map(player) : [];
      index.teams.find(c => c.id === t.teamId).probableLineup = {formation: t.formation, players: players.map(p => p.currentName), status: draft.status,
        matchId: draft.fixtureId, matchday: draft.matchday, updatedAt: asOf, substitutes: t.benchConfirmed ? substitutes : null};
      return {teamId: t.teamId, team: t.team, formation: t.formation, status: draft.status, matchId: draft.fixtureId, players, substitutes};
    });
    const latest = fs.readdirSync(path.join(root, 'data/sources')).filter(f => /^probable-lineups-md\d+-2026-27.json$/.test(f)).sort((a,b) => Number(a.match(/md(\d+)/)[1]) - Number(b.match(/md(\d+)/)[1])).at(-1);
    const loaded = read(`data/sources/${latest}`);
    loaded.teams = loaded.teams.filter(t => !draft.teams.some(d => d.teamId === t.teamId)).concat(rows);
    write(`data/sources/${latest}`, loaded); write('data/teams/index.json', index);
    if (draft.status === 'official') {
      official.fixtures = official.fixtures.filter(f => f.matchId !== draft.fixtureId).concat({matchId: draft.fixtureId, matchday: draft.matchday, date: current.fixture.date, teams: rows});
      write('data/sources/official-lineups-2026-27.json', official);
    }
    before = snapshot(read('data/normalized/predictions.json').predictions.find(p => p.matchId === draft.fixtureId), ...draft.teams.map(t => t.team));
    Object.assign(process.env, {SERIE_A_PREDICTION_PREVIEW_MATCHDAY: String(draft.matchday), SERIE_A_PREDICTION_MATCH_ID: draft.fixtureId,
      SERIE_A_PREDICTION_OUTPUT: 'preview-predictions.json', SERIE_A_DISABLE_MYCOMBO: '1', SPATIAL_CAPTURE_DISABLED: '1'});
    progress('Calcolo dello scenario e delle previsioni individuali Serie A');
    require('../../scripts/build-predictions.js');
    const p = read('preview-predictions.json').predictions.find(p => p.matchId === draft.fixtureId);
    if (!p) throw Error('Nessuna previsione generata per la partita selezionata.');
    after = snapshot(p, ...draft.teams.map(t => t.team));
    progress('Valutazione dei mercati disponibili');
    const marketOdds = read('data/normalized/odds/sisal/serie-a.json');
    const statsPath = `data/analysis/serie-a-md${String(draft.matchday).padStart(2,'0')}-statistical-models.json`;
    const catalog = require('../../scripts/md06-market-catalog.js').buildMd06MarketCatalog({
      predictionsData: {predictions:[p]}, odds:{...marketOdds,events:marketOdds.events.filter(e=>e.canonicalMatchId===draft.fixtureId)},
      matches:read('data/normalized/matches.json').filter(m=>m.id===draft.fixtureId), schedinaSlips:[],
      probableLineups:loaded, officialLineups:official, statisticalModels:fs.existsSync(path.join(root,statsPath))?read(statsPath):null,
      matchday:draft.matchday,targetMatchId:draft.fixtureId});
    const teamCatalog = fs.existsSync(path.join(root,statsPath)) ? require('../../scripts/publish-md07-unquoted.js').build({
      matchday:draft.matchday,targetMatchIds:[draft.fixtureId],sourceData:{competition:'serie-a',matchday:draft.matchday,marketCatalog:catalog},
      statisticalModels:read(statsPath),teamNames:new Map(read('data/normalized/teams.json').map(t=>[t.id,t.name])),
      predictionsData:{predictions:[p]},oddsData:marketOdds,writeOutput:false}).marketCatalog : catalog;
    const integrated = {matches:teamCatalog.matches};
    write('preview-market-catalog.json', teamCatalog);
    analysis = fullAnalysis({prediction:p, draft, current, legs:integrated.matches[0]?.selections || []});
  } else {
    progress('Calcolo dello scenario Champions con gli undici scelti');
    const calendar = read('data/normalized/champions-league-2026-27.json');
    const registered = read('data/normalized/champions-registered-squads-2026-27.json');
    const lineups = {status: draft.status, matchday: draft.matchday, teams: draft.teams.map(t => ({...t, status: draft.status, fixtureId: draft.fixtureId,
      starters: t.starters.map(playerId => ({playerId})), bench: t.benchConfirmed ? t.bench.map(playerId => ({playerId})) : []}))};
    const {buildDatabase, buildIndividuals, buildTeamCatalog} = require('../../scripts/build-champions-md04.cjs');
    const oldDatabase=read('data/normalized/champions-md03-player-database-2026-27.json');
    require('../../scripts/champions/md3-identity-corrections.cjs').applyIdentityCorrections(root,oldDatabase);
    const database = buildDatabase(lineups, read('data/normalized/champions-player-stats-2026-27.json'), registered,
      read('data/normalized/champions-player-stats-2025-26.json'), oldDatabase,
      read('data/analysis/champions/md3-offline-engine-2026-10-19/preview-md03.json'));
    const {buildSharedScenarios} = require('../../scripts/champions/shared-scenario.cjs');
    const output = buildSharedScenarios({calendar: {...calendar, fixtures: calendar.fixtures.filter(f => f.id === draft.fixtureId)}, ratingCalendar: calendar,
      source: read('data/sources/champions-pilot-match-stats-2025-27.json'), styles: read('data/normalized/team-style-profiles.json'),
      odds: read('data/normalized/odds/sisal/champions-league.json'), asOf, matchday: draft.matchday, canonicalLineups: lineups, playerDatabase: database});
    await require('../../scripts/champions/european-result-policy.cjs').applyEuropeanResults({scenarios: output, calendar, asOf});
    const p = output.fixtures.find(f => f.fixtureId === draft.fixtureId);
    if (!p?.provenance?.lineupsApplied) throw Error('Gli undici scelti non sono stati integrati nel motore.');
    lineups.source = {provider: 'local-preview', consultedAt: asOf};
    for (const t of lineups.teams) {
      const roster = registered.teams.find(r => r.id === t.teamId);
      const enrich = row => {const member=roster.players.find(m=>m.id===row.playerId), db=database.teams.find(r=>r.teamId===t.teamId).players.find(m=>m.playerId===row.playerId);
        return {...row,registeredPlayerId:row.playerId,canonicalName:member.name,sourceName:member.name,providerPlayerId:db.providerPlayerId};};
      t.starters=t.starters.map(enrich);t.bench=t.bench.map(enrich);
      t.rawLine=`${t.team}: ${t.starters.map(p=>p.canonicalName).join('; ')}`;
      t.benchStatus=t.benchConfirmed?(draft.status==='official'?'official':'documented-probable-bench'):'unknown';
    }
    const lineupSourcePath='data/sources/lineup-admin-preview.json';write(lineupSourcePath,lineups);
    const {collectRosterEvidence}=require('../../scripts/champions/substitute-minutes.js');
    const players=lineups.teams.flatMap(t=>[...t.starters,...t.bench]);
    progress('Lettura degli storici individuali per stimare i minuti');
    const evidence=collectRosterEvidence(root,players.map(p=>p.providerPlayerId));
    const observed=require('../../scripts/champions/md3-observed-shooting.cjs').loadObservedShooting(root,lineups.teams.map(t=>({...t,players:[...t.starters,...t.bench]})));
    for(const [id,rows] of observed.minutes){const keys=new Set(rows.map(r=>r.date+'|'+r.competitionCode));evidence.set(id,(evidence.get(id)||[]).filter(r=>r.season!=='2026-27'||!keys.has(r.date+'|'+r.competitionCode)).concat(rows).sort((a,b)=>a.date.localeCompare(b.date)));}
    progress('Calcolo di minuti, tiri e tiri in porta dei giocatori');
    const individuals=buildIndividuals({lineups,database,scenarios:output,evidence,observed,asOf,lineupSourcePath,targetMatchday:draft.matchday});
    const individualPlayers=individuals.fixtures[0].teams.flatMap(t=>t.players.map(p=>({...p,teamId:t.teamId,
      shotProbabilities:p.eventProbabilities?{over05:p.eventProbabilities.shotsOver05,over15:p.eventProbabilities.shotsOver15,over25:p.eventProbabilities.shotsOver25}:null,
      shotOnTargetProbabilities:p.eventProbabilities?{over05:p.eventProbabilities.sotOver05,over15:p.eventProbabilities.sotOver15}:null})));
    const prepared=lineups.teams.map(t=>({team:{id:t.teamId,probableLineup:{formation:t.formation,players:t.starters.map(p=>p.canonicalName)}},
      squad:{players:database.teams.find(db=>db.teamId===t.teamId).players.filter(p=>t.starters.some(s=>s.playerId===p.playerId)).map(p=>({...p,id:p.playerId,name:p.canonicalName,role:({goalkeeper:'Portiere',defender:'Difensore',midfielder:'Centrocampista',forward:'Attaccante'})[p.position]}))}}));
    p.likelyBooked=require('../../scripts/predictions/engine').bookingCandidates(prepared[0].team,prepared[1].team,prepared[0].squad,prepared[1].squad,null,null,null,null,null,null,null,null);
    progress('Valutazione di cartellini e mercati disponibili');
    const odds=read('data/normalized/odds/sisal/champions-league.json');let legs=[];
    if(odds.events.some(e=>e.canonicalMatchId===draft.fixtureId)) {
      const baseMatches=await buildTeamCatalog(output,odds);
      const integrated=require('../../scripts/champions/md3-shared-forecast-integration.cjs').buildSharedIndividualCatalog({baseMatches,individuals,database,odds,identityArchive:read('data/normalized/champions-md02-integration-2026-27.json')});
      legs=integrated.matches[0]?.selections||[];
    }
    analysis=fullAnalysis({prediction:p,draft,current,individualPlayers,legs});
    write('preview-individuals.json',individuals);
    const old = read('data/generated/champions-shared-scenarios.json').fixtures.find(f => f.fixtureId === draft.fixtureId);
    before = snapshot(old, p.homeTeam, p.awayTeam); after = snapshot(p, p.homeTeam, p.awayTeam);
  }
  write('preview.json', {before, after, analysis, generatedAt: asOf, engineVersion: require('../../scripts/predictions/engine').ENGINE_VERSION,
    inputLineups: draft.teams.map(t => ({teamId: t.teamId, formation: t.formation, starters: t.starters})), provisional: true, promoted: false, published: false});
}
main().catch(error => {console.error(error); process.exitCode = 1;});
