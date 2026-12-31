# Ritardi nella Schedina

Prima vista descrittiva della giornata Serie A aperta, accessibile dalla card `?` con `schedina.html?ritardi=N`.

## Catena interna

- Referti osservati: `data/normalized/matches.json`, derivati dai risultati canonici `data/sources/match-results-2026-27.json`. Conservare URL e metadati dei referti negli originali.
- Assist: `data/sources/serie-a-assist-observations-2026-27.json`, snapshot descrittivo indipendente con minuti, assist e xA osservati per partita. Registro esplicito provider ID → player ID canonico, con scope squadra, in `data/sources/serie-a-assist-player-identities-2026-27.json`; nessun matching approssimativo nel consumer. Originali con URL e timestamp in `data/raw/serie-a-assists/2026-12-30/`. I due ID non riconciliati restano esclusi; i due assist discordanti con lo storico canonico restano null. I minuti sono quelli della stessa osservazione degli assist; non sostituiscono quelli dei referti canonici usati da Gol e Cartellini.
- xG individuali nelle schede Gol: `data/sources/serie-a-goal-xg-observations-2026-27.json`, dagli stessi originali e ID verificati. Si usa il campo individuale `expected_goals`, mai xGOT. Se il campo manca, zero è ammesso solo quando una mappa tiri completa (conteggio uguale al totale squadra, eventi univoci e tiratori identificati) documenta zero tiri del giocatore. Con tiri presenti e xG individuale mancante resta null. Non si sommano gli xG dei singoli eventi e non si riproporzionano gli xG di squadra. L'importatore offline è `scripts/import-serie-a-goal-xg-observations.cjs`.
- Identità e disponibilità: `data/sources/probable-lineups-mdNN-2026-27.json`; precedenza alle fixture con stato `official` in `data/sources/official-lineups-2026-27.json`. Solo player ID canonici dei titolari, nessun fuzzy matching.
- Aggregazione: `js/pages/betting-delays.mjs`, funzione `analyseDelays`; orchestrazione `scripts/build-schedina-delays.mjs` richiamata dal builder di presentazione Schedina.
- Proiezione: `data/generated/schedina-ritardi-2026-27.json`; include gli ID delle gare osservate e le relative date per verificare i totali.
- Interfaccia: renderer Schedina e policy comune `js/public-presentation.js`; nessuna sezione pubblica sulle fonti.

## Criteri della prima vista

Solo fixture ancora programmate, della stagione corrente, con calendario e formazione specifica disponibili. Storico completo delle presenze documentate di questa Serie A nella stessa squadra, precedente alla data della fixture, per il conteggio effettivo del ritardo. Finestra separata delle ultime 5 presenze senza esito per i segnali recenti. La serie si interrompe al primo esito, dato di esito mancante o partecipazione non ricostruibile. Non conta le assenze esplicitamente registrate. Minuti sconosciuti interrompono la serie. Esclude riserve dagli elenchi attuali; mantiene le presenze storiche da subentrante.

Per rendere leggibile il primo osservatorio mostra serie di almeno 3 presenze e 180 minuti; servono tiri in porta positivi per i gol, falli positivi e copertura disciplinare completa per i cartellini. Per Assist conta le presenze senza assist osservati: una finestra con xA completi e positivi entra nell'ordinamento per xA; se manca anche un solo xA il totale e il segnale restano null/N/D, senza sommare i soli valori disponibili. Le finestre incomplete restano consultabili dopo quelle complete e sono ordinate per minuti; le finestre complete con xA pari a zero non entrano nell'elenco. Massimo 6 profili per categoria. Sono filtri descrittivi dichiarati nella pagina, non criteri di approvazione dei motori. Nessuna stima di probabilità, quota, EV, suggerimento operativo o trasferimento in MyCombo. Un xA mancante non interrompe da solo il conteggio degli assist osservati; assist o minuti mancanti interrompono invece lo storico. Le assenze documentate vengono saltate. Le fixture storiche senza snapshot non vengono eliminate: restano come lacune e impediscono di dichiarare completo un ritardo.

Tutti i totali devono essere completi nella finestra, altrimenti `null`/N/D. Non trasformare xG o xA mancanti in zero. Gli xA non sono xAG né probabilità del prossimo assist; i valori delle singole gare hanno due decimali, quindi la somma può differire dai totali stagionali calcolati a precisione maggiore. Non utilizzare gare iniziate/concluse della giornata di destinazione. La route ricontrolla lo stato delle fixture e nasconde i profili delle gare non più programmate. Il builder rigenera le sole proiezioni descrittive quando viene aggiornato l'indice Schedina; non ricalcola pronostici.

