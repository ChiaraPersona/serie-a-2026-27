"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { PLAYER_FIELDS, playerEntry, round } = require("./team-pages/model");

const root = path.resolve(__dirname, "..");
const rawBaseRoot = path.join(root, "data/raw/champions-pilot/espn/summaries");
const rosterRawRoot = path.join(root, "data/raw/champions-player-stats/espn/rosters");
const squadSourcePath = path.join(root, "data/sources/champions-registered-squads-2026-27.json");
const squadFragmentsPath = path.join(root, "data/sources/champions-squads");
const teamConfigPath = path.join(root, "data/sources/champions-pilot-match-stats-2025-27.json");
const historicalOutputPath = path.join(root, "data/normalized/champions-player-stats-2025-26.json");
const currentOutputPath = path.join(root, "data/normalized/champions-player-stats-2026-27.json");

const serieATeams = new Map([
  ["Inter", "inter"],
  ["Napoli", "napoli"],
  ["Roma", "roma"],
  ["Como", "como"]
]);
const competitionLabels = {
  "eng.1": "Premier League", "esp.1": "LaLiga", "ger.1": "Bundesliga", "ita.1": "Serie A",
  "fra.1": "Ligue 1", "por.1": "Primeira Liga", "ned.1": "Eredivisie", "bel.1": "Pro League",
  "aut.1": "Bundesliga austriaca", "gre.1": "Super League Greece", "nor.1": "Eliteserien",
  "uefa.champions": "UEFA Champions League", "uefa.europa": "UEFA Europa League",
  "uefa.europa.conf": "UEFA Conference League", "uefa.europa.conf_qual": "Qualificazioni UEFA Conference League"
};

const read = relative => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));
const slug = value => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/ı/g, "i")
  .replace(/æ/g, "ae")
  .replace(/ø/g, "o")
  .replace(/đ/g, "d")
  .replace(/ł/g, "l")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/(^-|-$)/g, "");
function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/đ/g, "d")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
const number = value => Number.isFinite(Number(value)) ? Number(value) : null;
const sumNullable = values => {
  const clean = values.filter(Number.isFinite);
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) : null;
};
const statMap = stats => Object.fromEntries((stats || []).map(stat => [stat.name, number(stat.value ?? stat.displayValue)]));

function option(argv, name) {
  const index = argv.indexOf(name);
  return index === -1 ? null : argv[index + 1];
}

function parseArgs(argv = process.argv.slice(2)) {
  const season = option(argv, "--season") || "2025-26";
  if (!["2025-26", "2026-27"].includes(season)) throw new Error(`Stagione non supportata: ${season}`);
  const teamIds = (option(argv, "--teams") || option(argv, "--team") || "")
    .split(",").map(value => value.trim()).filter(Boolean);
  const asOf = option(argv, "--as-of");
  if (asOf && (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(`${asOf}T00:00:00Z`)))) {
    throw new Error(`--as-of: data non valida ${asOf}; usa YYYY-MM-DD`);
  }
  return { season, teamIds, league: option(argv, "--league"), asOf };
}

function matchMinutes(entry) {
  const stats = statMap(entry.stats);
  if ((stats.appearances ?? 0) < 1) return null;
  const play = (entry.plays || []).find(item => item.substitution && item.clock?.displayValue);
  const minute = play ? Number(String(play.clock.displayValue).match(/\d+/)?.[0]) : null;
  if (entry.starter) return entry.subbedOut && minute !== null ? Math.min(90, minute) : 90;
  if (entry.subbedIn && minute !== null) return Math.max(0, 90 - Math.min(90, minute));
  return null;
}

function files(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? files(target) : entry.name.endsWith(".json.gz") ? [target] : [];
  });
}

function squadTeams() {
  const source = JSON.parse(fs.readFileSync(squadSourcePath, "utf8"));
  const fragments = fs.readdirSync(squadFragmentsPath)
    .filter(file => file.endsWith(".json"))
    .sort()
    .flatMap(file => JSON.parse(fs.readFileSync(path.join(squadFragmentsPath, file), "utf8")).teams);
  return [...source.teams, ...fragments].map(team => ({
    team: team.team,
    id: slug(team.team),
    players: team.players.map(([name, position]) => {
      const identity=team.playerIdentities?.find(p=>p.name===name);
      return { id: identity?.canonicalStatisticsPlayerId || identity?.playerId || slug(name), name, position, ...(identity?.providerIds ? {providerIds:identity.providerIds} : {}) };
    })
  }));
}

