import type Database from "better-sqlite3";
import { ConflictError, NotFoundError } from "../../http/errors.js";
import { calculateSleepMinutes } from "../../utils/sleep.js";
import type { SleepRecord, SleepRecordInput } from "./sleepRecordSchemas.js";

type SleepRecordRow = {
  id: number;
  wake_date: string;
  bed_date: string;
  bedtime_minute: number;
  wake_minute: number | null;
  created_at: string;
  updated_at: string;
};

export function listSleepRecords(db: Database.Database, params: { from: string; to: string }): SleepRecord[] {
  const rows = db
    .prepare(
      `SELECT id, wake_date, bed_date, bedtime_minute, wake_minute, created_at, updated_at
       FROM sleep_records
       WHERE wake_date >= ? AND wake_date < ?
       ORDER BY wake_date ASC, id ASC`
    )
    .all(params.from, params.to) as SleepRecordRow[];

  return rows.map(mapSleepRecordRow);
}

export function getSleepRecordByWakeDate(db: Database.Database, wakeDate: string): SleepRecord {
  return getSleepRecordByWakeDateOrThrow(db, wakeDate);
}

export function createSleepRecord(db: Database.Database, input: SleepRecordInput): SleepRecord {
  return db.transaction(() => {
    if (findSleepRecordByWakeDate(db, input.wakeDate)) {
      throw new ConflictError("Sleep record already exists for wakeDate");
    }

    const now = new Date().toISOString();

    if (hasLegacyBedDateOffsetColumn(db)) {
      db.prepare(
        `INSERT INTO sleep_records (wake_date, bed_date, bed_date_offset, bedtime_minute, wake_minute, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(input.wakeDate, input.bedDate, toLegacyBedDateOffset(input), input.bedtimeMinute, input.wakeMinute, now, now);
    } else {
      db.prepare(
        `INSERT INTO sleep_records (wake_date, bed_date, bedtime_minute, wake_minute, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(input.wakeDate, input.bedDate, input.bedtimeMinute, input.wakeMinute, now, now);
    }

    return getSleepRecordByWakeDateOrThrow(db, input.wakeDate);
  })();
}

export function updateSleepRecord(db: Database.Database, wakeDate: string, input: SleepRecordInput): SleepRecord {
  return db.transaction(() => {
    getSleepRecordByWakeDateOrThrow(db, wakeDate);

    if (input.wakeDate !== wakeDate && findSleepRecordByWakeDate(db, input.wakeDate)) {
      throw new ConflictError("Sleep record already exists for wakeDate");
    }

    const now = new Date().toISOString();

    if (hasLegacyBedDateOffsetColumn(db)) {
      db.prepare(
        `UPDATE sleep_records
         SET wake_date = ?, bed_date = ?, bed_date_offset = ?, bedtime_minute = ?, wake_minute = ?, updated_at = ?
         WHERE wake_date = ?`
      ).run(input.wakeDate, input.bedDate, toLegacyBedDateOffset(input), input.bedtimeMinute, input.wakeMinute, now, wakeDate);
    } else {
      db.prepare(
        `UPDATE sleep_records
         SET wake_date = ?, bed_date = ?, bedtime_minute = ?, wake_minute = ?, updated_at = ?
         WHERE wake_date = ?`
      ).run(input.wakeDate, input.bedDate, input.bedtimeMinute, input.wakeMinute, now, wakeDate);
    }

    return getSleepRecordByWakeDateOrThrow(db, input.wakeDate);
  })();
}

export function deleteSleepRecord(db: Database.Database, wakeDate: string): void {
  const result = db.prepare("DELETE FROM sleep_records WHERE wake_date = ?").run(wakeDate);

  if (result.changes === 0) {
    throw new NotFoundError("Sleep record not found");
  }
}

function getSleepRecordByWakeDateOrThrow(db: Database.Database, wakeDate: string): SleepRecord {
  const row = findSleepRecordByWakeDate(db, wakeDate);

  if (!row) {
    throw new NotFoundError("Sleep record not found");
  }

  return mapSleepRecordRow(row);
}

function findSleepRecordByWakeDate(db: Database.Database, wakeDate: string): SleepRecordRow | undefined {
  return db
    .prepare(
      `SELECT id, wake_date, bed_date, bedtime_minute, wake_minute, created_at, updated_at
       FROM sleep_records
       WHERE wake_date = ?`
    )
    .get(wakeDate) as SleepRecordRow | undefined;
}

function hasLegacyBedDateOffsetColumn(db: Database.Database): boolean {
  const columns = db.prepare("PRAGMA table_info(sleep_records)").all() as Array<{ name: string }>;
  return columns.some((column) => column.name === "bed_date_offset");
}

function toLegacyBedDateOffset(input: SleepRecordInput): -1 | 0 {
  return input.bedDate === input.wakeDate ? 0 : -1;
}

function mapSleepRecordRow(row: SleepRecordRow): SleepRecord {
  return {
    id: row.id,
    wakeDate: row.wake_date,
    bedDate: row.bed_date,
    bedtimeMinute: row.bedtime_minute,
    wakeMinute: row.wake_minute,
    sleepMinutes:
      row.wake_minute === null
        ? null
        : calculateSleepMinutes({
            bedDate: row.bed_date,
            wakeDate: row.wake_date,
            bedtimeMinute: row.bedtime_minute,
            wakeMinute: row.wake_minute
          }),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
