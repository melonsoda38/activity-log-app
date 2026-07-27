import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Database from "better-sqlite3";
import { initializeDatabase } from "./db.js";

describe("database migrations", () => {
  it("merges legacy break categories into leisure", () => {
    const db = new Database(":memory:");

    db.exec(`
      CREATE TABLE activities (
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
        CHECK (category IS NULL OR category IN ('作業', '日常', '娯楽', '休憩', '交流', '運動'))
      );

      CREATE TABLE activity_suggestions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL UNIQUE,
        last_category TEXT,
        usage_count INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (last_category IS NULL OR last_category IN ('作業', '日常', '娯楽', '休憩', '交流', '運動'))
      );
    `);

    db.prepare(
      `INSERT INTO activities (date, start_minute, end_minute, title, category, created_at, updated_at)
       VALUES ('2026-07-01', 600, 660, '休む', '休憩', '2026-07-01T00:00:00.000Z', '2026-07-01T00:00:00.000Z')`
    ).run();
    db.prepare(
      `INSERT INTO activity_suggestions (title, last_category, created_at, updated_at)
       VALUES ('休む', '休憩', '2026-07-01T00:00:00.000Z', '2026-07-01T00:00:00.000Z')`
    ).run();

    initializeDatabase(db);

    const activity = db.prepare("SELECT category FROM activities WHERE title = '休む'").get() as { category: string };
    const suggestion = db.prepare("SELECT last_category FROM activity_suggestions WHERE title = '休む'").get() as { last_category: string };
    const activitiesSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'activities'").get() as { sql: string };
    const suggestionsSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'activity_suggestions'").get() as { sql: string };

    assert.equal(activity.category, "娯楽");
    assert.equal(suggestion.last_category, "娯楽");
    assert.equal(activitiesSql.sql.includes("'休憩'"), false);
    assert.equal(suggestionsSql.sql.includes("'休憩'"), false);

    db.close();
  });
});
