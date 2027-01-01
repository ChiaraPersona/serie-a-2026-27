# Statistiche dei trasferimenti ufficiali - 1 gennaio 2027

Aggiornamento locale delle rose e dei comparatori di Frosinone, Napoli e Genoa.
Nessun motore previsionale eseguito; nessun commit, push o deploy.

| Giocatore | Campione principale | PG | Minuti | Gol | Assist | Tiri | SOT |
|---|---|---:|---:|---:|---:|---:|---:|
| Paulos Johannes Abraham | Hammarby, Allsvenskan 2026 | 30 | 2393 | 18 | 6 | 92 | 46 |
| André Luiz Santos Dias | Corinthians, Brasileirão Série A 2026 | 26 | 1607 | 4 | 2 | 19 | 6 |
| Lorenzo Lucca | Napoli, Serie A 2026/27 | 12 | 329 | 0 | 0 | 14 | 5 |

Fonte canonica interna: `data/sources/team-pages/transfer-season-statistics-2026-27.json`.
Contiene URL, campi verificati, scelte tra rilevazioni discordanti e limiti del campione.
Lucca viene aggregato esclusivamente dai referti canonici con il suo player ID.
Le medie per 90 minuti sono derivate dai totali e dai minuti adottati, senza copiare medie arrotondate.

Le altre quattro competizioni di André sono archiviate separatamente dal campionato.
Cassa: zero presenze al Catanzaro; cartellini non verificati N/D.
Panada: zero presenze in Serie A, due presenze e 39 minuti in Coppa Italia.
Entrambi restano fuori dalle rose attuali di Serie A.
Archivio tecnico: `data/technical-archive/transfer-season-statistics-2027-01-01.json`.

I campioni precedenti al trasferimento sono descrittivi e mostrano squadra,
competizione e stagione nella rosa e nel comparatore. Le classifiche di squadra
continuano a usare soltanto le partite della squadra; i dati esteri non vengono
aggiunti alle classifiche di Serie A.

Verifiche:
- Test dati: tre profili sincronizzati, due ceduti archiviati, idempotenza,
  campioni separati, coerenza tiri/SOT, zero rispetto a N/D e per-90.
- Confronto delle cinque squadre interessate: nessuna modifica estranea al nuovo campo descrittivo.
- 1155 file di previsioni, mercati, quote e Schedina invariati rispetto all'inizio di questo aggiornamento.
- Sei verifiche browser a 1440 e 390 pixel: totali, per-90, competizione,
  comparatore e cambio periodo; nessun errore JavaScript o overflow di pagina.
- Evidenze: `output/transfer-season-statistics-2027-01-01/`.
