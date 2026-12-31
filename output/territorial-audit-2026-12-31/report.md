# Audit territoriale locale — 31 dicembre 2026

## Risultato

Abbiamo dati utili per un confronto descrittivo, ma solo una parte è già normalizzata e nessuna copertura completa degli ingressi in area per lato. Distinguere distribuzione territoriale, zone di tiro, qualità delle conclusioni e meccanismi di vulnerabilità. Nessun aggiornamento o ricalcolo operativo eseguito.

## Serie A: copertura per squadra

| Squadra | Gare concluse | Gare con coordinate utilizzabili | Gare raw con quote territoriali | Raw con tiri riconciliati | Cronache con contesto riconciliato |
|---|---:|---:|---:|---:|---:|
| Atalanta | 16 | 16 | 11 | 10 | 2 |
| Bologna | 16 | 16 | 11 | 10 | 2 |
| Cagliari | 16 | 15 | 11 | 10 | 2 |
| Como | 16 | 15 | 11 | 11 | 2 |
| Fiorentina | 16 | 16 | 11 | 11 | 2 |
| Frosinone | 16 | 16 | 11 | 11 | 1 |
| Genoa | 16 | 16 | 11 | 10 | 2 |
| Inter | 16 | 15 | 11 | 10 | 2 |
| Juventus | 16 | 15 | 11 | 11 | 2 |
| Lazio | 16 | 16 | 11 | 9 | 2 |
| Lecce | 16 | 16 | 11 | 11 | 2 |
| Milan | 16 | 16 | 11 | 10 | 2 |
| Monza | 16 | 16 | 11 | 8 | 2 |
| Napoli | 16 | 16 | 11 | 10 | 2 |
| Parma | 16 | 15 | 11 | 9 | 2 |
| Roma | 16 | 16 | 11 | 11 | 2 |
| Sassuolo | 16 | 15 | 11 | 11 | 2 |
| Torino | 16 | 16 | 11 | 10 | 2 |
| Udinese | 16 | 16 | 11 | 10 | 1 |
| Venezia | 16 | 16 | 11 | 11 | 2 |

157/160 gare con coordinate normalizzate utilizzabili; tre referti esclusi per totali discordanti: Cagliari–Inter MD2, Como–Parma MD4, Sassuolo–Juventus MD4. Tutte le venti squadre hanno almeno 15 gare utilizzabili. Sei zone esistenti: area/fuori area × sinistra/centro/destra. Gli eventi non hanno xG; la fase è unspecified salvo i rigori. Il campo expectedGoals dei sides di questo archivio indica il numero di gol canonici atteso per la riconciliazione, non la metrica xG.

Gli snapshot FotMob della stagione corrente, presenti nel catalogo xGOT v2, coprono 110 gare/11 per squadra, fino all’8 novembre: in tutti sono presenti attackingZones, tocchi in area, cross accurati, passaggi nella metà campo avversaria e shotmap con coordinate. 102 gare sono shot-reconciled, 8 corroborate soltanto a livello aggregato: queste ultime non sono approvate per analisi per tiro solo perché il dato territoriale è presente. Le 50 gare successive (MD12–16) non sono coperte da questo insieme territoriale.

## Champions: copertura per squadra

Le gare concluse sono sei per squadra. Non esiste un equivalente normalizzato dell’archivio spaziale Serie A. Sono presenti 70 snapshot ammessi nel catalogo xGOT v2, fino al 4 novembre: 63 shot-reconciled e 7 corroborati soltanto a livello aggregato. Altri due snapshot (Bayern–Bodø e Manchester United–Sabah, MD1) contengono quote territoriali ma sono in quarantena per xGOT discordanti: non promossi da questo audit. Con questi due raw, le quote territoriali sono materialmente presenti per le prime quattro gare di tutte le 36 squadre. I referti ESPN canonici MD4–6 (54 gare, tre per squadra) contengono anch’essi coordinate dei tiri, ma richiedono normalizzazione e controlli dedicati. Non equivalgono a quote territoriali per MD5–6.

| Squadra | Gare CL con quote raw nel catalogo ammesso | Gare CL con tiri riconciliati | Gare nazionali con quote raw nel catalogo ammesso | Quote storiche 2025/26 |
|---|---:|---:|---:|---|
| AEK Athens | 4 | 4 | 9 | unavailable |
| Arsenal | 4 | 3 | 10 | domestic |
| Aston Villa | 4 | 4 | 10 | domestic |
| Atlético de Madrid | 4 | 4 | 12 | domestic |
| Barcelona | 4 | 3 | 12 | domestic |
| Bayern München | 3 | 2 | 9 | domestic |
| Bodø/Glimt | 3 | 3 | 25 | uefa-fallback |
| Borussia Dortmund | 4 | 3 | 9 | domestic |
| Club Brugge | 4 | 3 | 11 | domestic |
| Como | 4 | 4 | 11 | domestic |
| Fenerbahçe | 4 | 4 | 11 | domestic |
| Feyenoord | 4 | 4 | 12 | domestic |
| Galatasaray | 4 | 3 | 11 | domestic |
| Inter | 4 | 4 | 11 | domestic |
| LASK | 4 | 3 | 12 | unavailable |
| Leipzig | 4 | 4 | 9 | domestic |
| Lens | 4 | 2 | 9 | domestic |
| Lille | 4 | 4 | 10 | domestic |
| Liverpool | 4 | 3 | 10 | domestic |
| Manchester City | 4 | 4 | 10 | domestic |
| Manchester United | 3 | 3 | 10 | domestic |
| Napoli | 4 | 4 | 11 | domestic |
| Paris Saint-Germain | 4 | 4 | 10 | domestic |
| Porto | 4 | 3 | 11 | domestic |
| PSV Eindhoven | 4 | 3 | 12 | domestic |
| Real Betis | 4 | 3 | 12 | domestic |
| Real Madrid | 4 | 4 | 12 | domestic |
| Roma | 4 | 4 | 11 | domestic |
| Sabah | 3 | 3 | 0 | unavailable |
| Shakhtar Donetsk | 4 | 4 | 0 | unavailable |
| Slavia Praha | 4 | 4 | 0 | uefa-fallback |
| Slovan Bratislava | 4 | 4 | 0 | unavailable |
| Sporting CP | 4 | 3 | 11 | domestic |
| Stuttgart | 4 | 4 | 9 | domestic |
| Viking | 4 | 4 | 24 | unavailable |
| Villarreal | 4 | 4 | 12 | domestic |

