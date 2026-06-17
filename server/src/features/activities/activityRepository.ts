import type Database from "better-sqlite3";
import { ConflictError, NotFoundError } from "../../http/errors.js";
import type { Activity, ActivityInput } from "./activitySchemas.js";

type ActivityRow = {
  id: number;
  date: string;
  start_minute: number | null;
  end_minute: number | null;
  title: string | null;
  memo: string | null;
  go_out_minute: number | null;
  get_home_minute: number | null;
  category: string | null;
  created_at: string;
  updated_at: string;
};

export function listActivities(db: Database.Database, params: { from: string; to: string }): Activity[] {
  const rows = db
    .prepare(
      `SELECT id, date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, category, created_at, updated_at
       FROM activities
       WHERE (date >= ? AND date < ?)
          OR (date = date(?, '-1 day') AND end_minute > 1440)
       ORDER BY date ASC, start_minute ASC, id ASC`
    )
    .all(params.from, params.to, params.from) as ActivityRow[];

  return rows.map(mapActivityRow);
}

export function createActivity(db: Database.Database, input: ActivityInput): Activity {
  return writeActivity(db, () => {
    ensureNoOverlap(db, input);

    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO activities (date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, category, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.date,
        input.startMinute ?? null,
        input.endMinute ?? null,
        input.title?.trim() || null,
        input.memo ?? null,
        input.goOutMinute ?? null,
        input.getHomeMinute ?? null,
        input.category ?? null,
        now,
        now
      );

    if (input.title && input.category) {
      if (input.title && input.category) {
      upsertActivitySuggestion(db, input.title, input.category, now);
    }
    }

    return getActivityByIdOrThrow(db, Number(result.lastInsertRowid));
  });
}

export function updateActivity(db: Database.Database, id: number, input: ActivityInput): Activity {
  return writeActivity(db, () => {
    getActivityByIdOrThrow(db, id);
    ensureNoOverlap(db, input, id);

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE activities
       SET date = ?, start_minute = ?, end_minute = ?, title = ?, memo = ?, go_out_minute = ?, get_home_minute = ?, category = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      input.date,
      input.startMinute ?? null,
      input.endMinute ?? null,
      input.title?.trim() || null,
      input.memo ?? null,
      input.goOutMinute ?? null,
      input.getHomeMinute ?? null,
      input.category ?? null,
      now,
      id
    );

    if (input.title && input.category) {
      upsertActivitySuggestion(db, input.title, input.category, now);
    }

    return getActivityByIdOrThrow(db, id);
  });
}

export function deleteActivity(db: Database.Database, id: number): void {
  const result = db.prepare("DELETE FROM activities WHERE id = ?").run(id);

  if (result.changes === 0) {
    throw new NotFoundError("Activity not found");
  }
}

function writeActivity<T>(db: Database.Database, callback: () => T): T {
  return db.transaction(callback)();
}

function getActivityByIdOrThrow(db: Database.Database, id: number): Activity {
  const row = db
    .prepare(
      `SELECT id, date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, category, created_at, updated_at
       FROM activities
       WHERE id = ?`
    )
    .get(id) as ActivityRow | undefined;

  if (!row) {
    throw new NotFoundError("Activity not found");
  }

  return mapActivityRow(row);
}

function ensureNoOverlap(db: Database.Database, input: ActivityInput, excludeId?: number): void {
  const params: Array<string | number> = [input.date, input.date];
  const excludeClause = excludeId === undefined ? "" : " AND id != ?";

  if (excludeId !== undefined) {
    params.push(excludeId);
  }

  const rows = db
    .prepare(
      `SELECT id, date, start_minute, end_minute, title, memo, go_out_minute, get_home_minute, category, created_at, updated_at
       FROM activities
       WHERE date >= date(?, '-1 day') AND date <= date(?, '+1 day')${excludeClause}`
    )
    .all(...params) as ActivityRow[];

  if (!isCompleteActivityInput(input)) {
    return;
  }

  const inputStart = toDateTimeMinutes(input.date, input.startMinute);
  const inputEnd = toDateTimeMinutes(input.date, input.endMinute);
  const overlappingRow = rows.find((row) => {
    if (row.start_minute === null || row.end_minute === null) {
      return false;
    }

    const rowStart = toDateTimeMinutes(row.date, row.start_minute);
    const rowEnd = toDateTimeMinutes(row.date, row.end_minute);

    return inputStart < rowEnd && rowStart < inputEnd;
  });

  if (overlappingRow) {
    throw new ConflictError("Activity time overlaps with another activity");
  }
}

function isCompleteActivityInput(
  input: ActivityInput
): input is ActivityInput & { startMinute: number; endMinute: number; title: string; category: string } {
  return (
    input.startMinute !== null &&
    input.startMinute !== undefined &&
    input.endMinute !== null &&
    input.endMinute !== undefined &&
    Boolean(input.title?.trim()) &&
    Boolean(input.category)
  );
}

function toDateTimeMinutes(date: string, minute: number): number {
  const [year, month, day] = date.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 60000) + minute;
}

function upsertActivitySuggestion(
  db: Database.Database,
  title: string,
  lastCategory: string,
  timestamp: string
): void {
  db.prepare(
    `INSERT INTO activity_suggestions (title, last_category, usage_count, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?)
     ON CONFLICT(title) DO UPDATE SET
       last_category = excluded.last_category,
       usage_count = usage_count + 1,
       updated_at = excluded.updated_at`
  ).run(title, lastCategory, timestamp, timestamp);
}

function mapActivityRow(row: ActivityRow): Activity {
  return {
    id: row.id,
    date: row.date,
    startMinute: row.start_minute,
    endMinute: row.end_minute,
    title: row.title,
    memo: row.memo,
    goOutMinute: row.go_out_minute,
    getHomeMinute: row.get_home_minute,
    category: row.category,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
