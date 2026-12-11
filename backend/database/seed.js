import bcrypt from 'bcrypt';
import pool from '../src/config/db.js';

const SALT_ROUNDS = 10;

const DEMO_USER = {
  name: 'Sweety Demo',
  email: 'demo@sweety.com',
  password: 'Demo@123',
};

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateDaysAgo(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return formatLocalDate(date);
}

function getPreviousMonthDate(dayOfMonth) {
  const now = new Date();
  const prevMonthDate = new Date(
    now.getFullYear(),
    now.getMonth() - 1,
    dayOfMonth
  );
  return formatLocalDate(prevMonthDate);
}

function buildSampleReadings() {
  const today = getDateDaysAgo(0);
  const oneDayAgo = getDateDaysAgo(1);
  const twoDaysAgo = getDateDaysAgo(2);
  const fourDaysAgo = getDateDaysAgo(4);
  const prevMonthDay10 = getPreviousMonthDate(10);
  const prevMonthDay20 = getPreviousMonthDate(20);

  return [
    // Today (4 slots)
    { reading_date: today, time_slot: 'morning', glucose_value: 98 },
    { reading_date: today, time_slot: 'after_breakfast', glucose_value: 138 },
    { reading_date: today, time_slot: 'after_lunch', glucose_value: 146 },
    { reading_date: today, time_slot: 'after_dinner', glucose_value: 128 },

    // Yesterday (4 slots)
    { reading_date: oneDayAgo, time_slot: 'morning', glucose_value: 102 },
    { reading_date: oneDayAgo, time_slot: 'after_breakfast', glucose_value: 142 },
    { reading_date: oneDayAgo, time_slot: 'after_lunch', glucose_value: 135 },
    { reading_date: oneDayAgo, time_slot: 'after_dinner', glucose_value: 124 },

    // Two days ago (3 slots)
    { reading_date: twoDaysAgo, time_slot: 'morning', glucose_value: 95 },
    { reading_date: twoDaysAgo, time_slot: 'after_lunch', glucose_value: 131 },
    { reading_date: twoDaysAgo, time_slot: 'after_dinner', glucose_value: 119 },

    // Four days ago (2 slots)
    { reading_date: fourDaysAgo, time_slot: 'morning', glucose_value: 104 },
    { reading_date: fourDaysAgo, time_slot: 'after_breakfast', glucose_value: 148 },

    // Previous calendar month samples (for Monthly Report)
    { reading_date: prevMonthDay10, time_slot: 'morning', glucose_value: 106 },
    { reading_date: prevMonthDay10, time_slot: 'after_breakfast', glucose_value: 150 },
    { reading_date: prevMonthDay10, time_slot: 'after_dinner', glucose_value: 129 },
    { reading_date: prevMonthDay20, time_slot: 'morning', glucose_value: 99 },
    { reading_date: prevMonthDay20, time_slot: 'after_lunch', glucose_value: 137 },
  ];
}

async function seed() {
  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const normalizedEmail = DEMO_USER.email.trim().toLowerCase();

    const existingUserResult = await client.query(
      'SELECT id, name, email FROM users WHERE email = $1',
      [normalizedEmail]
    );

    let demoUser;
    let userCreated = false;

    if (existingUserResult.rows.length > 0) {
      demoUser = existingUserResult.rows[0];
    } else {
      const hashedPassword = await bcrypt.hash(DEMO_USER.password, SALT_ROUNDS);
      const insertUserResult = await client.query(
        `INSERT INTO users (name, email, password)
         VALUES ($1, $2, $3)
         RETURNING id, name, email`,
        [DEMO_USER.name, normalizedEmail, hashedPassword]
      );
      demoUser = insertUserResult.rows[0];
      userCreated = true;
    }

    const sampleReadings = buildSampleReadings();
    let insertedReadingsCount = 0;

    for (const reading of sampleReadings) {
      const insertReadingResult = await client.query(
        `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING
         RETURNING id`,
        [
          demoUser.id,
          reading.reading_date,
          reading.time_slot,
          reading.glucose_value,
        ]
      );

      if (insertReadingResult.rows.length > 0) {
        insertedReadingsCount += 1;
      }
    }

    await client.query('COMMIT');

    console.log('Database seed completed successfully.');
    console.log(
      userCreated
        ? `Created demo user: ${demoUser.email} (id=${demoUser.id})`
        : `Reused existing demo user: ${demoUser.email} (id=${demoUser.id})`
    );
    console.log(
      `Inserted ${insertedReadingsCount} new sample reading(s) (${sampleReadings.length - insertedReadingsCount} already existed).`
    );
    console.log('Demo login credentials:');
    console.log(`  Email:    ${DEMO_USER.email}`);
    console.log(`  Password: ${DEMO_USER.password}`);
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }
    console.error('Database seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

seed();
