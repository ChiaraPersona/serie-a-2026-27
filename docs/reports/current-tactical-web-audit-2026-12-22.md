# Verifica web delle evidenze tattiche 2026/27

Verifica effettuata il 22 dicembre 2026, solo su fonti primarie per il registro operativo. Le evidenze sono descrittive: nessun modello o pronostico modificato. File prodotto: `data/sources/tactical-evidence-serie-a-2026-27.json`.

## Compatibilità stagione e calendario

La stagione 2026/27 è verificabile e compatibile con le identità del checkout, comprese Venezia, Monza e Frosinone. Controllati il calendario ufficiale [Venezia](https://www.legaseriea.it/team/venezia), i risultati ufficiali MD16 e le [date della Champions 2026/27](https://www.uefa.com/uefachampionsleague/news/02a8-2174c9e9019d-f909a77bd77a-1000--202627-champions-league-all-the-league-phase-fixtures-and-results/). Nessun uso di risultati o caratteristiche 2025/26 come evidenze attuali.

## Registro prodotto

44 record con fonte, data di pubblicazione, data/campione osservato, identità canoniche, categoria e distinzione `weakness`/`strength`. Tutte le 20 squadre hanno una riga di copertura; 17 hanno almeno un record qualitativo, 11 almeno una criticità documentata. Monza, Torino e Udinese non hanno una voce qualitativa sufficientemente verificata in questo registro: restano `unconfirmed`, senza riempitivi. Le sole capacità documentate delle altre squadre non diventano automaticamente debolezze confermate.

Il numero di record non misura la forza statistica. Una cronaca di una partita rimane `single-match`; le classifiche o analisi stagionali sono `recurring` limitatamente al campione citato. Le serie di fixture dei record stagionali identificano il campione temporale della fonte, non attestano che il meccanismo si sia manifestato in ogni gara.

## Fonti primarie aperte e date controllate

| Fonte | Data verificata | Verifica temporale e ambito |
|---|---|---|
| [Occupazione e pericolosità](https://www.legaseriea.it/serie-a/news/l-angolo-tattico-occupazione-e-pericolosita) | 03/12/2026 | Pagina aperta; data confermata cercando il titolo esatto. Campione fino a MD13; distinti analisi stagionale ed episodi Sassuolo–Napoli / Como–Juventus. |
| [Un derby da prime della classe](https://www.legaseriea.it/serie-a/news/un-derby-da-prime-della-classe) | 10/12/2026 | Pagina aperta e ricerca titolo esatto con data; analisi delle prime 14 giornate, antecedente al derby MD15. |
| [Inter–Lazio, analisi tattica](https://www.legaseriea.it/supercoppa/news/inter-lazio-l-analisi-tattica) | 21/12/2026 | Analisi del campionato fino a MD16, pubblicata prima della Supercoppa. Usate caratteristiche della costruzione, senza trasferire il risultato della finale. |
| [Venezia–Monza, la salvezza prende forma](https://www.legaseriea.it/serie-a/news/venezia-monza-la-salvezza-prende-forma) | 20/12/2026 prudenziale | Gli indici squadra riportano 18/12, altri indici Lega 20/12: assunto 20/12 per non attribuire disponibilità anticipata non uniforme. In evidenza il cambio tecnico del Venezia. |
| [Fiorentina–Bologna](https://www.legaseriea.it/serie-a/news/fiorentina-bologna-2026-2027-1-3-cronaca-risultato-gol) | 20/12/2026 | Risultato, data e squadre riconciliati con fixture canonica MD16; conservato il contesto dell'espulsione viola. |
| [Roma–Juventus](https://www.legaseriea.it/serie-a/news/roma-juventus-2026-2027-0-3-cronaca-risultato-gol) | 19/12/2026 | Cronaca primaria, fixture MD16; meccanismi puntuali, non promossi a ricorrenza. |
| [Atalanta–Napoli](https://www.legaseriea.it/serie-a/news/atalanta-napoli-2026-2027-2-2-cronaca-risultato-gol) | 20/12/2026 | Cronaca primaria e data esposta in ricerca; esclusi riferimenti meteo da qualunque inferenza. |
| [Sassuolo–Parma](https://www.legaseriea.it/serie-a/news/sassuolo-parma-2026-2027-4-1-cronaca-risultato-gol) | 19/12/2026 | Pagina aperta; data confermata cercando titolo esatto e indice squadra; conservato il contesto del finale. |
| [Milan–Como](https://www.legaseriea.it/serie-a/news/milan-como-2026-2027-1-1-cronaca-risultato-gol) | 19/12/2026 | Pagina aperta e ricerca titolo esatto con data. Il lato non viene attribuito quando non dichiarato nella sequenza. |
| [Lecce–Inter](https://www.legaseriea.it/serie-a/news/lecce-inter-2026-2027-1-5-cronaca-risultato-gol) | 18/12/2026 | Pagina aperta e ricerca titolo esatto con data; episodi singoli della fixture MD16. |

## Regole di utilizzo

- Entrambe le date, pubblicazione ed evento osservato, devono precedere la fixture descritta; acquisizione e URL restano interni. Nessuna retrodatazione di un'analisi conosciuta dopo la partita.
- «Difficoltà contro difesa schierata» usa `settled-attack`, non `build-up` sotto pressing. Le due fasi non sono equivalenti.
- Un cross dalla destra offensiva corrisponde al lato sinistro difensivo; non si ricava il lato da ruolo, piede o nome del giocatore.
- Lo stato attuale del contesto tecnico va verificato separatamente. Una descrizione della gestione Nicola non viene attribuita a Stroppa, né trasferita automaticamente a future gestioni.
- La fonte può documentare una criticità; la capacità della prossima avversaria di sfruttarla rimane un'ipotesi e richiede una propria evidenza attuale.
- Nessuna dichiarazione di vulnerabilità ricorrente deriva dal solo conteggio di gol, tiri o SOT.

## Evidenze Champions consultate e non inserite nel registro Serie A

Verificata la disponibilità di analisi tecniche UEFA 2026/27, tra cui [Bayern all'Atlético](https://www.uefa.com/uefachampionsleague/news/02ab-21fd68da0a58-4f9edfbda35f-1000--in-the-zone-intensity-the-key-as-bayern-put-down-metropolit/) e [Porto–Napoli sui piazzati](https://www.uefa.com/uefachampionsleague/news/02ab-21ffa7871716-a30e4a281275-1000--in-the-zone-porto-turn-a-corner-with-set-play-prowess/). La data del primo articolo indicata in pagina non è stata riconciliata con la fixture locale in questo sottocompito; nessun record è stato trasferito per nome o punteggio soltanto.

## Verifica del file

PASS su tutti i 44 record: stagione 2026/27, pubblicazione non successiva al 22 dicembre 2026, fixture e squadra canoniche esatte, eventi non posteriori alla pubblicazione, singole gare con esattamente un fixture ID. Il controllo non equivale a validazione predittiva e non modifica il motore.
