# Ritardi nella Schedina

Prima vista descrittiva della giornata Serie A aperta, accessibile dalla card `?` con `schedina.html?ritardi=N`.

## Catena interna

- Referti osservati: `data/normalized/matches.json`, derivati dai risultati canonici `data/sources/match-results-2026-27.json`. Conservare URL e metadati dei referti negli originali.
- Identità e disponibilità: `data/sources/probable-lineups-mdNN-2026-27.json`; precedenza alle fixture con stato `official` in `data/sources/official-lineups-2026-27.json`. Solo player ID canonici dei titolari, nessun fuzzy matching.
- Aggregazione: `js/pages/betting-delays.mjs`, funzione `analyseDelays`; orchestrazione `scripts/build-schedina-delays.mjs` richiamata dal builder di presentazione Schedina.
- Proiezione: `data/generated/schedina-ritardi-2026-27.json`; include gli ID delle gare osservate e le relative date per verificare i totali.
- Interfaccia: renderer Schedina e policy comune `js/public-presentation.js`; nessuna sezione pubblica sulle fonti.

## Criteri della prima vista

Solo fixture ancora programmate, della stagione corrente, con calendario e formazione specifica disponibili. Storico completo delle presenze documentate di questa Serie A nella stessa squadra, precedente alla data della fixture, per il conteggio effettivo del ritardo. Finestra separata delle ultime 5 presenze senza esito per i segnali recenti. La serie si interrompe al primo esito, dato di esito mancante o partecipazione non ricostruibile. Non conta le assenze esplicitamente registrate. Minuti sconosciuti interrompono la serie. Esclude riserve dagli elenchi attuali; mantiene le presenze storiche da subentrante.

Per rendere leggibile il primo osservatorio mostra serie di almeno 3 presenze e 180 minuti; servono tiri in porta positivi per i gol, falli positivi e copertura disciplinare completa per i cartellini. La categoria Assist è rimossa perché la copertura dei dati necessari è insufficiente. Massimo 6 profili per categoria, ordinati per il relativo segnale totale, poi minuti. Sono filtri descrittivi dichiarati nella pagina, non criteri di approvazione dei motori. Nessuna stima di probabilità, quota, EV, suggerimento operativo o trasferimento in MyCombo.

Tutti i totali devono essere completi nella finestra, altrimenti `null`/N/D. Non trasformare xG mancanti in zero. Non utilizzare gare iniziate/concluse della giornata di destinazione. La route ricontrolla lo stato delle fixture e nasconde i profili delle gare non più programmate. Il builder rigenera le sole proiezioni descrittive quando viene aggiornato l'indice Schedina; non ricalcola pronostici.

Il campo `drought` contiene conteggio completo, data dell’ultimo esito ed evidenze delle presenze senza esito. Lo stato `since-event` indica un ultimo esito raggiunto senza interruzioni; `season` indica assenza dell’esito nello storico completo a partire dalla 1ª giornata; `incomplete` lascia il conteggio esatto `null`/N/D. Le assenze documentate non incrementano il ritardo. La pagina non mostra badge di titolarità né xG; identità, stato delle formazioni e statistiche originali restano conservati internamente. Falli senza cartellini non implicano necessariamente un'ammonizione futura; i tiri in porta senza gol non misurano da soli la qualità delle occasioni. Per una classificazione più forte occorreranno dati di qualità delle occasioni completi e contesto del prossimo avversario, senza modificare i motori esistenti.

## Verifiche

`node scripts/test-schedina-delays.mjs`: reset al gol/cartellino, dati mancanti, cutoff, identità, assenze e scope.

`node scripts/test-schedina-loading.mjs`: caricamento e indice.

`node scripts/check-schedina-delays.cjs`: apertura dalla card, desktop/mobile, categorie, rimozione completa degli Assist, archivio non operativo e assenza di overflow. Screenshot locali in `output/schedina-ritardi/`.


## Contesto delle prossime gare

Nelle card Cartellini, la designazione viene da `matches.json.refereeAssignment.referee`; slug, fixture ID e cutoff devono coincidere con la voce di `data/generated/reading-referee-history.json`. Si riusano le ultime cinque righe della proiezione arbitrale delle Letture, ordinate e precedenti alla fixture. La media è quella dei gialli, senza sommare espulsioni o doppie ammonizioni; occorrono cinque valori noti e non contestati, altrimenti N/D. Il nome resta disponibile anche se la media manca. Il campione è indicato come ultime cinque gare disponibili, senza certificarlo completo rispetto alla carriera.

Nelle card Gol, gli xG subiti dall'avversaria sono gli `expectedGoals` della squadra opposta nei referti di `matches.json`, usando solo gare Serie A della stessa stagione già concluse e precedenti alla fixture. Non si usano xGOT, xG individuali, gol reali o stagioni storiche come sostituti. Totale disponibile e media per gara sono accompagnati da copertura nota/totale: un campione di 15/16 non diventa un totale completo su 16 gare. Zero noto resta zero; nessuna osservazione nota dà N/D. Il builder aggiunge solo contesto descrittivo alle stesse selezioni, senza cambiare ordinamento, segnali, motori o contratti.


Il confronto difensivo delle card Gol mostra xG e gol realmente subiti, con totale e media per gara per entrambe le righe. I gol provengono dal punteggio finale sul lato della squadra contrapposta all'avversaria, nello stesso campione usato per gli xG. Se una gara con xG disponibile ha il punteggio mancante, il totale dei gol e la sua media restano N/D: non si cambiano campione o denominatore. Il solo zero esplicitamente registrato vale zero. Non cambiano i totali xG, i profili, il loro ordinamento o le statistiche arbitrali.
