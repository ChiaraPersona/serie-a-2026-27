# Esperimento punti deboli e matchup tattici

Eseguito 2027-01-02T10:31:12.340Z. Ricerca locale isolata; nessun cambiamento al motore operativo, alle soglie, alle quote o alle selezioni.

## Esito

Evidenza insufficiente per integrare i correttivi. Il campione rigoroso con evidenze già acquisite e classificate prima delle gare non contiene ancora partite con un segnale applicabile. Il confronto storico basato sulle date di pubblicazione è esplorativo: la classificazione dei meccanismi è successiva ai risultati e coinvolge poche squadre/articoli. Nessuna variante viene promossa o scelta in base alla metrica migliore.

## Disegno

Confronto abbinato sugli stessi esiti: baseline invariata, problemi documentati, solo matchup confermati. Correttivo fisso del 5%, senza fit o ottimizzazione. Una difficoltà di attacco contro blocco compatto riduce i gol attesi della squadra; esposizione alle ripartenze o sulla destra aumenta quelli avversari. Segnali multipli non si sommano oltre il 5%; meccanismi sconosciuti non producono correzioni. La variante matchup richiede il medesimo meccanismo verificato nell’avversaria. Le eventuali capacità offensive osservate in una sola gara conservano tale etichetta: non diventano tendenze consolidate.

Riutilizzata la selezione della Lettura in js/pages/reading-detail/tactical-matchups.mjs: debolezze ricorrenti su almeno due fixture, stagione/competizione, finestra 60 giorni e ciclo tecnico. Si applica anche un cutoff conservativo precedente al giorno locale della previsione: date di pubblicazione senza orario diventano utilizzabili dal giorno successivo. Nessuna gara bersaglio o della stessa giornata nel supporto.

Quattro criticità ricorrenti Serie A, relative a tre squadre; nessuna in Champions. Non si aggiungono episodi isolati per ampliare il campione. Champions, individuali tiri/SOT, cartellini, DUO e rendimento economico restano non valutabili da questo test.

## Baseline e cronologia

Il codice delle nove dipendenze del protocollo prospettico coincide con gli hash correnti (normalizzazione LF): true. La prima cohort usa solo first.json sigillati, hash della previsione, identità canoniche e cattura anteriore al kickoff verificati. Non si ricostruiscono input mancanti né si rigenerano gare concluse. La seconda cohort usa gli ultimi archivi prepartita della versione 4.16.0, senza attribuirle attestazione del codice o immutabilità.

Due letture temporali: publication-retrospective usa la pubblicazione originaria; internal-availability usa anche verifica degli archivi e revisione meccanismi del 31 dicembre. La seconda è necessaria per una prova realistica del sistema oggi disponibile. I risultati storici non sono una validazione prospettica del nuovo segnale. La fonte dei gol è il referto canonico esistente, non una liquidazione bookmaker certificata.

## Baseline attestata corrente — pubblicazione storica

20 gare; giornate 14, 15. Le gare senza segnale restano identiche alla baseline.

| Modello | Log loss gol | Log loss 1X2 | Brier 1X2 | MAE gol |
|---|---:|---:|---:|---:|
| baseline | 2.974978 | 1.232614 | 0.754462 | 0.950000 |
| weakness | 2.973993 | 1.231664 | 0.753795 | 0.948225 |
| matchup | 2.974978 | 1.232614 | 0.754462 | 0.950000 |

- weakness: 1 gare cambiate; delta log loss gol -0.000985. Sulle sole gare cambiate: 2.092329 → 2.072622, delta -0.019707. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":1,"unit":"MATCHDAY","interval":null}.
- matchup: 0 gare cambiate; delta log loss gol 0.000000. Sulle sole gare cambiate: N/D → N/D, delta N/D. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}.

## Baseline archiviate correnti — pubblicazione storica (secondario)

59 gare; giornate 11, 12, 13, 14, 15, 16. Le gare senza segnale restano identiche alla baseline.

| Modello | Log loss gol | Log loss 1X2 | Brier 1X2 | MAE gol |
|---|---:|---:|---:|---:|
| baseline | 3.010617 | 1.005574 | 0.598451 | 0.967119 |
| weakness | 3.008058 | 1.005389 | 0.598486 | 0.963979 |
| matchup | 3.010617 | 1.005574 | 0.598451 | 0.967119 |

- weakness: 6 gare cambiate; delta log loss gol -0.002558. Sulle sole gare cambiate: 3.240374 → 3.215218, delta -0.025157. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":3,"unit":"MATCHDAY","interval":null}.
- matchup: 0 gare cambiate; delta log loss gol 0.000000. Sulle sole gare cambiate: N/D → N/D, delta N/D. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}.

## Disponibilità interna e baseline attestata — controllo rigoroso

20 gare; giornate 14, 15. Le gare senza segnale restano identiche alla baseline.

| Modello | Log loss gol | Log loss 1X2 | Brier 1X2 | MAE gol |
|---|---:|---:|---:|---:|
| baseline | 2.974978 | 1.232614 | 0.754462 | 0.950000 |
| weakness | 2.974978 | 1.232614 | 0.754462 | 0.950000 |
| matchup | 2.974978 | 1.232614 | 0.754462 | 0.950000 |

