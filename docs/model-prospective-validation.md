# Verifica prospettica delle previsioni operative Opta e xGOT

Attivazione richiesta il 1 dicembre 2026. Il registro è interno: non cambia
formule, pesi, quote, selezioni o interfaccia. Non sostituisce il precedente
studio `xgot-prospective-v2` e non ne modifica protocolli o catture.

## Attivazione e uso

`node scripts/model-prospective/run.cjs activate` congela il protocollo e
acquisisce le previsioni già disponibili. `capture` acquisisce gli aggiornamenti;
`evaluate` legge gli esiti canonici senza ricostruire previsioni passate.
I builder ordinari delle previsioni Serie A e degli scenari Champions e la
proiezione delle Letture e il build del sito richiamano cattura e valutazione
quando il protocollo è presente. Nessun servizio in background è necessario:
la verifica si aggiorna durante questi aggiornamenti del sito. Per staging e
diagnostica usare `MODEL_PROSPECTIVE_DISABLED=1`.

Gli snapshot in `data/predictions/model-prospective-v1/` sono esclusi dal
pacchetto pubblico. I report sono in `data/analysis/model-prospective-v1/`.
I problemi dell'integrazione automatica sono registrati in
`output/model-prospective-v1/last-error.json`; non bloccano i pronostici.

## Cattura e riferimenti

Sono ammesse solo gare programmate, con kickoff noto e futuro in Europe/Rome,
previsioni generate prima della cattura e vecchie al massimo 48 ore. L'orologio
è quello locale UTC: nessuna retrodatazione o marca temporale esterna.
La prima cattura resta primaria e immutabile; gli aggiornamenti rimangono
revisioni separate, escluse dalla valutazione primaria. Ogni cattura conserva
previsione originale, ricevute degli input, versione del modello e hash.
Protocolli e metodi sono congelati: un loro cambiamento richiede un nuovo studio.

I riferimenti non applicano nuovamente xGOT a un modello che già lo include:

- **Senza xGOT:** matrice ottenuta dai gol `unadjusted` già registrati. In
  Champions viene condizionata con `probabilitiesBeforeXgot` usando il modulo
  esistente. Se quei valori mancano il confronto resta indisponibile.
- **Tecnico prima di Opta:** matrice tecnica registrata nel componente
  `europeanReading.baseline`, prima del condizionamento Opta; mantiene xGOT.
  Non è una ricostruzione del vecchio modello Elo e non dimostra che Opta
  sia migliore di quel modello.

Le distribuzioni sono ricostruite soltanto con `scoreMatrix` e `conditionScores`
esistenti. Si controlla la coerenza con le probabilità pubblicate. I modelli
senza xGOT applicato non entrano artificialmente nel confronto senza xGOT.

## Valutazione

Serie A e Champions, versioni del modello, riferimenti e mercati restano
separati. Esiti 1X2, Over 1.5/2.5/3.5, entrambe a segno, risultato esatto e gol
ricevono riepiloghi distinti. Si misurano log loss, Brier e calibrazione quando
applicabili; per i gol MAE e bias. I risultati oltre il supporto 0–7 della matrice
non sono scartati: si usa il pavimento probabilistico congelato 1e-12 e si
registra il conteggio fuori griglia.

Il confronto appaiato usa bootstrap per settimana, 2.000 replicazioni e seed
fisso. Per il solo 1X2 si riutilizzano i limiti di ricerca xGOT esistenti: almeno
100 fixture e sei settimane, limite superiore dell'intervallo log loss sotto
zero, Brier non peggiore e peggioramento ECE massimo 0,01. Gli altri mercati
restano diagnostici; nessuna soglia nuova diventa un criterio operativo.

Si usano soltanto esiti conclusi con identità esatte ed evidenze canoniche.
Valori mancanti restano mancanti, zero è un risultato valido. Cambi di identità,
data o punteggi discordanti vanno in quarantena. Le metriche sono verifiche
statistiche, non liquidazioni certificate dal bookmaker.

`predictiveUseApproved` e `certifiedProviderSettlement` restano `false`, anche
se compare un segnale favorevole. Tiri, SOT, corner, disciplina, giocatori,
DUO e pali/traverse non ricevono un'approvazione per effetto dell'1X2.
I relativi protocolli esistenti restano separati. Il rendimento economico
richiede contratti e quote esatti congelati e portafogli originari/filtrati
distinti: questo studio non inventa un ROI né ricava nuove quote.

Per tiri, SOT, corner, falli e gialli squadra sono inoltre congelate le medie
operative già presenti e calcolati MAE/bias dopo la gara, separando casa e
trasferta e verificando gli ID canonici. Senza un riferimento già disponibile
il campo baseline resta nullo: queste metriche descrivono l'errore del modello,
non dimostrano un miglioramento dovuto a Opta/xGOT. Referti discordanti o
conteggi mancanti sono esclusi con motivo esplicito, senza usare zero.

## Controlli

`node scripts/test-model-prospective.cjs` verifica cutoff, immutabilità,
revisioni, riferimenti, esiti nulli/zero, identità, conflitti, metriche,
separazione dei mercati, integrità e assenza di scritture sulle previsioni.
`node scripts/test-package-pages.cjs` verifica l'esclusione degli snapshot.
