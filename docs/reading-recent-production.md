# Produzione recente nelle Letture Serie A

Sezione descrittiva riservata alla Serie A. Non viene mostrata e non carica dati
nelle Letture Champions o Coppa Italia. Nessuna modifica a motori, contratti,
quote, criteri di approvazione o previsioni individuali.

## Catena dei dati

- Partite e presenze: `data/normalized/matches.json`.
- xA: `data/sources/serie-a-assist-observations-2026-27.json`.
- xG: `data/sources/serie-a-goal-xg-observations-2026-27.json`.
- Builder: `scripts/build-reading-production.mjs`, incluso nel build sito per le
  pagine Serie A; genera soltanto proiezioni descrittive.
- Output: `data/generated/reading-production/<fixtureId>.json`, una proiezione
  leggera per ciascuna delle 380 fixture, senza URL o metadati dei provider.
- UI: `reading-detail/recent-production.mjs`, montata dalla shell solo quando
  `model.competition === 'serie-a'`.

## Regole

Per ogni giocatore si considerano le ultime cinque presenze documentate nella
stessa squadra e stagione Serie A, con data strettamente precedente alla fixture.
Servono almeno tre presenze e 270 minuti; gol, assist e cartellini recenti non
interrompono la finestra. Assenze documentate vengono saltate; una partecipazione
o un minutaggio sconosciuti interrompono la ricostruzione. Date future mancanti
producono N/D, senza inventare un cutoff.

Gli ID devono coincidere esattamente. Il renderer filtra i dati sui titolari della
formazione ufficiale o probabile mostrata per quella partita. Riserve e semplici
riferimenti non confermati non entrano negli elenchi. La precedenza degli ufficiali
è quella della Lettura esistente, senza attivare nuovi filtri operativi.

Gli Assist mostrano anche le occasioni create totali nella stessa finestra;
se il dato manca in una presenza, il totale resta N/D.

Nessun limite al numero di profili: vengono mostrati tutti i titolari idonei.
Gol: xG/90 >= 0,25, almeno 3 tiri in porta complessivi e tiri in porta in almeno
2 presenze. Assist: xA/90 >= 0,15, almeno 5 occasioni create complessive e occasioni
create in almeno 3 presenze. Ordinamento decrescente per xG/90 e xA/90, senza
arrotondamento preliminare. Totali e medie per 90 minuti restano entrambi visibili.
Le soglie sono filtri descrittivi concordati, non criteri previsionali validati.
Dati incompleti nelle metriche della categoria escludono il profilo da quella
lista; i dati interni mancanti restano null. La continuità è calcolata sulle
stesse presenze dei totali e rimane null se manca una singola osservazione.
Se nessuno supera i filtri: “Nessun profilo con produzione recente sufficiente”.
Cartellini esclusi dalla Produzione recente e conservati nella sezione dedicata.

La sezione è indipendente dai Ritardi, che conservano invece il requisito delle
presenze senza esito. Su richiesta dell'utente, anche i Gol dei Ritardi sono ora
ordinati per xG totali sullo stesso pool prima filtrato per SOT positivi.

## Verifiche

- `node scripts/test-reading-production.mjs`: 380 proiezioni, date/ID, mancanti,
  assenze, assenza del filtro ritardo, titolarità e competizioni escluse.
- `node scripts/test-schedina-delays.mjs`: ordinamento per xG, N/D e soglie
  descrittive preesistenti; Assist e Cartellini invariati.
- `node scripts/check-schedina-delays.cjs`: desktop 1440 e mobile 390, dieci Letture
  MD17, Ritardi, scenari xG/xA N/D, future formazioni non confermate e assenza
  della sezione e dei relativi fetch in Champions/Coppa.

Evidenze locali: `output/serie-a-production-final/`.
