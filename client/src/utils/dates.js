const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function pad(value) {
  return String(value).padStart(2, '0');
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

export function getDefaultDateForMonth(month) {
  const today = getTodayString();

  if (today.startsWith(month)) {
    return today;
  }

  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const day = Math.min(Number(today.slice(8, 10)), daysInMonth);

  return `${month}-${pad(day)}`;
}

export function formatExpenseDate(date) {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatMonthLabel(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, monthNumber - 1, 1));

  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