function rawEventDate(raw, payload) {
  return raw.eventDate || payload?.header?.competitions?.[0]?.date?.slice(0, 10) || null;
}

function collectEspnRows({ season = "2025-26", asOf = null } = {}) {
  const athletesByNormalizedName = new Map();
  const athletesByTeamAndName = new Map();
  const matchesByAthlete = new Map();
  const rosterMatchIdsByTeam = new Map();
  let sourceMatches = 0;
  const rawRoot = path.join(rawBaseRoot, season);
  const snapshots = new Map();
  for (const file of files(rawRoot)) {
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
    const payload = raw.payload || raw.bundle?.summary || {};
    const relative = path.relative(rawRoot, file).split(path.sep);
    const league = raw.league || relative[0];
    const eventId = String(raw.eventId || payload.header?.id || path.basename(file, ".json.gz"));
    const date = rawEventDate(raw, payload);
    if (asOf && date && date > asOf) continue;
    const snapshotKey = season === "2026-27" ? eventId : file;
    const previous = snapshots.get(snapshotKey);
    if (!previous || String(raw.retrievedAt || "") > String(previous.raw.retrievedAt || "")) {
      snapshots.set(snapshotKey, { raw, payload, league, eventId, date });
    }
  }
  for (const { raw, payload, league, eventId, date } of snapshots.values()) {
    let counted = false;
    for (const roster of payload.rosters || []) {
      if (!Array.isArray(roster.roster) || !roster.roster.length) continue;
      counted = true;
      const providerTeamId = String(roster.team?.id || "");
      const boxTeam = (payload.boxscore?.teams || []).find(item => String(item.team?.id || "") === providerTeamId);
      const boxStats = statMap(boxTeam?.statistics);
      const boxscorePlaceholder = ["totalShots", "shotsOnTarget", "wonCorners", "foulsCommitted"].every(field => boxStats[field] === 0);
      const attackMetricsUnavailable = boxStats.totalShots == null || boxStats.shotsOnTarget == null || boxscorePlaceholder;
      if (!rosterMatchIdsByTeam.has(providerTeamId)) rosterMatchIdsByTeam.set(providerTeamId, new Set());
      rosterMatchIdsByTeam.get(providerTeamId).add(eventId);
      for (const row of roster.roster) {
        const providerPlayerId = String(row.athlete?.id || "");
        const name = row.athlete?.fullName || row.athlete?.displayName || null;
        if (!providerPlayerId || !name) continue;
        const nameKey = normalize(name);
        if (!athletesByNormalizedName.has(nameKey)) athletesByNormalizedName.set(nameKey, new Set());
        athletesByNormalizedName.get(nameKey).add(providerPlayerId);
        const teamNameKey = `${providerTeamId}|${nameKey}`;
        if (!athletesByTeamAndName.has(teamNameKey)) athletesByTeamAndName.set(teamNameKey, new Set());
        athletesByTeamAndName.get(teamNameKey).add(providerPlayerId);
        const stats = statMap(row.stats);
        if (attackMetricsUnavailable) {
          stats.totalShots = null;
          stats.shotsOnTarget = null;
        }
        if ((stats.appearances ?? 0) < 1) continue;
        if (!matchesByAthlete.has(providerPlayerId)) matchesByAthlete.set(providerPlayerId, []);
        matchesByAthlete.get(providerPlayerId).push({
          league,
          teamId: providerTeamId,
          team: roster.team?.displayName || roster.team?.name || "N/D",
          name,
          row,
          stats,
          minutes: matchMinutes(row),
          retrievedAt: raw.retrievedAt || null,
          matchId: eventId,
          date,
          sourceUrl: raw.url || `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${eventId}`
        });
      }
    }
    if (counted) sourceMatches += 1;
  }
  return { athletesByNormalizedName, athletesByTeamAndName, matchesByAthlete, rosterMatchIdsByTeam, sourceMatches };
}

