# Table Scout

Table Scout turns a ranked restaurant list into one reservation search across Resy and OpenTable. It keeps taste as the ranking signal, scans the full selected time window, and sends the diner to the provider to finish booking.

The public demo includes an anonymized dataset of 364 restaurants rated 8.0 or higher. Restaurant names, locations, scores, and researched booking links are retained because they are core product data. Personal account details and private list ownership are not included.

## What it does

- loads a bundled curated list or imports a CSV or pasted ranking in the browser
- defaults to New York, the current New York date, and a 5:00 PM to midnight search window
- scans every matching restaurant instead of stopping after an arbitrary limit
- requests full-day Resy inventory, then filters every slot to the selected time range
- batches linked OpenTable listings through an optional Apify integration
- links alternate booking systems and walk-in guidance when Resy or OpenTable is unavailable
- supports temporary browser notifications for newly found openings

Table Scout is read-only. It never holds, submits, changes, or cancels a reservation.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

Provider credentials are optional. Add `RESY_API_KEY` for live Resy checks and `APIFY_API_TOKEN` for live OpenTable checks. Without them, the interface still loads the full curated dataset and provides restaurant-specific booking handoffs.

## Import format

Table Scout accepts flexible CSV or pasted data. A minimal example is:

```csv
Rank,Restaurant,Score,City,Cuisine,Reservation URL
1,Lilia,9.6,New York,Italian,
```

Optional `Resy ID`, `OpenTable ID`, and reservation URL columns improve matching. Imported files are parsed in the browser and saved only to that browser's local storage.

## OpenTable cost guardrail

Live OpenTable inventory uses ClearPath's `opentable-availability-api` actor on Apify. The integration batches up to ten linked restaurants per run and sets a $1 maximum charge ceiling so a paid pass cannot activate automatically.

## Test

```bash
npm test
npm run lint
```

## License

MIT