- weakness: 0 gare cambiate; delta log loss gol 0.000000. Sulle sole gare cambiate: N/D → N/D, delta N/D. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}.
- matchup: 0 gare cambiate; delta log loss gol 0.000000. Sulle sole gare cambiate: N/D → N/D, delta N/D. Incertezza per giornata: {"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}.

## Gare modificate nel confronto secondario

| Fixture | Esito | Gol attesi base | Problemi | Matchup |
|---|---|---|---|---|
| milan-parma-2026-27-md-14 | 1–0 | 2.14/0.83 | 2.033/0.83 | 2.14/0.83 |
| lazio-roma-2026-27-md-15 | 2–1 | 1.36/2.12 | 1.4280000000000002/2.2260000000000004 | 1.36/2.12 |
| napoli-milan-2026-27-md-15 | 1–1 | 1.21/1.4 | 1.21/1.3299999999999998 | 1.21/1.4 |
| frosinone-lazio-2026-27-md-16 | 2–6 | 1.88/1.82 | 1.974/1.82 | 1.88/1.82 |
| milan-como-2026-27-md-16 | 1–1 | 1.43/1.29 | 1.3584999999999998/1.29 | 1.43/1.29 |
| roma-juventus-2026-27-md-16 | 0–3 | 1.84/1.32 | 1.84/1.3860000000000001 | 1.84/1.32 |

## Confronti futuri congelati

0 nuove coppie congelate prima del kickoff; 10 già presenti. L’esito è ancora N/D per 10 gare. Si conserva la previsione operativa originale con la sua data (non si presenta come nuova), le varianti, evidenze, hash e ora reale. I first non vengono sovrascritti. Nessun aggiornamento automatico e nessun impatto sul sito.

Per rivalutare i soli congelamenti quando i risultati canonici saranno aggiornati: node scripts/research/tactical-incremental-experiment.cjs --evaluate-only. Non acquisisce risultati esterni e non congela nuove partite. Il run senza flag confronta anche le cohort storiche e congela, se ammissibili, le prossime gare entro sette giorni.

## Limiti, controlli ed evidenze

- Retrospective publication-date analysis uses classification reviewed after the outcomes.
- No independent preregistration. A fixed effect is a hypothesis, not an estimated or validated coefficient.
- Existing engine already contains matchup information; this tests only the incremental fixed overlay.
- Few repeated teams and articles; fixtures/players are not independent sources of tactical information.
- Archived rounded goal means reconstructed with the same scoreMatrix; rounding can differ from displayed percentages.
- No numerical mapping from these qualitative mechanisms to individual player volumes is assumed.

Valori di errore inferiori sono migliori; delta negativo indica miglioramento. Log loss gol primaria, altre metriche secondarie, senza scegliere a posteriori il mercato. Bootstrap per giornata disponibile solo da sei giornate con effetto; la ripetizione delle medesime squadre/articoli limita comunque l’indipendenza.

Controlli automatici: target score/statistics invariance; future evidence invariance; sealed snapshot/method hashes; paired finite metrics; unknown outcomes excluded. Integrità archivi operativi: true, 3249 file controllati.

Riproduzione: node --test scripts/research/test-tactical-incremental-experiment.cjs; node scripts/research/tactical-incremental-experiment.cjs. Output completi, esclusioni, metriche per fixture e input hash in data/analysis/tactical-incremental-experiment-2027-01-02/results.json; protocollo in protocol.json; integrità in production-integrity.json. Audit del metodo in docs/reports/tactical-experiment-method-audit-2027-01-02.md.

## Stato della verifica futura e blocco del metodo

10 confronti congelati in totale, 0 esiti valutati, 10 in attesa, 0 esclusi o in quarantena. Le coppie esistenti sono preservate anche nelle riesecuzioni.

La ricevuta separata evaluation-method.json, sigillata prima dei kickoff, conserva gli hash dello scoring e del codice di ricerca. Se cambiano engine.js o il modulo che calcola le metriche, la rivalutazione dei congelamenti si blocca: non vengono reinterpretati con un metodo diverso. La ricevuta del metodo è stata aggiunta dopo la prima cattura delle varianti, sempre prima di tutte le partite; verificata l'identità di tutti i correttivi già congelati. I primi file non sono stati sovrascritti.

Esiti futuri: {"fixtures":0,"matchdays":[],"metrics":{"baseline":{"goalLogLoss":null,"goalMAE":null,"outcomeLogLoss":null,"outcomeBrier":null,"over25LogLoss":null,"bttsLogLoss":null,"outcomeHit":null},"weakness":{"goalLogLoss":null,"goalMAE":null,"outcomeLogLoss":null,"outcomeBrier":null,"over25LogLoss":null,"bttsLogLoss":null,"outcomeHit":null},"matchup":{"goalLogLoss":null,"goalMAE":null,"outcomeLogLoss":null,"outcomeBrier":null,"over25LogLoss":null,"bttsLogLoss":null,"outcomeHit":null}},"comparisons":{"weakness":{"changedFixtures":0,"delta":{"goalLogLoss":null,"goalMAE":null,"outcomeLogLoss":null,"outcomeBrier":null,"over25LogLoss":null,"bttsLogLoss":null,"outcomeHit":null},"changedOnly":{"fixtures":0,"baseline":null,"variant":null,"delta":null},"uncertainty":{"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}},"matchup":{"changedFixtures":0,"delta":{"goalLogLoss":null,"goalMAE":null,"outcomeLogLoss":null,"outcomeBrier":null,"over25LogLoss":null,"bttsLogLoss":null,"outcomeHit":null},"changedOnly":{"fixtures":0,"baseline":null,"variant":null,"delta":null},"uncertainty":{"status":"INSUFFICIENT","clusters":0,"unit":"MATCHDAY","interval":null}}}}.