function currentRosterIds() {
  const byTeamAndName = new Map();
  if (!fs.existsSync(rosterRawRoot)) return byTeamAndName;
  for (const file of fs.readdirSync(rosterRawRoot).filter(name => name.endsWith(".json.gz"))) {
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(rosterRawRoot, file))).toString("utf8"));
    const teamId = String(raw.teamId || "");
    for (const athlete of raw.payload?.athletes || []) {
      const providerPlayerId = String(athlete.id || "");
      const name = athlete.fullName || athlete.displayName || null;
      if (!teamId || !providerPlayerId || !name) continue;
      const key = `${teamId}|${normalize(name)}`;
      if (!byTeamAndName.has(key)) byTeamAndName.set(key, new Set());
      byTeamAndName.get(key).add(providerPlayerId);
    }
  }
  return byTeamAndName;
}

function historicalProviderIds() {
  const byTeamAndName = new Map();
  if (!fs.existsSync(historicalOutputPath)) return byTeamAndName;
  const historical = JSON.parse(fs.readFileSync(historicalOutputPath, "utf8"));
  for (const team of historical.teams || []) {
    for (const player of team.players || []) {
      if (!player.providerPlayerId) continue;
      byTeamAndName.set(`${normalize(team.team)}|${normalize(player.name)}`, String(player.providerPlayerId));
    }
  }
  return byTeamAndName;
}

function totals(entries) {
  if (!entries.length) return playerEntry({});
  const aggregate = {};
  for (const field of PLAYER_FIELDS) aggregate[field] = sumNullable(entries.map(entry => entry[field]));
  aggregate.minutesPerAppearance = aggregate.minutes !== null && aggregate.appearances ? round(aggregate.minutes / aggregate.appearances) : null;
  return playerEntry(aggregate);
}

function aggregateEntries(providerPlayerId, position, rows, { detailed = false } = {}) {
  const buckets = new Map();
  for (const row of rows) {
    const key = `${row.league}|${row.teamId}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }
  return [...buckets].map(([key, matches]) => {
    const [league] = key.split("|");
    const total = field => sumNullable(matches.map(match => match.stats[field]));
    const minutes = sumNullable(matches.map(match => match.minutes));
    const isGoalkeeper = position === "goalkeeper";
    const saves = isGoalkeeper ? total("saves") : null;
    const shotsFaced = isGoalkeeper ? total("shotsFaced") : null;
    const missingFields = [
      matches.some(match => match.minutes === null) ? "minutes" : null,
      matches.some(match => match.stats.totalShots == null) ? "shots" : null,
      matches.some(match => match.stats.shotsOnTarget == null) ? "shotsOnTarget" : null
    ].filter(Boolean);
    return playerEntry({
      playerId: null,
      providerPlayerId,
      teamId: matches[0].teamId,
      team: matches[0].team,
      competition: competitionLabels[league] || league,
      competitionType: league.startsWith("uefa.") ? "uefa-competition" : "domestic-league",
      appearances: matches.length,
      starts: matches.filter(match => match.row.starter).length,
      substituteAppearances: matches.filter(match => match.row.subbedIn).length,
      minutes,
      minutesPerAppearance: minutes === null ? null : round(minutes / matches.length),
      completeMatches: matches.filter(match => match.row.starter && !match.row.subbedOut).length,
      substitutedOff: matches.filter(match => match.row.starter && match.row.subbedOut).length,
      goals: total("totalGoals"),
      assists: total("goalAssists"),
      shots: total("totalShots"),
      shotsOnTarget: total("shotsOnTarget"),
      offsides: total("offsides"),
      foulsCommitted: total("foulsCommitted"),
      foulsWon: total("foulsSuffered"),
      yellowCards: total("yellowCards"),
      secondYellowCards: null,
      straightRedCards: total("redCards"),
      ...(detailed ? { redCards: total("redCards") } : {}),
      goalsConceded: isGoalkeeper ? total("goalsConceded") : null,
      saves,
      savePercentage: saves !== null && shotsFaced ? round(saves * 100 / shotsFaced, 1) : null,
      source: "ESPN",
      sourceUrl: `https://www.espn.com/soccer/player/_/id/${providerPlayerId}`,
      lastUpdated: matches.map(match => match.retrievedAt).filter(Boolean).sort().at(-1)?.slice(0, 10) || null,
      fieldSources: { employment: "ESPN match rosters", attack: "ESPN match rosters", discipline: "ESPN match rosters", goalkeeping: "ESPN match rosters" },
      ...(detailed ? {
        dataQuality: missingFields.length ? "partial" : "complete",
        missingFields,
        matches: matches.map(match => ({ matchId: match.matchId, date: match.date, sourceUrl: match.sourceUrl }))
      } : {})
    });
  }).sort((left, right) => (right.appearances ?? 0) - (left.appearances ?? 0) || left.competition.localeCompare(right.competition, "it"));
}

