# Schedina e rifiniture delle Letture

La schedina è disponibile in `schedina.html?competizione=coppa-italia&turno=ottavi`, collegata dall'indice Schedina. Fixture consentite: oct-1, oct-4, oct-6.

`scripts/build-coppa-schedina.cjs` riusa esclusivamente le righe `qualifies` di `predictMatch`, conservandone probabilità, sensibilità, EV e soglie. Verifica evento, squadre, kickoff, mercato, selezione e quota mediante gli ID provider della mappatura canonica. Non aggiunge mercati individuali, probabilità DUO o sostituzioni. La policy attuale esclude gli Under e la doppia chance 12. Il catalogo è preliminare: 4 selezioni Inter–Genoa, 0 Como–Cremonese, 1 Juventus–Sassuolo. Il campione Como–Cremonese non supera il controllo esistente di completezza; nessuna selezione forzata.

Le quote appartengono allo snapshot `2026-12-01T16:48:54.673Z` (17:48 Europe/Rome). Il tentativo di aggiornamento della pagina Sisal ha restituito timeout DevTools; la richiesta diretta all'endpoint pubblico ha restituito HTTP 403. Non sono state sostituite né dichiarate attuali le quote archiviate. L'orario e il carattere preliminare sono visibili nella pagina. Fonti e URL rimangono nei dati interni.

Il costruttore personale condivide i controlli esistenti, con un contesto Coppa distinto dalla Serie A e dalla Champions. La quota combinata resta un prodotto teorico; non certifica la combinabilità bookmaker. Le selezioni si possono aggiungere e rimuovere; la persistenza e l'isolamento tra competizioni sono verificati.

Nelle tre Letture sono stati rimossi il riquadro aggiuntivo della Cremonese, la frase di accompagnamento delle probabili formazioni e il testo sul regolamento nello Scenario. Dati e stato probabile restano conservati. Ogni tabella delle ultime cinque gare ora include una breve lettura dei risultati, della continuità realizzativa e delle porte inviolate, ricavata dagli stessi incontri mostrati.

Verifiche superate:

- `scripts/test-coppa-readings.cjs`: tre fixture, 390/1440 px, formazioni, rimozioni, commenti recenti, dati e nessun overflow.
- `scripts/test-coppa-schedina.cjs`: contratti esatti, criteri del motore, 390/1440 px, orario visibile, selezione/rimozione e salvataggio, isolamento Serie A, collegamenti.
- `scripts/test-schedina-loading.mjs`: caricamento e indice aggiornato a 20 schede.
- `scripts/test-reading-bookings.mjs`: regressione del componente condiviso.

Il commit precedente `b2e43493e` è stato inviato a origin/main prima di queste richieste. Queste modifiche successive restano locali.
