import pool from '../config/db.js';
import { invalidateUserReportCache } from '../utils/cache.js';
import {
  getDuplicateSlotMessage,
  parseReadingId,
  validateCreateReading,
  validatePaginationQuery,
  validateReadingDateQuery,
} from '../validators/readingValidator.js';

const MAX_READINGS_PER_DAY = 4;

export async function addReading(req, res) {
  const validation = validateCreateReading(req.body);

  if (!validation.isValid) {
    return res.status(400).json({
      success: false,
      message: validation.errors[0],
      errors: validation.errors,
    });
  }

  const userId = req.user.id;
  const { readingDate, timeSlot, glucoseValue } = validation.data;

  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    // Lock the user's row to serialize concurrent reading inserts for the same user
    // and prevent race conditions on the 4-readings-per-day limit.
    const userResult = await client.query(
      'SELECT id FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );

    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const existingSlot = await client.query(
      `SELECT id
       FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3`,
      [userId, readingDate, timeSlot]
    );

    if (existingSlot.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: getDuplicateSlotMessage(timeSlot),
      });
    }

    const dailyCountResult = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM readings
       WHERE user_id = $1 AND reading_date = $2`,
      [userId, readingDate]
    );

    if (dailyCountResult.rows[0].total >= MAX_READINGS_PER_DAY) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'You can add only 4 readings per day.',
      });
    }

    const insertResult = await client.query(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date, time_slot, glucose_value`,
      [userId, readingDate, timeSlot, glucoseValue]
    );

    await client.query('COMMIT');
    await invalidateUserReportCache(userId);

    return res.status(201).json({
      success: true,
      message: 'Reading added successfully',
      reading: insertResult.rows[0],
    });
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => { });
    }

    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: getDuplicateSlotMessage(timeSlot),
      });
    }

    console.error('Error adding reading:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to add reading. Please try again later.',
    });
  } finally {
    if (client) {
      client.release();
    }
  }
}

export async function getReadings(req, res) {
  const userId = req.user.id;
  const hasDateParam = req.query.date !== undefined;

  const pagination = validatePaginationQuery(req.query);
  if (!pagination.isValid) {
    return res.status(400).json({
      success: false,
      message: pagination.error,
    });
  }

  const { page, limit } = pagination;
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE user_id = $1';
  const filterParams = [userId];

  if (hasDateParam) {
    const dateValidation = validateReadingDateQuery(req.query.date);

    if (!dateValidation.isValid) {
      return res.status(400).json({
        success: false,
        message: dateValidation.error,
      });
    }

    whereClause += ' AND reading_date = $2';
    filterParams.push(dateValidation.date);
  }

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM readings
    ${whereClause}
  `;

  const limitParamIndex = filterParams.length + 1;
  const offsetParamIndex = filterParams.length + 2;

  const dataQuery = `
    SELECT
      id,
      TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
      time_slot,
      glucose_value
    FROM readings
    ${whereClause}
    ORDER BY
      readings.reading_date DESC,
      CASE time_slot
        WHEN 'morning' THEN 1
        WHEN 'after_breakfast' THEN 2
        WHEN 'after_lunch' THEN 3
        WHEN 'after_dinner' THEN 4
        ELSE 5
      END ASC
    LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
  `;

  try {
    const [countResult, dataResult] = await Promise.all([
      pool.query(countQuery, filterParams),
      pool.query(dataQuery, [...filterParams, limit, offset]),
    ]);

    const total = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: dataResult.rows,
      page,
      limit,
      total,
      totalPages,
    });
  } catch (err) {
    console.error('Error fetching readings:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch readings. Please try again later.',
    });
  }
}

export async function updateReading(req, res) {
  const readingId = parseReadingId(req.params.id);

  if (readingId === null) {
    return res.status(400).json({
      success: false,
      message: 'Invalid reading ID.',
    });
  }

  const validation = validateCreateReading(req.body);

  if (!validation.isValid) {
    return res.status(400).json({
      success: false,
      message: validation.errors[0],
      errors: validation.errors,
    });
  }

  const userId = req.user.id;
  const { readingDate, timeSlot, glucoseValue } = validation.data;

  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    // Lock the user's row so concurrent updates/inserts for the same user
    // cannot bypass the 4-readings-per-day limit or slot uniqueness check.
    const userResult = await client.query(
      'SELECT id FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );

    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const existingReading = await client.query(
      'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
      [readingId, userId]
    );

    if (existingReading.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Reading not found.',
      });
    }

    const duplicateSlot = await client.query(
      `SELECT id
       FROM readings
       WHERE user_id = $1
         AND reading_date = $2
         AND time_slot = $3
         AND id <> $4`,
      [userId, readingDate, timeSlot, readingId]
    );

    if (duplicateSlot.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: getDuplicateSlotMessage(timeSlot),
      });
    }

    const dailyCountResult = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM readings
       WHERE user_id = $1
         AND reading_date = $2
         AND id <> $3`,
      [userId, readingDate, readingId]
    );

    if (dailyCountResult.rows[0].total >= MAX_READINGS_PER_DAY) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'You can add only 4 readings per day.',
      });
    }

    const updateResult = await client.query(
      `UPDATE readings
       SET reading_date = $1,
           time_slot = $2,
           glucose_value = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND user_id = $5
       RETURNING id, TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date, time_slot, glucose_value, updated_at`,
      [readingDate, timeSlot, glucoseValue, readingId, userId]
    );

    await client.query('COMMIT');
    await invalidateUserReportCache(userId);

    return res.status(200).json({
      success: true,
      message: 'Reading updated successfully',
      reading: updateResult.rows[0],
    });
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: getDuplicateSlotMessage(timeSlot),
      });
    }

    console.error('Error updating reading:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to update reading. Please try again later.',
    });
  } finally {
    if (client) {
      client.release();
    }
  }
}

export async function deleteReading(req, res) {
  const readingId = parseReadingId(req.params.id);

  if (readingId === null) {
    return res.status(400).json({
      success: false,
      message: 'Invalid reading ID.',
    });
  }

  const userId = req.user.id;

  try {
    const result = await pool.query(
      `DELETE FROM readings
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [readingId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Reading not found.',
      });
    }

    await invalidateUserReportCache(userId);

    return res.status(200).json({
      success: true,
      message: 'Reading deleted successfully',
    });
  } catch (err) {
    console.error('Error deleting reading:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to delete reading. Please try again later.',
    });
  }
}
