# Punti deboli e matchup: revisione dei contenuti

Revisione locale del 31 dicembre 2026, condivisa da tutte le Letture Serie A e Champions. Nessun commit, push o deploy. Nessuna nuova acquisizione esterna: rivalutati i riscontri già archiviati, con le rispettive date originali di disponibilità. Il registro delle evidenze conserva la verifica al 22 dicembre; la data di revisione editoriale non aggiorna la freschezza dei fatti.

## Cosa cambia

- Un conteggio di tiri, un cross senza lato o un gol non bastano a identificare una criticità tattica. Rimossi dalla sezione sia i volumi generali presentati come problemi sia il fallback sui volumi di attacco/difesa.
- Riesaminati tutti i 128 riscontri qualitativi. Il registro interno `data/sources/tactical-mechanism-review-2026-27.json` collega gli ID originali a meccanismi espliciti. L'impronta di squadra, tipo, categoria, testo, fixture e data impedisce di riutilizzare la classificazione se cambia il riscontro. Le cronache con sole etichette di tiro restano negli archivi e non generano meccanismi.
- I problemi restano consultabili anche senza un collegamento all'avversaria. Gli episodi isolati sono esclusi dalla sezione; i soli campioni documentati come ricorrenti, con almeno due fixture distinte, conservano il loro perimetro originale.
- Il matchup richiede lo stesso meccanismo documentato in entrambe le squadre. Il testo mostra il problema, il riscontro sull'avversaria e il possibile collegamento. Nessuna deduzione di lato da cross generici e nessuna equivalenza automatica fra punizioni, corner, gioco aereo, respinte e seconde palle.
- Stessa stagione e competizione, disponibilità precedente alla fixture, esclusione della gara stessa, ciclo tecnico e finestra di 60 giorni rispetto alla gara. Per le future senza data resta il riferimento datato esplicito. Nei due spazi esistenti hanno precedenza i problemi con un collegamento documentato all'avversaria, poi gli altri problemi per recenza.
- In assenza di riscontri sufficienti: problemi N/D o matchup non confermato. Nessun riempimento generico e nessuna affermazione che una squadra sia priva di difficoltà.
- Registro di revisione e fonti restano interni al pacchetto. Nessuna sezione pubblica sulle fonti. Layout e CSS preservati.

## Esempi verificati

**Bologna–Juventus, MD17.** Escluso l’episodio contro la Fiorentina sulla destra difensiva del Bologna: riguarda una sola gara. Nessun abbinamento ai cross della Juventus senza lato noto. In assenza di una criticità pluripartita documentata compare N/D.

**Fiorentina–Lazio, MD17.** Conservata la criticità sulla destra della Lazio sostenuta dal campione delle prime 14 giornate. Esclusa la ripartenza subita dalla Fiorentina contro il Bologna all’87: un singolo episodio non dimostra una debolezza ricorrente. Nessun matchup pubblico.

## Verifiche

- `node scripts/test-current-tactical-evidence.cjs`: validazione dei registri, impronte, esclusione dei semplici contesti di tiro, build idempotente e integrità di 44 archivi operativi.
- `node scripts/test-reading-tactical-matchups.mjs`: 380 fixture Serie A e 144 Champions, cutoff, esclusione target/futuro, assenza di fallback storico o da volumi, meccanismi differenti, cross senza lato, competizioni separate, scadenza rispetto alla fixture, corrispondenza fra problema mostrato e riscontri delle due squadre, N/D e zero distinti, escaping.
- `node scripts/check-reading-tactical-matchups.cjs`: 15 stati reali a 1440, 390 e 320 px, inclusi Bologna–Juventus, il collegamento Fiorentina–Lazio, riferimenti futuri e Champions. Nessun overflow o errore JavaScript; conservati i riepiloghi delle giornate ritirate. Per Edge è stato necessario eseguire il controllo fuori dal sandbox, perché il processo si chiudeva all'avvio.
- `node scripts/prepare-pages-readings.cjs`, `node scripts/test-reading-shared-data.mjs`, `node scripts/test-package-pages.cjs`: ricostruzioni esatte e dipendenze pubbliche/interne verificate.

Evidenze locali: `output/reading-tactical-matchups-2026-12-31/coverage.json`, `browser-check.json` e screenshot desktop/mobile nella stessa cartella. La copertura riporta tutte le fixture, comprese quelle storiche con N/D e quelle future con riferimento datato: i conteggi non rappresentano partite indipendenti né una validazione predittiva.

I file dei motori, le previsioni, i mercati, le quote e le formazioni non vengono modificati da questa revisione. Durante il lavoro sono comparse modifiche parallele alle proiezioni Lettura relative agli xG storici (`refresh-reading-history-xg`); sono state preservate e non fanno parte di questa revisione.

## Presentazione finale: soli problemi documentati

Su richiesta successiva, la sezione pubblica mostra soltanto i problemi documentati delle due squadre, con date e limiti dei riscontri. Rimossi dal rendering matchup, ipotesi, confronto con l’avversaria, messaggi di mancato abbinamento e note sugli accoppiamenti delle formazioni. Titolo: "Problemi documentati". Il registro e gli abbinamenti tecnici restano interni; nessuna modifica ai calcoli previsionali. Se mancano problemi documentati resta N/D. Verifiche aggiornate per l’assenza di ipotesi in tutte le fixture e nei 15 stati browser.

## Criterio finale: criticità su più gare

La sezione accetta soltanto riscontri qualitativi con meccanismo verificato, scope `recurring` e almeno due fixture canoniche distinte nel campione. Una valutazione circoscritta a una gara viene esclusa anche se descrive più azioni o più gol. Raggruppare più record `single-match` sotto la stessa categoria o lo stesso meccanismo non li promuove automaticamente a criticità ricorrente. I testi pubblici non contengono cronache di episodi isolati.

Dei 65 riscontri qualitativi difensivi attualmente archiviati, 61 sono relativi a una singola partita e vengono esclusi. Restano quattro riscontri pluripartita: copertura della destra di Lazio e Roma, transizioni con distanze e riferimenti sull’uomo della Roma, difficoltà del Milan contro difese schierate. Restano validi cutoff, competizione, stagione, recenza e ciclo tecnico: il fatto che il riscontro sia ammesso non lo rende disponibile in ogni fixture.

L’archivio Champions attuale contiene soltanto criticità relative a singole gare: quindi la sezione mostra N/D, senza inventare tendenze o cancellare gli originali interni. Il criterio si applica al renderer condiviso di tutte le 380 fixture Serie A e 144 Champions. Test aggiunti per episodi singoli, doppioni della stessa fixture, raggruppamenti di episodi e regressione Lazio/Fiorentina. Previsioni e dati canonici invariati.
