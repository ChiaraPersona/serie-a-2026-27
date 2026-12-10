# Serie A MD15: prestazioni europee e Letture

Acquisite le gare concluse dell'8–10 dicembre 2026 dei sette club di Serie A impegnati in Europa: Roma, Napoli, Como e Inter in Champions League; Juventus e Milan in Europa League; Atalanta in Conference League. La competizione effettiva è verificata dal referto, senza usare i vecchi collegamenti del calendario europeo ausiliario.

## Acquisizione

- 7 gare e 111 presenze; 108 identità associate tramite ID ESPN della rosa canonica.
- Neto, Stefano Turco e Filippo Pagnucco nella Juventus: ID canonico non risolto, conservati soltanto nell'evidenza tecnica e non mostrati tra i giocatori associati.
- Tiri e tiri in porta individuali riconciliati con i totali squadra per tutte le sette gare.
- Minuti non riportati nei referti: `null` e N/D. Non stimati da presunte sostituzioni.
- Fonti complete, URL e snapshot compressi in `data/raw/european-md15/`; fonte individuale in `data/sources/european-player-week-md15-2026-27.json`.
- I risultati di Europa League e Conference sono integrati nello storico recente canonico; lo storico Champions esistente resta separato.

## Letture

Rigenerate esclusivamente le dieci fixture della 15ª giornata mediante la stessa orchestrazione della MD14, adattata alla giornata 15: 220 probabili titolari risolti e 200 giocatori di movimento modellati. Quote, formule, pesi e criteri di ammissione invariati. Nessun filtro da formazione ufficiale è stato attivato sulle probabili di campionato. Nessuna rigenerazione della Schedina.

Le presenze europee costituiscono contesto descrittivo, distinto dal campione di campionato: non alimentano nuovi correttivi alle probabilità. Le pagine interessate espongono nello Scenario un riepilogo espandibile con i dati individuali acquisiti. Non espongono provider o collegamenti alle fonti. Le identità non risolte restano fuori dalle tabelle operative.

## Verifiche

- `test-european-week-md15.cjs`: PASS, identità, competizioni, gare concluse, tiri/SOT, integrazione nei payload.
- `test-md15-forecasts.cjs`: PASS, dieci fixture, quote provider e contratti individuali, altre previsioni e Letture identiche a HEAD.
- `test-reading-browser-data.mjs`: PASS, 240 fixture attive.
- `test-page-browser-data.cjs`: PASS.
- `check-reading-md15.cjs`: PASS a 1280 e 390 px, tutte le dieci fixture, 220 titolari, pannelli europei presenti ed espandibili, nessun overflow orizzontale o errore JavaScript.
- Build del sito limitato alle Letture MD15: PASS. Le catture prospettiche prodotte dai builder mantengono il loro stato sperimentale; nessuna promozione dei metodi.

Il test generale `test-predictions.js` fallisce su uno snapshot MD1 precedente: il confronto pretende ancora l'avvertenza sul meteo rimossa dai pronostici storici. La conservazione integrale delle previsioni estranee alla MD15 rispetto a HEAD è verificata dal test mirato; questo aggiornamento non corregge lo snapshot MD1.

Le prove browser e gli screenshot sono in `output/md15-reading-refresh/`. Il commit comprende anche gli input MD15 già presenti necessari a riprodurre le Letture (probabili, proiezioni squadra, designazioni e quote); le altre modifiche pregresse del checkout restano locali.
