const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DAYS_BY_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function pad(value) {
  return String(value).padStart(2, '0');
}

export function isValidMonthString(value) {
  return typeof value === 'string' && MONTH_PATTERN.test(value);
}

export function getDaysInMonth(month) {
  if (!isValidMonthString(month)) {
    return undefined;
  }

  const [year, monthNumber] = month.split('-').map(Number);

  if (monthNumber === 2 && isLeapYear(year)) {
    return 29;
  }

  return DAYS_BY_MONTH[monthNumber - 1];
}

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  const daysInMonth = getDaysInMonth(value.slice(0, 7));

  return Boolean(daysInMonth) && Number(value.slice(8, 10)) <= daysInMonth;
}

export function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
