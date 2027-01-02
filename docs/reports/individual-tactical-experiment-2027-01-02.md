# Esperimento tattico sui tiri individuali

Eseguito 2027-01-02T10:43:09.151Z, solo ricerca locale. Questo è l’esperimento pertinente ai tiri individuali. Il precedente tactical-incremental-experiment-2027-01-02 valutava gol ed esiti e non rispondeva a questo obiettivo; i relativi congelamenti sono conservati come confronto separato.

## Domanda e ipotesi

Una criticità documentata sulla destra difensiva può migliorare la distribuzione individuale dei tiri se dà più peso ai giocatori con ruolo esplicito sul lato sinistro avversario? È una proxy posizionale sperimentale, non una misura dell’origine delle occasioni e non la certezza che chi parte a sinistra sia il finalizzatore. Non si trasformano i correttivi sui gol in correttivi individuali.

Quattro confronti: baseline joint serializzata, controllo del solo ruolo sinistro indipendente dalle criticità, variante condizionata alla criticità, variante che richiede anche il medesimo meccanismo documentato nell’avversaria. Peso +5% al gruppo sinistro, senza fit, riallocazione vincolata entro ±5% per giocatore. Totale tiri dei titolari e budget panchina conservati separatamente. Minuti e SOT invariati, tiri sempre almeno pari ai SOT conosciuti. Non si modifica il modello operative né si ricalcolano retroattivamente pronostici pubblicati.

Per turnover-counter mancano profili canonici individuali di transizione; per compact-block manca una risposta individuale misurata contro blocchi compatti. Astensione su questi meccanismi. Le coordinate del tiro non dimostrano l’azione che lo ha prodotto e le cronache senza playerId non sono abbinate per nomi approssimativi. Il lato central di fallback non prova un ruolo centrale noto.

## Confronto retrospettivo sul modello joint corrente archiviato

16 gare, 574 osservazioni individuali verificate, giornate 15, 16. Richiesti modello starter-substitute-joint-budget-v1, generazione con SOT joint e budget tiri completi per entrambe le squadre. Non si usano vecchie proiezioni per riempire N/D. Le baseline storiche non attestano tutti i byte del builder individuale attuale: restano un confronto sulla famiglia joint emessa allora, non un replay integrale del codice odierno.

| Modello | Count loss tiri | MAE tiri | Brier almeno 2 tiri |
|---|---:|---:|---:|
| baseline | 1.002671 | 0.645763 | 0.111700 |
| roleControl | 1.002505 | 0.645701 | 0.111802 |
| weakness | 1.002744 | 0.645480 | 0.111692 |
| matchup | 1.002671 | 0.645763 | 0.111700 |

Gare cambiate: {"baseline":0,"roleControl":16,"weakness":3,"matchup":0}. Giocatori cambiati: {"baseline":0,"roleControl":320,"weakness":40,"matchup":0}. Nei soli 3 incontri modificati dalla variante primaria: count loss baseline 1.022217, variante 1.022607, controllo solo ruolo 1.022542. Delta variante-baseline 0.000390, variante-controllo 0.000065. Un delta negativo è favorevole.

Incertezza: {"status":"INSUFFICIENT","clusters":2,"unit":"MATCHDAY","interval":null}. Le metriche sono prima mediate per fixture; non si contano giocatori come giornate indipendenti. DNP espliciti valutati zero, dati mancanti esclusi. Le probabilità almeno 2 tiri derivano dalla stessa Poisson delle medie del modello; sono diagnostiche e non sono una nuova approvazione dei contratti o delle selezioni.

## Disponibilità rigorosa e attestazione

Disponibilità interna = pubblicazione, verifica degli archivi e revisione del meccanismo; escluso il giorno coincidente quando manca l’orario. Le classificazioni sono del 31 dicembre, quindi il replay per pubblicazione è esplorativo e non dimostra efficacia prospettica. Con disponibilità interna, gare storiche modificate: 0. Prime baseline sigillate con metodo attestato e budget joint della generazione richiesta: 0, casi modificati 0. Non si presenta il campione non attestato come prova del codice esatto corrente.

## Confronti individuali futuri congelati

10 fixture congelate prima dei rispettivi kickoff con ora reale, baseline originale, proiezioni e probabilità individuali complete, evidenze, hash del codice e degli input. Prima cattura immutabile. 10 risultati in attesa, 0 quarantene. Non si acquisiscono esiti né si avvia un aggiornamento automatico. I precedenti congelamenti sui gol non sono stati trasformati o sovrascritti.

