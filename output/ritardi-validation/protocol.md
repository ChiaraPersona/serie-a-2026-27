# Protocollo esplorativo Ritardi, 30 dicembre 2026

Obiettivo: misurare gli esiti successivi dei profili descrittivi e confrontarli con criteri semplici. Nessun aggiornamento di motori, soglie, probabilita, quote o sito.

- Universo: Serie A 2026/27, giornate 4-16 concluse; almeno tre gare storiche necessarie. Probabili archiviate con importedAt precedente al primo calcio d'inizio del turno. Snapshot successivi esclusi (atteso MD9).
- Congelamento: solo gare di giornate precedenti, concluse e con data prima del primo giorno del turno. Nessun dato del turno valutato negli input. Formazioni iniziali probabili, senza correzioni ufficiali retroattive. I timestamp attuali non costituiscono prova di immutabilita storica dei file.
- Nessun nuovo modello: riuso esatto di analyseDelays, max sei profili/categoria. Partenze effettive e risultati sono usati solo per valutare gli esiti.
- Baseline: tutti i probabili giocatori di movimento; ritardo puro (stessi almeno 3 presenze e 180 minuti senza esito, ordinati per ritardo esatto); produzione senza filtro ritardo (ultime 3-5 presenze, almeno 180 minuti, ordinate per SOT/xA/falli).
- Confronto xG: top6 per SOT contro top6 per xG sul medesimo pool eleggibile della categoria Gol con xG completi. xG e solo un campo descrittivo nella pagina attuale: questa alternativa resta un confronto sperimentale, non una modifica.
- Denominatori: profili nominati con esito noto, e separatamente profili scesi in campo. Assenze documentate: nessun evento statistico; partecipazioni o esiti ignoti restano esclusi con copertura esplicita. Non sono liquidazioni bookmaker.
- xA completi e N/D separati. Nessun zero implicito, nessuna somma parziale, nessuna percentuale del contratto derivata da xA/xG.
- Incertezza: bootstrap appaiato per giornata, 10000 ricampionamenti con seed fisso; confronto con baseline e SOT/xG su stessi turni. Dodici cluster attesi, giocatori ripetuti e campione piccolo: intervalli indicativi. Nessuna ricerca di soglie, nessuna scelta del metodo vincente o promozione automatica dopo il test.
- Split descrittivo fissato prima dei risultati: MD4-10 e MD11-16. Analisi retrospettiva sullo stesso campione su cui sono state definite le regole: occorre poi validazione prospettica.
