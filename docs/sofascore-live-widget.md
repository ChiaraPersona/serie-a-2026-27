# Risultato live nelle Letture

Integrazione locale del widget ufficiale Sofascore, 20 dicembre 2026.

- Fonte interna: `data/sources/sofascore-widget-fixtures-2026-27.json`, ricavata dai link visibili nei calendari ufficiali delle due competizioni. 380 gare Serie A e 144 Champions, senza ID duplicati. Nessun accesso alle API dei risultati.
- Builder: `scripts/build-sofascore-widgets.cjs`. Verifica esattamente competizione, giornata e squadre tramite alias espliciti, senza corrispondenze approssimative. Produce `data/generated/sofascore-widget-fixtures.json`; e incluso nel build sito e nel refresh degli asset.
- Regola: disattivare il widget solo quando tutte le gare della giornata hanno stato canonico `finished`. Una gara conclusa in una giornata ancora aperta mantiene il widget. Stato verificato: 220 Serie A e 36 Champions abilitate; 268 gare di giornate complete escluse. La MD16 risulta ora interamente conclusa.
- Renderer comune: `js/pages/reading-detail/live-result.mjs`, montato da `shell.mjs`. Sostituisce la testata solo con un abbinamento valido; le altre competizioni e i casi senza abbinamento conservano la testata. Iframe fluido largo quanto la Lettura, altezza nativa 460 px; tema chiaro Serie A, scuro Champions; fusione esterna dello sfondo e CTA compatta. Marchio interno e link ufficiale conservati, attribuzione protetta dalla policy pubblica.
- I risultati rimangono nel widget esterno: nessuna scrittura a statistiche, previsioni, quote, selezioni o liquidazioni. Documentazione di acquisizione e prototipi esclusi dal pacchetto pubblico.

## Verifiche

- `node scripts/test-sofascore-widgets.mjs`: 524 abbinamenti, 256 abilitati, regola sulle giornate, identita delle squadre, esclusione delle altre competizioni, URL e ID non validi, ricostruzione esatta della proiezione.
- `node scripts/test-reading-shared-data.mjs`: PASS 220 ricostruzioni esatte e 26 blocchi, isolamento delle mutazioni, rifiuto dati mancanti/corrotti, policy e freshness.
- Controlli sintattici e `git diff --check`: riusciti.
- Pacchetto: test del piano superato; componente e proiezione inclusi, evidenza interna e prototipi esclusi. La precedente dipendenza Home non tracciata non blocca piu il pacchetto.
- Mobile: eliminato `overflow:hidden` e il vincolo di altezza del contenitore esterno; resta l'altezza ufficiale dell'iframe (460 px). Scala `html` esplicitamente nativa sotto 1025 px, conservando la densita desktop approvata. Nessuna manipolazione del contenuto remoto o compensazione numerica dell'iframe.
- `node scripts/check-sofascore-mobile.cjs`: 12 verifiche Chrome a 320, 390, 430 e 1440 px. Serie A e Champions su pagine reali; risultato concluso Genoa-Udinese nel solo harness del componente, perche la sua giornata e ormai archiviata. Verificati caricamento e posizione dei loghi, assenza di overflow interno, risultato concluso, footer ufficiale e CTA esterna. Screenshot ispezionati per loghi, contenuto centrale, marchio e pulsanti completi. Nessun errore JavaScript.
- Evidenze locali: `output/sofascore-mobile-verification/audit.json` e screenshot nella stessa cartella. Il test richiede rete verso il widget ufficiale.
- Il browser incorporato continua a presentare una scala anomala del contenuto remoto rispetto al riquadro; il taglio non si riproduce in Chrome indipendente. Non si dichiara risolto quel difetto specifico dell'anteprima incorporata.

Pacchetto finale: `output/sofascore-mobile-final-v2-20261220`, 2408 file, 287987338 byte. `node scripts/test-package-pages.cjs --site output/sofascore-mobile-final-v2-20261220`: PASS, confronto completo degli asset e ricostruzione esatta dei JSON. Il primo pacchetto e stato rigenerato dopo aver rilevato modifiche concorrenti ai dati delle Letture durante la copia.

Nessun commit, push o deploy eseguito.
