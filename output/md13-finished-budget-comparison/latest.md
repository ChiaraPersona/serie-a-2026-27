# Simulazione retrospettiva MD13

Apply the new current 4.16 conditional-start joint shot budget to the last verifiable pre-match archived forecast matching official XIs. Only archived pre-match history and rosters enter the model; current results are evaluation-only.

| Gara | Giocatori | MAE tiri prima | MAE dopo | Brier prima | Brier dopo |
|---|---:|---:|---:|---:|---:|
| venezia-bologna-2026-27-md-13 | 19 | 0.654211 | 0.579589 | 0.131572 | 0.128965 |
| frosinone-parma-2026-27-md-13 | 20 | 1.249 | 1.102645 | 0.21979 | 0.199267 |
| torino-lazio-2026-27-md-13 | 0 | null | null | null | null |

- Model was designed after these results existed; this is a counterfactual, not a real published forecast.
- Brier averages three correlated individual shot thresholds per player; not betting win rate.
- No DUO probabilities or certified settlements, no new selections, odds, or historical replacements.
- 1X2, exact score, team totals and SOT model are unchanged.

Giocatori, soglie, archivi prepartita e controlli di invarianza in latest.json.
