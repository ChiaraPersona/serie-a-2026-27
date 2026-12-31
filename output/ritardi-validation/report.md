# Test esplorativo della struttura Ritardi

Verifica retrospettiva del 30 dicembre 2026. Nessuna modifica al sito, ai motori, alle soglie o alle selezioni operative. Non e una valutazione di rendimento economico.

## Campione e metodo

- 12 giornate: 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16.
- Probabili archiviate con timestamp antecedente al primo calcio d'inizio; la giornata 9 e esclusa per snapshot tardivo.
- In ogni simulazione solo referti di giornate precedenti e con data prima del turno. Nessun aggiornamento retroattivo con gli undici reali.
- Regole e ordinamento attuali riutilizzati senza modifiche: max sei profili/categoria. Gli xG oggi sono descrittivi; il confronto di un ordinamento per xG e esclusivamente sperimentale.
- Denominatore principale: profili nominati con esito noto nella fixture indicata. Non presenza documentata = nessun evento statistico; esito o partecipazione ignoti esclusi e conteggiati. Non equivale a perdita di una scommessa.
- I file delle probabili e i referti sono quelli oggi archiviati: i timestamp supportano il cutoff ma non provano che i contenuti fossero immutati. Le regole sono state definite conoscendo la stessa stagione. Nessuna pretesa di validazione prospettica.

## Risultati

| Categoria / criterio | Esiti positivi / noti | Frequenza | Tra chi ha giocato | Assenze | Esiti ignoti |
|---|---:|---:|---:|---:|---:|
| Gol - Ritardi attuali | 14/70 | 20.0% | 14/70 (20.0%) | 0 | 2 |
| Gol - Solo ritardo esatto | 1/70 | 1.4% | 1/70 (1.4%) | 0 | 2 |
| Gol - Produzione senza filtro ritardo | 21/72 | 29.2% | 21/70 (30.0%) | 2 | 0 |
| Gol - SOT top6, pool xG comune | 14/70 | 20.0% | 14/70 (20.0%) | 0 | 2 |
| Gol - xG top6, pool xG comune | 18/69 | 26.1% | 18/67 (26.9%) | 2 | 3 |
| Gol - Tutti i probabili di movimento | 248/2348 | 10.6% | 248/2223 (11.2%) | 125 | 51 |
| Gol - Pool eleggibile attuale | 68/698 | 9.7% | 68/662 (10.3%) | 36 | 18 |
| Assist - Ritardi attuali | 7/71 | 9.9% | 7/70 (10.0%) | 1 | 1 |
| Assist - Solo ritardo esatto | 5/72 | 6.9% | 5/72 (6.9%) | 0 | 0 |
| Assist - Produzione senza filtro ritardo | 7/71 | 9.9% | 7/70 (10.0%) | 1 | 1 |
| Assist - Tutti i probabili di movimento | 177/2349 | 7.5% | 177/2224 (8.0%) | 125 | 50 |
| Assist - Pool eleggibile attuale | 88/1421 | 6.2% | 88/1350 (6.5%) | 71 | 33 |
| Cartellini - Ritardi attuali | 13/72 | 18.1% | 13/72 (18.1%) | 0 | 0 |
| Cartellini - Solo ritardo esatto | 9/71 | 12.7% | 9/71 (12.7%) | 0 | 1 |
| Cartellini - Produzione senza filtro ritardo | 18/72 | 25.0% | 18/69 (26.1%) | 3 | 0 |
| Cartellini - Tutti i probabili di movimento | 294/2348 | 12.5% | 294/2223 (13.2%) | 125 | 51 |
| Cartellini - Pool eleggibile attuale | 138/1121 | 12.3% | 138/1067 (12.9%) | 54 | 24 |

Ogni lista top6 contiene 72 nominativi complessivi. I denominatori inferiori a 72 dipendono da partecipazioni o esiti non certificabili: non vengono convertiti in esiti negativi. La revisione ha reso conservativi i casi assenti dal referto ma senza DNP esplicito, lasciandoli N/D.

Il confronto con tutti i probabili riguarda un universo diverso da quello filtrato per ritardo. Il pool eleggibile e una frequenza aggregata pesata per numero di candidati, non una simulazione esatta di sei estrazioni casuali per giornata. La baseline solo ritardo richiede un conteggio esatto, mentre la pagina puo includere una finestra recente valida con ritardo esatto N/D: i due universi non coincidono. Le frequenze aggregate non dimostrano un effetto causale del ritardo.

## Differenze e incertezza

Intervalli indicativi al 95% da 10.000 bootstrap appaiati per giornata, seed 20261230. Dodici soli cluster, correlazione tra giocatori ripetuti e confronti multipli: nessuna proclamazione di significativita o di metodo vincente. Gli intervalli escludono gli esiti N/D e non risolvono eventuali distorsioni dovute ai mancanti.

