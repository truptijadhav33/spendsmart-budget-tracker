import { AppError } from './AppError.js';

export const CATEGORIES = Object.freeze(['Food', 'Travel', 'Study', 'Bills', 'Other']);

const ALLOWED_FIELDS = new Set(['title', 'amount', 'category', 'date']);
const BUDGET_FIELDS = new Set(['month', 'amount']);
const PRICE_CHECK_FIELDS = new Set(['month', 'today', 'price']);
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidMonthString(value) {
  return typeof value === 'string' && MONTH_PATTERN.test(value);
}

export function validateMonthQuery(query) {
  const keys = Object.keys(query ?? {});

  if (keys.length !== 1 || keys[0] !== 'month' || typeof query.month !== 'string') {
    throw new AppError(400, 'Provide exactly one month query parameter in YYYY-MM format');
  }

  if (!isValidMonthString(query.month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  return query.month;
}

export function validateSummaryQuery(query) {
  const keys = Object.keys(query ?? {});

  if (
    keys.length !== 2 ||
    !keys.includes('month') ||
    !keys.includes('today') ||
    typeof query.month !== 'string' ||
    typeof query.today !== 'string'
  ) {
    throw new AppError(400, 'Provide exactly month and today query parameters');
  }

  if (!isValidMonthString(query.month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  if (!isValidDateString(query.today)) {
    throw new AppError(400, 'today must be a valid date in YYYY-MM-DD format');
  }

  return { month: query.month, today: query.today };
}

export function validateBudgetInput(body) {
  if (!isPlainObject(body)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }

  if (Object.keys(body).some((key) => !BUDGET_FIELDS.has(key))) {
    throw new AppError(400, 'Request body may only contain month and amount');
  }

  const { month, amount } = body;

  if (!isValidMonthString(month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, 'amount must be a number greater than 0');
  }

  return { month, amount };
}

export function validatePriceCheckInput(body) {
  if (!isPlainObject(body)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }

  if (Object.keys(body).some((key) => !PRICE_CHECK_FIELDS.has(key))) {
    throw new AppError(400, 'Request body may only contain month, today and price');
  }

  const { month, today, price } = body;

  if (!isValidMonthString(month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  if (!isValidDateString(today)) {
    throw new AppError(400, 'today must be a valid date in YYYY-MM-DD format');
  }

  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    throw new AppError(400, 'price must be a number greater than 0');
  }

  if (month !== today.slice(0, 7)) {
    throw new AppError(400, 'Price checks are only available for the current month');
  }

  return { month, today, price };
}

export function getMonthRange(month) {
  const [year, monthText] = month.split('-');
  const nextMonth = Number(monthText) + 1;

  return {
    start: `${month}-01`,
    end: `${year}-${String(nextMonth).padStart(2, '0')}-01`,
  };
}

export function validateExpenseInput(body) {
  if (!isPlainObject(body)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }

  if (Object.keys(body).some((key) => !ALLOWED_FIELDS.has(key))) {
    throw new AppError(400, 'Request body may only contain title, amount, category and date');
  }

  const { title, amount, category, date } = body;

  if (typeof title !== 'string') {
    throw new AppError(400, 'title is required and must be a string');
  }

  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 1 || trimmedTitle.length > 60) {
    throw new AppError(400, 'title must be between 1 and 60 characters');
  }

  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, 'amount must be a number greater than 0');
  }

  if (typeof category !== 'string' || !CATEGORIES.includes(category)) {
    throw new AppError(400, `category must be one of: ${CATEGORIES.join(', ')}`);
  }

  if (!isValidDateString(date)) {
    throw new AppError(400, 'date must be a valid date in YYYY-MM-DD format');
  }

  return { title: trimmedTitle, amount, category, date };
}

export function validateExpenseId(id) {
  if (typeof id !== 'string' || !OBJECT_ID_PATTERN.test(id)) {
    throw new AppError(400, 'Expense id must be a 24-character hexadecimal string');
  }

  return id;
}
