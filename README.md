# Token Radar — Build the best token launch radar

[![make.fun bounty](https://img.shields.io/badge/make.fun-token--radar--01-teal)](https://make.fun/bounty/token-radar-01)
[![Prize $1,325](https://img.shields.io/badge/prize-%241%2C325%20USDC-gold)](https://make.fun/bounty/token-radar-01)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node 22+](https://img.shields.io/badge/Node-%3E%3D22.18-green)](https://nodejs.org)

Which pre-token protocol is worth farming next — and what to do about it.

This entry reads a sealed DefiLlama snapshot (758 protocols, 2026-11-14), finds the
protocols that record no token and are not a wrapped, staked or bridged product of a
token that already trades, and ranks them by an **implied launch value** computed
from the snapshot's own figures. The dashboard shows the ranked board, a detail view
for every protocol with its farm plan, and the live-token protocols kept apart at
the market's own value.

## The board

- **178 rows**: the snapshot's whole 40-protocol watchlist (TVL ≥ $50M, no token
  recorded) plus all 138 other rankable pre-token protocols below the floor — the
  early finds the radar exists to surface.
- **Rank 1: Steakhouse Financial** — $2.75B TVL, Risk Curators, implied launch
  value ≈ $1.45B under the published model; $5.19B total implied value across the board.

## The model (radar-2)

```
implied = TVL × category multiple × growth × maturity × breadth
```

| Factor | Definition |
|---|---|
| Category multiple | Median market-cap/TVL of live-token protocols in the same category, shrunk toward the global median (weight n ÷ (n + 4)), clamped to 0.08–0.50. Priced from the snapshot, never hard-coded. |
| Growth | 1 + clamp(7-day TVL change, −40%, +80%) ÷ 100 × 0.5 |
| Maturity | 0.75 + min(age, 1095 days) ÷ 1095 × 0.40; 0.90 when the listing date is unknown |
| Breadth | 1 + 0.03 × min(chains − 1, 4) |

No protocol name is special-cased: the same function scores every row, so the
same code ranks a future snapshot with different names. Implied values are this
entry's own claim about what a launch would be worth if a protocol's record stayed
as it is — they do not predict whether, or when, any protocol issues a token.
“Records no token” means the snapshot's DefiLlama record carries no token; it is
not proof the protocol has none.

## Farm plans

Every row carries a 6-step plan derived from the protocol's own record (category,
chains, TVL, age): a concrete first action with capital and gas, a weekly
qualifying action, a hold period, a points-page check, and a farm log. Costs and
times are stated on every step.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

`main.ts` (Node 22+, standard library only) writes `out/board.json`,
`out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`.
Run it twice: both runs write the same bytes.

Open `out/dashboard/index.html` in a browser — it renders with no network.
Use the tabs for the ranked board, the already-trading view and the methodology,
or move the sandbox sliders to re-price the board live from the same figures.

## Layout

```
main.ts                  entrypoint: snapshot in, board + dashboard + dossier out
lib/model.ts             radar-2 model, farm plans, board validation
vendor/makefun-board.ts  make.fun dossier library (verbatim from the kit)
dashboard/               static page: index.html, app.css, app.js (no network)
screenshots/             1-board.png, 2-detail.png, 3-filtered.png
```

## License

MIT — see [LICENSE](LICENSE).
