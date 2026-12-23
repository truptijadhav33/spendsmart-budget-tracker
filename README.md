# SpendSmart

A personal expense tracker built with MongoDB, Express, React (Vite), and Node. It helps a student or salaried person track monthly spending, manage a monthly budget, and check whether a planned purchase fits their safe daily limit.

## Features

- Add, edit, and delete expenses with title, amount, category, and date.
- Browse expenses by month, newest first.
- Set or update one monthly budget per month.
- View a monthly summary with total spent, remaining budget, average daily spend, projected spend, status (`On track`, `At risk`, or `Over budget`), category totals, and highest-spending category.
- Check an item price against the current month's safe daily limit without saving it as an expense.
- Server-side validation with clear error messages, plus loading, empty, and error states in the UI.

## Technologies

- **Frontend:** React 19, Vite, plain CSS
- **Backend:** Node.js 22.9+, Express 5
- **Database:** MongoDB with Mongoose
- **Testing:** Node.js built-in test runner and `fetch`
- **Tooling:** npm workspaces

## Screenshots

### Dashboard

![SpendSmart dashboard showing the monthly summary, forms, and expense list](docs/screenshots/dashboard.png)

### Budget status

![Monthly summary card showing the budget status and category totals](docs/screenshots/budget-status.png)

### Price check

![Safe daily limit price check showing limits before and after a price](docs/screenshots/price-check.png)

## Architecture

SpendSmart is a two-workspace npm project:

- `client/` — React + Vite single-page UI with `src/pages`, `src/components`, `src/api`, `src/hooks`, `src/utils`, and `src/styles.css`.
- `server/` — Express API organized into `src/routes` → `src/controllers` → `src/services` → `src/models`, plus `src/middleware`, `src/utils`, and `src/config`.
- `docs/screenshots/` — images embedded in this README.

Request flow:

1. The React client calls the API through `client/src/api/client.js` using JSON requests with a 15-second timeout.
2. Express routes validate requests through controllers and call service functions for month data, summaries, and safe daily limits.
3. Services read and write MongoDB through the Mongoose `Expense` and `Budget` models.
4. Errors are handled centrally in `server/src/middleware/errorHandler.js` and returned as `{ "message": "..." }` with status `400`, `404`, or `500`.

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
- `amount`: number greater than `0`, up to `1000000000`, with at most 2 decimal places (rupees)
- `category`: `Food`, `Travel`, `Study`, `Bills`, or `Other`
- `date`: a real calendar date in `YYYY-MM-DD` format

Request bodies may contain only those four fields. Invalid IDs return `400`; valid IDs that do not match an expense return `404`.

Budget fields:

- `month`: string in `YYYY-MM` format; only one budget per month
- `amount`: number greater than `0`, up to `1000000000`, with at most 2 decimal places (rupees)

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
- `price`: number greater than `0`, up to `1000000000`, with at most 2 decimal places (rupees)

The request body may contain only those three fields. A price check is read-only and never creates or updates an expense or budget. It returns `month`, `today`, `price`, `remaining`, `daysLeft` (including today), `limitBefore` (`remaining / daysLeft`), `limitAfter` (`(remaining - price) / daysLeft`), `overBudgetBy` (`-remaining` when already over budget, otherwise `0`), and `exceedsRemainingBy` (`price - remaining` when remaining is non-negative and the price is larger, otherwise `0`). The limit fields keep the mathematical result and can be negative when over budget; the UI shows ₹0 available and the overage instead. The server checks `today` against its own current date (allowing a one-day difference for client time zones) and returns `400` when there is no budget for the month or the month is not the current month.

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

## Known limitations

- No login; SpendSmart is a single-user local app with no authentication.

## Code0 use

Code0 was used as a coding agent during development for these tasks:

1. **Price-check feature review**
   - **How Code0 helped:** Reviewed the safe daily limit feature for calculation, rounding, date handling, and validation errors, and reported findings with file names before making changes.
   - **Independently verified:** Checked the findings against the service code and ran the full server test suite and client build after fixes.
   - **Final outcome:** Price-check date and validation edge cases were corrected and covered by passing tests.

2. **Test gap analysis and additions**
   - **How Code0 helped:** Checked the existing tests for missing edge cases and added tests for malformed month/date inputs, money limits, stored-data validation, and month-boundary behavior.
   - **Independently verified:** Ran `npm test` and confirmed all 52 tests passed, including the new API and service tests.
   - **Final outcome:** Expanded automated coverage with a clean passing suite.

3. **Codebase review for validation, dates, errors, and repeated logic**
   - **How Code0 helped:** Reviewed the server and client code for validation gaps, date errors, repeated helpers, and unhandled errors, and reported severity-ranked findings with file names before changes were approved.
   - **Independently verified:** Checked findings against the implementation, then re-ran `npm test` and `npm run build`.
   - **Final outcome:** Improved validation, date handling, error responses, request-race handling, and shared client/test helpers; tests and production build pass.
