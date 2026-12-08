# Champions MD6: statistiche giocatori e ricostruzione dei pronostici

## Richiesta e perimetro

Integrate le statistiche disponibili di tutti i 1.290 giocatori delle 36 squadre nelle 18 Letture MD6, inclusi portieri e giovani. Conservati campioni per competizione, stagione precedente quando disponibile, ultime presenze osservate, zero e N/D distinti. La proiezione leggera deriva dai file canonici, conservati integralmente, e non modifica statistiche o formule.

Su richiesta esplicita, ricostruita anche la Schedina per le gare già iniziate senza consultare risultati, statistiche live o nuovi servizi esterni. Cutoff congelato alle **00:00 UTC dell'8 dicembre 2026**, prima di tutte le fixture MD6. Le statistiche canoniche sono aggiornate al 7 dicembre e le quote provengono dallo snapshot del 7 dicembre alle 21:54 UTC.

I 36 undici sono assunzioni esplicite ricavate dagli ultimi undici canonici precedenti alla MD6, con fixture e data di riferimento. Non sono formazioni ufficiali né probabili confermate della giornata. Le disponibilità delle gare precedenti non sono trasferite. Ricostruzione e selezioni recano un avviso pubblico distinto dalle previsioni pubblicate prima dell'incontro. Nessuna cattura prospettica del builder retrospettivo.

## Catena e risultati

- `build-champions-player-statistics.cjs` genera `data/generated/champions-player-statistics.json`, circa 1,39 MB, evitando il caricamento browser dell'originale da 24 MB.
- `build-champions-md06-reference-input.cjs` costruisce gli input datati con identità canoniche e quote preesistenti.
- `build-champions-md04.cjs --matchday 6 --as-of 2026-12-08T00:00:00.000Z --retrospective-prematch` riusa integrazione, stimatori, minutaggi, budget di squadra, matchup, riconciliazione e criteri già presenti. L'eccezione è limitata a MD6 con cutoff esplicito; le normali esecuzioni continuano a rifiutare gare iniziate.
- 283 selezioni preliminari: 175 di squadra/partita e 108 individuali con quota provider verificata. Nessuna nuova approvazione statistica. 312 giocatori negli undici di riferimento con proiezione operativa; 84 bloccati per i criteri esistenti, compresi i portieri nelle metriche di tiro.
- Probabilità, quota equa ed EV dei contratti DUO rimangono N/D; nessun trasferimento della probabilità individuale al contratto con sostituto. Le esclusioni restano nell'archivio tecnico.
- Il catalogo collettivo originario resta in `data/technical-archive/champions-md06/original-collective-catalog-2026-12-08.json`. La ricostruzione non sostituisce una certificazione del rendimento originario.

## Verifiche

- `test-champions-player-statistics.mjs`: 36 squadre, 1.290 giocatori; 9.009 zeri e 5.831 valori mancanti preservati; dati successivi al cutoff esclusi dalla presentazione.
- `test-champions-md04.cjs --matchday 6`: 18 fixture, 283 selezioni pubblicate, 111 contratti DUO verificati nel catalogo; minuti, riconciliazione, ID, quote, soglie, modificatori e probabilità N/D coerenti.
- `test-champions-md06-schedina.cjs`: quote e contratti esatti, 72 scenari estranei identici al commit precedente, esplicita distinzione della ricostruzione, nessun dato live utilizzato.
- `check-champions-player-statistics-browser.cjs`: tutte le 18 Letture a 1440/390 px, rose complete, valori delle proiezioni, statistiche espandibili, storici disponibili, sincronizzazione selezioni individuali salvate, Schedina e card archivio MD6, assenza di errori JavaScript e overflow. Evidenze in `output/champions-md06-player-statistics/`.

Nessuna verifica statistica costituisce liquidazione certificata del bookmaker. Build di presentazione eseguito con `MODEL_PROSPECTIVE_DISABLED=1` e `--retrospective-prematch` per non alterare il registro delle previsioni originali.
