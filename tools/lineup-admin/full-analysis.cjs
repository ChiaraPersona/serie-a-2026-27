'use strict';
const finite = n => Number.isFinite(n) ? n : null;
// Presentation projection only: all rates/probabilities are existing engine outputs.
function fullAnalysis({prediction, draft, current, individualPlayers = [], legs = []}) {
  const shooters = prediction.shooters?.allPlayers || individualPlayers;
  const cards = prediction.likelyBooked || [];
  const teams = draft.teams.map(t => {
    const roster = current.teams.find(r => r.id === t.teamId);
    const projection = prediction.teamProjections?.find(p => p.teamId === t.teamId) || {};
    const players = (ids, bench) => ids.map(id => {
      const original = roster.players.find(p => p.id === id), p = shooters.find(p => p.playerId === id && p.teamId === t.teamId);
      const card = cards.find(p => p.playerId === id && p.teamId === t.teamId);
      return {id, name: original.name, role: ({goalkeeper:'Portiere',defender:'Difensore',midfielder:'Centrocampista',forward:'Attaccante'})[original.role] || original.role, bench, expectedMinutes: finite(p?.expectedMinutes),
        shots: finite(p?.projectedShots), sot: finite(p?.projectedShotsOnTarget ?? p?.projectedSOT),
        shotProbabilities: p?.shotProbabilities || null, sotProbabilities: p?.shotOnTargetProbabilities || null,
        substitutionRisk: p?.substitutionRisk || null, replacement: p?.likelyReplacement || null,
        cardRisk: finite(card?.riskScore), cardProbability: finite(card?.calibratedProbability),
        evidence: [...(p?.matchupEvidence || []), ...(p?.signalEvidence || [])], blockers: p?.blockers || []};
    });
    return {id: t.teamId, name: t.team, formation: t.formation, projection,
      starters: players(t.starters, false), bench: t.benchConfirmed ? players(t.bench, true) : [], benchConfirmed: t.benchConfirmed};
  });
  const allowed = new Set(draft.teams.flatMap(t => t.starters));
  const markets = [];
  for (const leg of legs) {
    const c = leg.betSelection || {}, subject = c.market?.subject;
    const playerSubject = ['named-player','named-player-with-substitute','player','player-plus-substitute','duo','player-duo'].includes(subject?.type);
    const playerId = leg.playerId || (playerSubject ? subject?.id : null);
    const ids = c.identity?.canonicalPlayerIds || (playerId ? [playerId] : []);
    const isPlayer = ids.length > 0 || !!playerId || leg.marketScope === 'player' || ['named-player','player','player-plus-substitute','duo','player-duo'].includes(subject?.type);
    if (isPlayer && (!ids.length || ids.some(id => !allowed.has(id)))) continue;
    if (!isPlayer && leg.suggestionAnalysis?.suggested !== true) continue;
    markets.push({origin:'schedina', scope: isPlayer?'player':leg.marketScope==='team'||subject?.type==='team'?'team':'match', selectionId:leg.selectionId, family:leg.suggestionAnalysis?.familyLabel || leg.marketFamily || null, preferred: leg.suggestionAnalysis?.suggested === true, label: leg.label || leg.variant || [leg.market,leg.selection].filter(Boolean).join(' · '),
      probability: finite(c.evaluation?.modelProbabilityPct), odds: c.quote?.availability === 'AVAILABLE_AT_SNAPSHOT' ? finite(c.quote.decimal) : null,
      ev: finite(c.evaluation?.expectedValuePct), status: leg.suggestionAnalysis?.suggested === true ? 'Suggerito dal modello' : 'Non suggerito', playerIds: ids,
      modifiers: c.market?.modifiers || null});
  }
  return {teams, scenarios: prediction.scenarios || [], scoreForecast: prediction.scoreForecast || null,
    verdict: prediction.verdict || null, matchProjection: prediction.matchProjection || null,
    xgotForecast: prediction.xgotForecast || null, markets,
    bookings: cards.filter(p => allowed.has(p.playerId)).map(p => ({id:p.playerId,name:p.name||p.playerName,teamId:p.teamId,
      risk: finite(p.riskScore),probability:finite(p.calibratedProbability),evidence:p.evidence||[]}))};
}
module.exports = {fullAnalysis};
