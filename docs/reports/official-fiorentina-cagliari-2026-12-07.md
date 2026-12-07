# Fiorentina–Cagliari: formazione ufficiale MD14

Aggiornamento locale del 7 dicembre 2026, limitato a `fiorentina-cagliari-2026-27-md-14`.

Acquisite le due immagini dell'utente in `data/raw/lineups/user/2026-12-07-fiorentina-cagliari/`. La fonte canonica `data/sources/official-lineups-2026-27.json` contiene 22 titolari identificati, Fiorentina 4-3-3 e Cagliari 4-3-2-1, e rispettivamente 11 e 15 riserve con i numeri forniti. Corduneanu R. (78) e Mazzeo B. (72) rimangono senza ID verificato; nessun dato statistico è stato inventato. Conservato Pote come nome mostrato, collegato all'ID canonico `goncalves-p`.

Eseguiti il builder previsionale esistente per la sola fixture, l'integrazione dei mercati individuali e la riconciliazione dei contratti DUO. Invariati motori, formule, pesi e criteri di ammissione; nessuna acquisizione di nuove quote.

Escluse e conservate nell'archivio tecnico tre selezioni non più operative:

- Alieu Njie e suo eventuale sostituto: 1+ tiri in porta, pali e traverse inclusi.
- Alieu Njie e suo eventuale sostituto: 2+ tiri.
- João Mário e suo eventuale sostituto: 1+ tiri.

Il catalogo passa da 86 a 83 selezioni, di cui 10 individuali. Nessuna nuova alternativa è stata ammessa. Quote, soglie e modificatori delle selezioni conservate verificati. Tutti i mercati operativi rimasti superano la policy dei titolari; le selezioni salvate escluse vengono eliminate dalla Schedina personale e non possono essere riaggiunte.

Eseguiti `scripts/apply-official-starter-policy.js`, build sito mirati per Lettura e Schedina e preparazione dei payload condivisi. Ripristinati gli effetti collaterali delle proiezioni estranee. Confronti esatti confermano invariati pronostici, cataloghi, formazioni ufficiali, Letture e directory delle altre fixture.

Verifiche superate:

- `scripts/test-official-fiorentina-cagliari-2026-12-07.cjs`.
- `scripts/test-official-starter-policy.cjs` e `scripts/test-personal-betslip.mjs`.
- `scripts/test-reading-shared-data.mjs`: 242 ricostruzioni esatte, 25 blocchi verificati.
- `scripts/check-official-fiorentina-cagliari-2026-12-07.cjs`: Lettura e Schedina a 1440/390 px; 22 titolari, 26 riserve e numeri verificati; nessun errore JavaScript o overflow della pagina.
- `git diff --check`.

Baseline, audit e screenshot in `output/official-fiorentina-cagliari-2026-12-07/`. Nessun commit, push o deploy eseguito per questo aggiornamento. Il precedente commit `ad0e079d7` resta locale: il push è ancora in attesa della conferma richiesta dalla revisione automatica.
