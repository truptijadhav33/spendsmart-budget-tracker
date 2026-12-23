import { AppError } from './AppError.js';
import {
  formatDate,
  getDaysInMonth,
  isValidDateString,
  isValidMonthString,
} from './dates.js';

export { isValidDateString, isValidMonthString };

export const CATEGORIES = Object.freeze(['Food', 'Travel', 'Study', 'Bills', 'Other']);
export const MAX_MONEY = 1_000_000_000;

const ALLOWED_FIELDS = new Set(['title', 'amount', 'category', 'date']);
const BUDGET_FIELDS = new Set(['month', 'amount']);
const PRICE_CHECK_FIELDS = new Set(['month', 'today', 'price']);
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

function hasAtMostTwoDecimals(value) {
  return Number(value.toFixed(2)) === value;
}

function getMoneyValidationError(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 'must be a number greater than 0';
  }

  if (value > MAX_MONEY) {
    return `must be at most ${MAX_MONEY}`;
  }

  if (!hasAtMostTwoDecimals(value)) {
    return 'must have at most 2 decimal places';
  }

  return '';
}

export function isValidMoneyAmount(value) {
  return getMoneyValidationError(value) === '';
}

function validateMoney(value, field) {
  const error = getMoneyValidationError(value);

  if (error) {
    throw new AppError(400, `${field} ${error}`);
  }

  return value;
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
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

  validateMoney(amount, 'amount');

  return { month, amount };
}

export function validatePriceCheckInput(body, currentDate = new Date()) {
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

  validateMoney(price, 'price');

  const currentToday = formatDate(currentDate);
  const dayDifference = Math.abs(
    Date.parse(`${today}T00:00:00.000Z`) - Date.parse(`${currentToday}T00:00:00.000Z`),
  );

  if (
    month !== today.slice(0, 7) ||
    !Number.isFinite(dayDifference) ||
    dayDifference > DAY_IN_MS
  ) {
    throw new AppError(400, 'Price checks are only available for the current month');
  }

  return { month, today, price };
}

export function getMonthRange(month) {
  const daysInMonth = getDaysInMonth(month);

  if (!daysInMonth) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  return {
    start: `${month}-01`,
    end: `${month}-${String(daysInMonth).padStart(2, '0')}`,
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

  validateMoney(amount, 'amount');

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
