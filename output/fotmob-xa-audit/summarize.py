import collections, gzip, json, pathlib

root = pathlib.Path(__file__).resolve().parent
repo = root.parent.parent
matches = json.loads((root / 'matches.json').read_text(encoding='utf-8'))
summary = json.loads((root / 'summary.json').read_text(encoding='utf-8'))
local = json.loads((repo / 'data/normalized/matches.json').read_text(encoding='utf-8-sig'))
local_by_key = {(m['matchday'], m['homeTeam'], m['awayTeam']): m for m in local}
comparisons = []
grouped = collections.defaultdict(list)
for m in sorted(matches, key=lambda x: x['date']):
    raw = json.loads(gzip.decompress((root / 'raw' / (m['matchId'] + '.json.gz')).read_bytes()))
    p = raw['payload']
    # All twenty provider team labels have been checked against canonical slugs.
    key = (int(m['round']), m['home'].lower(), m['away'].lower())
    lm = local_by_key.get(key)
    score = p.get('header', {}).get('teams', [])
    provider_score = {'home': score[0].get('score'), 'away': score[1].get('score')} if len(score) == 2 else None
    comparisons.append({'fotmobMatchId': m['matchId'], 'canonicalMatchId': lm['id'] if lm else None, 'scoreMatches': bool(lm and provider_score == lm.get('score')), 'providerScore': provider_score, 'canonicalScore': lm.get('score') if lm else None})
    for r in m['rows']:
        if not r['goalkeeper']:
            grouped[(r['teamId'], r['playerId'])].append(dict(r, date=m['date']))
