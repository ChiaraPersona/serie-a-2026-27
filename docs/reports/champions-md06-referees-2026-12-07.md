# Arbitri Champions MD6 — 7 dicembre 2026

Integrate le 18 designazioni UEFA dell’8–9 dicembre nella fonte canonica MD6 e nel calendario, usando fixture ID canonici. Identità UEFA conservate solo quando presenti nel registro; nessun nuovo ID UEFA inventato.

Profili descrittivi: 18 disponibili, medie storiche di gialli, espulsioni, falli e rigori. Snapshot HTML compressi, URL, acquisizione e SHA-256 conservati internamente. Alias espliciti verificati per Pinheiro e Makkelie; profili esatti per Colombo e Kikacheishvili.

Storico: 360 gare archiviate; ultime cinque precedenti alla data della fixture per ogni arbitro (90 righe). Campione stagionale solo Champions disponibile per 15 arbitri; gli altri rimangono N/D. Rossi diretti e seconde ammonizioni non separabili restano null. Aggregati descrittivi con cutoff non certificato, predictionEligible false.

## Rigenerazione

- node scripts/build-champions-md05-referees.cjs --matchday 6
- node scripts/complete-champions-md04-referee-history.cjs --matchday 6
- node scripts/build-site.js --presentation-only --champions-page-only --matchday 6

Il calendario usa il percorso --referees-only --fixtures con i 18 ID MD6. Le fixture estranee di calendario e storico sono state confrontate con la copia precedente e sono identiche. Il build di presentazione ha rigenerato le ipotesi ammoniti: ripristinata la versione precedente, non essendo parte di questo aggiornamento.

## Verifiche dati

Superati test-champions-md06-referees.cjs e regressione test-champions-md05-referees.cjs: identità, hash originali, cutoff delle 90 gare, medie Champions e proiezione condivisa. Build del sito completato. Nessun aggiornamento di quote, formule o pronostici operativi. Nessun commit, push o deploy.

## Verifiche desktop e mobile

Superate 36 verifiche: 18 gare a 1440 px e a 390 px, nome arbitro, quattro medie storiche esatte, cinque gare, assenza di provenienza pubblica e overflow. Il test MD6 usa i selettori del dashboard condiviso corrente. Completate anche le medie rigori stagionali e recenti nella proiezione descrittiva, senza cambiare formule.