| Categoria | Confronto A - B | Differenza punti percentuali | Intervallo 95% |
|---|---|---:|---:|
| Gol | Ritardi attuali - Solo ritardo esatto | +18.6 | [+8.4; +29.6] |
| Gol | Ritardi attuali - Produzione senza filtro ritardo | -9.2 | [-25.8; +6.9] |
| Gol | Ritardi attuali - Tutti i probabili di movimento | +9.4 | [-0.6; +20.0] |
| Gol | Ritardi attuali - Pool eleggibile attuale | +10.3 | [+1.2; +19.4] |
| Gol | xG top6, pool xG comune - SOT top6, pool xG comune | +6.1 | [-3.9; +15.7] |
| Assist | Ritardi attuali - Solo ritardo esatto | +2.9 | [-5.5; +11.5] |
| Assist | Ritardi attuali - Produzione senza filtro ritardo | +0.0 | [-5.5; +5.5] |
| Assist | Ritardi attuali - Tutti i probabili di movimento | +2.3 | [-3.3; +8.4] |
| Assist | Ritardi attuali - Pool eleggibile attuale | +3.7 | [-2.0; +9.8] |
| Cartellini | Ritardi attuali - Solo ritardo esatto | +5.4 | [-5.8; +17.9] |
| Cartellini | Ritardi attuali - Produzione senza filtro ritardo | -6.9 | [-13.9; +0.0] |
| Cartellini | Ritardi attuali - Tutti i probabili di movimento | +5.5 | [-3.2; +15.3] |
| Cartellini | Ritardi attuali - Pool eleggibile attuale | +5.7 | [-3.1; +15.1] |

## Stabilita temporale

| Campione | Gol | Assist | Cartellini |
|---|---:|---:|---:|
| MD4-10 | 10/36 (27.8%) | 2/35 (5.7%) | 3/36 (8.3%) |
| MD11-16 | 4/34 (11.8%) | 5/36 (13.9%) | 10/36 (27.8%) |

## Copertura xA

- Finestre complete: 72 profili; 7/71 esiti positivi noti.
- Finestre unavailable: 0 profili; 0/0 esiti positivi noti.

## Ritardi esatti e incompleti

| Categoria | Ritardo esatto | Ritardo incompleto |
|---|---:|---:|
| Gol | 57 nominati, 12/57 esiti positivi noti | 15 nominati, 2/13 esiti positivi noti |
| Assist | 64 nominati, 7/64 esiti positivi noti | 8 nominati, 0/7 esiti positivi noti |
| Cartellini | 67 nominati, 13/67 esiti positivi noti | 5 nominati, 0/5 esiti positivi noti |

## Sensibilita agli esiti ignoti

Limiti aritmetici sui 72 nominativi assumendo, soltanto per misurare l'incertezza, nessun esito oppure un esito positivo per ogni caso N/D. Questi limiti non imputano valori ai dati.

| Categoria / criterio | Limite inferiore | Limite superiore |
|---|---:|---:|
| Gol - Ritardi attuali | 19.4% | 22.2% |
| Gol - Solo ritardo esatto | 1.4% | 4.2% |
| Gol - Produzione senza filtro ritardo | 29.2% | 29.2% |
| Gol - SOT top6, pool xG comune | 19.4% | 22.2% |
| Gol - xG top6, pool xG comune | 25.0% | 29.2% |
| Assist - Ritardi attuali | 9.7% | 11.1% |
| Assist - Solo ritardo esatto | 6.9% | 6.9% |
| Assist - Produzione senza filtro ritardo | 9.7% | 11.1% |
| Cartellini - Ritardi attuali | 18.1% | 18.1% |
| Cartellini - Solo ritardo esatto | 12.5% | 13.9% |
| Cartellini - Produzione senza filtro ritardo | 25.0% | 25.0% |

## Come interpretare la solidita

- La correttezza della pipeline e verificabile con ID, cutoff, N/D e test riproducibili. Questo non certifica capacita predittiva.
- Il ritardo non assegna al giocatore un credito da recuperare. Un profilo puo essere da molte gare senza esito semplicemente perche lo produce raramente.
- La graduatoria Gol attuale usa i tiri in porta; mostrare xG non equivale a utilizzarli nell'ordinamento.
- Quote, combinabilita, probabilita calibrate, EV e liquidazioni certificate non sono stati valutati. Non e possibile dedurre convenienza o rendimento da queste frequenze.
- Il passo successivo e congelare le liste prima dei prossimi turni, conservare tutte le astensioni e valutare su nuove gare senza aggiustare i criteri dopo ogni risultato.

## Riproducibilita

- Comando: node scripts/research/ritardi/run.mjs
- Riepilogo: python scripts/research/ritardi/summarize.py
- protocol.md: metodo fissato prima di estrarre gli esiti.
- results.json: profili per turno, feature, evidenze, esiti e ragioni dei mancanti.
- summary.json: conteggi, denominatori, split e bootstrap.
- scope.json: hash degli input e conferma che i dati di produzione sono invariati.
- method-review.md: revisione indipendente del metodo.
