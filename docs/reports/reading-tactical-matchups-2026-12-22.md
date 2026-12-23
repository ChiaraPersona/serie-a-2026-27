# Punti deboli e matchup nelle Letture — 22 dicembre 2026

La mappa dei tiri è sostituita da una sezione «Punti deboli e matchup» nella shell condivisa Serie A e Champions. Per entrambe le squadre distingue dati osservati, ipotesi e aspetti non confermati. Tiri concessi e tiri in porta concessi compaiono in un unico blocco, mantenendo distinti valori, campioni e confronti. Le Letture archiviate rimangono riepiloghi di risultato, senza riattivare pagine ritirate.

## Evidenze e limiti

- **Dati osservati Serie A:** tiri e SOT concessi nelle ultime cinque gare precedenti della stessa competizione e stagione, con almeno tre valori noti. Un aumento di almeno il 20% rispetto alle cinque precedenti viene descritto come aumento delle concessioni, non come prova di un meccanismo tattico. Questo criterio riguarda esclusivamente il testo della presentazione.
- **Dati osservati Champions:** campione Champions della stagione corrente, separato dai campionati nazionali e dalla stagione precedente. Rigenerati con il builder descrittivo esistente i profili dei 36 club: 2.382 osservazioni interne, nessun record in quarantena. Per esempio, nella lettura Bodø/Glimt–Atlético MD7 il campione passa da tre gare ferme a ottobre a sei gare fino al 9 dicembre. Il builder richiede data della gara e acquisizione anteriori alla fixture descritta.
- **Ipotesi specifiche:** incrocio fra debolezze storiche della squadra che difende e caratteristiche offensive dell'avversaria. Le 20 schede di stile disponibili riguardano il 2025/26, acquisite il 3 agosto 2026: il testo le qualifica sempre come storiche, senza promuoverle a problemi attuali dimostrati. Vengono considerate fasce, filtranti, ripartenze, piazzati e tiri dal limite. L'assenza del relativo incrocio non viene colmata inventando caratteristiche.
- **Incrocio dei volumi:** quando manca un abbinamento di caratteristiche documentato, i volumi prodotti/concessi possono sostenere soltanto una domanda sull'accesso alla conclusione. Non diventano una previsione né identificano la causa delle concessioni.
- **Lati del campo:** sinistra offensiva contro destra difensiva, e viceversa. Una debolezza storica generica sulle fasce non viene trasformata in una debolezza dimostrata su un lato specifico.
- **Transizioni:** né coordinate dei tiri, né possesso o lanci lunghi provano una difficoltà attuale contro le ripartenze. Occorrono sequenze di azioni verificate, non disponibili in modo strutturato per tutte le fixture.
- **Astensione:** dati mancanti restano N/D; nessun problema specifico viene dichiarato confermato senza evidenze. Profili acquisiti dopo la data della gara sono esclusi. Campioni con ultima gara oltre 30 giorni prima della fixture sono esplicitamente segnalati come datati; continuità tecnica limitata e formazioni probabili restano distinguibili.

## Implementazione

- `js/pages/reading-detail/tactical-matchups.mjs`: analisi e markup di sola presentazione, senza dipendenze dal motore.
- `js/pages/reading-detail/tactics-history.mjs`: installazione della nuova sezione al posto della mappa.
- `js/pages/reading-detail/shell.mjs`, layout e ingressi Serie A/Champions: aggiornamento dei riferimenti di cache.
- `css/reading-detail.css`, proiezioni CSS e due shell HTML: impaginazione a due colonne desktop e una colonna mobile.
- `data/generated/champions-tactical-profiles-2026-27.json` e `data/normalized/champions-tactical-evidence-2026-27.json`: soli profili descrittivi rigenerati dagli archivi interni esistenti, con il builder `scripts/build-champions-tactical-profiles.cjs`.

Archivi delle coordinate, fonti, URL e metadati restano conservati internamente. La sezione pubblica non contiene provider, link o sezioni di provenienza; continua a usare la policy pubblica condivisa già presente nelle shell. Nessuna modifica a formule, pesi, soglie di approvazione, minuti, quote, previsioni, contratti o selezioni. Nessuna acquisizione esterna.

## Verifiche

- `node scripts/test-reading-tactical-matchups.mjs`: PASS su 380 fixture Serie A e 144 Champions. Verificati cutoff, invarianza rispetto a risultati/statistiche target e futuri, profili datati, specularità dei lati, ipotesi sulle transizioni, null/zero ed escaping HTML.
- `node scripts/test-champions-tactical-profiles.cjs`: PASS su 36 club, campioni separati, riconciliazione dei referti, assenza di doppioni e valori mancanti.
- `node scripts/test-reading-browser-data.mjs`: PASS sui 220 dettagli Serie A attivi; previsioni, contratti pubblicati e cataloghi salvati invariati.
- `node scripts/check-reading-tactical-matchups.cjs`: PASS su 12 stati (Serie A MD17/MD38 e Champions MD7/MD8, a 1440/390/320 px), più due riepiloghi di giornate ritirate. Nessuna mappa, errore JavaScript, overflow o richiesta dell'archivio completo delle coordinate. Confrontati 41 file operativi: hash invariati.
- `git diff --check`: PASS.

Il vecchio comando browser delle mappe rimanda al nuovo controllo della presentazione; i test delle coordinate rimangono separati per gli archivi tecnici.

Evidenze browser e screenshot: `output/reading-tactical-matchups-2026-12-22/browser-check.json`, `serie-a-1440.png`, `serie-a-390.png`, `serie-a-320.png`, `champions-1440.png`, `champions-390.png`, `champions-320.png`.

Verifiche eseguite localmente. Commit e push autorizzati successivamente dall'utente per le sole modifiche alle Letture; gli esperimenti sulle coordinate restano separati.
