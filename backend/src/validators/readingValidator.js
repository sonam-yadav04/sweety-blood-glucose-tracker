const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;
const POSITIVE_INT_REGEX = /^\d+$/;

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export function parseReadingId(rawId) {
  const value = typeof rawId === 'string' ? rawId.trim() : String(rawId ?? '');
  if (!POSITIVE_INT_REGEX.test(value)) {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

export function validatePaginationQuery(query = {}) {
  let page = DEFAULT_PAGE;
  let limit = DEFAULT_LIMIT;

  if (query.page !== undefined) {
    const rawPage =
      typeof query.page === 'string' ? query.page.trim() : String(query.page);
    if (!POSITIVE_INT_REGEX.test(rawPage)) {
      return {
        isValid: false,
        error: 'Page must be a positive whole number.',
      };
    }

    const parsedPage = Number(rawPage);
    if (!Number.isSafeInteger(parsedPage) || parsedPage < 1) {
      return {
        isValid: false,
        error: 'Page must be a positive whole number.',
      };
    }
    page = parsedPage;
  }

  if (query.limit !== undefined) {
    const rawLimit =
      typeof query.limit === 'string'
        ? query.limit.trim()
        : String(query.limit);
    if (!POSITIVE_INT_REGEX.test(rawLimit)) {
      return {
        isValid: false,
        error: `Limit must be a whole number between 1 and ${MAX_LIMIT}.`,
      };
    }

    const parsedLimit = Number(rawLimit);
    if (
      !Number.isSafeInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > MAX_LIMIT
    ) {
      return {
        isValid: false,
        error: `Limit must be a whole number between 1 and ${MAX_LIMIT}.`,
      };
    }
    limit = parsedLimit;
  }

  return {
    isValid: true,
    error: null,
    page,
    limit,
  };
}

export function validateMonthQuery(monthParam) {
  const normalizedMonth =
    typeof monthParam === 'string' ? monthParam.trim() : '';

  if (!normalizedMonth || !MONTH_REGEX.test(normalizedMonth)) {
    return {
      isValid: false,
      error: 'Please provide a valid month (YYYY-MM).',
      month: normalizedMonth,
    };
  }

  const [, monthStr] = normalizedMonth.split('-');
  const monthNumber = Number(monthStr);

  if (monthNumber < 1 || monthNumber > 12) {
    return {
      isValid: false,
      error: 'Please provide a valid month (YYYY-MM).',
      month: normalizedMonth,
    };
  }

  const currentMonth = getTodayDateString().slice(0, 7);
  if (normalizedMonth > currentMonth) {
    return {
      isValid: false,
      error: 'Month cannot be in the future.',
      month: normalizedMonth,
    };
  }

  return {
    isValid: true,
    error: null,
    month: normalizedMonth,
  };
}

export const ALLOWED_TIME_SLOTS = [
  'morning',
  'after_breakfast',
  'after_lunch',
  'after_dinner',
];

const TIME_SLOT_LABELS = {
  morning: 'a Morning',
  after_breakfast: 'an After breakfast',
  after_lunch: 'an After lunch',
  after_dinner: 'an After dinner',
};

export function getDuplicateSlotMessage(timeSlot) {
  const label = TIME_SLOT_LABELS[timeSlot] || 'a';
  return `You already have ${label} reading for this date.`;
}

function isValidCalendarDate(dateString) {
  if (!DATE_REGEX.test(dateString)) {
    return false;
  }

  const [year, month, day] = dateString.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function validateDateValue(rawDate, emptyMessage) {
  const normalizedDate = typeof rawDate === 'string' ? rawDate.trim() : '';

  if (!normalizedDate) {
    return { error: emptyMessage, date: '' };
  }

  if (!isValidCalendarDate(normalizedDate)) {
    return {
      error: 'Please provide a valid reading date (YYYY-MM-DD).',
      date: normalizedDate,
    };
  }

  if (normalizedDate > getTodayDateString()) {
    return { error: 'Date cannot be in the future.', date: normalizedDate };
  }

  return { error: null, date: normalizedDate };
}

export function validateReadingDateQuery(dateParam) {
  const dateCheck = validateDateValue(
    dateParam,
    'Please provide a valid reading date (YYYY-MM-DD).'
  );

  return {
    isValid: !dateCheck.error,
    error: dateCheck.error,
    date: dateCheck.date,
  };
}

export function validateCreateReading(body) {
  const { reading_date, time_slot, glucose_value } = body || {};
  const errors = [];

  const dateCheck = validateDateValue(reading_date, 'Reading date is required.');
  const normalizedDate = dateCheck.date;
  const normalizedSlot =
    typeof time_slot === 'string' ? time_slot.trim() : '';

  if (dateCheck.error) {
    errors.push(dateCheck.error);
  }

  if (!normalizedSlot) {
    errors.push('Time slot is required.');
  } else if (!ALLOWED_TIME_SLOTS.includes(normalizedSlot)) {
    errors.push(
      'Time slot must be one of: morning, after_breakfast, after_lunch, after_dinner.'
    );
  }

  const isMissingGlucose =
    glucose_value === undefined ||
    glucose_value === null ||
    (typeof glucose_value === 'string' && glucose_value.trim() === '');

  let parsedGlucose = NaN;

  if (isMissingGlucose) {
    errors.push('Please enter a glucose value.');
  } else {
    if (typeof glucose_value === 'number') {
      parsedGlucose = glucose_value;
    } else if (typeof glucose_value === 'string') {
      parsedGlucose = Number(glucose_value.trim());
    }

    if (!Number.isInteger(parsedGlucose)) {
      errors.push('Glucose value must be a whole number.');
    } else if (parsedGlucose < 40 || parsedGlucose > 600) {
      errors.push('Value must be between 40 and 600 mg/dl.');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: {
      readingDate: normalizedDate,
      timeSlot: normalizedSlot,
      glucoseValue: parsedGlucose,
    },
  };
}
