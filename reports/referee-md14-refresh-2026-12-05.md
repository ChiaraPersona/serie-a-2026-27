# Statistiche arbitri Serie A, giornata 14

Aggiornamento locale del 5 dicembre 2026. Designazioni ufficiali AIA del 2 dicembre per le dieci gare del 4–7 dicembre, importate attraverso la fonte canonica e l'importatore esistente. Staff completo conservato solo internamente.

Recuperati 2343 incontri accettati nei dieci profili, con quarantena separata per conflitti di data/stagione o più gare attribuite allo stesso arbitro nella stessa data. Le Letture espongono cinque precedenti ciascuna e medie recenti, stagionali e storiche sui campioni disponibili, senza certificazione di completezza. Il campione stagionale può comprendere competizioni diverse. Gli incontri della data della fixture e successivi sono esclusi. Valori mancanti o discordanti restano null; i falli di Mazzoni e Di Loreto non sono disponibili.

Fonti interne: https://www.aia-figc.it/news/serie-a-enilive-designazioni-14a-giornata-28895/ ; profili Calciotel esatti nel registro; profili OFStats verificati tramite identità; https://www.datasport.it/calcio/arbitri/Sacchi-Juan-luca-30.html per Sacchi. Il profilo Calciotel denominato Gianluca Sacchi non è stato associato a Juan Luca Sacchi. Snapshot e hash in `data/raw/referee-stats/md14-history-2026-12-05/manifest.json`; snapshot AIA nella stessa directory.

Pipeline esistente: import-official-calendar --referee-matchday 14; refresh-matchday-history --matchday 14 --as-of 2026-12-05; build-referee-history-database con manifest e --include-current-season; build-reading-referee-history --matchday 14; build-site --presentation-only --readings-index-only --matchday 14, acquisizioni prospettiche disabilitate; prepare-pages-readings dopo ripristino degli output collaterali Coppa e payload oct estranei.

Verifiche superate: dieci identità, cinquanta precedenti, cutoff, null dei dati discordanti, invariabilità delle fixture estranee e degli hash di pronostici e Schedine; ricostruzione esatta di 249 payload Lettura e 26 blocchi condivisi; venti viste desktop/mobile (1440 e 390 px), nomi e cinque righe corretti, nessuna provenienza pubblica, overflow o errore JavaScript. Evidenze e screenshot in `output/referee-md14-refresh/`.

Il test generico preesistente `scripts/test-referee-dashboard.mjs` fallisce a riga 10 perché attende quattro indicatori e ne trova otto; renderer e test non sono stati modificati da questo aggiornamento. Il controllo browser mirato passa su tutte le dieci gare.

Nessun ricalcolo previsionale, modifica alle formule, commit, push o deploy.
