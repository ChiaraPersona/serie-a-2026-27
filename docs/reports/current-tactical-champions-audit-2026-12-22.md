# Audit tattico Champions 2026/27 — 22 dicembre 2026

Ricerca su fonti primarie UEFA (analisi tecniche e resoconti) e Stats Perform/Opta, con identità e fixture riconciliate con il calendario canonico. Sono esclusi i quattro club italiani (Como, Inter, Napoli, Roma), trattati dal registro Serie A. Nessuna caratteristica 2025/26 è stata trasferita a questa stagione.

## Esito e uso consentito

Registro: `data/sources/tactical-evidence-champions-2026-27.json`. Contiene **84 episodi**, 47 concessioni/problemi osservati e 37 azioni offensive documentate, riferiti a tutti i **32 club non italiani**, da **17 fonti**. Tutti gli episodi hanno scope `single-match`: non dimostrano un difetto persistente o una superiorità futura. Nessuna ricorrenza è dichiarata.

Ogni record conserva URL, data di pubblicazione, data della gara, fixture ID canonico, categoria e posizione del supporto nella pagina. Dove la pagina riporta una modifica successiva alla prima pubblicazione viene usata la data successiva per un cutoff prudente. Data massima delle evidenze: 10 dicembre 2026; verifica effettuata il 22 dicembre. Un record può sostenere una lettura solo dopo la sua data di pubblicazione e di gara.

**Lati del campo:** le categorie wide-left/wide-right indicano il lato proprio della squadra. Nel caso Liverpool–Porto del 9 dicembre, la destra offensiva di Alberto Costa affronta la sinistra difensiva del Liverpool; il cross di Pietuszewski proviene invece dalla sinistra offensiva portoghese. Questi sono episodi osservati, non una vulnerabilità laterale ricorrente.

**Classificazione conservativa:** un pallone libero o una respinta rientra in second-ball, non dimostra uscita dal basso o filtranti. Le combinazioni che attirano la difesa dentro per liberare fuori restano wide. Il gol di Wirtz contro il Porto è una transizione, non un tiro da fuori: il controllo della fonte ha evitato di interpretare il generico tiro a giro come distanza.

## Copertura

| Squadra | Episodi | Problemi osservati | Azioni offensive |
|---|---:|---:|---:|
| AEK Athens | 3 | 2 | 1 |
| Arsenal | 2 | 1 | 1 |
| Aston Villa | 2 | 1 | 1 |
| Atlético de Madrid | 1 | 1 | 0 |
| Barcelona | 3 | 2 | 1 |
| Bayern München | 3 | 2 | 1 |
| Bodø/Glimt | 4 | 2 | 2 |
| Borussia Dortmund | 3 | 1 | 2 |
| Club Brugge | 3 | 1 | 2 |
| Fenerbahçe | 2 | 1 | 1 |
| Feyenoord | 2 | 2 | 0 |
| Galatasaray | 4 | 2 | 2 |
| LASK | 2 | 1 | 1 |
| Leipzig | 2 | 1 | 1 |
| Lens | 4 | 2 | 2 |
| Lille | 3 | 1 | 2 |
| Liverpool | 5 | 3 | 2 |
| Manchester City | 3 | 2 | 1 |
| Manchester United | 2 | 2 | 0 |
| Paris Saint-Germain | 3 | 1 | 2 |
| Porto | 4 | 1 | 3 |
| PSV Eindhoven | 1 | 1 | 0 |
| Real Betis | 1 | 1 | 0 |
| Real Madrid | 2 | 1 | 1 |
| Sabah | 2 | 1 | 1 |
| Shakhtar Donetsk | 3 | 1 | 2 |
| Slavia Praha | 2 | 2 | 0 |
| Slovan Bratislava | 2 | 2 | 0 |
| Sporting CP | 2 | 1 | 1 |
| Stuttgart | 3 | 2 | 1 |
| Viking | 4 | 2 | 2 |
| Villarreal | 2 | 1 | 1 |

La copertura non prova che ogni club abbia un problema ricorrente: indica che esiste almeno un episodio attuale con meccanismo esplicito, conservando i limiti. Un matchup fra due episodi distinti rimane un'ipotesi. Alcuni club hanno solo problemi osservati e nessuna capacità offensiva specifica verificata nel lotto; non completare queste lacune per analogia.

## Fonti primarie

