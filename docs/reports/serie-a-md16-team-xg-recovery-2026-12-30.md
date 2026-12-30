# Recupero xG di squadra MD16 per le card Ritardi

Verifica e aggiornamento locale del 30 dicembre 2026.

Il campione 15/16 non era un limite impostato nel renderer: mancavano gli xG di squadra dei referti MD16 importati da ESPN. Osservati i valori nella sezione pubblica Team Stats / xG di cinque referti StatMuse. Evidenze, URL, identità, date, punteggi e tiri: `data/sources/serie-a-md16-team-xg-2026-12-30.json`.

| Fixture | xG casa | xG trasferta |
|---|---:|---:|
| Venezia–Monza | 0.98 | 1.56 |
| Genoa–Udinese | 0.21 | 1.67 |
| Frosinone–Lazio | 2.69 | 2.86 |
| Sassuolo–Parma | 3.30 | 0.94 |
| Lecce–Inter | 1.71 | 1.77 |

Integrati soltanto `teamStats.home.expectedGoals` e `teamStats.away.expectedGoals` nelle cinque gare della fonte canonica risultati e di `matches.json`, con supplemento interno e nota di copertura aggiornata. Non importati xG individuali, valutazioni o altre statistiche. Le altre fixture, i pronostici, le quote e le formazioni rimangono invariati.

Il referto supplementare di Frosinone–Lazio espone 9 SOT per la Lazio contro i 10 esistenti: differenza conservata esplicitamente come irrisolta nell'evidenza. I SOT canonici restano 10. Data, squadre, risultato e tiri totali della fixture sono riconciliati; sono importati solo i due xG di squadra direttamente osservati.

Rigenerata la proiezione Ritardi: tutte le sei avversarie dei profili Gol hanno 16/16 gare con xG disponibile. Totali xG subiti: Monza 23.98, Udinese 29.52, Lazio 22.27, Parma 33.49, Inter 19.48, Lecce 29.10. La media usa ora 16 gare per ciascuna squadra. L'aggregatore mantiene la gestione generale dei campioni incompleti: non sono stati imputati zeri o cambiati i denominatori senza dati.

Controlli: `test-md16-team-xg-recovery.cjs`, `test-schedina-delays.mjs`, verifica browser `check-schedina-delays.cjs` a 1440/390 px. Baseline di preservazione e screenshot solo in `output/`. Nessun commit, push o deploy.
