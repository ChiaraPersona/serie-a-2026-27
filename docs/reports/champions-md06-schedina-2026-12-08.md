# Champions MD6 — Letture e Schedina, 8 dicembre 2026

Aggiornate le 18 Letture dell'8–9 dicembre con il builder condiviso e il modello Opta esistenti. Aggiunto il catalogo Schedina MD6: 175 selezioni preliminari di squadra e partita, nessuna selezione individuale e nessuna approvazione statistica automatica. Mancano undici specifici MD6: i precedenti restano riferimenti provvisori datati. Le quote sono quelle dello snapshot Sisal interno già disponibile, senza nuova acquisizione.

Il nuovo adattatore riusa il catalogo risultati estratto senza modifiche dal builder MD4, le regole di pubblicazione, il modello discreto dei volumi e la policy risultati esistenti. Conserva soglia minima 1,08, esclusione X secca, contratti provider esatti e N/D per probabilità congiunte non validate. Nessuna modifica a formule, pesi o criteri di approvazione. Rifiuta fixture iniziate o concluse.

Collegati elenco Schedina, workspace MD6 e pronostici nelle Letture. Il registro ufficiale continua ad applicarsi attraverso il servizio dati; nessun nuovo undici ufficiale è stato acquisito.

## Verifiche dati

- `node scripts/test-champions-md06-schedina.cjs`: 18 fixture, 175 selezioni, contratti e quote esatti, zero individuali, 72 scenari estranei identici a HEAD.
- `node scripts/test-champions-md06-referees.cjs`: 18 designazioni, 90 precedenti, medie e N/D coerenti.
- Test BetSelection e schedina personale superati.
- Build sito mirato Champions MD6 completato.
- `test-champions-no-draw.mjs` fallisce sul confronto storico dei giocatori MD4 con l'archivio del 2 novembre. Il catalogo MD4 non è stato modificato; il test mirato MD6 verifica l'esclusione della X e i contratti attuali.

## Verifiche desktop e mobile

`node scripts/check-champions-md06-schedina-browser.cjs`: 18 Letture e Schedina a 1440/390 pixel, valori scenario, riferimenti provvisori, conteggi sincronizzati, persistenza selezione fra Schedina e Lettura, card archivio MD6, assenza di errori JavaScript, overflow e pannelli pubblici di provenienza. Evidenze locali in `output/champions-md06-schedina/`.

L'avvio Edge nel sandbox fallisce: verifica eseguita con l'esecuzione autorizzata fuori sandbox. I controlli verificano coerenza e presentazione; non certificano accuratezza predittiva o liquidazione bookmaker.
