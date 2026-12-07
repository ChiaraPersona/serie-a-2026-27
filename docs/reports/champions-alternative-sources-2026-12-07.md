# Fonti alternative Champions: Shakhtar, Slovan e LASK

Verifica web del 7 dicembre 2026. Ricerca e integrazione descrittiva interna; formule, previsioni e selezioni preservate.

## Esito dell'integrazione

Eseguito `node scripts/refresh-champions-team-coverage-20261102.cjs --as-of 2026-12-07 --from 2026-12-01 --teams shakhtar-donetsk,slovan-bratislava,lask --public-pages`: tre calendari e tre referti acquisiti, tre record canonici aggiunti, nessun errore. HTML originali e payload sono archiviati in `data/raw/champions-team-coverage/2026-12-07/public-pages/`; il manifest è `data/sources/champions-team-coverage-refresh-2026-12-07.json`. Il canale usa le pagine pubbliche senza firme, credenziali o chiamate all'API protetta.

Rigenerato lo storico UI e verificato il join esatto di ciascun referto con data, competizione e identità del provider. Shakhtar: tiri 6–2, SOT 1–0, corner 15–1; falli e gialli assenti conservati null. LASK e Slovan: volumi coerenti con i riscontri ufficiali sotto. Per Slovan i gialli FotMob (1–3) differiscono dal gamecenter (1–4): conservati con la provenienza del record, senza fusione o certificazione disciplinare. Non sono state importate nuove statistiche individuali da questi tre referti: richiedono associazioni canoniche verificate separate.

## Canale FotMob pubblico individuato dall'acquisizione principale

L'agente principale ha verificato risposte HTTP 200 delle pagine pubbliche FotMob, con dati incorporati nel tag `__NEXT_DATA__` (il tag `script` include anche l'attributo `crossorigin`). Ha individuato le fixture dei tre club e i match [5909231 Shakhtar](https://www.fotmob.com/match/5909231), [5772235 Slovan](https://www.fotmob.com/match/5772235) e [5846038 LASK](https://www.fotmob.com/match/5846038). Questo canale permette di riusare il normalizzatore esistente senza chiamare l'endpoint API che risponde 401. Verifica e integrazione degli originali restano nel lavoro dell'agente principale; i riscontri ufficiali sotto offrono un controllo indipendente su identità, data e metriche.

## LASK: canale ufficiale utilizzabile

Il [calendario della Bundesliga austriaca](https://www.bundesliga.at/de/team/lask/6465/spielplan) collega referti di ogni turno. Il [matchcenter Rapid–LASK del 5 dicembre](https://www.bundesliga.at/de/spielbericht/saison-2026-2027/56745/matchcenter) è leggibile pubblicamente e conferma risultato finale 0–1, tiri 18–11, tiri in porta 6–4, corner 3–3 e falli 9–24 (ordine casa–trasferta).

**Ambiguità da gestire nel parser:** il riquadro generale usa “Schüsse aufs Tor” per 18–11; il riquadro offensivo distingue correttamente “Schüsse” 18–11 da “Schüsse aufs Tor” 6–4. Usare il contesto della sezione e verificare SOT <= tiri, evitando un semplice primo match della label.

Le [statistiche stagionali ufficiali LASK](https://www.bundesliga.at/de/team/lask/6465/statistik) espongono totali di tiri, SOT, corner e falli. I profili giocatori, ad esempio [Christoph Lang, ID 65303](https://www.bundesliga.at/de/spieler/christoph-lang/65303), espongono presenze, minuti, gol, assist, tiri, SOT, falli commessi e subiti. Il profilo aperto risulta indicizzato due settimane prima: prima dell'import acquisire HTML corrente e verificare cutoff e competizione. Non sommare questi totali ai referti già presenti.

## Slovan: gamecenter ufficiale utilizzabile, copertura parziale

Il [calendario ufficiale del club](https://www.skslovan.com/zapasy/?liga=FL) collega i gamecenter. [Michalovce–Slovan, gameID 21234](https://www.skslovan.com/zapasy/gamecenter.php?gameID=21234) conferma il 5 dicembre 2026, risultato 1–1, tiri 10–19, SOT 2–6, corner 2–10, gialli 1–4 e rossi 1–1. Non espone i falli nel contenuto letto: mantenerli null.

La [pagina formazioni della stessa gara](https://www.skslovan.com/zapasy/gamecenter.php?gameID=21234&type=lineups) espone entrambi gli undici e le panchine. È una gara domestica storica: non trasformare questi undici in ufficiali della prossima Champions.

La [tabella individuale ufficiale](https://www.skslovan.com/hraci/stats.php) espone presenze, minuti, gol e assist, ma i selettori stagione/competizione non vengono descritti nel testo estratto. Non importare i totali finché i valori dei filtri non sono verificati nell'HTML. Il sito della lega nikeliga.sk non è risultato accessibile al tool web durante questa verifica.

## Shakhtar: referto primario disponibile, volumi non verificati

La UPL pubblica [il referto HTML Shakhtar–Kryvbas, ID 15995](https://www.upl.ua/en/report/view/15995) e [il PDF ufficiale](https://upl.ua/en/report/export-pdf/15995). Entrambi identificano prima squadra, campionato 2026/27, turno 15, 4 dicembre, 0–0; documentano undici, panchine, sostituzioni e cartellini. Non espongono tiri/SOT/corner/falli nel contenuto verificato. Il calendario UPL distingue la prima squadra da UPL2 e U19: non mescolare gare con gli stessi avversari.

Il [profilo UPL di Alisson, ID 71430](https://www.upl.ua/en/people/view/71430) contiene minuti, presenze e disciplina per partita, ma la copia indicizzata aperta era ferma a ottobre. Verificare risposta corrente e filtro stagione prima di usarla.

I volumi delle fonti secondarie consultate divergono: [Tifolab](https://www.tifolab.com/matches/1565551) riporta tiri 4–3 e SOT 2–2, mentre [SoccerTonic](https://soccertonic.com/soccer-news/813654/kryvbas-kryvyi-rih-stops-shakhtar-donetsk-with-a-0-0-draw-highlights/) riporta 6–2 e 1–0. Questi dati **non sono idonei all'import senza riscontro primario**.

## Indicazioni per integrazione

Acquisire e archiviare HTML/PDF originali con URL e timestamp; assegnare namespace dei provider ufficiali senza riutilizzare ID ESPN/FotMob. Riconciliare data, competizione, sede, risultato e ID canonico della squadra prima di arricchire un referto esistente. Per i giocatori creare associazioni verificate tramite identificativi del profilo e registro canonico; le sole varianti del nome non bastano. Conservare null per metriche assenti e campioni domestici separati dai campioni Champions. Privilegiare inizialmente LASK e Slovan per i volumi squadra; per Shakhtar limitare l'acquisizione ai campi certificati dal referto UPL.