const serieAAliases = new Map([
  ["roma|emmanuel kone", "manu-kone"],
  ["como|nicolas paz", "nico-paz"],
  ["como|tasos douvikas", "anastasios-douvikas"],
  ["como|moise kean", "kean"]
]);

function copiedSerieAPlayer(teamId, player) {
  const team = read(`data/teams/${teamId}.json`);
  const aliasId = serieAAliases.get(`${teamId}|${normalize(player.name)}`);
  const candidates = team.squad.filter(candidate => candidate.id === player.id || candidate.id === aliasId || normalize(candidate.name) === normalize(player.name));
  if (candidates.length !== 1 || !candidates[0].previousSeason) return null;
  return {
    providerPlayerId: candidates[0].providerIds?.espn || null,
    previousSeason: candidates[0].previousSeason,
    sourceMode: "copied-serie-a",
    sourcePlayerId: candidates[0].id
  };
}

function seasonalHistory(player, providerPlayerId, source) {
  if (!source?.entries?.length) return null;
  const fields = {appearances:"appearances",starts:"starts",substituteAppearances:"subIns",minutes:"minutes",substitutedOff:"subOuts",goals:"totalGoals",assists:"goalAssists",shots:"totalShots",shotsOnTarget:"shotsOnTarget",penaltiesTaken:"penaltyKickShots",penaltiesScored:"penaltyKickGoals",offsides:"offsides",keyPasses:"shotAssists",crosses:"totalCrosses",foulsCommitted:"foulsCommitted",foulsWon:"foulsSuffered",yellowCards:"yellowCards",secondYellowCards:"secondYellowCards",straightRedCards:"redCards",tackles:"totalTackles",interceptions:"interceptions",clearances:"totalClearance",goalsConceded:"goalsConceded",cleanSheets:"cleanSheet",saves:"saves",penaltiesFaced:"penaltyKicksFaced",penaltiesSaved:"penaltyKicksSaved"};
  const entries=source.entries.map(item=>playerEntry({
    ...Object.fromEntries(Object.entries(fields).map(([field,key])=>[field,typeof item.stats[key]==="number"?item.stats[key]:null])),
    playerId:player.id,providerPlayerId,team:"N/D",competition:item.competition,
    competitionType:item.league.startsWith("uefa.")?"uefa-competition":"domestic-league",
    season:item.seasonLabel||"2025/26",sourceUrl:item.sourceUrl,retrievedAt:item.retrievedAt,
    sourceNote:"Totale stagionale ESPN per competizione; club storico non attribuito automaticamente."
  }));
  const aggregate=totals(entries);
  return {...player,providerPlayerId,previousSeason:{season:entries.every(entry=>entry.season==="2025")?"2025":"2025/26",entries,totals:aggregate,totalsByCompetition:entries},sourceMode:"espn-season-statistics",dataQuality:["appearances","minutes","goals","assists","shots","shotsOnTarget","yellowCards","foulsCommitted","foulsWon"].every(field=>aggregate[field]!==null)?"complete":"partial"};
}

