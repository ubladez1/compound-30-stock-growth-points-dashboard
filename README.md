[![CI](https://github.com/ubladez1/compound-30-stock-growth-points-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/ubladez1/compound-30-stock-growth-points-dashboard/actions/workflows/ci.yml)

# Compound 30

A self-updating dashboard of the top 30 compounders in a ~570-name universe (S&P 500 plus liquid growers and BTC/ETH/LTC). It ranks names on 1-year, 3-year, 5-year, 10-year, and all-time annualized growth, and scores each horizon that compounds at more than 30% a year.

**This is not investment advice.** Past compounding is not a forecast. The board is a screening tool, not a recommendation to buy or sell anything.

## Preview

The one-year board, then the score detail for a name. Prices in these shots came from a live refresh of the running app.

![Compound 30 one-year board](docs/board.png)

![Dell Technologies score detail](docs/stock-detail.png)

## Scoring

A name earns points for every horizon whose annualized CAGR is **over 30%**:

| Horizon  | Points |
|----------|--------|
| 1 year   | 0.01   |
| 3 year   | 0.03   |
| 5 year   | 0.05   |
| 10 year  | 0.10   |
| All time | 0.15   |

Maximum score is **0.34**. Names too young for a window drop off that board. All-time also requires at least 10 years of price history.

## How to run

Requires Node 22+ and Python 3 (standard library only) for the optional data scripts.

```sh
npm install
npm run dev        # http://localhost:8080
npm run build      # production build (Vercel / Nitro)
npm run preview    # http://127.0.0.1:8081
npm test
npm run typecheck
```

## How data refreshes

The page first renders a baked snapshot in `src/data/seed-snapshot.json`, then pulls **live prices** from Yahoo Finance's public chart endpoint (`query1.finance.yahoo.com/v8/finance/spark`). No API key is required.

- **Refresh** in the header fetches a new snapshot immediately.
- After you open the app, it also refreshes automatically if the current board is older than the last 4:05pm America/New_York cutoff, and it re-arms for the next cutoff.
- The S&P 500 member list is refreshed from the public [datasets/s-and-p-500-companies](https://github.com/datasets/s-and-p-500-companies) CSV, then merged with the extra names in `src/lib/market/universe.ts`.
- Live results stay in the server's memory only (there is no database). If Yahoo fails or returns fewer than 80 priced names, the app keeps the last good board (in-memory, then the baked seed) and shows a warning.
- To keep the baked fallback current, run `npm run data:sp500` and `npm run data:seed` (for example after the US cash close on weekdays) and commit the updated `src/data` files.

To rebuild the baked files locally:

```sh
npm run data:sp500   # Wikipedia, falling back to the datasets CSV
npm run data:seed    # Yahoo spark → src/data/seed-snapshot.json
```

Prices are monthly closes (`range=max&interval=1mo`). On a weekend or holiday, the latest bar is the previous regular session's close.

### Data-source terms

Yahoo's spark/chart endpoint is an unofficial, no-key public feed. It can change or start blocking clients without notice. Yahoo's terms of service typically restrict scraping and the commercial redistribution of market data. Review those terms before you rely on this app in a commercial product or next to advertising. The S&P 500 constituents CSV is published independently of Yahoo.

## Environment variables

Copy `.env.example` and set these only if you want AdSense baked in at build time. A local `.grok/app-env.json` is optional and gitignored; `process.env` wins when both are set.

| Variable                   | Purpose                          |
|----------------------------|----------------------------------|
| `VITE_ADSENSE_CLIENT`      | Publisher ID (`ca-pub-…`)        |
| `VITE_ADSENSE_SLOT_BANNER` | Banner unit under the title      |
| `VITE_ADSENSE_SLOT_INLINE` | Inline unit under the board      |

If they are empty, the slots stay placeholders. The in-app **Ads** dialog can still store a publisher ID in this browser only. Do not commit real publisher IDs.

## License

MIT. See [LICENSE](LICENSE).