Il campo `drought` contiene conteggio completo, data dell’ultimo esito ed evidenze delle presenze senza esito. Lo stato `since-event` indica un ultimo esito raggiunto senza interruzioni; `season` indica assenza dell’esito nello storico completo a partire dalla 1ª giornata; `incomplete` lascia il conteggio esatto `null`/N/D. Le assenze documentate non incrementano il ritardo. La pagina non mostra badge di titolarità. Nelle schede Gol mostra gli xG totali sulla stessa finestra di presenze dei segnali: se anche un solo valore manca, il totale è N/D senza fallback. I Gol sono ordinati per xG totali completi, con i valori N/D dopo quelli noti e i minuti come spareggio. Resta invariato il filtro dei candidati: almeno 3 presenze e 180 minuti senza gol, con tiri in porta positivi. Il conteggio del ritardo e le altre categorie non vengono ricalcolati con nuovi criteri. Identità, stato delle formazioni e statistiche originali restano conservati internamente. Falli senza cartellini non implicano necessariamente un'ammonizione futura; gli xG descrivono le occasioni già avute, senza stimare la probabilità di segnare nella prossima partita.

## Verifiche

`node scripts/test-schedina-delays.mjs`: reset a gol/assist/cartellino, dati mancanti, xA completi/N/D/zero, cutoff, identità, assenze e scope.

`node scripts/test-serie-a-assist-observations.cjs`: riproduzione delle 160 fixture dagli originali archiviati, ID univoci e canonici, xA mancanti preservati, assist discordanti non utilizzati, rifiuto di fixture, date e identità incompatibili.

`node scripts/test-serie-a-goal-xg-observations.cjs`: xG individuali espliciti, zero tiri documentati, astensione su mappe incomplete o xG mancanti con tiri presenti, riproduzione degli originali e cutoff.

`node scripts/test-schedina-loading.mjs`: caricamento e indice.

`node scripts/check-schedina-delays.cjs`: apertura dalla card, desktop/mobile, tre categorie e 18 profili, xG e xA, scenari N/D simulati solo nel browser, archivio non operativo e assenza di overflow. Screenshot locali in `output/schedina-ritardi/`.

## Aggiornamento degli assist

L'importatore `scripts/import-serie-a-assist-observations.cjs --input-dir output/fotmob-xa-audit` legge esclusivamente lo snapshot già acquisito, conserva i raw e verifica identità, competizione, giornata, squadre, data e punteggio. Non acquisisce dati di rete e non aggiorna le statistiche canoniche delle altre pagine. Il builder dei Ritardi legge questa fonte separata a ogni rigenerazione. La copertura attuale termina alla 16ª giornata: nuove gare senza osservazioni non diventano zero. Per un aggiornamento continuativo di FotMob occorre un canale autorizzato; non è stato aggiunto un crawler automatico.


## Contesto delle prossime gare

Nelle card Cartellini, la designazione viene da `matches.json.refereeAssignment.referee`; slug, fixture ID e cutoff devono coincidere con la voce di `data/generated/reading-referee-history.json`. Si riusano le ultime cinque righe della proiezione arbitrale delle Letture, ordinate e precedenti alla fixture. La media è quella dei gialli, senza sommare espulsioni o doppie ammonizioni; occorrono cinque valori noti e non contestati, altrimenti N/D. Il nome resta disponibile anche se la media manca. Il campione è indicato come ultime cinque gare disponibili, senza certificarlo completo rispetto alla carriera.

Nelle card Gol, gli xG subiti dall'avversaria sono gli `expectedGoals` della squadra opposta nei referti di `matches.json`, usando solo gare Serie A della stessa stagione già concluse e precedenti alla fixture. Non si usano xGOT, xG individuali, gol reali o stagioni storiche come sostituti. Totale disponibile e media per gara sono accompagnati da copertura nota/totale: un campione di 15/16 non diventa un totale completo su 16 gare. Zero noto resta zero; nessuna osservazione nota dà N/D. Il builder aggiunge solo contesto descrittivo alle stesse selezioni, senza cambiare ordinamento, segnali, motori o contratti.


Il confronto difensivo delle card Gol mostra xG e gol realmente subiti, con totale e media per gara per entrambe le righe. I gol provengono dal punteggio finale sul lato della squadra contrapposta all'avversaria, nello stesso campione usato per gli xG. Se una gara con xG disponibile ha il punteggio mancante, il totale dei gol e la sua media restano N/D: non si cambiano campione o denominatore. Il solo zero esplicitamente registrato vale zero. Non cambiano i totali xG, i profili, il loro ordinamento o le statistiche arbitrali.