1. [UEFA: Bayern, recuperi alti](https://www.uefa.com/uefachampionsleague/news/02ab-21fd68da0a58-4f9edfbda35f-1000--in-the-zone-intensity-the-key-as-bayern-put-down-metropolit/) — disponibilità conservativa 2026-11-04; supporto lines 15-26.
2. [UEFA: Real Madrid contro Arsenal](https://www.uefa.com/uefachampionsleague/news/02ac-2245eabc46e9-9dc2390ba73c-1000--in-the-zone-real-madrid-s-attacking-magic-vs-arsenal/) — disponibilità conservativa 2026-12-10; supporto lines 21-39.
3. [UEFA: Villa contro Paris](https://www.uefa.com/uefachampionsleague/news/02ac-22441276adcd-ecb44d3b854a-1000--in-the-zone-how-aston-villa-took-the-fight-to-paris-saintgermain/) — disponibilità conservativa 2026-12-09; supporto lines 14-35.
4. [UEFA: Paris contro Barcelona](https://www.uefa.com/uefachampionsleague/news/02aa-21e124533632-6d52f54aefd6-1000--in-the-zone-how-shooting-stars-lit-up-parc-des-princes/) — disponibilità conservativa 2026-10-23; supporto lines 22-29.
5. [UEFA: Bodø contro Dortmund](https://www.uefa.com/uefachampionsleague/news/02aa-21d5410a3775-3e66fd9833eb-1000--in-the-zone-how-match-winner-sjovold-mirrors-bodo-glimt-/) — disponibilità conservativa 2026-10-15; supporto lines 13-27.
6. [UEFA: Viking contro Bayern](https://www.uefa.com/uefachampionsleague/news/02aa-21d75849bcd5-7a2b1d97c9a5-1000--champions-league-performance-insights-how-viking-and-harry-/) — disponibilità conservativa 2026-10-16; supporto lines 22-33.
7. [UEFA: piazzati del Porto](https://www.uefa.com/uefachampionsleague/news/02ab-21ffa7871716-a30e4a281275-1000--in-the-zone-porto-turn-a-corner-with-set-play-prowess/) — disponibilità conservativa 2026-11-05; supporto lines 16-30.
8. [UEFA: combinazioni sulle fasce](https://www.uefa.com/uefachampionsleague/news/02ab-21f9e5b6d197-815594963832-1000--champions-league-performance-insights-how-teams-create-goal/) — disponibilità conservativa 2026-11-02; supporto lines 15-26.
9. [UEFA: ricezioni fra le linee](https://www.uefa.com/uefachampionsleague/news/02ab-222392aed279-483f242b8f47-1000--champions-league-performance-insights-unlocking-the-centra/) — disponibilità conservativa 2026-11-23; supporto lines 19-35.
10. [UEFA: Como contro United](https://www.uefa.com/uefachampionsleague/news/02aa-21e3451c37b4-309a9ec6fd63-1000--in-the-zone-nico-paz-shows-star-quality-for-como-against-ma/) — disponibilità conservativa 2026-10-22; supporto Nico Paz press and second goal.
11. [UEFA: riepilogo MD4 martedì](https://www.uefa.com/uefachampionsleague/news/02ab-21fc4afdbe57-11bbecf54b40-1000--champions-league-highlights-and-round-up-paris-remain-perfect/) — disponibilità conservativa 2026-11-04; supporto Match-specific subsection.
12. [UEFA: riepilogo MD6 martedì](https://www.uefa.com/uefachampionsleague/news/02ac-2242b030ab60-4f125932b336-1000--champions-league-round-up-slavia-praha-stun-bayern-munchen-/) — disponibilità conservativa 2026-12-10; supporto Barcelona – Manchester City subsection.
13. [UEFA: riepilogo MD4 mercoledì](https://www.uefa.com/uefachampionsleague/news/02ab-21fe508a035b-5eed0199e0b2-1000--champions-league-round-up-como-equal-biggest-ever-win-real/) — disponibilità conservativa 2026-11-05; supporto Match-specific subsection.
14. [UEFA: riepilogo MD5 mercoledì](https://www.uefa.com/uefachampionsleague/news/02ab-22288f99d39c-d5631dd311d0-1000--ligue-des-champions-les-resumes-et-les-resultats-de-la-jou/) — disponibilità conservativa 2026-11-26; supporto Match-specific subsection.
15. [UEFA: riepilogo MD6 mercoledì](https://www.uefa.com/uefachampionsleague/news/02ac-2244b9dcbe25-4147e55a5c4c-1000--champions-league-round-up-real-madrid-win-thriller-at-ar/) — disponibilità conservativa 2026-12-10; supporto Match-specific subsection.
16. [Opta: Liverpool–Porto, azioni decisive](https://theanalyst.com/articles/liverpool-vs-porto-stats-champions-league-december-2026) — disponibilità conservativa 2026-12-09; supporto lines 35-38.
17. [UEFA: riepilogo MD1 giovedì](https://www.uefa.com/uefachampionsleague/news/02a9-218f92165095-9612a9de92d3-1000--champions-league-matchday-1-thursday-highlights-and-round-u/) — disponibilità conservativa 2026-09-10; supporto PSV 1-1 Shakhtar subsection.

## Controlli

PASS: 84 ID univoci; tutti gli ID squadra appartengono al registro canonico; tutte le fixture coincidono esattamente per data e squadre; nessuna fonte successiva al 22 dicembre; stagione 2026/27; categorie ammesse; scope single-match; pubblicazione non antecedente alla gara. Nessun aggiornamento del motore o delle previsioni, nessun commit/push. Fonti e metadati restano interni.