Le gare nazionali non vengono sommate alle gare Champions. I campionati solari 2026 restano distinti dalla stagione 2026/27. Un totale nazionale pari a zero significa assenza in questo catalogo ammesso; non prova assenza in ogni archivio locale.

## Cosa significano e cosa non significano questi dati

- attackingZones espone valori left/center/right per squadra, totale/primo/secondo tempo. Sono quote del provider, senza conteggio sottostante esposto in questo campo. Prima dell’uso occorre validare la definizione della metrica e l’orientamento: non chiamarle ingressi in area, efficacia offensiva o probabilità.
- Shotmap: posizioni e xG consentono di studiare dove si conclude e la qualità delle conclusioni coperte, dopo riconciliazione. Non identificano la fascia di origine o l’intera sequenza di attacco.
- Tocchi in area e cross sono totali di squadra; non espongono la ripartizione difensiva per lato né l’origine di ogni occasione.
- heatmapUrl è un collegamento remoto nello snapshot, non la griglia delle posizioni già disponibile nello stesso file. Nessuna risorsa remota è stata acquisita.
- Le percentuali attackChannels della Serie A sono trasformazioni di etichette qualitative con pesi fissi, prevalentemente da profili 2025/26: non sono frequenze territoriali osservate. Tre profili hanno caratteristiche aggiornate al 2026/27 ma mantengono dati storici separati.
- Le fasce Champions 2025/26 sono presenti per 30/36 squadre (28 campionati nazionali, due fallback UEFA), sei N/D. Sono storiche e non sostituiscono il campione attuale.
- boxPenetration nei profili matchup è un segnale editoriale/derivato, non una raccolta completa di ingressi localizzati: soltanto Atalanta e Bologna hanno cinque vecchie annotazioni area/fuori area; una include una stima parziale.

## Identità, disponibilità e utilizzo

Tutte le 110 gare Serie A e le 70 Champions del catalogo corrente confrontate hanno trovato una corrispondenza esatta per data, ID canonici delle squadre tramite registro FotMob e punteggio. Il campo fixtureId del catalogo v2 è comunque null: la corrispondenza verificata in memoria non è stata scritta o promossa. Un archivio precedente contiene già quattro link per questo sottoinsieme Serie A e 31 Champions. Restano da verificare competizione, stagione, timestamp disponibile prima di ciascuna gara, orientamento, semantica dei campi, riconciliazione e copertura. I timestamp di acquisizione sono conservati nel JSON di audit. Nessun dato va retrodatato nelle Letture storiche.

## Dati ancora mancanti per dimostrare la vulnerabilità territoriale

- Ingressi in area fatti/concessi con coordinate di attraversamento e conteggi per lato.
- Passaggi e conduzioni con origine/destinazione, perdita e recupero localizzati, sequenza/possesso di appartenenza.
- Collegamento fra origine dell’azione, ingresso in area e occasione finale.
- Copertura territoriale recente e omogenea per le ultime giornate, denominatori e benchmark di campionato, separazione casa/trasferta e ciclo tecnico.
- Riscontri ricorrenti che spieghino il problema difensivo: una quota di attività o tiri concessi non prova da sola una debolezza.

## Percorso praticabile senza cambiare le previsioni

1. Normalizzare in un archivio descrittivo separato le quote territoriali già locali, conservando identità, competizione, stagione, definizione, date e qualità. Nessuna nuova previsione.
2. Affiancare distribuzione dell’attività e zone/qualità delle conclusioni, esplicitando che misurano fenomeni diversi.
3. Identificare soltanto candidati di incrocio fra predisposizione offensiva e zone di concessione ricorrente, con lati speculari corretti; confermare il problema con dati contestuali adeguati. N/D quando manca la base.
4. Integrare successivamente le gare e gli eventi mancanti; nessun correttivo al motore è necessario per questa vista descrittiva.

## Integrità

Consultati codice, registri canonici e 500 snapshot FotMob correnti per le squadre interessate, oltre ai 54 referti ESPN Champions MD4–6. Nessun builder, importatore o motore eseguito. Hash invariati su 34 file operativi controllati. Scritti soltanto questo report e coverage.json nella cartella di audit.
