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

Expense fields:

- `title`: string, 1–60 characters after trimming
- `amount`: number greater than `0` (rupees)
- `category`: `Food`, `Travel`, `Study`, `Bills`, or `Other`
- `date`: a real calendar date in `YYYY-MM-DD` format

Request bodies may contain only those four fields. Invalid IDs return `400`; valid IDs that do not match an expense return `404`.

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

The API tests use the `spendsmart_test` database, verify that its name ends in `_test`, and drop only that database after the run. To use a different test server, set `MONGODB_URI_TEST` to a URI whose database name ends in `_test`.

## Client build

```bash
npm run build
```

This creates the production bundle in `client/dist`.
