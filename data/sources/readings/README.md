# Letture

Ogni lettura vive in un file JSON separato. Copiare `_template.json`, rinominare il file con l'ID della partita e compilare `matchId` usando l'identificatore presente in `data/normalized/matches.json` oppure, per la Coppa Italia, in `data/normalized/coppa-italia-2026-27.json`.

Gli avversari di Coppa esterni alle 20 squadre di Serie A sono descritti in `data/sources/coppa-opponents-2026-27.json`: restano fuori da classifica e statistiche del campionato, ma possono avere rosa, tecnico, forma e metadati completi per le Letture.

Le sette sezioni restano sempre presenti. Un contenuto non ancora verificato deve rimanere `null`: nell'interfaccia verra mostrato come `N/D`. Ogni fonte di sezione usa la forma `{ "label": "...", "url": "..." }`.

Eseguire `npm run build:readings` per validare i file sorgente e rigenerare `data/normalized/readings.json`.

## Aspettativa Gara

Il campo opzionale `matchExpectation` contiene paragrafi editoriali scritti per la singola fixture, con ID, competizione, squadre, data della gara e data di revisione. Il renderer li usa prima della sintesi automatica: non genera il testo sostituendo nomi in frasi standard. Nessuna giornata è fissata nel codice. Una nuova analisi richiede una revisione dei contenuti; non viene creata automaticamente per giornate lontane.

`matchExpectation.emphasis` allinea a ogni paragrafo una lista di frammenti testuali esatti da evidenziare. Scegliere pochi passaggi che chiariscano il nodo della partita o la condizione decisiva, mantenendo le qualificazioni delle ipotesi e le negazioni. Non evidenziare automaticamente il primo paragrafo, i nomi delle squadre o tutti i numeri. Il testo dei paragrafi resta separato dalla formattazione.

I problemi documentati fanno parte di Aspettativa Gara, senza un riquadro separato in Analisi tattica e senza righe N/D quando mancano. `matchExpectation.tacticalCoverage` collega ciascun problema incorporato nel testo alla squadra, al meccanismo verificato, agli ID dei riscontri ricorrenti e a un estratto esatto del paragrafo. Questo collegamento evita di ripetere il problema in coda alla stessa analisi. Sono ammissibili solo i riscontri selezionati dalla policy tattica corrente: episodi singoli, dati fuori cutoff e meccanismi non verificati non diventano problemi ricorrenti. Per le letture prive di un'integrazione editoriale, la shell conserva nella stessa sezione soltanto i riscontri documentati esistenti, in prosa semplice e senza nuovi matchup dedotti automaticamente.

Spiegare lo sviluppo plausibile collegando la produzione di una squadra a ciò che concede l'altra, e le caratteristiche tattiche ai riscontri sull'avversaria. Descrivere le condizioni che possono cambiare la gara. Distinguere tendenze documentate, singoli episodi e interpretazioni condizionate; un dato di volume non dimostra uno specifico difetto tattico. Non dedurre duelli favorevoli dal solo modulo, non presumere titolari o assenze e non ricavare nuove probabilità. Evitare elenchi di statistiche e note sul funzionamento dei modelli nel corpo dell'analisi.

`internalExpectationEvidence` conserva il cutoff, gli snapshot delle ultime gare e i riscontri tattici utilizzati. `scripts/reading-expectation.cjs` controlla identità, cronologia e corrispondenza con i dati canonici durante il build delle Letture e delle proiezioni. Una correzione ai campioni o una variazione della data richiede una nuova revisione: non aggiornare soltanto lo snapshot per far passare il controllo. Gli snapshot restano interni e vengono esclusi dalla proiezione browser. Le fonti originali restano negli archivi delle statistiche e delle evidenze tattiche; nessuna sezione Fonti viene aggiunta alla pagina.

Per un aggiornamento circoscritto: `node scripts/build-readings.js --matchday N`, poi il build delle sole Letture della giornata con le acquisizioni prospettiche disabilitate se si tratta di sola presentazione. Non ricalcolare pronostici, quote o selezioni. Non riscrivere analisi prepartita di gare già iniziate con informazioni successive.

Il file `matchday-01-prototype.json` e un batch: genera le dieci bozze della prima giornata con tutti i campi editoriali ancora a `null`. Il renderer completa soltanto i dati gia verificati nel repository, come calendario, stadio, allenatore, modulo di riferimento, stagione precedente e obiettivi.
