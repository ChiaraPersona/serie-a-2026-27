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

Per rendere leggibile il primo osservatorio mostra serie di almeno 3 presenze e 180 minuti; servono tiri in porta positivi per i gol, falli positivi e copertura disciplinare completa per i cartellini, passaggi chiave positivi per gli assist. Massimo 6 profili per categoria, ordinati per il relativo segnale totale, poi minuti. Sono filtri descrittivi dichiarati nella pagina, non criteri di approvazione dei motori. Nessuna stima di probabilità, quota, EV, suggerimento operativo o trasferimento in MyCombo.

Tutti i totali devono essere completi nella finestra, altrimenti `null`/N/D. Non trasformare xG mancanti in zero; non stimare assist attesi dai soli assist realizzati. Non utilizzare gare iniziate/concluse della giornata di destinazione. La route ricontrolla lo stato delle fixture e nasconde i profili delle gare non più programmate. Il builder rigenera le sole proiezioni descrittive quando viene aggiornato l'indice Schedina; non ricalcola pronostici.

Il campo `drought` contiene conteggio completo, data dell’ultimo esito ed evidenze delle presenze senza esito. Lo stato `since-event` indica un ultimo esito raggiunto senza interruzioni; `season` indica assenza dell’esito nello storico completo a partire dalla 1ª giornata; `incomplete` lascia il conteggio esatto `null`/N/D. Le assenze documentate non incrementano il ritardo. La pagina non mostra badge di titolarità né xG; identità, stato delle formazioni e statistiche originali restano conservati internamente. Falli senza cartellini non implicano necessariamente un'ammonizione futura; i tiri in porta senza gol non misurano da soli la qualità delle occasioni. Per una classificazione più forte occorreranno dati di qualità delle occasioni e xA completi e contesto del prossimo avversario, senza modificare i motori esistenti.

## Verifiche

`node scripts/test-schedina-delays.mjs`: reset al gol/cartellino, dati mancanti, cutoff, identità, assenze e scope.

`node scripts/test-schedina-loading.mjs`: caricamento e indice.

`node scripts/check-schedina-delays.cjs`: apertura dalla card, desktop/mobile, categorie, N/D assist, archivio non operativo e assenza di overflow. Screenshot locali in `output/schedina-ritardi/`.
