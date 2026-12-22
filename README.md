# SpendSmart

A personal expense tracker built with MongoDB, Express, React (Vite), and Node.

## Requirements

- Node.js 22.9 or newer
- npm
- MongoDB running locally (or a MongoDB connection string)

## Setup

```bash
npm install
```

Create the server environment file:

```powershell
Copy-Item server/.env.example server/.env
```

On macOS/Linux, use `cp server/.env.example server/.env`.

The defaults connect to `mongodb://127.0.0.1:27017/spendsmart` and run the API on port `5000`.

## Run

Start the API and the Vite client in two separate terminals:

```bash
npm run dev:server
npm run dev:client
```

Open `http://localhost:5173`. Vite forwards `/api` requests to `http://localhost:5000`.

If you change `PORT` in `server/.env`, update the proxy target in `client/vite.config.js` to match.

## API

All errors return `{ "message": "..." }` with status `400`, `404`, or `500`.

| Method | Path | Success | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/expenses?month=YYYY-MM` | `200` with an array | `month` is required; results are newest first |
| `POST` | `/api/expenses` | `201` with the created expense | Requires `title`, `amount`, `category`, and `date` |
| `PUT` | `/api/expenses/:id` | `200` with the updated expense | Replaces all four expense fields |
| `DELETE` | `/api/expenses/:id` | `204` with no body | Returns `404` if the expense does not exist |
| `GET` | `/api/budgets?month=YYYY-MM` | `200` with the budget | Returns `404` if the month has no budget |
| `PUT` | `/api/budgets` | `200` with the saved budget | Creates or replaces the budget for `month` |
| `GET` | `/api/summary?month=YYYY-MM&today=YYYY-MM-DD` | `200` with the monthly summary | `month` and `today` are both required |
| `POST` | `/api/price-check` | `200` with before/after safe daily limits | Read-only; current month only |

Expense fields:

- `title`: string, 1–60 characters after trimming
- `amount`: number greater than `0` (rupees)
- `category`: `Food`, `Travel`, `Study`, `Bills`, or `Other`
- `date`: a real calendar date in `YYYY-MM-DD` format

Request bodies may contain only those four fields. Invalid IDs return `400`; valid IDs that do not match an expense return `404`.

Budget fields:

- `month`: string in `YYYY-MM` format; only one budget per month
- `amount`: number greater than `0` (rupees)

The budget request body may contain only `month` and `amount`.

Summary response fields:

- `month`, `today`, `budget`
- `totalSpent`, `categoryTotals` (all five categories, each rounded to 2 decimals), and `highestCategory` (`null` when there are no expenses)
- `remaining`: `budget - totalSpent`
- `averageDaily`: `totalSpent / daysElapsed`, where `daysElapsed` includes today; for past months it uses all days in the month. `null` for future months or when there is no budget.
- `projected`: `averageDaily * daysInMonth`, rounded to 2 decimals; `null` for past and future months or when there is no budget.
- `status`: `Over budget` when `totalSpent > budget`, otherwise `At risk` when `projected > budget`, otherwise `On track`. `null` when there is no budget.

When a month has no budget, the summary returns only the totals: `budget`, `remaining`, `averageDaily`, `projected`, and `status` are `null`.

Summary example for June with a 6000 budget and 3000 spent by 10 June:

```bash
curl "http://localhost:5000/api/summary?month=2026-06&today=2026-06-10"
```

```json
{
  "month": "2026-06",
  "today": "2026-06-10",
  "budget": 6000,
  "totalSpent": 3000,
  "categoryTotals": { "Food": 2000, "Travel": 1000, "Study": 0, "Bills": 0, "Other": 0 },
  "highestCategory": "Food",
  "remaining": 3000,
  "averageDaily": 300,
  "projected": 9000,
  "status": "At risk"
}
```

Price-check fields:

- `month`: current month in `YYYY-MM` format
- `today`: valid date in `YYYY-MM-DD` format; must be in `month`
- `price`: number greater than `0` (rupees)

The request body may contain only those three fields. A price check is read-only and never creates or updates an expense or budget. It returns `month`, `today`, `price`, `remaining`, `daysLeft` (including today), `limitBefore` (`remaining / daysLeft`), `limitAfter` (`(remaining - price) / daysLeft`), `overBudgetBy` (`-remaining` when already over budget, otherwise `0`), and `exceedsRemainingBy` (`price - remaining` when remaining is non-negative and the price is larger, otherwise `0`). The limit fields keep the mathematical result and can be negative when over budget; the UI shows ₹0 available and the overage instead. It returns `400` when there is no budget for the month or the month is not the current month.

Example:

```bash
curl -X POST http://localhost:5000/api/price-check \
  -H "Content-Type: application/json" \
  -d '{"month":"2026-12","today":"2026-12-22","price":2000}'
```

Example:

```bash
curl -X POST http://localhost:5000/api/expenses \
  -H "Content-Type: application/json" \
  -d '{"title":"Lunch","amount":180,"category":"Food","date":"2026-12-22"}'

curl "http://localhost:5000/api/expenses?month=2026-12"
```

Expenses are stored in MongoDB and remain available after the API restarts.

## Tests

With MongoDB running:

```bash
npm test
```

The API tests derive separate databases ending in `_test` from `MONGODB_URI_TEST` (default `mongodb://127.0.0.1:27017/spendsmart_test`), so test files can run in parallel: expenses use `spendsmart_test`, budgets and summary use `spendsmart_budgets_test`, and price checks use `spendsmart_pricecheck_test`. Each file drops only its own test database after the run. If you set `MONGODB_URI_TEST`, its database name must end in `_test`.

## Client build

```bash
npm run build
```

This creates the production bundle in `client/dist`.
