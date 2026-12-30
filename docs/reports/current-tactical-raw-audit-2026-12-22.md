# Audit delle evidenze tattiche correnti — 22 dicembre 2026

## Esito

Esistono **cronache evento per evento 2026/27** che permettono di documentare tiri successivi a ripartenze, piazzati, cross e filtranti. Non occorre ricavare questi meccanismi dalle coordinate. La copertura è parziale: 19 referti Serie A e 54 Champions contengono cronache ESPN, mentre 141 referti StatMuse Serie A espongono soltanto `standard` e `penalty` come contesto del tiro. Le prime tre giornate Champions non hanno un raw commentary collegato al calendario canonico.

L'estrattore isolato `scripts/tactical-evidence/extract-commentary.cjs` legge questi archivi senza modificarli. L'output interno è `data/sources/tactical-commentary-evidence-2026-27.json`: 268 fixture concluse controllate, 72 interamente riconciliate, una parziale, 195 senza cronaca esplicita. Le osservazioni valide riguardano tutte le 52 identità canoniche distinte presenti fra Serie A e Champions.

## Contratto e identità

- Calendario Serie A: `data/normalized/matches.json`, JSONPath `$[?(@.competition == "serie-a" && @.status == "finished")]`; crosswalk dei referti in `data/sources/serie-a-shot-events-manifest-2026-27.json`, `$.sources[].fixtureId/providerFixtureId/rawSnapshot/sha256`.
- Calendario Champions: `data/normalized/champions-league-2026-27.json`, `$.fixtures[].matchReport.rawPath/sourceUrl/statistics/observedTeamStatistics`. Gli slug canonici derivano da `data/sources/champions-pilot-match-stats-2025-27.json`, `$.teams[].id/name`, con join esatto del nome registrato, senza similarità.
- Ogni raw deve corrispondere al provider fixture ID, alla data della gara, alla stagione `2026`, alla lega e al risultato canonico. Le identità dei team vengono poi mappate dai competitor `homeAway` già verificati. Le righe di cronaca spesso non hanno `play.team.id`: il fallback usa soltanto nomi provider esatti dichiarati dal medesimo header o roster, senza fuzzy matching.
- Per Serie A viene anche verificato l'hash del testo decompresso già registrato nel manifest. L'output conserva hash dei byte raw, URL, percorso e data di acquisizione. Per l'acquisizione si usano il `retrievedAt` del wrapper oppure `verifiedAt/retrievedAt` delle fonti canoniche; valori assenti rimangono null. Il consumer deve escludere acquisizioni non precedenti alla fixture bersaglio.

## Cosa viene estratto

Un record per tentativo con ID evento univoco. Le categorie sono **sovrapponibili**, non si sommano per ricostruire il numero totale dei tiri:

| Categoria | Evidenza testuale ammessa | Limite interpretativo |
|---|---|---|
| `transition` | `following a fast break` | Documenta la fase di quel tiro, non certifica una vulnerabilità generale alle transizioni. |
| `set-piece` | `following a corner`, `following a set piece`, `from a direct free kick` oppure tipo evento esplicito di gol su punizione | Non attribuisce marcature individuali o responsabilità difensive. |
| `cross` | `with a cross` | Non identifica la fascia da cui parte il cross né il lato debole della difesa. |
| `central` | `with a through ball` | Il nome interno è compatibilità di categoria: significa filtrante, **non** prova che l'azione si sia sviluppata al centro. |
| `distance` | `from outside the box`, `from more than N yards`, `from long range` | Documenta conclusioni da fuori, non dimostra assenza di pressione o cattiva copertura. |

Le descrizioni dei raw StatMuse non consentono queste distinzioni: i 4.104 eventi `standard` non vengono reinterpretati come gioco aperto. I 43 eventi `penalty` rimangono rigori. Tipi disponibili: `goal`, `shotMissed`, `shotSaved`, `corner`, `foul`, `offside`, `substitution`, con clock, coordinate e talvolta assist, senza qualificatori di transizione, cross o filtrante. Riferimento: `scripts/parse-statmuse-game.js` e `scripts/shot-events/normalize.cjs`; schema verificato sui raw indicizzati dal manifest.

