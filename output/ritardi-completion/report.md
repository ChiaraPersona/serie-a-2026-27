# Bayo e campioni xG completi

Aggiornamento locale, senza commit/push/deploy.

Bayo Youssouf (Vakoun Issouf Bayo), ID canonico bayo-youssouf, FotMob 644738: **10 presenze di Serie A 2026/27 senza gol**, sei assenze documentate, nessun gol stagionale. Il ritardo non include Coppa Italia o la stagione precedente e non conta le assenze come presenze.

| Giornata | Data | Esito |
|---|---|---|
| 1 | 2026-08-22 | Presenza, 0 gol |
| 2 | 2026-08-29 | Assenza documentata |
| 3 | 2026-09-07 | Presenza, 0 gol |
| 4 | 2026-09-14 | Presenza, 0 gol |
| 5 | 2026-09-19 | Presenza, 0 gol |
| 6 | 2026-10-12 | Assenza documentata |
| 7 | 2026-10-18 | Assenza documentata |
| 8 | 2026-10-25 | Assenza documentata |
| 9 | 2026-10-28 | Assenza documentata |
| 10 | 2026-10-31 | Assenza documentata |
| 11 | 2026-11-06 | Presenza, 0 gol |
| 12 | 2026-11-22 | Presenza, 0 gol |
| 13 | 2026-11-29 | Presenza, 0 gol |
| 14 | 2026-12-06 | Presenza, 0 gol |
| 15 | 2026-12-11 | Presenza, 0 gol |
| 16 | 2026-12-20 | Presenza, 0 gol |

Le fonti per le assenze e i raw dei referti sono conservati in data/sources/serie-a-ritardi-completion-2026-12-30.json. La biografia aggregata Opta riporta un conteggio non allineato al riquadro stagionale: il conteggio qui adottato e ricostruito dalle sedici fixture, non dalla biografia.

## Campione squadra

Recuperati i valori xG di squadra osservati nei referti FotMob archiviati, senza ricavare valori da gol o xG individuali.

| Partita | xG casa | xG ospiti |
|---|---:|---:|
| atalanta-napoli-2026-27-md-16 | 1.64 | 1.55 |
| fiorentina-bologna-2026-27-md-16 | 0.97 | 1.84 |
| milan-como-2026-27-md-16 | 1.62 | 1.83 |
| roma-juventus-2026-27-md-16 | 0.91 | 2.5 |
| torino-cagliari-2026-27-md-16 | 1.34 | 1 |

Tutte le 20 squadre hanno ora 16 gare con xG subito noto su 16 disputate. Tutte le sei card Gol correnti mostrano 16/16. Statistiche individuali, risultati, quote, previsioni, soglie e formazioni preservati.

Verifiche: test-ritardi-completion.cjs, test-schedina-delays.mjs, test-reading-production.mjs, test-schedina-loading.mjs; check-ritardi-completion.cjs a 1440 e 390 px con screenshot, nessun overflow o errore JavaScript.
