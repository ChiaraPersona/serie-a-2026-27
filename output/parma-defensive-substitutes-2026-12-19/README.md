# Verifica dei subentranti difensivi del Parma

Verifica prepartita di Sassuolo–Parma, 19 dicembre 2026: 15 gare di Serie A 2026/27 concluse, senza Coppa Italia, campionati giovanili o dati della gara da prevedere.

## Dati recuperati

- Carboni inutilizzato contro Juventus (MD2) e Monza (MD3).
- Drobnič inutilizzato contro Monza (MD3).
- Djibril Diallo inutilizzato contro Inter (MD6): sostituisce una duplicazione errata di Ousmane tra gli inutilizzati.

Le quattro osservazioni sono verificate sui referti StatMuse archiviati, con ID, nomi, numeri di maglia ed eventi di sostituzione. Fonte canonica risultati e calendario normalizzato sono sincronizzati. Nessuna presenza, minuto giocato o statistica di tiro è stata aggiunta.

## Omonimia esclusa

In Parma–Torino (MD7), il provider usa ID/nome di Djibril per il numero 7. Il riepilogo ufficiale della Lega pubblicato dal Bologna, FotMob e altri tabellini identificano il subentrato come Ousmane Diallo. Il dato non viene trasformato in un subentro difensivo di Djibril. I dati originali restano archiviati; la discordanza è documentata in `audit.json`.

## Correzione del campione di minutaggio

La ricerca sui titolari ha individuato la causa del blocco: gli 8 minuti di Ndiaye in Parma–Bologna terminano con un'espulsione verificata. Non rappresentano un'uscita sostituibile. Il calcolo usava quella gara sia nella media dei minuti da titolare sia nella media recente, producendo domanda per una sostituzione impossibile dopo il rosso.

La preparazione dei soli dati di minutaggio ora esclude le partenze interrotte da un'espulsione sul campo. Gli 8 minuti, il rosso, le presenze, i tiri e i SOT restano integralmente nello storico e nelle baseline statistiche. Non vengono aggiunti minuti o ingressi fittizi. Cartellini gialli, espulsioni dalla panchina, espulsioni successive a una sostituzione, rossi dopo i tempi regolamentari e provvedimenti post-partita non eliminano partenze ordinarie dal campione.

Le funzioni di stima, i pesi, le capacità dei subentranti, le soglie di approvazione e i budget di squadra restano invariati. La correzione è applicata dal modello alle nuove elaborazioni prepartita; nessuna previsione storica viene ricalcolata. La sola fixture rigenerata è Sassuolo–Parma.

## Storico verificato e capacità

| Riserva difensiva ufficiale | Campioni in panchina | Subentri | Minuti giocati da subentrato | Capacità del modello |
|---|---:|---:|---:|---:|
| Carboni | 11 | 0 | 0 | 0 |
| Drobnič | 7 | 1 | 45 | 12,857143 |
| Djibril Diallo | 1 | 0 | 0 | 0 |
| Varali | 0 | 0 | 0 | 0 |

Il modello usa `90 × subentri / campioni in panchina`, mantenendo i requisiti minimi esistenti. Prima di correggere il trattamento dell'espulsione, la domanda difensiva era 19,60 minuti, contro una capacità di 90/7 = 12,857143 minuti: residuo **6,742857 minuti**.

Il precedente valore 4,60 dipendeva dal campione incompleto di Drobnič: 19,60 − 90/6. Recuperare la panchina omessa corregge il denominatore, senza creare un ingresso in campo. Tiri e SOT osservati sono già presenti in tutte le sei presenze di Drobnič e le quattro di Carboni. Non manca una statistica di tiro da importare per risolvere la capacità.

Con i dati di minutaggio correttamente condizionati, la stima di Ndiaye passa da 74,4 a **87,5 minuti** e la domanda difensiva complessiva a **6,50 minuti**. Lo storico osservato di Drobnič li copre. Il budget restituisce **COMPLETE** per tiri e SOT, senza residui e con SOT individuali non superiori ai tiri. Non è stato impiegato un modello alternativo.

## Verifiche

- `node scripts/audit-parma-defensive-substitutes-2026-12-19.cjs --check`
- `node scripts/test-parma-defensive-budget-history.cjs`
- `node scripts/test-starter-minute-dismissals.cjs`
- `node scripts/test-future-starter-substitute-budget.cjs`
- `node scripts/test-official-sassuolo-parma-2026-12-19.cjs`
- `invariants.json`: confronto con il checkout precedente delle statistiche storiche, delle altre fixture e della policy.

Tutte le evidenze e le fonti restano interne. Nessun commit, push o deploy eseguito per questa verifica.
