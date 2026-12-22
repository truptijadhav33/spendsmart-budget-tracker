Project: SpendSmart, a personal expense tracker with budget guidance.
User: one student or salaried person. No login in this version.

Stack: MongoDB, Express, React (Vite), Node. Plain CSS. No other libraries unless needed to run the stack; ask first.

Structure:
  server/ models, routes, services (calculations), middleware
  client/src/ components, api, pages

Data:
  Expense: title (1-60 chars, trimmed), amount (> 0), category (Food, Travel, Study, Bills, Other), date
  Budget: month (YYYY-MM, unique), amount (> 0)

Rules:
  Validate all input on the server.
  Errors return { message } with status 400, 404 or 500. Never expose stack traces.
  Amounts are in rupees. Treat dates as YYYY-MM-DD; the client sends today's date so time zones do not shift months.
  Keep files small and names clear. No unrelated changes.

Working style: state your plan first, make the change, list the files changed and tell me how to test it.
