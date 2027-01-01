# Direzioni d'attacco e distribuzioni dei tiri Serie A 2026/27

## Presentazione attuale: campi interattivi

Le tabelle iniziali sono state sostituite da un campo grafico compatto condiviso tra schede squadra e Letture. Tre bottoni selezionano Fasce d'attacco, Provenienza dei tiri e Zone di tiro; A favore/Contro cambia la serie dei tiri. Una sola delle cinque viste è visibile per pannello. Fasce con corsie e frecce, provenienza in tre settori laterali, zone rappresentate nelle aree del campo. Contro è disabilitato sulle fasce d'attacco, con N/D esplicito. Area di rigore sempre distinta dall'area piccola.

Stessi valori e cutoff della versione iniziale, nessuna nuova acquisizione e nessuna modifica ai dati. Pulsanti nativi con stato aria-pressed, descrizioni accessibili dei grafici con percentuali, gestione indipendente delle due squadre e rimozione dei listener al cambio della Lettura. Solo CSS e cache dei 21 shell pertinenti rigenerati, senza invocare builder dati o motori.

Aggiornamento locale al 1 gennaio 2027, nessun commit/push/deploy.

## Acquisizione

Verificata nel browser la [tabella stagionale WhoScored](https://it.whoscored.com/regions/108/tournaments/5/seasons/11126/stages/25518/teamstatistics/italia-serie-a-2026-2027), stagione selezionata 2026/2027. Acquisite tutte le 20 identità dai link squadra della tabella, associate esplicitamente agli ID canonici (Milan = AC Milan, Parma = Parma Calcio 1913). Nessun lookup approssimativo.

- `stage-touch-channels`: Fasce d'attacco, Totale.
- `stage-attempt-directions`: Provenienza dei tiri, Totale/A favore e poi Totale/Contro.
- `stage-attempt-zones`: Zone di tiro, Totale/A favore e poi Totale/Contro.

Le cinque serie sono disponibili per tutte le 20 squadre. Percentuali intere esattamente come visualizzate, senza rinormalizzare i totali 99/101. Le percentuali descrivono distribuzioni, non volumi assoluti o probabilità di segnare. Per le zone, l'area piccola è separata dalla restante area di rigore. Nessuna inversione automatica di sinistra/destra nei valori Contro.

Le fasce d'attacco non espongono Contro nella tabella stagionale. Verificato anche il [pannello squadra Atalanta](https://it.whoscored.com/teams/300/statistics/italia-atalanta): Tocchi di palla / Fasce d'attacco offre Totale/Casa/Trasferta; Tiri offre A favore/Contro. Non confondere le due metriche. Fasce subite conservate `null` e mostrate N/D, senza derivarle dai tiri.

## Catena dei dati

- Fonti interne: `data/sources/serie-a-attack-directions-2026-27.json`, `serie-a-shot-distributions-2026-27.json`.
- Builder: `scripts/build-serie-a-attack-directions.cjs`, richiamato dal build sito nelle viste pertinenti.
- Proiezione descrittiva: `data/generated/serie-a-attack-directions-2026-27.json`, con identità canoniche e cinque serie osservate; nessun URL/provider pubblico nel componente.
- Componente condiviso: `js/components/serie-a-attack-directions.mjs`.
- Consumer: pagine squadra e Analisi tattica delle Letture Serie A; gli altri tornei restano invariati.

Nessuna modifica ai profili storici consumati dai motori, formule, previsioni, mercati o quote. Le Letture future usano le osservazioni dal 1 gennaio; le fixture precedenti, iniziate o concluse non ricevono lo snapshot corrente. I riferimenti storici restano indicativi e distinti. Le future senza data mostrano la data di osservazione esplicita. Se manca lo snapshot corrente, N/D senza ripiego sulle direzioni previsionali.

## Verifiche

- `node scripts/test-serie-a-attack-directions.mjs`: PASS, 20 identità, 100 serie, percentuali esatte, cutoff, N/D contro e zeri, separazione dalle previsioni, assenza di provenienza pubblica.
- `node scripts/check-serie-a-attack-directions.cjs`: PASS, 62 verifiche reali a 1440/390 px e due casi a 320 px: 20 pagine squadra e 10 Letture MD17. Tutte le cinque viste controllate tramite click, passaggi A favore/Contro e ritorno alle fasce via tastiera. Percentuali e stato dei bottoni esatti, un solo campo visibile, nessun errore JavaScript o overflow. Screenshot desktop/mobile ispezionati; evidenze attuali `pitch-browser-checks.json` e `pitch-*.png` in `output/attack-directions-2027-01-01/`. Le evidenze senza prefisso pitch conservano l'iterazione iniziale a tabelle.
- Impronte SHA-256: 30 file protetti invariati (previsioni, profili operativi e Schedine).
- `node scripts/test-reading-shared-data.mjs`: PASS, 220 ricostruzioni esatte e 27 blocchi verificati.
- `node scripts/test-reading-browser-data.mjs`: PASS, 220 fixture attive, previsioni/contratti/cataloghi preservati.
- `node scripts/test-package-pages.cjs`: PASS; nuove dipendenze aggiunte al registro delle proiezioni runtime obbligatorie.
- `node scripts/test-reading-detail-internals.mjs`: FAIL prima dei controlli tattici, alla riga 15: attesa `Tiri previsti</dt><dd>—` nel markup giocatori. Modulo giocatori estraneo a questo aggiornamento e non modificato.
- `node scripts/team-pages/test.js`: FAIL prima dei controlli sulle direzioni, alla riga 43: `atalanta: expectedGoals 2026/27 non aggregato` (valore null già presente). Nessun valore statistico è stato inventato per soddisfare l'attesa; aggiornati soltanto i contratti del test relativi alla nuova presentazione delle direzioni.

Eseguiti build presentazione delle Letture MD17 e delle 20 pagine squadra. I due report prospettici aggiornati incidentalmente dall'hook generale del build squadra sono stati ripristinati esattamente allo stato iniziale; nessun nuovo dato del modello promosso. Modifiche precedenti dell'utente preservate.
