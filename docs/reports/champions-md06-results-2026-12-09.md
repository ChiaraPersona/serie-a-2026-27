# Champions MD6: gare concluse dell'8 dicembre 2026

Aggiornamento locale dei nove referti: Viking-Feyenoord 3-2, Villarreal-Sabah 4-2, AEK-Galatasaray 3-3, Roma-Sporting 0-0, Aston Villa-PSG 1-1, Barcelona-Manchester City 2-1, Bayern-Slavia 3-5, Manchester United-Leipzig 1-1, Napoli-Club Brugge 2-1. Punteggi corroborati dalla pagina UEFA https://www.uefa.com/uefachampionsleague/news/02a8-2174c9e9019d-f909a77bd77a-1000--2026-27-champions-league-all-the-league-pha/ .

Aggiornati risultati canonici, calendario, classifica calcolata sui risultati, statistiche di squadra, statistiche individuali e proiezioni Lettura/Schedina. Calendario: 99 gare concluse. Nove gare del 9 dicembre e tutte le fixture estranee conservate. Acquisizione ESPN tramite ID squadra esatti; manifest e referti compressi in `data/raw/champions-results/2026-12-09/`. Nessuna formazione ufficiale prepartita aggiunta retroattivamente; undici osservati conservati nei referti.

276 presenze osservate. Cinque identita non risolte restano solo nei referti con provider ID, senza attribuzione canonica: Junior Almeida (Sabah), Alexey Batrakov (Galatasaray), Noah Codjo-Evora (Bayern), Emmanuel Dennis Ayaosi (Slavia), Costantino Favasuli (Napoli). Minuti stimati sul tempo regolamentare; dati assenti mantenuti mancanti.

Tra i suggerimenti pubblicati: 87 esiti positivi, 61 negativi, 2 non verificabili, 2 esclusi. Verifica statistica dei contratti, nessuna liquidazione certificata o sostituzione retroattiva. Quote, scenari, individuali previsionali, catalogo Schedina, database prepartita e ipotesi ammoniti invariati rispetto alla baseline. Statistiche domestiche e squadre estranee invariate. Conservate le quattro modifiche JavaScript gia presenti all'inizio.

Verifiche superate:
- `test-champions-md06-results.cjs`: nove referti, riconciliazioni individuali/squadra, fixture estranee, presenze canoniche, hash delle previsioni e quote.
- `test-champions-data-refresh.cjs`, `test-champions-team-history.cjs`, `test-champions-player-statistics.mjs`.
- Build `--presentation-only --champions-pages-only --matchday 6`, catture prospettiche disattivate; ripristinati gli effetti collaterali descrittivi estranei e le ipotesi ammoniti prepartita.
- `check-champions-md06-results.cjs`: tutte le nove Letture a 1440 e 390 px, risultato finale corretto, nuove giocate disabilitate; Schedina coerente coi referti, nessun errore JavaScript o overflow, nessuna sezione fonti pubblica nelle Letture.
- `git diff --check`.

Il test storico `test-champions-md06-schedina.cjs` fallisce su `catalog.reconstruction.liveInformationUsed`: il campo reconstruction era gia assente nel catalogo della baseline. Il catalogo non e stato modificato; il test di integrita dedicato e la verifica browser dei contratti passano.

Evidenze: `output/champions-md06-results/integrity.json`, `output/champions-md06-results/report.json`, screenshot nella stessa cartella. Nessun commit, push o deploy.
