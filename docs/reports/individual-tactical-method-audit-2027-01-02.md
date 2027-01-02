# Audit del metodo: punti deboli e tiri individuali

Verifica locale del 2 gennaio 2027, senza builder né modifiche operative. Questa nota sostituisce, per l'obiettivo individuale, le indicazioni sui gol dell'audit precedente.

## Dati disponibili e significato

Le baseline con `starter-substitute-joint-budget-v1` conservano i tiri previsti e i minuti di titolari e panchina nel budget canonico; usare questi valori esatti, non le proiezioni precedenti al budget. `shooters.allPlayers` aggiunge `role`, `detailedRole`, `teamProfileRole` e `side`, utili come metadati della previsione già emessa. Non ricostruire il ruolo da una formazione ufficiale acquisita dopo la previsione. Riferimenti: `scripts/predictions/starter-substitute-budget.cjs`; `scripts/predictions/starter-substitute-budget-core.cjs`; `scripts/predictions/engine.js`, `shooterCandidates`.

`side` deriva da `playerSide`: il testo del ruolo dettagliato contenente destra/sinistra produce right/left; ogni altro caso produce central. Quindi central può essere un fallback, non una conferma di posizione centrale. Anche `teamProfileRole` contiene fallback dal ruolo generale (ad esempio Attaccante → CF). Nessuno di questi campi certifica velocità, propensione alle ripartenze o capacità contro blocchi bassi. Riferimenti: `scripts/predictions/engine.js`, `playerSide`, `matchupRole`.

I `contextShots` delle cronache archiviate conservano evento, squadra, testo e categorie come transition/cross, ma **non un playerId canonico**. Il nome nel testo non autorizza un'associazione approssimativa al giocatore. I tiri localizzati, invece, hanno playerId, posizione e zona; questi dati non dimostrano l'origine dell'azione, l'ingresso in area dalla fascia o una transizione. Le coordinate non possono essere trasformate tacitamente in un nuovo profilo tattico. Riferimenti: `scripts/tactical-evidence/extract-commentary.cjs`, `extract`, `categoryEvidence`; `data/sources/tactical-commentary-evidence-2026-27.json`; `data/normalized/serie-a-shot-events-2026-27.json`.

## Ipotesi minima trasparente

È possibile provare una **proxy posizionale non validata** per `left-box-entry`: quando la debolezza ricorrente della destra avversaria è ammissibile prima della baseline, applicare un piccolo peso fisso ai giocatori con ruolo esterno/offensivo esplicitamente a sinistra nella baseline stessa; riallocare poi i soli tiri del gruppo titolari conservando il budget. Il gruppo, l'effetto e i limiti devono essere dichiarati prima del calcolo, senza selezionare la versione che migliora maggiormente gli esiti.

Questa ipotesi non è una relazione causale già dimostrata: un ingresso dalla sinistra può favorire il tiro della punta centrale anziché dell'esterno che costruisce l'azione. Il test valuta una precisa euristica di riallocazione, non l'utilità generale di tutti i matchup tattici. Il modello attuale usa già ruolo, lato e matchup: anche un collegamento plausibile può duplicare informazioni già presenti.

Non esiste un collegamento individuale equivalente sufficientemente documentato per `turnover-counter`: attribuirlo a CF/W/AM introdurrebbe una presunta abilità nelle ripartenze. Per `compact-block`, la criticità è offensiva di squadra; ridurre uniformemente tutti i tiri e rinormalizzare allo stesso budget non cambia nulla. Non scegliere arbitrariamente chi penalizzare. In entrambi i casi mantenere astensione individuale e riportarla, salvo acquisire in futuro evidenze canoniche specifiche del giocatore.

## Vincoli e valutazione

- Conservare minuti, identità, stato titolare/panchina, budget dei titolari, budget dei subentranti e totale squadra. Non trasferire tiri dalla panchina ai titolari.
- Usare un allocatore vincolato con limiti individuali dichiarati. Se i SOT restano fissi, imporre tiri modificati ≥ SOT; se il vincolo è infeasible, astenersi. Non inventare nuovi SOT o accuratezze da un meccanismo che non li documenta.
- Valutare sullo stesso insieme di giocatori/esiti verificati baseline e variante. N/D non è zero; includere gli zero solo con referto o DNP esplicito, non per assenza dal dataset. Distinguere titolari previsti, subentranti previsti e disponibilità degli esiti.
- Riportare media per fixture, non trattare centinaia di giocatori come centinaia di gare indipendenti. Copertura, gare con cambiamenti effettivi e giornate sono essenziali, insieme a MAE/bias e count loss diagnostica delle medie.
- Una Poisson applicata alle medie è una metrica diagnostica e non valida le probabilità operative del modello con partenza/subentro, né le soglie over dei contratti. Nessuna probabilità DUO o validazione economica deriva da questo test.

Restano validi i due tempi dell'audit precedente: pubblicazione storica con classificazione retrospettiva e disponibilità interna rigorosa comprendente acquisizione/verifica e revisione del meccanismo. La baseline individuale deve appartenere al modello joint corrente, non soltanto avere la versione del motore di squadra corrente. I campioni con budget incompleti restano esclusi, senza fallback.
