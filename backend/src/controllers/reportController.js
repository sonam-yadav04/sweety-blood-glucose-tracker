import pool from '../config/db.js';
import { buildReportCacheKey, withReportCache } from '../utils/cache.js';
import {
  validateMonthQuery,
  validateReadingDateQuery,
} from '../validators/readingValidator.js';

const SUMMARY_QUERY = `
  SELECT
    MAX(glucose_value) AS highest,
    MIN(glucose_value) AS lowest,
    ROUND(AVG(glucose_value), 1)::float AS average,
    COUNT(*)::int AS total_readings
  FROM readings
  WHERE user_id = $1
    AND reading_date BETWEEN $2 AND $3
`;

function formatSummary(row) {
  const totalReadings = Number(row?.total_readings ?? 0);

  if (totalReadings === 0) {
    return {
      highest: null,
      lowest: null,
      average: null,
      total_readings: 0,
    };
  }

  return {
    highest: row.highest === null ? null : Number(row.highest),
    lowest: row.lowest === null ? null : Number(row.lowest),
    average: row.average === null ? null : Number(row.average),
    total_readings: totalReadings,
  };
}

function getMonthToDateRange(dateString) {
  const [year, month] = dateString.split('-');
  return {
    startDate: `${year}-${month}-01`,
    endDate: dateString,
  };
}

function getPreviousMonthRange(dateString) {
  const [year, month] = dateString.split('-').map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const lastDay = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();

  const paddedMonth = String(prevMonth).padStart(2, '0');
  const paddedLastDay = String(lastDay).padStart(2, '0');

  return {
    startDate: `${prevYear}-${paddedMonth}-01`,
    endDate: `${prevYear}-${paddedMonth}-${paddedLastDay}`,
  };
}

export async function getDailyReport(req, res) {
  const dateValidation = validateReadingDateQuery(req.query.date);

  if (!dateValidation.isValid) {
    return res.status(400).json({
      success: false,
      message: dateValidation.error,
    });
  }

  const userId = req.user.id;
  const selectedDate = dateValidation.date;

  const readingsQuery = `
    SELECT
      id,
      TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
      time_slot,
      glucose_value
    FROM readings
    WHERE user_id = $1
      AND reading_date = $2
    ORDER BY
      CASE time_slot
        WHEN 'morning' THEN 1
        WHEN 'after_breakfast' THEN 2
        WHEN 'after_lunch' THEN 3
        WHEN 'after_dinner' THEN 4
        ELSE 5
      END ASC
  `;

  try {
    const cacheKey = buildReportCacheKey(userId, 'daily', selectedDate);
    const { payload } = await withReportCache(cacheKey, async () => {
      const [summaryResult, readingsResult] = await Promise.all([
        pool.query(SUMMARY_QUERY, [userId, selectedDate, selectedDate]),
        pool.query(readingsQuery, [userId, selectedDate]),
      ]);

      return {
        success: true,
        date: selectedDate,
        summary: formatSummary(summaryResult.rows[0]),
        readings: readingsResult.rows,
      };
    });

    return res.status(200).json(payload);
  } catch (err) {
    console.error('Error generating daily report:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to generate daily report. Please try again later.',
    });
  }
}

export async function getMonthToDateReport(req, res) {
  const dateValidation = validateReadingDateQuery(req.query.date);

  if (!dateValidation.isValid) {
    return res.status(400).json({
      success: false,
      message: dateValidation.error,
    });
  }

  const userId = req.user.id;
  const { startDate, endDate } = getMonthToDateRange(dateValidation.date);

  try {
    const cacheKey = buildReportCacheKey(
      userId,
      'month-to-date',
      dateValidation.date
    );
    const { payload } = await withReportCache(cacheKey, async () => {
      const summaryResult = await pool.query(SUMMARY_QUERY, [
        userId,
        startDate,
        endDate,
      ]);

      return {
        success: true,
        period: {
          start_date: startDate,
          end_date: endDate,
        },
        summary: formatSummary(summaryResult.rows[0]),
      };
    });

    return res.status(200).json(payload);
  } catch (err) {
    console.error('Error generating month-to-date report:', err);
    return res.status(500).json({
      success: false,
      message:
        'Unable to generate month-to-date report. Please try again later.',
    });
  }
}

export async function getMonthlyReport(req, res) {
  const dateValidation = validateReadingDateQuery(req.query.date);

  if (!dateValidation.isValid) {
    return res.status(400).json({
      success: false,
      message: dateValidation.error,
    });
  }

  const userId = req.user.id;
  const { startDate, endDate } = getPreviousMonthRange(dateValidation.date);

  try {
    const cacheKey = buildReportCacheKey(
      userId,
      'monthly',
      dateValidation.date
    );
    const { payload } = await withReportCache(cacheKey, async () => {
      const summaryResult = await pool.query(SUMMARY_QUERY, [
        userId,
        startDate,
        endDate,
      ]);

      return {
        success: true,
        period: {
          start_date: startDate,
          end_date: endDate,
        },
        summary: formatSummary(summaryResult.rows[0]),
      };
    });

    return res.status(200).json(payload);
  } catch (err) {
    console.error('Error generating monthly report:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to generate monthly report. Please try again later.',
    });
  }
}

function getMonthRange(monthString) {
  const [year, month] = monthString.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const paddedMonth = String(month).padStart(2, '0');
  const paddedLastDay = String(lastDay).padStart(2, '0');

  return {
    startDate: `${year}-${paddedMonth}-01`,
    endDate: `${year}-${paddedMonth}-${paddedLastDay}`,
  };
}

export async function getMonthlyReadingsReport(req, res) {
  const monthValidation = validateMonthQuery(req.query.month);

  if (!monthValidation.isValid) {
    return res.status(400).json({
      success: false,
      message: monthValidation.error,
    });
  }

  const userId = req.user.id;
  const { startDate, endDate } = getMonthRange(monthValidation.month);

  const query = `
    SELECT
      id,
      TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
      time_slot,
      glucose_value
    FROM readings
    WHERE user_id = $1
      AND reading_date BETWEEN $2 AND $3
    ORDER BY
      readings.reading_date ASC,
      CASE time_slot
        WHEN 'morning' THEN 1
        WHEN 'after_breakfast' THEN 2
        WHEN 'after_lunch' THEN 3
        WHEN 'after_dinner' THEN 4
        ELSE 5
      END ASC
  `;

  try {
    const cacheKey = buildReportCacheKey(
      userId,
      'monthly-readings',
      monthValidation.month
    );
    const { payload } = await withReportCache(cacheKey, async () => {
      const result = await pool.query(query, [userId, startDate, endDate]);

      return {
        success: true,
        month: monthValidation.month,
        period: {
          start_date: startDate,
          end_date: endDate,
        },
        readings: result.rows,
      };
    });

    return res.status(200).json(payload);
  } catch (err) {
    console.error('Error fetching monthly readings report:', err);
    return res.status(500).json({
      success: false,
      message:
        'Unable to fetch monthly readings report. Please try again later.',
    });
  }
}
