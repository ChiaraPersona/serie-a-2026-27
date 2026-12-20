# Risultati e coordinate Serie A, giornata 16

Aggiornamento locale del 20 dicembre 2026. Nessun commit, push o deploy.

## Risultati

Completate le quattro gare ancora in programma nel database: Torino–Cagliari 1–0, Venezia–Monza 1–2, Genoa–Udinese 0–2 e Atalanta–Napoli 2–2. La giornata contiene ora dieci finali. Importati referti, statistiche squadra/giocatori, cartellini, sostituzioni e pali verificati; aggiornate classifica e proiezioni di Home, squadre, Letture e Schedina. Tiri, SOT e falli individuali riconciliati con i totali squadra. Tutte le fixture estranee e i sei risultati già presenti sono identici al baseline.

I 696 mercati delle quattro gare aggiornate, inclusi 52 individuali, hanno una risoluzione statistica disponibile: 285 vinti, 409 persi, 2 void. Questa verifica non costituisce liquidazione certificata del bookmaker. Quote, previsioni, Letture canoniche e Schedina prepartita sono rimaste identiche agli hash protetti. Nessuna previsione retroattiva.

## Coordinate

L'archivio era fermo alla MD14. Ora comprende 160/160 referti: recuperati 288 tiri MD15 e 280 MD16. Tutte le venti nuove gare sono riconciliate; le sole tre quarantene storiche rimangono invariate. I precedenti 140 record territoriali sono identici al baseline. L'archivio complessivo comprende 4.651 tiri, 157 gare utilizzabili e 4.525 tiri utilizzabili.

Il builder territoriale supporta ora anche i referti ESPN canonici archiviati, senza richiedere un referto HTML per gli aggiornamenti recenti. Il flag `--matchdays 15,16` conserva le altre giornate. Identità e minutaggio dei gol sono confrontati con i risultati canonici; gli autogol identificano separatamente difensore e squadra beneficiaria. Rigori e autogol restano esclusi dal confronto territoriale esistente. Coordinate o identità mancanti non sono inventate; due tentativi di Simone Lontani in Sassuolo–Parma hanno coordinate disponibili e ID canonico ancora nullo. Gli xG individuali restano null.

Verificata indipendentemente l'orientazione con tutti i 29 eventi di Atalanta–Napoli, confrontando i due referti: l'asse longitudinale ESPN è orientato verso la porta attaccata; l'asse laterale cambia verso al secondo tempo. Il normalizzatore corregge tale inversione e conserva gli originali nella scala condivisa. Differenze entro un punto percentuale sono coerenti con l'arrotondamento del referto di confronto. Snapshot indipendente: `data/raw/serie-a-shot-events/calibration/112230.html.gz`, URL `https://www.statmuse.com/fc/match/-112230`; referto ESPN: `https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/summary?event=401874777`. Gli altri URL, hash e snapshot sono nel manifest interno.

Aggiornate 320 osservazioni tecniche; le 280 precedenti sono identiche. Per i referti senza allenatore disponibile, il campo resta nullo; un nome ufficiale viene associato a un ID già noto solo con corrispondenza esatta e univoca. Rigenerate le 220 Letture attive, con cutoff precedente a ogni partita e senza cambiare selezione dei campioni o motori. Le Letture concluse seguono il ritiro pubblico già previsto dal sito; i risultati rimangono consultabili nell'archivio.

## Controlli

- `test-results-md16-complete.cjs`: risultati, identità, totali individuali/squadra, incrementi classifica, preservazione fixture e hash, esiti statistici PASS.
- `test-serie-a-espn-shot-events.cjs`: 19 referti ESPN, 530 tiri, 2 autogol, 29 confronti indipendenti di coordinate, dati mancanti e referti incompleti PASS.
- `test-reading-spatial-matchup.cjs`: 380 cutoff, quarantene, orientamento, rigori/autogol e xG nulli PASS.
- `test-reading-browser-data.mjs` e `test-reading-shared-data.mjs`: 220 proiezioni e ricostruzioni esatte, 26 blocchi condivisi PASS.
- Browser risultati: Home, quattro risultati e Schedina MD16 a 1440/390 px PASS; selezioni concluse disabilitate, nessun overflow o errore JavaScript.
- Browser mappe: tutte le dieci Letture MD17 a 1440/390 px PASS, punti/gol coerenti con i payload, entrambe le direzioni, nessun overflow o richiesta dell'archivio integrale.
- `git diff --check`: PASS.

Due controlli generali non superati: `validate-data.js` richiede profili arbitrali già incompleti prima dell'import (Lecce–Atalanta MD13, Genoa–Torino e Monza–Como MD14); `team-pages/test.js` richiede aggregati xG non nulli, mentre l'assenza degli xG nel nuovo referto di Atalanta–Napoli comporta N/D secondo l'aggregazione esistente. Non sono stati inventati dati per soddisfare queste asserzioni.

Evidenze: `output/md16-results-complete-2026-12-20/`, `output/serie-a-shot-coordinates-md16/browser.json` e relative immagini. Modifiche concorrenti a widget/CSS e dati anagrafici nel checkout non sono state ripristinate né incluse intenzionalmente in questo intervento.