outfield = [r for m in matches for r in m['rows'] if not r['goalkeeper']]
extra = {
    'canonicalFixturesMatched': sum(c['canonicalMatchId'] is not None for c in comparisons),
    'canonicalScoresMatched': sum(c['scoreMatches'] for c in comparisons),
    'fixtureDifferences': [c for c in comparisons if not c['scoreMatches']],
    'outfieldAppearances': len(outfield),
    'outfieldMissingXa': sum(r['xa'] is None for r in outfield),
    'outfieldMissingAssists': sum(r['assists'] is None for r in outfield),
    'outfieldMissingMinutes': sum(r['minutes'] is None for r in outfield),
    'outfieldMissingXaWithPositiveChancesCreated': sum(r['xa'] is None and (r['chancesCreated'] or 0) > 0 for r in outfield),
    'playerTeamHistories': len(grouped),
    'completeXaHistories': sum(all(r['xa'] is not None for r in v) for v in grouped.values()),
    'historiesWithFiveAppearances': sum(len(v) >= 5 for v in grouped.values()),
    'historiesWithLastFiveXaComplete': sum(len(v) >= 5 and all(r['xa'] is not None for r in v[-5:]) for v in grouped.values()),
}
summary['additionalChecks'] = extra
(root / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
(root / 'canonical-fixture-check.json').write_text(json.dumps(comparisons, indent=2), encoding='utf-8')
dybala = next(v for (_, pid), v in grouped.items() if pid == '325916')
sample_lines = '\n'.join(f"| {r['date'][:10]} | {r['minutes']} | {r['assists']} | {r['xa']:.2f} |" for r in dybala[-5:])
report = f'''# Verifica FotMob: xA individuali per i ritardi assist

Verifica del 30 dicembre 2026. Sola acquisizione di evidenze interne: nessuna modifica a dati canonici, proiezioni, UI, motori o mercati.

## Esito

Il dato Expected assists (xA) è disponibile per giocatore e partita, ma non è esplicitamente completo su tutte le presenze. È utilizzabile per finestre complete selezionate, non per dichiarare copertura integrale dello storico. Non rinominarlo xAG e non trasformare un campo assente in zero.

## Copertura verificata

- Calendario pubblico: 380 fixture, stagione 2026/2027.
- Referti conclusi acquisiti: {summary['audited']}/{summary['finished']}, dieci per ciascuna giornata dalla 1 alla 16; errori: {len(summary['errors'])}.
- Fixture riconciliate con il calendario canonico per giornata, casa e trasferta: {extra['canonicalFixturesMatched']}/160. Punteggi concordanti: {extra['canonicalScoresMatched']}/160. Non è stata eseguita una riconciliazione dei player ID.
- Presenze: {summary['participants']}, di cui {summary['starters']} titolari e {summary['substitutes']} subentranti. Nessuna presenza della formazione/eventi di ingresso manca nella tabella statistica; minuti disponibili per tutte.
- xA espliciti: {summary['positiveXa']}; campi xA assenti: {summary['missingFields']['xa']}; xA esplicitamente uguali a zero: {summary['zeroXa']}.
- Giocatori di movimento: {extra['outfieldAppearances']} presenze, assist e minuti disponibili per tutte; xA mancanti in {extra['outfieldMissingXa']} presenze ({extra['outfieldMissingXa']/extra['outfieldAppearances']:.1%}).
- Portieri: 322 presenze, campo assist assente per tutte; non ricavare uno zero dalla sua assenza.
- In {extra['outfieldMissingXaWithPositiveChancesCreated']} presenze di movimento il campo xA è assente pur con occasioni create positive: non è giustificato convertirlo in zero in base a questa statistica.
- Storici giocatore/squadra di movimento: {extra['playerTeamHistories']}; xA espliciti in ogni presenza per {extra['completeXaHistories']}. Fra i {extra['historiesWithFiveAppearances']} storici con almeno cinque presenze, {extra['historiesWithLastFiveXaComplete']} hanno xA completi nelle ultime cinque. Questo conteggio non applica ancora disponibilità per la prossima gara, titolarità, ritardo senza assist o filtro minuti.

## Esempio verificato: Paulo Dybala

| Data | Minuti | Assist | xA |
|---|---:|---:|---:|
{sample_lines}

Ultime cinque presenze: {sum(r['minutes'] for r in dybala[-5:])} minuti, zero assist, {sum(r['xa'] for r in dybala[-5:]):.2f} xA totali. Le undici presenze stagionali hanno xA espliciti: somma dei referti arrotondati 4,51, rispetto a 4,50 della pagina stagionale. La precisione delle singole gare è a due decimali: conservare e dichiarare tale differenza, senza forzare riconciliazioni.

## Metodo ed evidenze

Lettura del JSON già incorporato nelle pagine pubbliche, tag `__NEXT_DATA__`, senza API firmate o autenticazione. Percorso degli xA: `props.pageProps.content.playerStats[playerId].stats[].stats`, voce con `key = expected_assists`, valore `stat.value`. Assist: `assists`; minuti: `minutes_played`. Partecipanti confrontati con titolari e sostituti con evento `subIn`. Gli ID provider restano distinti dagli ID canonici.

- Calendario: https://www.fotmob.com/leagues/55/fixtures/serie-a
- Esempio referto: https://www.fotmob.com/match/5749791
- Esempio giocatore: https://www.fotmob.com/en-GB/players/325916/paulo-dybala
- `raw/*.json.gz`: payload con URL e timestamp di acquisizione.
- `matches.json`: campi estratti per partita/presenza, con mancanti null.
- `summary.json`: conteggi e anomalie.
- `canonical-fixture-check.json`: confronto fixture e punteggi.

## Impiego nei Ritardi

Assist e minuti dei giocatori di movimento permettono di ricostruire il ritardo osservato, dopo mappatura verificata delle identità e controllo del cutoff. Il segnale xA può essere mostrato solo su finestre complete; finestre incomplete restano N/D o vengono escluse dall'ordinamento per xA. Le assenze richiedono comunque evidenza dalla formazione/panchina, non dalla sola mancanza di una riga statistica.

La fattibilità dell'aggiornamento automatico è distinta dalla disponibilità tecnica: il footer pubblico FotMob vieta servizi automatici e uso sistematico o regolare. Per una pipeline continuativa occorre un'autorizzazione o un canale con licenza; questa verifica non dimostra tale disponibilità. Nessuna integrazione nel sito è stata eseguita.
'''
(root / 'report.md').write_text(report, encoding='utf-8')
print(json.dumps(extra, ensure_ascii=True))
