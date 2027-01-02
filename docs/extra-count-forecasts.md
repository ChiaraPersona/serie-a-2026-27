# Parate, falli e contrasti: calcolo preliminare locale

Il builder esplicito `node scripts/build-extra-count-forecasts.cjs` calcola solo fixture Serie A non iniziate, con data e orario canonici e quote locali riconciliate. Non modifica `predictions.json`, i cataloghi esistenti, i modelli tiri/SOT, la policy operativa, le selezioni salvate o le soglie di approvazione. Nessuna pubblicazione automatica e nessuna promozione dei nuovi mercati nelle schedine operative.

La policy è in `data/sources/serie-a-extra-count-market-policy.json`. Il modello `extra-count-preliminary-v1` non è validato: la UI mostra stime preliminari, soltanto consultabili, con pulsanti disabilitati. Non calcola EV o probabilità prudenti inventate. I falli individuali rimangono esclusi dalla policy operativa precedente.

## Dati e calcoli

- Parate squadra: estrazione dei conteggi espliciti dai 380 referti interni 2025/26 e dai referti correnti disponibili. Riutilizza senza modifiche `forecastMean`, `dispersionSize`, `countPmf` e `overProbability` del modello discreto esistente: produzione propria, parate provocate dall'avversario, sede e forma. Almeno cinque osservazioni per entrambe le squadre. Non ricava parate sottraendo i gol ai SOT.
- Parate individuali: archivio tecnico con identità ESPN canoniche, parate esplicite e partite intere da titolare senza sostituzione/espulsione; integra i referti correnti disponibili. Non attribuisce la quota squadra al portiere. Le stime individuali restano esclusivamente negli archivi tecnici e non compaiono nella colonna Giocatori, come richiesto dall'utente.
- Falli commessi/subiti: tasso per minuto sul campione osservato da titolare, almeno cinque partenze e 300 minuti validi per la specifica statistica; minutaggio previsto già esistente o stimatore canonico del minutaggio con osservazioni da titolare. Correzione per falli subiti/commessi dall'avversario rispetto alla media osservata di lega, sempre prima della fixture. Poisson preliminare, senza aggiungere il sostituto.
- Contrasti: accetta soltanto il campo `tackles`, non lo sostituisce con `tacklesWon`, intercetti o duelli. Sei referti correnti contengono il dato; il campione individuale disponibile è al massimo di una gara. N/D finché manca un campione sufficiente. Le statistiche aggregate di squadra dello storico non diventano statistiche del giocatore.
- Somma falli commessi/subiti e mercati per tempo: astensione; distribuzione congiunta/dati di periodo non disponibili.

I collegamenti quote-giocatore usano esclusivamente gli ID verificati del catalogo esistente e i `providerPlayerIds` dei mercati originali. Identità ambigue, riserve, non titolari ufficiali, dati mancanti o minuti indisponibili non producono probabilità. Gli zeri osservati sono distinti dai null. Le gare della stessa data della fixture sono escluse conservativamente dal training.

## Regole

`data/sources/sisal-extra-count-rules.json` conserva le condizioni e i riferimenti al PDF ufficiale verificato il 2 gennaio 2027: contrasti SI/NO (pagina 144), U/O contrasti (397), falli individuali (402), parate portiere e squadra (409), somma falli (439). Un tentativo di archiviare il PDF è scaduto; la verifica è avvenuta mediante estrazione web del documento ufficiale e non si dichiara una copia PDF locale.

Nei mercati individuali standard controllati, la sostituzione non annulla la scommessa. Il mancato ingresso determina rimborso; se il giocatore partecipa, si contano i suoi dati fino all'uscita e non quelli del sostituto. Le parate squadra mantengono il totale della squadra anche se cambia il portiere. Contratti DUO e periodi diversi richiedono riconciliazioni autonome. Questa verifica del regolamento non è una liquidazione certificata.

## Proiezioni e presentazione

- Osservazioni con provenienza: `data/sources/serie-a-extra-count-observations.json`.
- Tutte le valutazioni, motivi N/D, campioni, quote e contratti: `data/normalized/serie-a-extra-count-forecasts.json`.
- Proiezioni leggere: `data/generated/extra-count-forecasts/index.json` e un JSON per fixture; nessuna sezione pubblica sulle fonti.
- Renderer: `js/pages/reading-detail/extra-count-forecasts.mjs`, integrato nella shell e nelle tabelle esistenti. Parate squadra nella colonna Squadre e partita; falli e contrasti nella sezione Rischio alto.
- Per compattezza si mostra una sola soglia per soggetto/statistica: la più bassa tra le quote archiviate aperte con almeno 1,10. È una regola di esposizione delle stime, non un criterio di approvazione. Le altre soglie calcolate rimangono nell'archivio tecnico.
- Il renderer rifiuta stime dopo il calcio d'inizio, per gare concluse/live, quando cambia data/orario o quando l'undici canonico è diverso da quello usato nel calcolo. Non ricalcola nulla nel browser.

## Verifiche locali

`node scripts/test-extra-count-forecasts.cjs` verifica probabilità, soglie GT/GTE, null contro zero, campione minimo, cutoff, identità ambigue, quote originali e isolamento operativo. `node scripts/check-extra-count-forecasts.cjs` controlla le dieci fixture a 1440/390 px, righe preliminari non selezionabili, pulsanti esistenti, disposizione delle colonne, assenza di overflow e di provenienza pubblica. Verifica anche scadenza, cambi dell'undici e hash invariati di 42 file protetti. Evidenze in `output/extra-count-forecasts/`.

Prima ricalcolata locale: 494 probabilità di contratto disponibili, 2663 astensioni, 10 stime individuali portiere soltanto tecniche. Il totale include tutte le soglie quotate ed è distinto dal numero di righe mostrate.

Il test legacy `scripts/test-reading-prediction-v2.mjs` fallisce sull'intestazione attesa `Probabili ammoniti`. La modifica a `readings.js` in questa attività riguarda soltanto le versioni degli import, non il renderer V2 o le intestazioni: limite preesistente registrato, senza modifica del test per nasconderlo.
