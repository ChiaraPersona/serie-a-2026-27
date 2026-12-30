# Esperimento incrementale sulle posizioni dei tiri — 22 dicembre 2026

## Esito

Questa variante non giustifica l'integrazione nel motore pubblico. Sul modello individuale attuale la riduzione della count loss è 0.0039% sui tiri e 0.0153% sui SOT, su sole 2 giornate. Il MAE tiri dei titolari previsti peggiora leggermente. Sulle squadre il delta dell'errore primario sui gol rispetto alla sola ricalibrazione è 0.002436 (peggioramento); l'intervallo descrittivo per giornata include zero. Il piccolo miglioramento secondario dell'1X2 non giustifica una promozione. L'esito riguarda questa variante, non ogni possibile uso futuro delle coordinate.

Ricerca retrospettiva isolata. Il protocollo è scritto prima del calcolo; non è una preregistrazione indipendente. Nessuna promozione automatica.

## Modello individuale attuale

Solo baseline prepartita con modello starter-substitute-joint-budget-v1, budget tiri e SOT completi per entrambe le squadre. 16 gare, giornate 15, 16, 575 osservazioni verificate; 226 proiezioni cambiate. Le fixture con effetto effettivo sono 16. Esclusioni e astensioni sono riportate integralmente nel JSON.

Il segnale confronta le zone di conclusione storiche del giocatore con quelle concesse dall'avversario, con regolarizzazione e contesto tecnico v2. Beta positivo fisso = 1, non ottimizzato sugli esiti. Si redistribuisce solo fra titolari supportati, massimo 10%; totali tiri/SOT e panchina invariati. Nessun fallback ai vecchi tiri.

## Individuali: intera rosa prevista, media per gara

| Modello | shotsLogLoss | sotLogLoss | shotsMae | sotMae |
|---|---:|---:|---:|---:|
| baseline | 1.001794 | 0.586433 | 0.645517 | 0.336313 |
| spatial | 1.001754 | 0.586343 | 0.645510 | 0.336166 |

## Individuali: soli titolari previsti

| Modello | shotsLogLoss | sotLogLoss | shotsMae | sotMae |
|---|---:|---:|---:|---:|
| baseline | 1.298188 | 0.817445 | 0.868786 | 0.490542 |
| spatial | 1.298115 | 0.817293 | 0.868812 | 0.490283 |

Incertezza: {"shotsLogLoss":{"status":"INSUFFICIENT","clusters":2,"unit":"MATCHDAY","interval":null},"sotLogLoss":{"status":"INSUFFICIENT","clusters":2,"unit":"MATCHDAY","interval":null}}. Meno di sei giornate indipendenti significa evidenza insufficiente, anche se il valore medio migliora. La Poisson è un punteggio diagnostico delle medie: non certifica le distribuzioni o le probabilità dei mercati pubblicati.

## Previsioni di squadra

69 gare MD10–16. Prima di ogni gara i coefficienti sono stimati solo su giornate precedenti disponibili al cutoff. Baseline archiviate del motore di allora; confronto con sola ricalibrazione e ricalibrazione più coordinate, stessi esiti e fixture. Non è una ricostruzione retroattiva del motore attuale.

## Squadre: valori inferiori indicano errore minore

| Modello | goalLogLoss | outcomeLogLoss | over25LogLoss | bttsLogLoss |
|---|---:|---:|---:|---:|
| baseline | 3.058578 | 0.984317 | 0.646738 | 0.697716 |
| calibration | 3.128391 | 0.980727 | 0.669898 | 0.737627 |
| spatial | 3.130827 | 0.980560 | 0.672217 | 0.739613 |

Delta coordinate contro sola ricalibrazione: {"goalLogLoss":0.002435999100042885,"outcomeLogLoss":-0.00016671390648481665,"over25LogLoss":0.0023196541630169376,"bttsLogLoss":0.0019858527557612415}.

Incertezza raggruppata per giornata: {"status":"DESCRIPTIVE","clusters":7,"unit":"MATCHDAY","iterations":5000,"seed":20261029,"interval":[-0.0010547928195676754,0.006434879993032088]}. Il risultato primario di squadra è la log loss gol; le altre metriche sono secondarie e non si sceglie a posteriori il mercato migliore.

## Limiti e integrità

- Archived baseline timestamp/contract required. Historical event availability at original prediction time is not proven.
- Only complete joint shots AND SOT budgets included; shot-only fixtures counted among exclusions.
- Poisson count loss is a diagnostic of means, not a validation of published market probabilities or starter/substitute distributions.
- Bench means and starter/bench budget split unchanged; intervention is within expected starters only.
- No coefficient selected on these outcomes. Fixed positive beta is a hypothesis, not a fitted production weight.
- Unknown outcomes excluded, never scored as zero. Explicit DNP evaluated separately in stored records.
- Role labels absent from normalized shot events remain unknown; v2 unknown-role attenuation applies.
- Archived engine versions differ: this is an extension of historical research, not a replay of the current engine on old fixtures.
- Calibration control isolates the extra coordinate signal from generic recalibration.
- Earlier results have been explored; chronological testing remains retrospective, not independent confirmation.

Test: PASS. Dati operativi invariati: true. Non sono stati eseguiti builder, ricalcoli pubblici, aggiornamenti di selezioni o deploy.

## Riproduzione

Eseguire `node scripts/research/shot-position-experiment-2026-12-22.cjs`. Protocollo, risultati completi con proiezioni abbinate, motivi di esclusione, hash degli input/codice e verifiche: `data/analysis/shot-position-experiment-2026-12-22/`. Il runner scrive soltanto questi risultati di ricerca e questo report.
