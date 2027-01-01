# ectrade

A stock screener for NSE and BSE. It stores a snapshot of the market through the trading day, so a trader can see what changed since the open and not only the latest price. Live at [trading-web2.vercel.app](https://trading-web2.vercel.app).

## What it shows

- **Momentum**: top movers, breakouts and breakdowns against the previous day's range
- **Sectors**: how each sector and its stocks moved through the session
- **Option chain**: open interest and the put-call ratio over time

## How it works

1. Scheduled jobs in `app/api/cron` fetch prices, sector indices and the option chain. Each one checks a shared secret before it runs.
2. Every fetch is stored in Supabase with its capture time. `stock_snapshots` uses `(symbol, captured_at)` as its key, so a repeated run cannot add a duplicate row.
3. Pages read the stored snapshots. A slow or blocked exchange endpoint does not take the page down with it.
4. Prices come from the Groww API first, with NSE and Yahoo Finance as other sources.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Create the tables with `supabase/schema.sql`.

Stack: Next.js 14, TypeScript, Supabase, Clerk, Razorpay, Recharts, Tailwind CSS.
