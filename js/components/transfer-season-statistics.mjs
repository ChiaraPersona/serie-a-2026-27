// Descriptive samples only. Never used by a forecasting engine.
export function transferSeasonEntry(player) {
  const statistics = player.transferSeasonStatistics;
  if (statistics?.usage !== 'descriptive-only') return null;
  return statistics.entries?.find(entry => entry.id === statistics.primaryEntryId) || null;
}
export function transferSeasonTotals(player) {
  const entry = transferSeasonEntry(player);
  return entry ? { ...entry.totals, sampleLabel: `${entry.team} · ${entry.competition} ${entry.season}`, priorTransferSample: true } : null;
}
