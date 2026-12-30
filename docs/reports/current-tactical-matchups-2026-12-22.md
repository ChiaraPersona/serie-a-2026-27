# Matchup delle Letture con evidenze 2026/27

La sezione «Punti deboli e matchup» ora usa soltanto riscontri della stagione 2026/27. Sono rimossi gli incroci automatici dei profili 2025/26: un dato mancante non viene riempito con una caratteristica storica. Formule, pesi, quote, minuti, probabilità e selezioni del motore restano invariati.

## Verifica delle evidenze

Sono stati aperti e controllati 27 articoli di analisi o cronaca primaria, con data e identità riconciliate con il calendario canonico. I registri contengono 128 riscontri qualitativi: 44 Serie A e 84 Champions. Conservano URL, date, campioni, ambito e supporto puntuale nei file interni. I report di ricerca documentano ogni fonte:

- `current-tactical-web-audit-2026-12-22.md`: analisi Lega e cronache Serie A. Roma e Lazio sul proprio lato destro sono documentate dagli ingressi in area concessi, non inferite dalle coordinate dei tiri. Roma nelle transizioni e Napoli/Milan contro difese schierate sono trattati secondo il campione e il meccanismo effettivamente descritti.
- `current-tactical-champions-audit-2026-12-22.md`: analisi UEFA e Stats Perform/Opta, fra cui la prima costruzione dell'Atlético sotto il pressing Bayern e i lati degli attacchi Porto–Liverpool. Tutti gli 84 record Champions sono singoli episodi, senza certificare una debolezza ricorrente.
- `current-tactical-raw-audit-2026-12-22.md`: riconciliazione delle cronache archiviate. Su 268 gare concluse, 72 hanno cronache interamente riconciliate (19 Serie A e 53 Champions), una ha copertura parziale. Per Galatasaray MD6 i 22 tentativi della cronaca non coincidono con i 23 canonici: astensione; il lato AEK riconciliato rimane utilizzabile separatamente.

Le cronache utilizzabili forniscono 145 referti di squadra, comprendenti 1.194 tentativi con contesto esplicito, per tutte le 52 squadre canoniche delle due competizioni. Le categorie sono sovrapponibili: un cross da corner resta un solo tiro e non si sommano le categorie per ottenere il volume. Cronache non disponibili, fasi non specificate, rigori e identità non riconciliate non producono affermazioni tattiche inventate.

## Come vengono costruiti i matchup

1. **Osservazioni:** il blocco unificato tiri/SOT concessi resta distinto dagli episodi tattici. Vengono mostrate fino a due tematiche documentate: ripartenze, cross, filtranti, piazzati, distanza, prima costruzione, pressione, seconde palle o lati espliciti. La preferenza va alle analisi qualitative verificate; le cronache documentano ciò che è accaduto, senza qualificare automaticamente la concessione come un difetto.
2. **Ambito:** un singolo episodio è segnalato come tale. Campioni stagionali citati da un'analisi non vengono trasformati in altrettante partite con il medesimo problema. Le competizioni restano separate, anche per i quattro club presenti sia in Serie A sia in Champions.
3. **Ipotesi:** si incrocia il tema osservato della squadra con una soluzione documentata dell'avversaria. Per esempio, una difficoltà di uscita si abbina al pressing e una difficoltà contro un blocco schierato alla capacità avversaria di difendere compatta. Un lato proprio destro difensivo si affronta con il sinistro offensivo; un cross senza lato non dimostra una falla specifica su destra o sinistra.
4. **Tempo e assetto:** data della gara osservata e pubblicazione/acquisizione devono precedere la fixture. La fixture bersaglio è esclusa. Le osservazioni precedenti a un cambio tecnico documentato vengono scartate, inclusi campioni misti iniziati nel vecchio ciclo. I campioni datati e gli assetti non verificati restano visibili come limiti.
5. **Giornate future senza data:** solo per una fixture ancora programmata, con giornata successiva all'ultima conclusa, è disponibile un riferimento alla squadra aggiornato al 22 dicembre 2026. La UI dichiara data gara N/D e necessità di rivedere il matchup quando verrà calendarizzata. Non si inventa una data di calcio d'inizio o un profilo prepartita retroattivo.

La presenza di evidenze per tutte le 52 squadre non dimostra 52 debolezze permanenti. Il campione delle cronache è di una/due gare Serie A e due/tre Champions per squadra. L'assenza di un'etichetta nella cronaca non significa zero episodi; la frequenza grezza non dimostra da sola una causa o un vantaggio predittivo.

## Pipeline e presentazione

I tre registri canonici nuovi sono in `data/sources/tactical-evidence-*-2026-27.json` e `tactical-commentary-evidence-2026-27.json`. L'estrattore `scripts/tactical-evidence/extract-commentary.cjs` verifica referto, data, competizione, punteggio, identità e conteggi tiri prima di usare le descrizioni delle azioni. Nessuna fase è inferita dalle coordinate.

`scripts/build-current-tactical-evidence.cjs` genera la proiezione leggera `data/generated/current-tactical-evidence-2026-27.json` e l'audit completo `data/analysis/current-tactical-evidence-2026-12-22.json`. La prima contiene soltanto informazioni descrittive necessarie alla lettura; il secondo conserva le provenienze e gli hash. I tre registri interni sono esclusi dal pacchetto pubblico. Il build sito delle Letture aggiorna automaticamente la proiezione; il motore non la legge.

`evidence.mjs` carica la proiezione e `tactical-matchups.mjs` applica i cutoff della fixture e rende osservazioni e ipotesi. Aggiornati i riferimenti di cache delle due shell. Fonti, URL, provider e archivi rimangono interni, senza nuove sezioni pubbliche dedicate alla provenienza.

## Verifiche

- Estrattore: PASS su identità, conteggi, categorie esplicite, sovrapposizioni, rigori, astensione e 52 identità canoniche.
- Builder: PASS su 52 squadre con riscontri, stagione corrente, supporti editoriali, date, assenza di metadati di provenienza pubblici e rigenerazione identica. Hash invariati su 42 file operativi.
- Letture: PASS su 380 fixture Serie A e 144 Champions, senza fallback storico; cutoff target/futuro, coach, lati, null/zero e HTML verificati.
- Contratti: PASS sui 220 dettagli Serie A attivi; previsioni, contratti pubblicati e cataloghi salvati invariati.
- Browser: PASS in 12 stati (1440, 390, 320 px; Serie A MD17/MD38 e Champions MD7/MD8), più due riepiloghi archiviati. Evidenze correnti presenti per entrambe le squadre, nessun errore JavaScript, overflow o mappa. Hash invariati sui 41 file operativi del controllo browser.
- Pacchetto Pages: PASS, 2.410 file e 288.513.689 byte; proiezione corrente inclusa e registri tattici con URL/testi completi esclusi dal sito pubblico.

Evidenze UI: `output/reading-tactical-matchups-2026-12-22/browser-check.json` e screenshot nella stessa directory. Aggiornamento locale; nessun nuovo commit, push o deploy eseguito per questo intervento.