## Riconciliazione e astensioni

Ogni team-report è utilizzabile solo se il numero di tentativi identificati corrisponde sia al totale del box score provider sia al valore canonico. Autogol esclusi dai tentativi; rigori contati nel totale per riconciliazione ma esclusi dalle categorie tattiche. Eventi duplicati o team non risolti bloccano l'uso del relativo report. I tentativi senza etichetta hanno fase sconosciuta: nessuno zero viene inventato.

Un caso parziale è `ucl-2026-27-md06-03`: AEK Athens ha 14/14 tiri riconciliati; Galatasaray ha 22 righe di tiro contro 23 nel box score e nel dato canonico. Le sue categorie rimangono indisponibili. Il consumer può escludere integralmente la fixture oppure gestire separatamente la disponibilità offensiva/difensiva; non deve usare l'assenza del tiro come zero.

72 fixture integralmente utilizzabili contengono 1.186 tentativi con contesto. Includendo il solo team AEK riconciliato della fixture parziale, l'archivio conserva 1.194 tentativi contestualizzati. Le occorrenze di categoria, sovrapponibili e comprendenti il team parziale, sono: distanza 653, cross 343, piazzati 276, filtranti 58, ripartenze 101.

Esempi verificabili:

- `data/raw/serie-a-shot-events/2026-27/espn-401875032.json.gz`, `$.commentary[?(@.play.id == "56467683")]`: tiro del Genoa esplicitamente assistito con filtrante, contro Atalanta, 14 dicembre 2026. Non autorizza a chiamare la zona centrale debole.
- Referto canonico `ucl-2026-27-md04-02`, percorso raw esatto in `data/sources/tactical-commentary-evidence-2026-27.json` sotto `$.matches[?(@.fixtureId == "ucl-2026-27-md04-02")].source.rawPath`, evento `$.commentary[?(@.play.id == "54761345")]`: tiro di Victor Osimhen successivo a una ripartenza. L'ID evento e il referto canonico sono conservati nell'output interno.
- `data/raw/champions-results/2026-12-09/401915290.json.gz`, `$.commentary`: referto Viking–Feyenoord MD6 con cronaca, team e tipi evento verificabili contro i totali canonici.

## Copertura per squadra

Tutte le 20 Serie A sono coperte da almeno un referto corrente riconciliato. Frosinone e Udinese ne hanno uno; le altre 18 ne hanno due. In Champions 34 squadre hanno tre referti interamente riconciliati; AEK e Galatasaray ne hanno due più il referto parziale descritto sopra. I quattro club italiani condivisi con Champions devono mantenere i due campioni distinti; il conteggio globale dei referti non è un unico campione tattico.

Un campione di una o due gare permette di documentare episodi; non dimostra automaticamente un problema ricorrente della stagione né che il problema persista dopo un cambio tecnico. La cronaca deve sostenere la descrizione osservata; l'incrocio con la capacità offensiva avversaria rimane un'ipotesi. La validità per il futuro richiede data di riferimento e astensione quando il contesto è datato.

## Fonti da non promuovere automaticamente

`data/sources/team-matchup-profiles-2026-27.json`, `$.profiles[].currentSeasonRegimes/evidence/vulnerabilitySignals`, contiene configurazioni e valutazioni principalmente sulle prime cinque giornate. Le note dichiarano esplicitamente che contropiedi evento per evento, zone e alcune origini di piazzato non erano disponibili. Queste configurazioni non diventano una nuova prova attuale solo perché `season` è 2026/27. Non sono state modificate.

## Verifica riproducibile

`node scripts/tactical-evidence/test-commentary.cjs`: PASS su riconciliazione, identità, categorie esplicite, sovrapposizioni, rigori esclusi, dati sconosciuti, astensione sul caso non riconciliato e 52 identità canoniche. Controllati hash invariati di calendario Serie A, calendario Champions, previsioni e configurazioni matchup. L'estrattore non invoca builder, importatori o motori.
