# Verifica FotMob: xA individuali per i ritardi assist

Verifica del 30 dicembre 2026. Sola acquisizione di evidenze interne: nessuna modifica a dati canonici, proiezioni, UI, motori o mercati.

## Esito

Il dato Expected assists (xA) è disponibile per giocatore e partita, ma non è esplicitamente completo su tutte le presenze. È utilizzabile per finestre complete selezionate, non per dichiarare copertura integrale dello storico. Non rinominarlo xAG e non trasformare un campo assente in zero.

## Copertura verificata

- Calendario pubblico: 380 fixture, stagione 2026/2027.
- Referti conclusi acquisiti: 160/160, dieci per ciascuna giornata dalla 1 alla 16; errori: 0.
- Fixture riconciliate con il calendario canonico per giornata, casa e trasferta: 160/160. Punteggi concordanti: 160/160. Non è stata eseguita una riconciliazione dei player ID.
- Presenze: 5072, di cui 3520 titolari e 1552 subentranti. Nessuna presenza della formazione/eventi di ingresso manca nella tabella statistica; minuti disponibili per tutte.
- xA espliciti: 3479; campi xA assenti: 1593; xA esplicitamente uguali a zero: 0.
- Giocatori di movimento: 4750 presenze, assist e minuti disponibili per tutte; xA mancanti in 1309 presenze (27.6%).
- Portieri: 322 presenze, campo assist assente per tutte; non ricavare uno zero dalla sua assenza.
- In 113 presenze di movimento il campo xA è assente pur con occasioni create positive: non è giustificato convertirlo in zero in base a questa statistica.
- Storici giocatore/squadra di movimento: 486; xA espliciti in ogni presenza per 85. Fra i 401 storici con almeno cinque presenze, 124 hanno xA completi nelle ultime cinque. Questo conteggio non applica ancora disponibilità per la prossima gara, titolarità, ritardo senza assist o filtro minuti.

## Esempio verificato: Paulo Dybala

| Data | Minuti | Assist | xA |
|---|---:|---:|---:|
| 2026-11-21 | 62 | 0 | 0.21 |
| 2026-11-29 | 32 | 0 | 0.06 |
| 2026-12-04 | 90 | 0 | 0.43 |
| 2026-12-13 | 86 | 0 | 0.30 |
| 2026-12-19 | 76 | 0 | 0.08 |

Ultime cinque presenze: 346 minuti, zero assist, 1.08 xA totali. Le undici presenze stagionali hanno xA espliciti: somma dei referti arrotondati 4,51, rispetto a 4,50 della pagina stagionale. La precisione delle singole gare è a due decimali: conservare e dichiarare tale differenza, senza forzare riconciliazioni.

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
