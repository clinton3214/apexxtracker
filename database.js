require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS goals (
        id VARCHAR(255) PRIMARY KEY,
        name TEXT NOT NULL,
        startDate TEXT NOT NULL,
        deadline TEXT NOT NULL,
        totalPlannedMinutes INTEGER NOT NULL DEFAULT 100,
        currentDailyCapacityMin INTEGER NOT NULL DEFAULT 100,
        createdAt TEXT NOT NULL,
        status TEXT DEFAULT 'active',
        completedAt TEXT
      );

      ALTER TABLE goals ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS totalDays INTEGER;
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS progressPercent INTEGER;
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS weeklyPlan JSONB;
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS completedDays INTEGER DEFAULT 0;
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS streak INTEGER DEFAULT 0;
      ALTER TABLE goals ADD COLUMN IF NOT EXISTS recentActivity JSONB DEFAULT '[]'::jsonb;

      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(255) PRIMARY KEY,
        goalId VARCHAR(255),
        title TEXT NOT NULL,
        priority TEXT NOT NULL,
        targetDay TEXT NOT NULL,
        estimatedMinutes INTEGER NOT NULL DEFAULT 0,
        spentMinutes INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL
      );

      ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completedOn TEXT;
      ALTER TABLE tasks ADD COLUMN IF NOT EXISTS createdAt BIGINT;

      CREATE TABLE IF NOT EXISTS logs (
        id VARCHAR(255) PRIMARY KEY,
        goalId VARCHAR(255) REFERENCES goals(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        minutesLogged INTEGER NOT NULL,
        note TEXT
      );

      CREATE TABLE IF NOT EXISTS reminders (
        id VARCHAR(255) PRIMARY KEY,
        text TEXT NOT NULL,
        time TEXT,
        completed BOOLEAN DEFAULT false,
        createdAt TEXT NOT NULL
      );

      ALTER TABLE reminders ADD COLUMN IF NOT EXISTS completedOn TEXT;

      CREATE TABLE IF NOT EXISTS reminder_meta (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS goal_task_completions (
        id VARCHAR(255) PRIMARY KEY,
        goalId VARCHAR(255) REFERENCES goals(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        taskIndex INTEGER NOT NULL,
        title TEXT NOT NULL,
        done BOOLEAN DEFAULT false,
        UNIQUE (goalId, date, taskIndex)
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR(255) PRIMARY KEY,
        role TEXT NOT NULL,
        text TEXT NOT NULL,
        proposal JSONB,
        undoAction JSONB,
        createdAt BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assistant_pending (
        id VARCHAR(255) PRIMARY KEY,
        heading TEXT NOT NULL,
        title TEXT NOT NULL,
        details JSONB DEFAULT '[]'::jsonb,
        actions JSONB NOT NULL,
        status TEXT DEFAULT 'pending',
        createdAt BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assistant_undos (
        id VARCHAR(255) PRIMARY KEY,
        description TEXT NOT NULL,
        inverseOps JSONB NOT NULL,
        used BOOLEAN DEFAULT false,
        createdAt BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        endpoint TEXT PRIMARY KEY,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        userAgent TEXT DEFAULT '',
        createdAt BIGINT NOT NULL,
        updatedAt BIGINT NOT NULL
      );
    `);

    // Ensure default settings exist without overwriting existing choices
    await pool.query(`
      INSERT INTO app_settings (key, value) VALUES ('theme', 'dark')
      ON CONFLICT (key) DO NOTHING;
      INSERT INTO app_settings (key, value) VALUES ('notifications', 'false')
      ON CONFLICT (key) DO NOTHING;
      INSERT INTO app_settings (key, value) VALUES ('lockMode', 'immediately')
      ON CONFLICT (key) DO NOTHING;
    `);

    console.log('Database initialized');
  } catch (error) {
    console.error('Error initializing database', error);
  }
};

module.exports = {
  pool,
  initDB
};
