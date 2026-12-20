# Risultato live nelle Letture

Integrazione locale del widget ufficiale Sofascore, 20 dicembre 2026.

- Fonte interna: `data/sources/sofascore-widget-fixtures-2026-27.json`, ricavata dai link visibili nei calendari ufficiali delle due competizioni. 380 gare Serie A e 144 Champions, senza ID duplicati. Nessun accesso alle API dei risultati.
- Builder: `scripts/build-sofascore-widgets.cjs`. Verifica esattamente competizione, giornata e squadre tramite alias espliciti, senza corrispondenze approssimative. Produce `data/generated/sofascore-widget-fixtures.json`; e incluso nel build sito e nel refresh degli asset.
- Regola: disattivare il widget solo quando tutte le gare della giornata hanno stato canonico `finished`. Una gara conclusa in una giornata ancora aperta mantiene il widget. Stato iniziale: 230 Serie A e 36 Champions abilitate; 258 gare di giornate complete escluse. Sei gare concluse MD16 mantengono il widget.
- Renderer comune: `js/pages/reading-detail/live-result.mjs`, montato da `shell.mjs`. Sostituisce la testata solo con un abbinamento valido; le altre competizioni e i casi senza abbinamento conservano la testata. Iframe fluido largo quanto la Lettura, altezza nativa 460 px; tema chiaro Serie A, scuro Champions; fusione esterna dello sfondo e CTA compatta. Marchio interno e link ufficiale conservati, attribuzione protetta dalla policy pubblica.
- I risultati rimangono nel widget esterno: nessuna scrittura a statistiche, previsioni, quote, selezioni o liquidazioni. Documentazione di acquisizione e prototipi esclusi dal pacchetto pubblico.

## Verifiche

- `node scripts/test-sofascore-widgets.mjs`: 524 abbinamenti, 266 abilitati, regola sulle giornate, identita delle squadre, esclusione delle altre competizioni, URL e ID non validi, ricostruzione esatta della proiezione.
- `node scripts/test-reading-shared-data.mjs`: PASS 224 ricostruzioni esatte e 26 blocchi, isolamento delle mutazioni, rifiuto dati mancanti/corrotti, policy e freshness.
- Controlli sintattici e `git diff --check`: riusciti.
- Piano del pacchetto: componente e proiezione inclusi; evidenza interna esclusa. Test generale pacchetto bloccato da `js/sportbusy-calendar-prototype.js`, riferimento della Home aggiunto contemporaneamente fuori da questa integrazione e non incluso tra i file tracciati. Non modificato quel prototipo.
- Browser: Genoa-Udinese prepartita e Galatasaray-Feyenoord MD7 con ID esatti; Milan-Como conclusa MD16 con widget; Lazio-Roma MD15 e Champions MD6 senza widget. Chrome desktop mostra il widget completo.
- Anteprima mobile 390 px: contenitore senza overflow orizzontale. Il browser incorporato rende il contenuto remoto con viewport interno 435x575 contro un iframe 348x460 e mostra un taglio; non certificata la resa interna mobile in un browser indipendente. Non introdotte compensazioni numeriche specifiche del browser di prova: il componente usa le dimensioni native ufficiali.

Nessun commit, push o deploy eseguito.