function buildHistorical() {
  const teams = squadTeams();
  const configs = JSON.parse(fs.readFileSync(teamConfigPath, "utf8")).teams;
  const configByName = new Map(configs.map(team => [team.name, team]));
  const espn = collectEspnRows({ season: "2025-26" });
  const rosterIds = currentRosterIds();
  const identity = read("data/sources/champions-player-history-aliases.json");
  const aliases = identity.aliases;
  const seasonalPath="data/sources/champions-player-season-history-2025-26.json";
  const seasonal=fs.existsSync(path.join(root,seasonalPath))?read(seasonalPath):{players:[]};
  const seasonalByPlayer=new Map(seasonal.players.map(player=>[`${player.team}|${player.playerId}`,player]));
  const outputTeams = teams.map(team => {
    const serieATeamId = serieATeams.get(team.team);
    const config = configByName.get(team.team);
    if (!config) throw new Error(`${team.team}: configurazione ESPN mancante`);
    const players = team.players.map(player => {
      if (serieATeamId) {
        const copied = copiedSerieAPlayer(serieATeamId, player);
        if (copied && copied.previousSeason.entries.length) return { ...player, ...copied, dataQuality: "complete" };
      }
      const nameKey = normalize(aliases[`${team.team}|${player.name}`] || player.name);
      const rosterCandidates = [...(rosterIds.get(`${config.espnTeamId}|${nameKey}`) || [])];
      const teamCandidates = [...(espn.athletesByTeamAndName.get(`${config.espnTeamId}|${nameKey}`) || [])];
      const globalCandidates = [...(espn.athletesByNormalizedName.get(nameKey) || [])];
      const verifiedId=identity.providerIds?.[`${team.team}|${player.name}`]?.id;
      const candidates = verifiedId ? [verifiedId] : rosterCandidates.length === 1 ? rosterCandidates : teamCandidates.length === 1 ? teamCandidates : globalCandidates.length === 1 ? globalCandidates : [];
      if (candidates.length !== 1) return { ...player, providerPlayerId: null, previousSeason: null, sourceMode: "espn-match-rosters", dataQuality: "unavailable", unmatchedReason: globalCandidates.length > 1 ? "Nome omonimo non associato automaticamente" : "Nome non trovato nei roster partita importati" };
      const providerPlayerId = candidates[0];
      const entries = aggregateEntries(providerPlayerId, player.position, espn.matchesByAthlete.get(providerPlayerId) || []).map(entry => ({ ...entry, playerId: player.id }));
      if (!entries.length) {
        const recovered=seasonalHistory(player,providerPlayerId,seasonalByPlayer.get(`${team.team}|${player.id}`));
        if(recovered)return recovered;
      }
      if (!entries.length) return { ...player, providerPlayerId, previousSeason: null, sourceMode: "espn-match-rosters", dataQuality: "unavailable", unmatchedReason: "Nessuna presenza 2025/26 nel campione importato" };
      const aggregate = totals(entries);
      return {
        ...player,
        providerPlayerId,
        previousSeason: { season: "2025/26", entries, totals: aggregate, totalsByCompetition: entries },
        sourceMode: "espn-match-rosters",
        dataQuality: entries.some(entry => entry.minutes !== null) ? "complete" : "partial"
      };
    });
    return {
      team: team.team,
      id: team.id,
      sourceMode: serieATeamId ? "copied-serie-a" : "espn-match-rosters",
      players,
      summary: {
        players: players.length,
        complete: players.filter(player => player.dataQuality === "complete").length,
        partial: players.filter(player => player.dataQuality === "partial").length,
        unavailable: players.filter(player => player.dataQuality === "unavailable").length
      }
    };
  });
  const allPlayers = outputTeams.flatMap(team => team.players);
  const output = {
    schemaVersion: 1,
    season: "2025/26",
    scope: "Statistiche storiche dei giocatori registrati alla Champions League 2026/27, con lo stesso schema delle schede Serie A",
    generatedAt: fs.existsSync(historicalOutputPath)
      ? JSON.parse(fs.readFileSync(historicalOutputPath, "utf8")).generatedAt
      : JSON.parse(fs.readFileSync(teamConfigPath, "utf8")).retrievedAt,
    source: {
      provider: "ESPN e dataset Serie A locale",
      note: "Le quattro squadre di Serie A copiano i profili canonici del progetto; i profili mancanti usano i roster partita e le statistiche stagionali ESPN 2025/26. Le associazioni ambigue restano N/D."
    },
    summary: {
      teams: outputTeams.length,
      players: allPlayers.length,
      complete: allPlayers.filter(player => player.dataQuality === "complete").length,
      partial: allPlayers.filter(player => player.dataQuality === "partial").length,
      unavailable: allPlayers.filter(player => player.dataQuality === "unavailable").length,
      sourceMatchesWithRosters: espn.sourceMatches,
      copiedSerieATeams: serieATeams.size
    },
    teams: outputTeams
  };
  fs.writeFileSync(historicalOutputPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Statistiche giocatori Champions: ${output.summary.complete} complete · ${output.summary.partial} parziali · ${output.summary.unavailable} N/D su ${output.summary.players}`);
  return output;
}

function currentAggregate(entries) {
  const aggregate = totals(entries);
  aggregate.redCards = sumNullable(entries.map(entry => entry.redCards));
  return aggregate;
}

function selectCurrentTeams(allTeams, configs, args) {
  const configByName = new Map(configs.map(team => [team.name, team]));
  let selected = args.teamIds.length ? allTeams.filter(team => args.teamIds.includes(team.id)) : allTeams;
  if (args.teamIds.length && selected.length !== new Set(args.teamIds).size) {
    const known = new Set(selected.map(team => team.id));
    throw new Error(`Team non registrato: ${args.teamIds.filter(id => !known.has(id)).join(", ")}`);
  }
  if (args.league) selected = selected.filter(team => configByName.get(team.team)?.league === args.league);
  if (!selected.length) throw new Error("Nessuna squadra selezionata");
  return selected;
}

function buildCurrent(args) {
  const sourceConfig = JSON.parse(fs.readFileSync(teamConfigPath, "utf8"));
  const asOf = args.asOf || sourceConfig.asOf || new Date().toISOString().slice(0, 10);
  const configs = sourceConfig.teams;
  const configByName = new Map(configs.map(team => [team.name, team]));
  // The normalized registration includes the complete UEFA lists, including B.
  // Keep the historical builder's original roster unchanged.
  const registeredTeams = read('data/normalized/champions-registered-squads-2026-27.json').teams.map(team => ({
    team: team.team,
    id: slug(team.team),
    players: team.players.map(player => ({ id: player.id, name: player.name, position: player.position,
      providerIds: player.providerIds, uefaPlayerId: player.uefaPlayerId }))
  }));
  const teams = selectCurrentTeams(registeredTeams, configs, args);
  const selectedTeamIds = new Set(teams.map(team => team.id));
  const previousOutput = fs.existsSync(currentOutputPath) ? JSON.parse(fs.readFileSync(currentOutputPath, "utf8")) : null;
  const preservedTeams = (previousOutput?.teams || []).filter(team => !selectedTeamIds.has(team.id));
  for (const team of preservedTeams) {
    const snapshotAsOf = previousOutput.teamSnapshots?.[team.id]?.asOf || previousOutput.asOf || previousOutput.cutoffDate;
    if (!snapshotAsOf) throw new Error(`${team.id}: as-of dello snapshot preservato mancante`);
    if (snapshotAsOf > asOf) throw new Error(`${team.id}: PRESERVED_TEAM_FUTURE_LEAKAGE ${snapshotAsOf} > ${asOf}`);
  }
  const espn = collectEspnRows({ season: "2026-27", asOf });
  const rosterIds = currentRosterIds();
  const historicalIds = historicalProviderIds();
  const identity = read("data/sources/champions-player-history-aliases.json");
  const aliases = identity.aliases || {};
  const sourceMatches = (sourceConfig.matches || []).filter(match => match.season === "2026-27" && match.date <= asOf);
  const outputTeams = teams.map(team => {
    const config = configByName.get(team.team);
    if (!config) throw new Error(`${team.team}: configurazione ESPN mancante`);
    const players = team.players.map(player => {
      const aliasedName = aliases[`${team.team}|${player.name}`] || player.name;
      const nameKey = normalize(aliasedName);
      const rosterCandidates = [...(rosterIds.get(`${config.espnTeamId}|${nameKey}`) || [])];
      const teamCandidates = [...(espn.athletesByTeamAndName.get(`${config.espnTeamId}|${nameKey}`) || [])];
      const globalCandidates = [...(espn.athletesByNormalizedName.get(nameKey) || [])];
      const verifiedId = player.providerIds?.espn || identity.providerIds?.[`${team.team}|${player.name}`]?.id;
      const historicalId = historicalIds.get(`${normalize(team.team)}|${nameKey}`);
      let candidates = [];
      let identitySource = "unresolved";
      if (verifiedId) [candidates, identitySource] = [[String(verifiedId)], "verified-identity-map"];
      else if (rosterCandidates.length === 1) [candidates, identitySource] = [rosterCandidates, "current-team-roster"];
      else if (teamCandidates.length === 1) [candidates, identitySource] = [teamCandidates, "current-match-team-name"];
      else if (globalCandidates.length === 1) [candidates, identitySource] = [globalCandidates, "current-match-unique-name"];
      else if (historicalId) [candidates, identitySource] = [[historicalId], "historical-dataset-exact-team-name"];
      if (candidates.length !== 1) {
        return {
          ...player,
          providerPlayerId: null,
          identitySource,
          currentSeason: null,
          sourceMode: "espn-match-rosters",
          dataQuality: "unavailable",
          unmatchedReason: globalCandidates.length > 1 ? "Nome omonimo non associato automaticamente" : "Nome non trovato nei roster partita importati"
        };
      }
      const providerPlayerId = candidates[0];
      const entries = aggregateEntries(providerPlayerId, player.position, espn.matchesByAthlete.get(providerPlayerId) || [], { detailed: true })
        .map(entry => ({ ...entry, playerId: player.id, season: "2026/27", asOf }));
      if (!entries.length) {
        return { ...player, providerPlayerId, identitySource, currentSeason: null, sourceMode: "espn-match-rosters", dataQuality: "unavailable", unmatchedReason: "Nessuna presenza 2026/27 nel campione importato" };
      }
      const sameTeamEntries = entries.filter(entry => entry.teamId === config.espnTeamId);
      const domesticEntries = sameTeamEntries.filter(entry => entry.competitionType === "domestic-league");
      const configuredCompetition = competitionLabels[config.league] || config.league;
      const configuredEntries = sameTeamEntries.filter(entry => entry.competition === configuredCompetition);
      const fallbackEntry = [...sameTeamEntries].sort((left, right) => (right.appearances ?? 0) - (left.appearances ?? 0) || left.competition.localeCompare(right.competition, "it"))[0];
      const primaryEntries = config.baselineKind === "domestic"
        ? domesticEntries
        : configuredEntries.length ? configuredEntries : fallbackEntry ? [fallbackEntry] : [];
      const aggregate = currentAggregate(primaryEntries);
      const allEvidenceTotals = entries.length === primaryEntries.length ? null : currentAggregate(entries);
      return {
        ...player,
        providerPlayerId,
        identitySource,
        currentSeason: {
          season: "2026/27",
          asOf,
          entries,
          totals: aggregate,
          totalsScope: {
            teamId: config.espnTeamId,
            competitionType: primaryEntries[0]?.competitionType || (config.baselineKind === "domestic" ? "domestic-league" : "uefa-competition"),
            competition: primaryEntries.length === 1 ? primaryEntries[0].competition : null,
            evidenceMode: config.baselineKind
          },
          allEvidenceTotals,
          totalsByCompetition: entries
        },
        sourceMode: "espn-match-rosters",
        dataQuality: primaryEntries.length ? (primaryEntries.every(entry => entry.dataQuality === "complete") ? "complete" : "partial") : "unavailable",
        otherEvidenceQuality: entries.every(entry => entry.dataQuality === "complete") ? "complete" : "partial"
      };
    }).map(player => ({ ...player, teamId: team.id }));
    const matches = sourceMatches.filter(match => match.home?.providerTeamId === config.espnTeamId || match.away?.providerTeamId === config.espnTeamId);
    const dates = matches.map(match => match.date).filter(Boolean).sort();
    const rosterMatchIds = espn.rosterMatchIdsByTeam.get(config.espnTeamId) || new Set();
    const teamSide = match => match.home?.providerTeamId === config.espnTeamId ? match.home : match.away;
    return {
      team: team.team,
      id: team.id,
      espnTeamId: config.espnTeamId,
      asOf,
      sourceMode: "espn-match-rosters",
      coverage: {
        matches: matches.length,
        from: dates[0] || null,
        to: dates.at(-1) || null,
        lastMatch: matches.sort((left, right) => left.date.localeCompare(right.date)).at(-1) || null,
        completeMatches: matches.filter(match => match.coverage === "complete").length,
        partialMatches: matches.filter(match => match.coverage === "partial").length,
        teamShotsAvailable: matches.filter(match => teamSide(match)?.statistics?.totalShots !== null).length,
        teamShotsOnTargetAvailable: matches.filter(match => teamSide(match)?.statistics?.shotsOnTarget !== null).length,
        matchesWithoutPlayerStats: matches.filter(match => !rosterMatchIds.has(match.eventId)).map(match => ({ eventId: match.eventId, date: match.date }))
      },
      players,
      summary: {
        players: players.length,
        withMinutes: players.filter(player => (player.currentSeason?.totals?.minutes ?? 0) > 0).length,
        complete: players.filter(player => player.dataQuality === "complete").length,
        partial: players.filter(player => player.dataQuality === "partial").length,
        unavailable: players.filter(player => player.dataQuality === "unavailable").length
      }
    };
  });
  const selectedOutputTeams = outputTeams;
  // Matchday observations are a separate archived sample; rebuilding domestic
  // totals must not erase them or relabel them with the current cutoff.
  for (const team of selectedOutputTeams) {
    const previousTeam = previousOutput?.teams.find(item => item.id === team.id);
    if (previousTeam?.championsObservedAsOf) team.championsObservedAsOf = previousTeam.championsObservedAsOf;
    for (const player of team.players) {
      const candidates = (previousTeam?.players || []).filter(item => player.providerPlayerId
        ? String(item.providerPlayerId) === String(player.providerPlayerId) : item.id === player.id);
      if (candidates.length === 1 && candidates[0].championsObserved) player.championsObserved = candidates[0].championsObserved;
    }
  }
  const combinedById = new Map([...preservedTeams, ...selectedOutputTeams].map(team => [team.id, team]));
  const combinedTeams = registeredTeams.map(team => combinedById.get(team.id)).filter(Boolean);
  const allPlayers = combinedTeams.flatMap(team => team.players);
  const retrievedAt = selectedOutputTeams.flatMap(team => team.players)
    .flatMap(player => player.currentSeason?.entries || [])
    .map(entry => entry.lastUpdated).filter(Boolean).sort().at(-1) || sourceConfig.lastImport?.retrievedAt?.slice(0, 10) || null;
  const previousSnapshots = previousOutput?.teamSnapshots || Object.fromEntries((previousOutput?.teams || []).map(team => [team.id, {
    asOf: previousOutput.asOf || previousOutput.cutoffDate,
    retrievedAt: previousOutput.retrievedAt || null,
    status: "preserved"
  }]));
  const teamSnapshots = Object.fromEntries(combinedTeams.map(team => [team.id, selectedTeamIds.has(team.id)
    ? { asOf, retrievedAt: sourceConfig.lastImport?.retrievedAt || sourceConfig.retrievedAt || retrievedAt, status: "updated" }
    : { ...previousSnapshots[team.id], status: "preserved" }
  ]));
  const output = {
    schemaVersion: 1,
    season: "2026/27",
    asOf,
    cutoffDate: asOf,
    dateInterval: { from: "2026-07-01", to: asOf },
    retrievedAt: sourceConfig.lastImport?.retrievedAt || sourceConfig.retrievedAt || null,
    generatedAt: new Date().toISOString(),
    scope: "Statistiche 2026/27 per i giocatori registrati alla Champions League, separate per competizione e limitate all'as-of",
    source: {
      provider: "ESPN",
      rawSeason: "2026-27",
      note: "Solo summary ESPN 2026/27 con data evento non successiva all'as-of; associazioni ambigue o metriche assenti restano N/D/null."
    },
    selection: { teams: selectedOutputTeams.map(team => team.id), league: args.league || null },
    merge: { mode: "preserve-unselected", preservedTeams: preservedTeams.map(team => team.id) },
    teamSnapshots,
    summary: {
      teams: combinedTeams.length,
      players: allPlayers.length,
      withMinutes: allPlayers.filter(player => (player.currentSeason?.totals?.minutes ?? 0) > 0).length,
      complete: allPlayers.filter(player => player.dataQuality === "complete").length,
      partial: allPlayers.filter(player => player.dataQuality === "partial").length,
      unavailable: allPlayers.filter(player => player.dataQuality === "unavailable").length,
      sourceMatchesWithRosters: espn.sourceMatches
    },
    teams: combinedTeams
  };
  require('./champions/season-shooting-overlay.cjs').attachSeasonShooting(output, asOf);
  fs.writeFileSync(currentOutputPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Statistiche giocatori Champions 2026/27 as-of ${asOf}: ${output.summary.withMinutes} con minuti · ${output.summary.unavailable} N/D su ${output.summary.players}`);
  return output;
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  return args.season === "2026-27" ? buildCurrent(args) : buildHistorical();
}

if (require.main === module) main();

module.exports = { slug, normalize, squadTeams, parseArgs, collectEspnRows, aggregateEntries, currentAggregate, seasonalHistory, totals, main };
