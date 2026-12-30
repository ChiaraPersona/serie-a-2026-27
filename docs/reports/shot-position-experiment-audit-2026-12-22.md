# Audit esperimento coordinate — 22 dicembre 2026

Verifica statica dei moduli esistenti; nessun runner eseguito.

- La selezione baseline richiede timestamp anteriore al kickoff e contratto temporale coerente. Gli snapshot immutabili hanno controllo hash e precedenza sugli archivi; gli archivi con timestamp non diventano per questo immutabili (`scripts/research/spatial-backtest/run.cjs:18-38`). La selezione richiede anche xG di squadra positivi: tale requisito può escludere baseline individuali altrimenti valide.
- Il vettore v2 esclude giornata bersaglio, gare successive al cutoff e fixture bersaglio; usa osservazioni tecniche precedenti (`scripts/research/player-spatial-v2/model.cjs:21-32`). I raw storici sono quelli correnti: il taglio cronologico non dimostra che coordinate e revisioni fossero disponibili allora.
- Il walk-forward stima i parametri soltanto su giornate precedenti; occorrono cinque gare e due giornate di sviluppo (`scripts/research/player-spatial-v2/run.cjs:31-48`). Il campione storico già esplorato resta esplorativo.
- La baseline viene estratta da shooters.allPlayers o dai soli expectedStarter. L'adattatore non controlla il modello joint budget e non conserva esplicitamente le distribuzioni condizionate titolare/subentrante (`scripts/research/player-spatial/model.cjs:11-16`; `scripts/research/player-spatial-v2/model.cjs:13`). Un risultato complessivo non dimostra miglioramento del nuovo modello attuale.
- La riallocazione conserva tiri e SOT del gruppo disponibile con limiti del 10%; il ramo volume è alternativo e cambia il volume del solo gruppo supportato, non quello della squadra completa (`scripts/research/player-spatial-v2/model.cjs:73-87`). Non sommare i rami. I SOT non apprendono precisione per zona.

## Esperimento consigliato

Separare cohort storica e cohort del modello starter-substitute-joint-budget-v1 verificato sul payload, con gate SOT distinto per budget SOT. Riutilizzare cutoff e coefficienti dichiarati senza scegliere il vincitore sul test. Confrontare baseline e riallocazione sullo stesso insieme di giocatori, preservare N/D e budget completi inclusi subentranti. Riportare numero gare/giornate, copertura, astensioni, metriche aggregate e per fixture, distinguendo titolari e subentranti. Se la cohort attuale è piccola, dichiarare insufficienza invece di estendere la conclusione dalla vecchia baseline. Per conferma indipendente congelare prima dei kickoff baseline, feature e variante, senza retrodatazione o modifica dei pronostici pubblicati.