### fiorentina–lazio

Matchup dello stesso meccanismo: sì, con i limiti del campione offensivo indicati nei dati.

| Giocatore | Tiri attesi attuali | Tiri variante | Probabilità almeno 2 tiri, attuale → variante |
|---|---:|---:|---:|
| Arthur Atta (fiorentina) | 1.9613 | 2.0390 | 58.34% → 60.44% |
| Marco Brescianini (fiorentina) | 1.0839 | 1.1268 | 29.51% → 31.08% |

Il guadagno del gruppo è compensato dagli altri titolari della stessa squadra; tutti i valori e le compensazioni sono nel congelamento. Il totale squadra, il budget panchina, i minuti e i SOT non cambiano.

### roma–frosinone

Matchup dello stesso meccanismo: non documentato.

| Giocatore | Tiri attesi attuali | Tiri variante | Probabilità almeno 2 tiri, attuale → variante |
|---|---:|---:|---:|
| Gabriele Bracaglia (frosinone) | 0.8671 | 0.9013 | 21.55% → 22.80% |
| Giorgi Kvernadze (frosinone) | 2.1753 | 2.2611 | 63.94% → 66.01% |

Il guadagno del gruppo è compensato dagli altri titolari della stessa squadra; tutti i valori e le compensazioni sono nel congelamento. Il totale squadra, il budget panchina, i minuti e i SOT non cambiano.


Monza–Milan: nessun correttivo individuale dalla difficoltà contro blocco compatto; questo esperimento conserva i valori attuali. Le altre fixture senza meccanismo individuale applicabile restano invariate, con motivi di astensione nel JSON.

## Esito e limiti

Campione insufficiente per promuovere la proxy. Il controllo solo ruolo va letto insieme alla baseline: un eventuale piccolo vantaggio storico non dimostra che la conoscenza delle criticità aggiunga informazione. Nessuna conclusione per altri meccanismi, SOT, DUO o rendimento economico.

- Left-sided involvement does not establish who shoots: a left-side entry can serve a central finisher.
- The experiment tests a positional proxy triggered by qualitative evidence, not a measured individual causal matchup.
- No player style is inferred from generic CF/W/central fallback roles, shot locations or commentary names.
- Existing individual engine already has matchup modifiers; the role-only control exposes a generic positional effect.
- Publication replay uses mechanisms reviewed after historical outcomes; strict acquisition/review timing is separate.
- Archived joint-model version is verified on payload, but all historical budget-builder/input hashes are not preserved; not an exact replay of today's minute estimator.
- Poisson count loss scores the predicted means. It does not validate starter/substitute mixtures, betting contracts or profitability.
- Single-match opponent strengths retain their scope; matchup means matched mechanism, not demonstrated future advantage.

## Riproduzione e controlli

node --test scripts/research/test-individual-tactical-experiment.cjs

node scripts/research/individual-tactical-experiment.cjs

node scripts/research/individual-tactical-experiment.cjs --evaluate-only

Il flag evaluate-only non crea nuovi congelamenti. La valutazione futura usa probabilità congelate e si mette in quarantena se cambia il codice di scoring/ricerca: nessuna reinterpretazione retroattiva. Output completi e tutte le astensioni in data/analysis/individual-tactical-experiment-2027-01-02-v2/results.json; snapshot in frozen/; protocollo e hash nella medesima cartella. Nota del metodo: docs/reports/individual-tactical-method-audit-2027-01-02.md.

Integrità file operativi: true, 989 file controllati. Controlli invarianti: budget titolari/panchina distinti invariati; SOT e minuti invariati; tiri >= SOT noti; target/future evidence invariance; outcomes abbinati per ID; nessun fallback legacy; unknown esclusi. Nessun commit, push o deploy.

## Perimetro del controllo e ricevute

Il confronto con roleControl valuta due strategie complete sulle stesse fixture: il controllo tratta entrambi i gruppi sinistri, mentre weakness tratta solo la squadra con criticità avversaria. Non isola causalmente il valore dell’informazione tattica a parità di squadra trattata.

La versione v2 amplia soltanto le ricevute delle dipendenze del metodo e il controllo sui minuti: ipotesi, ruoli, coefficiente, campione e valori numerici restano gli stessi della prima esecuzione. Le prime catture v1 sono conservate, senza sovrascriverle, nella cartella individual-tactical-experiment-2027-01-02; i confronti individuali di riferimento sono i nuovi first v2, congelati anch’essi prima dei kickoff. Il codice v1 originale è conservato nella cartella v1 per audit.
