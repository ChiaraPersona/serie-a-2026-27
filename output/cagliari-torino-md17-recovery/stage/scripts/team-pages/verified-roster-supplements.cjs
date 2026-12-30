'use strict';

// League/club-verified youth profiles supplement the fantasy roster. They do
// not create appearances, statistical baselines, or tactical compatibility.
function mergeVerifiedRoster(teamId, players, supplements) {
  const supplement = supplements?.teams?.[teamId];
  if (!supplement) return players;
  const result = [...players], ids = new Set(players.map(p => p.id));
  for (const player of supplement.players || []) {
    if (!player?.id || !player.sources?.length || player.dataQuality?.uncertainAssociation !== false) {
      throw new Error(`Supplemento rosa non verificato: ${teamId}:${player?.id}`);
    }
    if (!ids.has(player.id)) { result.push(player); ids.add(player.id); }
    else {
      const index = result.findIndex(item => item.id === player.id);
      result[index] = { ...result[index], ...player };
    }
  }
  return result.map(player => supplement.roleClassifications?.[player.id]
    ? { ...player, roleClassifications: supplement.roleClassifications[player.id] }
    : player);
}

module.exports = { mergeVerifiedRoster };
