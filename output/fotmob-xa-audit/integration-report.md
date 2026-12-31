# Assist nei Ritardi: integrazione locale

Verificata il 30 dicembre 2026. Nessun commit, push o deploy.

## Comportamento

- Tre categorie: Gol, Assist, Cartellini; sei profili ciascuna nella 17a giornata.
- Assist: ritardo documentato e data dell'ultimo assist; minuti, xA totali e occasioni create nella finestra delle ultime 3-5 presenze senza assist, con almeno 180 minuti.
- xA utilizzati per ordinare solo se noti in ogni presenza della finestra. Un valore mancante lascia totale e segnale null/N/D, senza somma parziale. Le finestre N/D seguono quelle complete; quelle complete con xA zero sono escluse.
- Assist/minuti mancanti o partecipazione sconosciuta interrompono lo storico. Le assenze documentate non incrementano il ritardo. Nessun uso di gare iniziate/concluse della giornata di destinazione.
- Fonti e dati provider restano interni. Nessuna probabilita, quota o selezione operativa aggiunta.

## Identita e copertura

- 160 referti, giornate 1-16; 518 collegamenti giocatore/squadra espliciti verificati. Nessun lookup approssimativo nel consumer.
- Due identita prive di ID canonico verificabile escluse: Javison Idele (Atalanta), Matteo Papaccioli (Como).
- Due assist discordanti restano null: Josh Doig, Sassuolo-Lazio MD9; Lassana Coulibaly, Torino-Lecce MD11. I valori originari di entrambe le osservazioni sono conservati nel registro.
- I minuti della categoria Assist provengono dallo stesso snapshot degli assist e degli xA. Le differenze di minutaggio rispetto agli altri referti sono documentate in canonical-player-check.json; i minuti canonici delle altre categorie non sono stati modificati.

## Profili Assist attuali

| Giocatore | Presenze senza assist | Minuti nella finestra | xA nella finestra |
|---|---:|---:|---:|
| Noa Lang | 4 | 294 | 1.23 |
| Romano Schmid | 7 | 421 | 1.18 |
| Nicolò Cambiaghi | 5 | 389 | 1.15 |
| Nicolò Zaniolo | 3 | 261 | 0.90 |
| Matìas Soulè | 6 | 311 | 0.87 |
| Billy Gilmour | 13 | 397 | 0.82 |

## Verifiche superate

- test-serie-a-assist-observations.cjs: riproduzione dai 160 raw archiviati, ID canonici univoci, rifiuto di identita/data/punteggio errati e conservazione dei mancanti/disaccordi.
- test-schedina-delays.mjs: reset, dati mancanti, ordinamento delle finestre complete/N/D, cutoff, titolari e subentranti storici, assenze, indipendenza da Gol/Cartellini.
- test-schedina-loading.mjs: indice, archivio, caricamento e policy ufficiali.
- Build sito: --presentation-only --betting-page-only --matchday 17, con acquisizioni prospettiche disabilitate.
- check-schedina-delays.cjs: desktop 1440px e mobile 390px, 18 schede, nessun errore JavaScript o overflow, archivio concluso bloccato.
- Caso xA incompleto simulato esclusivamente nel browser, verificato come N/D su entrambe le risoluzioni. Service worker disabilitato nel test per rendere intercettabile la simulazione; nessuna modifica a sw.js.
- Confronto della proiezione prima/dopo: categorie Gol e Cartellini identiche.
- Hash di 1.617 file protetti: nessuna modifica a dati canonici, pronostici, quote e archivi preesistenti. Unica differenza attesa: la nuova fonte assist, aggiornata per conservare i due disaccordi come null.

## Evidenze visuali

- Desktop: ../schedina-ritardi/cards-assists-1440.png
- Mobile: ../schedina-ritardi/cards-assists-390.png
- N/D desktop: ../schedina-ritardi/assist-missing-xa-1440.png
- N/D mobile: ../schedina-ritardi/assist-missing-xa-390.png

## File e manutenzione

- Fonte: data/sources/serie-a-assist-observations-2026-27.json
- Identita: data/sources/serie-a-assist-player-identities-2026-27.json
- Originali: data/raw/serie-a-assists/2026-12-30/
- Importatore offline: scripts/import-serie-a-assist-observations.cjs
- Builder: scripts/build-schedina-delays.mjs
- UI: js/pages/betting-delays.mjs
- Proiezione: data/generated/schedina-ritardi-2026-27.json
- Documentazione: docs/schedina-ritardi.md

La copertura importata termina alla giornata 16; l'importatore usa lo snapshot locale gia acquisito e non aggiunge una raccolta automatica FotMob.
