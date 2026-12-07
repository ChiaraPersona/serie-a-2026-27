# Risultati Serie A del 6 dicembre 2026

Aggiornamento locale del 7 dicembre. Nessun commit, push o deploy.

| Fixture | Risultato | Giocatori con statistiche | Tiri | Tiri in porta |
|---|---|---:|---|---|
| Genoa–Torino | 2–2 | 30 | 12–15 | 3–4 |
| Juventus–Udinese | 4–0 | 32 | 16–4 | 6–0 |
| Lazio–Atalanta | 2–2 | 31 | 15–14 | 5–8 |
| Milan–Parma | 1–0 | 32 | 19–4 | 4–0 |

Referti finali StatMuse: match ID 112213, 112207, 112210, 112211.
HTML conservati in `data/raw/results/serie-a/2026-12-06/`.
Importati risultati, marcatori/autogol, cartellini, sostituzioni e statistiche individuali e di squadra. Riconciliati tiri, tiri in porta, falli e pali/traverse. I titolari osservati coincidono con gli undici ufficiali prepartita.

Aggiornati calendario, classifica, statistiche delle otto squadre e dei giocatori, leaderboards, storico, proiezioni Lettura e archivio Schedina. Le quattro fixture sono concluse e le relative selezioni non sono operative. Nessun ricalcolo dei pronostici prepartita e nessuna nuova selezione retroattiva. I referti costituiscono verifiche statistiche, non liquidazioni certificate dal bookmaker.

Pietro Pellegri nel referto Torino non dispone di un collegamento verificato alla rosa canonica corrente: il dato osservato resta archiviato con `playerId: null`, senza attribuzioni inventate.

Preservato il lavoro contemporaneo dell'altra chat su Venezia–Sassuolo, come richiesto dall'utente. Il confronto dei pronostici, Letture e cataloghi esclude soltanto quel record; gli altri record restano identici alla baseline. Preservate quote e fixture estranee all'importazione dei risultati.

Verifiche superate:

- `node --experimental-require-module scripts/test-results-md14-sunday-2026-12-07.cjs --preserve-concurrent-venezia`
- Build sito `--presentation-only --matchday 14`, runtime Node Codex. Ripristinati gli effetti collaterali fuori ambito; preparazione dei payload Lettura completata.
- `node scripts/test-reading-shared-data.mjs`: 242 ricostruzioni esatte e 25 blocchi verificati.
- `node scripts/check-results-md14-sunday-2026-12-07.cjs`: Home, quattro Letture e Schedina a 1440 e 390 px, nessun errore JavaScript o overflow, selezioni concluse disabilitate.
- `git diff --check`.

Baseline, riepilogo d'importazione e screenshot: `output/md14-results-sunday-2026-12-07/`.
