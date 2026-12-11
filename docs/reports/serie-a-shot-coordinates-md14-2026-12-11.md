# Coordinate Serie A fino alla MD14

L'archivio territoriale era fermo alla MD12. Integrate le venti gare delle giornate 13 e 14 usando i referti canonici già acquisiti; nessuna acquisizione di coordinate europee.

## Copertura verificata

- 140/140 referti presenti, 137 utilizzabili; 4.083 tentativi senza autogol e 3.957 utilizzabili nelle gare riconciliate.
- MD13: 10/10 gare utilizzabili, 286 tentativi e 285 eventi utilizzabili.
- MD14: 10/10 gare utilizzabili, 308 tentativi e 305 eventi utilizzabili. Gli eventi privi di coordinate o con identità del marcatore non riconciliata restano nell'archivio tecnico, senza coordinate o attribuzioni inventate.
- Fiorentina–Cagliari: il referto locale conteneva 26 tiri della Fiorentina contro 27 nel totale squadra. Riacquisito e verificato il referto del medesimo fixture ID 112209: ora contiene 27 eventi, tutti localizzati, coerenti con il totale canonico. Conservati sia lo snapshot originale dei risultati sia il nuovo snapshot territoriale, con hash nel manifest.
- Restano in quarantena soltanto Cagliari–Inter MD2, Como–Parma MD4 e Sassuolo–Juventus MD4. I 120 record territoriali precedenti sono identici al baseline.
- Contesto tecnico: 280 osservazioni, 278 allenatori identificati e 278 undici completi. Nessun aggiornamento dello stato delle formazioni ufficiali.

## Rigenerazione e limiti

Rigenerate le 240 proiezioni Lettura attive e la relativa distribuzione condivisa con il build di presentazione. Acquisizioni prospettiche disabilitate; nessuna previsione ricalcolata. Conservato il cutoff strettamente precedente alla data della partita, l'esclusione di rigori/autogol dal confronto territoriale e la distinzione tra coordinate utilizzabili e record tecnici non riconciliati. Nessun xG individuale stimato da valori di squadra: resta `null`.

28 archivi protetti sono identici byte per byte al baseline, inclusi pronostici, quote, risultati, Letture canoniche e Schedine Serie A. Il builder condiviso ha aggiornato soltanto `generatedAt` nella Schedina Coppa Italia: il suo contenuto resta identico a HEAD. Tale file, già modificato nel checkout prima del lavoro, non appartiene al commit di questo aggiornamento.

## Verifiche

- `test-reading-spatial-matchup.cjs`: PASS su 380 cutoff; proiezioni delle 240 fixture attive, quarantena, coordinate, rigori, autogol, identità, escaping e xG nulli. Aggiornate le attese obsolete e il controllo del markup ai pulsanti correnti.
- `test-reading-browser-data.mjs`: PASS sulle 240 fixture attive.
- `check-serie-a-shot-coordinates-md14.cjs`: PASS su tutte le dieci Letture MD15 a 1440 e 390 pixel, entrambe le direzioni di attacco e filtri tiri/gol. Punti renderizzati identici ai payload; nessun overflow, errore JavaScript o download dell'archivio integrale.
- Controllo aggiuntivo a 320 pixel: il toolbar preesistente può superare il contenitore. Il problema è conservato come evidenza e non è stato incluso nell'aggiornamento dati; nessuna modifica CSS.

Evidenze locali: `output/serie-a-shot-coordinates-md14/verification.json`, `browser.json`, `map-1440.png`, `map-390.png`; diagnosi opzionale `overflow-320.json` e `overflow-320.png`.
