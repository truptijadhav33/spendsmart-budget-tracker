const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DAYS_BY_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function pad(value) {
  return String(value).padStart(2, '0');
}

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function getDaysInMonth(year, monthNumber) {
  if (monthNumber === 2 && isLeapYear(year)) {
    return 29;
  }

  return DAYS_BY_MONTH[monthNumber - 1];
}

export function getTodayString() {
  const today = new Date();
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

export function getCurrentMonth() {
  return getTodayString().slice(0, 7);
}

export function isMonthString(value) {
  return typeof value === 'string' && MONTH_PATTERN.test(value);
}

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  const [year, monthNumber, day] = value.split('-').map(Number);
  return day >= 1 && day <= getDaysInMonth(year, monthNumber);
}

export function getDefaultDateForMonth(month) {
  const today = getTodayString();

  if (!isMonthString(month) || today.startsWith(month)) {
    return today;
  }

  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = getDaysInMonth(year, monthNumber);
  const day = Math.min(Number(today.slice(8, 10)), daysInMonth);

  return `${month}-${pad(day)}`;
}

const MONTH_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const MONTH_NAME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  timeZone: 'UTC',
});

const EXPENSE_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

export function formatExpenseDate(date) {
  if (!isValidDateString(date)) {
    return date;
  }

  const year = Number(date.slice(0, 4));
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  parsed.setUTCHours(0, 0, 0, 0);

  if (year >= 1000) {
    return EXPENSE_DATE_FORMATTER.format(parsed);
  }

  return `${DAY_MONTH_FORMATTER.format(parsed)} ${String(year).padStart(4, '0')}`;
}

export function formatMonthLabel(month) {
  if (!isMonthString(month)) {
    return String(month ?? '');
  }

  const [year, monthNumber] = month.split('-').map(Number);
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, monthNumber - 1, 1);
  parsed.setUTCHours(0, 0, 0, 0);

  if (year >= 1000) {
    return MONTH_FORMATTER.format(parsed);
  }

  return `${MONTH_NAME_FORMATTER.format(parsed)} ${String(year).padStart(4, '0')}`;
}
