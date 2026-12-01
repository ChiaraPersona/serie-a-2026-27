# Individuali Coppa e ufficiali Inter–Genoa

## Risultato

La Coppa ora riusa `md06-player-forecast-integration` per shortlist, minuti, stabilità, outsider, soglie e contratti. Dopo l'import degli ufficiali: 32 individuali ammessi dal controllo sportivo, 31 con quota riconciliata e uno senza quota compatibile (Sarr, solo archivio tecnico). Pubblicati 11 individuali Inter–Genoa, 11 Como–Cremonese e 9 Juventus–Sassuolo. Lettura e Schedina consumano gli stessi contratti e selection ID; i pulsanti condividono il contesto Coppa della schedina personale.

Le probabilità del singolo restano in `individualReference`. Probabilità, quota equa ed EV del DUO restano null; sostituto e pali/traverse rimangono espliciti. Nessun peso, formula, soglia o criterio del selettore Serie A è stato modificato.

## Correzione del selettore di partita

Il precedente adattatore pubblicava le righe `qualifies` del confronto EV del motore, saltando la selezione finale Serie A. Per questo la vittoria Genoa a quota 14, pur avendo circa 11% di probabilità, compariva tra le proposte.

Ora i contratti canonici passano da `canonicalLeg`, `annotateCatalogMatches` e `annotateSuggestedForecasts` con il confronto prudenziale delle alternative già usato dalla Serie A corrente. Il Genoa vincente è escluso dalle proposte per `NOT_COHERENT_WITH_PREVALENT_SCENARIO` e `SPORTS_SUPPORT_BELOW_MARKET_STANDARD`; rimane nel confronto tecnico. Il catalogo conta 38 selezioni pubblicate complessive: 31 individuali e 7 di partita. Il selettore Serie A può conservare esiti coerenti con EV negativo: tali EV restano visibili e non vengono corretti artificialmente.

## Ufficiali

Fonte canonica: `data/sources/coppa-official-lineups-2026-27.json`, trascrizione del testo utente. Entrambi gli undici, 25 riserve, moduli, numeri e allenatori sono conservati. I 47 ID sono verificati sul registro dei club e sulle rose archiviate; sono stati acquisiti 27 ulteriori snapshot statistici. Un dato storico mancante rimane sconosciuto.

Il registro condiviso acquisisce oct-1 con 22 ID e `exactIdsOnly`. Nessun fallback per nomi è ammesso per questa fixture. Carlos Augusto, Jones e Havel non sono selezionabili; le precedenti proposte sono conservate in `official-nonstarter-markets.json` e nella fotografia tecnica precedente agli ufficiali. Il ricalcolo usa solo oct-1: i due scenari delle altre partite sono identici alla fotografia iniziale.

Il modello ufficiale indica Inter 75,2613%, pareggio 14,1038%, Genoa 10,6348%. Sono stime preliminari, non probabilità calibrate per la Coppa. Quote conservate dallo snapshot del 1 dicembre alle 17:48 Europe/Rome.

## Verifiche

- Eseguiti `scripts/apply-official-starter-policy.js` e build del sito in modalità `--presentation-only --betting-page-only --matchday 14`, oltre al builder Coppa con `--fixtures oct-1`.
- `test-coppa-official.cjs`: 22 titolari, 25 riserve, identità esatte, archivio esclusi, rimozione delle vecchie selezioni/MyCombo, scenari estranei e archivi Serie A/Champions invariati.
- `test-coppa-readings.cjs`: tre letture, desktop/mobile, undici e panchine ufficiali, catalogo condiviso, storico recente, nessun errore JavaScript o overflow.
- `test-coppa-schedina.cjs`: stessi criteri e soglie della Serie A, quote e contratti esatti, Genoa vincente escluso, andata/ritorno delle selezioni tra Schedina e Lettura, persistenza e isolamento da Serie A.
- Superati `test-official-starter-policy.cjs`, `test-personal-betslip.mjs` e `test-schedina-loading.mjs`.
- La suite storica `test-md06-suggested-forecasts.js` fallisce su un contratto di Mastantuono assente nello snapshot Serie A disponibile. Test, selettori condivisi, archivio MD6 e quote Serie A non sono stati modificati da questo lavoro; la verifica corrente di Coppa usa gli stessi selettori direttamente.

Modifiche CSS esterne a questa richiesta, rilevate nel checkout condiviso, sono state preservate.
