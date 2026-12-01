# Completamento Letture Coppa Italia

Ambito: oct-1 Inter–Genoa, oct-4 Como–Cremonese, oct-6 Juventus–Sassuolo. Modifiche locali; undici probabili, nessuna selezione operativa aggiunta.

## Dati recuperati

- 66 identità verificate contro le rose correnti, con numero di maglia e aggregati individuali 2026/27. Gli alias espliciti sono in `data/sources/coppa-player-aliases-2026-27.json`. Snapshot, URL, timestamp e hash in `data/raw/coppa-players/2026-12-01/individual-manifest.json`.
- Cremonese: calendario e 14 referti di Serie B. Totali riconciliati: 175 tiri, 55 SOT, 60 corner, 149 falli e 22 gialli. Dati normalizzati in `data/normalized/cremonese-season-evidence-2026-27.json`; manifest dei referti nella stessa cartella raw. Le statistiche avanzate restituite come zeri non supportati non vengono importate come osservazioni.
- Due precedenti Como–Cremonese recuperati dall'archivio canonico Serie A 2025/26: 1–1 il 27 settembre 2025, 1–4 il 24 maggio 2026.
- Campioni arbitrali 2026/27 di Serie A e Serie B: Crezzini 8 gare, Allegretta 7, Di Marco 7. Calciotel per cartellini, espulsioni e rigori; StatCaddie per falli e riscontro. Manifest e copie compresse in `data/raw/coppa-referees/2026-12-01/`. Il conteggio dei secondi gialli viene riconciliato senza duplicarlo. Il dettaglio diretto/secondo giallo rimane sconosciuto dove non esposto.

## Previsioni e limiti

Il motore esistente riceve gli aggregati individuali e i volumi correnti della competizione corretta. `currentTeamVolume` accetta un selettore di competizione con default Serie A invariato; formule, pesi e regole restano invariati. I campioni arbitrali sono descrittivi e non introducono coefficienti nuovi nel ranking. I possibili ammoniti sono limitati agli undici probabili e hanno un indice comparativo, non una probabilità calibrata.

Restano mancanti la confidenza calibrata per Coppa, gli xG/xGOT correnti della Cremonese, i minuti per singola gara nei referti che non li espongono, i tassi per 90 minuti dei giocatori con zero minuti correnti e i dettagli storici non osservati. Zero presenze documentate resta zero, senza inventare tassi.

## Verifiche

- `scripts/test-coppa-readings.cjs`: sei viste 390/1440, tutte le formazioni, logo, dati stagionali, ranking, campioni arbitrali e precedenti; nessun errore JavaScript o overflow. Controllo di regressione Serie A incluso.
- `scripts/test-current-sot-volume.cjs`: superato; cutoff, storico immutato e trattamento mancanti.
- `scripts/test-reading-bookings.mjs`: superato; filtri e ranking condiviso.
- Controllo Serie B dedicato: 14 gare, SOT correnti 55/14, nessuna inclusione con selettore Serie A; 66 identità uniche nelle rispettive fixture e aggregati presenti.

Rimossi i due blocchi indicati negli screenshot. Fonti e provenienza conservate internamente e non mostrate nella pagina pubblica.
