import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const databasePath = resolve(currentDir, "../data/app.sqlite");

export function openDatabase() {
  mkdirSync(dirname(databasePath), { recursive: true });

  return new Database(databasePath);
}

export function initializeDatabase(db: Database.Database) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      start_minute INTEGER,
      end_minute INTEGER,
      title TEXT,
      memo TEXT,
      go_out_minute INTEGER,
      get_home_minute INTEGER,
      category TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (start_minute IS NULL OR start_minute >= 0),
      CHECK (end_minute IS NULL OR end_minute <= 2880),
      CHECK (start_minute IS NULL OR end_minute IS NULL OR start_minute < end_minute),
      CHECK (go_out_minute IS NULL OR (go_out_minute >= 0 AND go_out_minute <= 1439)),
      CHECK (get_home_minute IS NULL OR (get_home_minute >= 0 AND get_home_minute <= 1439)),
      CHECK (category IS NULL OR category IN ('作業', '日常', '娯楽', '交流', '運動'))
    );

    CREATE TABLE IF NOT EXISTS activity_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      last_category TEXT,
      usage_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (last_category IS NULL OR last_category IN ('作業', '日常', '娯楽', '交流', '運動'))
    );

    CREATE TABLE IF NOT EXISTS sleep_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wake_date TEXT NOT NULL UNIQUE,
      bed_date TEXT NOT NULL,
      bedtime_minute INTEGER NOT NULL,
      wake_minute INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (bedtime_minute >= 0),
      CHECK (bedtime_minute <= 2880),
      CHECK (wake_minute IS NULL OR wake_minute >= 0),
      CHECK (wake_minute IS NULL OR wake_minute <= 1440)
    );

    CREATE INDEX IF NOT EXISTS idx_activities_date
    ON activities(date);

    CREATE INDEX IF NOT EXISTS idx_activities_date_time
    ON activities(date, start_minute, end_minute);

    CREATE INDEX IF NOT EXISTS idx_activity_suggestions_title
    ON activity_suggestions(title);

    CREATE INDEX IF NOT EXISTS idx_sleep_records_wake_date
    ON sleep_records(wake_date);
  `);

  migrateActivities(db);
  migrateActivitySuggestions(db);
  migrateSleepRecords(db);
}


function migrateActivities(db: Database.Database) {
  const activitiesSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'activities'")
    .get() as { sql: string } | undefined;
  const endMinuteMaxIsLegacy = activitiesSql?.sql.includes("end_minute <= 1440") ?? false;
  const activityFieldsAreRequired = activitiesSql?.sql.includes("start_minute INTEGER NOT NULL") ?? false;
  const categoryUsesCurrentSet = Boolean(activitiesSql?.sql.includes("'運動'") && !activitiesSql.sql.includes("'休憩'"));
  const columns = db.prepare("PRAGMA table_info(activities)").all() as Array<{ name: string }>;
  const hasGoOutMinute = columns.some((column) => column.name === "go_out_minute");
  const hasGetHomeMinute = columns.some((column) => column.name === "get_home_minute");

  if (!hasGoOutMinute) {
    db.exec("ALTER TABLE activities ADD COLUMN go_out_minute INTEGER");
  }

  if (!hasGetHomeMinute) {
    db.exec("ALTER TABLE activities ADD COLUMN get_home_minute INTEGER");
  }

  if (!endMinuteMaxIsLegacy && !activityFieldsAreRequired && categoryUsesCurrentSet) {
    return;
  }

  db.exec(`
    CREATE TABLE activities_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      start_minute INTEGER,
      end_minute INTEGER,
      title TEXT,
      memo TEXT,
      go_out_minute INTEGER,
      get_home_minute INTEGER,
      category TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (start_minute IS NULL OR start_minute >= 0),
      CHECK (end_minute IS NULL OR end_minute <= 2880),
      CHECK (start_minute IS NULL OR end_minute IS NULL OR start_minute < end_minute),
      CHECK (go_out_minute IS NULL OR (go_out_minute >= 0 AND go_out_minute <= 1439)),
      CHECK (get_home_minute IS NULL OR (get_home_minute >= 0 AND get_home_minute <= 1439)),
      CHECK (category IS NULL OR category IN ('作業', '日常', '娯楽', '交流', '運動'))
    );

    INSERT INTO activities_new (id, date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, category, created_at, updated_at)
    SELECT id, date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, CASE category WHEN '休憩' THEN '娯楽' ELSE category END, created_at, updated_at
    FROM activities;

    DROP TABLE activities;
    ALTER TABLE activities_new RENAME TO activities;

    CREATE INDEX IF NOT EXISTS idx_activities_date
    ON activities(date);

    CREATE INDEX IF NOT EXISTS idx_activities_date_time
    ON activities(date, start_minute, end_minute);
  `);
}

function migrateActivitySuggestions(db: Database.Database) {
  const suggestionsSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'activity_suggestions'")
    .get() as { sql: string } | undefined;

  if (suggestionsSql?.sql.includes("'運動'") && !suggestionsSql.sql.includes("'休憩'")) {
    return;
  }

  db.exec(`
    CREATE TABLE activity_suggestions_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL UNIQUE,
      last_category TEXT,
      usage_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (last_category IS NULL OR last_category IN ('作業', '日常', '娯楽', '交流', '運動'))
    );

    INSERT INTO activity_suggestions_new (id, title, last_category, usage_count, created_at, updated_at)
    SELECT id, title, CASE last_category WHEN '休憩' THEN '娯楽' ELSE last_category END, usage_count, created_at, updated_at
    FROM activity_suggestions;

    DROP TABLE activity_suggestions;
    ALTER TABLE activity_suggestions_new RENAME TO activity_suggestions;

    CREATE INDEX IF NOT EXISTS idx_activity_suggestions_title
    ON activity_suggestions(title);
  `);
}

function migrateSleepRecords(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(sleep_records)").all() as Array<{ name: string; notnull: number }>;
  const hasBedDate = columns.some((column) => column.name === "bed_date");
  const hasLegacyBedDateOffset = columns.some((column) => column.name === "bed_date_offset");
  const wakeMinuteColumn = columns.find((column) => column.name === "wake_minute");
  const wakeMinuteIsRequired = wakeMinuteColumn?.notnull === 1;
  const sleepRecordsSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sleep_records'")
    .get() as { sql: string } | undefined;
  const bedtimeMaxIsLegacy = sleepRecordsSql?.sql.includes("bedtime_minute <= 1440") ?? false;

  if (hasBedDate && !hasLegacyBedDateOffset && !wakeMinuteIsRequired && !bedtimeMaxIsLegacy) {
    return;
  }

  db.exec(`
    CREATE TABLE sleep_records_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wake_date TEXT NOT NULL UNIQUE,
      bed_date TEXT NOT NULL,
      bedtime_minute INTEGER NOT NULL,
      wake_minute INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (bedtime_minute >= 0),
      CHECK (bedtime_minute <= 2880),
      CHECK (wake_minute IS NULL OR wake_minute >= 0),
      CHECK (wake_minute IS NULL OR wake_minute <= 1440)
    );

    INSERT INTO sleep_records_new (id, wake_date, bed_date, bedtime_minute, wake_minute, created_at, updated_at)
    SELECT
      id,
      wake_date,
      ${hasBedDate ? "bed_date" : "CASE bed_date_offset WHEN -1 THEN date(wake_date, '-1 day') ELSE wake_date END"},
      bedtime_minute,
      wake_minute,
      created_at,
      updated_at
    FROM sleep_records;

    DROP TABLE sleep_records;
    ALTER TABLE sleep_records_new RENAME TO sleep_records;
  `);
}

export const db = openDatabase();
