import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../app.js";
import { initializeDatabase } from "../../db.js";
import type { StatsResponse } from "./statsSchemas.js";

type TestContext = {
  db: Database.Database;
  server: Server;
  baseUrl: string;
};

let context: TestContext;

beforeEach(async () => {
  const db = new Database(":memory:");
  initializeDatabase(db);

  const app = createApp(db);
  const server = await new Promise<Server>((resolve) => {
    const listeningServer = app.listen(0, () => resolve(listeningServer));
  });
  const address = server.address() as AddressInfo;

  context = {
    db,
    server,
    baseUrl: `http://127.0.0.1:${address.port}`
  };
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    context.server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
  context.db.close();
});

describe("Stats API", () => {
  it("returns weekly activity stats, unrecorded time, and separated sleep stats", async () => {
    insertActivity({ date: "2026-06-08", startMinute: 540, endMinute: 600, title: "A", category: "作業" });
    insertActivity({ date: "2026-06-09", startMinute: 600, endMinute: 720, title: "B", category: "日常" });
    insertActivity({ date: "2026-06-15", startMinute: 600, endMinute: 720, title: "outside", category: "作業" });
    insertSleepRecord({ wakeDate: "2026-06-08", bedDate: "2026-06-07", bedtimeMinute: 1410, wakeMinute: 430 });
    insertSleepRecord({ wakeDate: "2026-06-10", bedDate: "2026-06-10", bedtimeMinute: 60, wakeMinute: 480 });
    insertSleepRecord({ wakeDate: "2026-06-11", bedDate: "2026-06-10", bedtimeMinute: 1410, wakeMinute: null });

    const response = await fetch(`${context.baseUrl}/api/stats?type=week&date=2026-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.deepEqual(body.period, {
      type: "week",
      startDate: "2026-06-08",
      endDate: "2026-06-15",
      totalDays: 7
    });
    assert.equal(body.activity.recordedMinutes, 180);
    assert.equal(body.activity.unrecordedMinutes, 3260);
    assert.equal(body.activity.unrecordedPercentageOfWhole, 94.77);
    assert.deepEqual(body.activity.categories, [
      { category: "作業", minutes: 60, percentage: 33.33 },
      { category: "日常", minutes: 120, percentage: 66.67 },
      { category: "娯楽", minutes: 0, percentage: 0 },
      { category: "休憩", minutes: 0, percentage: 0 },
      { category: "交流", minutes: 0, percentage: 0 },
      { category: "運動", minutes: 0, percentage: 0 }
    ]);
    assert.deepEqual(body.sleep, {
      averageSleepMinutes: 440,
      recordedDays: 2,
      totalDays: 7
    });
  });


  it("clips cross-midnight activities to calculated wake-to-sleep intervals in the requested period", async () => {
    insertActivity({ date: "2026-06-07", startMinute: 1380, endMinute: 1500, title: "previous", category: "作業" });
    insertActivity({ date: "2026-06-14", startMinute: 1380, endMinute: 1500, title: "inside", category: "日常" });
    insertSleepRecord({ wakeDate: "2026-06-07", bedDate: "2026-06-06", bedtimeMinute: 1380, wakeMinute: 1320 });
    insertSleepRecord({ wakeDate: "2026-06-15", bedDate: "2026-06-15", bedtimeMinute: 60, wakeMinute: null });

    const response = await fetch(`${context.baseUrl}/api/stats?type=week&date=2026-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.equal(body.activity.recordedMinutes, 120);
    assert.deepEqual(body.activity.categories, [
      { category: "作業", minutes: 60, percentage: 50 },
      { category: "日常", minutes: 60, percentage: 50 },
      { category: "娯楽", minutes: 0, percentage: 0 },
      { category: "休憩", minutes: 0, percentage: 0 },
      { category: "交流", minutes: 0, percentage: 0 },
      { category: "運動", minutes: 0, percentage: 0 }
    ]);
  });


  it("excludes activity time until both wake and next sleep are available", async () => {
    insertActivity({ date: "2026-06-08", startMinute: 540, endMinute: 600, title: "A", category: "作業" });
    insertSleepRecord({ wakeDate: "2026-06-08", bedDate: "2026-06-07", bedtimeMinute: 1380, wakeMinute: 420 });

    const response = await fetch(`${context.baseUrl}/api/stats?type=week&date=2026-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.equal(body.activity.recordedMinutes, 0);
    assert.equal(body.activity.unrecordedMinutes, 0);
    assert.equal(body.activity.unrecordedPercentageOfWhole, 0);
    assert.equal(body.activity.categories.every((category) => category.minutes === 0), true);
  });

  it("keeps stats scoped to records that can overlap the requested period", async () => {
    insertActivity({ date: "2026-05-01", startMinute: 540, endMinute: 600, title: "old", category: "作業" });
    insertActivity({ date: "2026-06-08", startMinute: 540, endMinute: 600, title: "inside", category: "日常" });
    insertSleepRecord({ wakeDate: "2026-06-07", bedDate: "2026-06-06", bedtimeMinute: 1380, wakeMinute: 480 });
    insertSleepRecord({ wakeDate: "2026-06-09", bedDate: "2026-06-08", bedtimeMinute: 1380, wakeMinute: null });

    const response = await fetch(`${context.baseUrl}/api/stats?type=week&date=2026-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.equal(body.activity.recordedMinutes, 60);
    assert.deepEqual(body.activity.categories, [
      { category: "作業", minutes: 0, percentage: 0 },
      { category: "日常", minutes: 60, percentage: 100 },
      { category: "娯楽", minutes: 0, percentage: 0 },
      { category: "休憩", minutes: 0, percentage: 0 },
      { category: "交流", minutes: 0, percentage: 0 },
      { category: "運動", minutes: 0, percentage: 0 }
    ]);
  });

  it("returns empty activity stats and unrecorded sleep stats when no records exist", async () => {
    const response = await fetch(`${context.baseUrl}/api/stats?type=month&date=2026-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.equal(body.period.startDate, "2026-06-01");
    assert.equal(body.period.endDate, "2026-07-01");
    assert.equal(body.period.totalDays, 30);
    assert.equal(body.activity.recordedMinutes, 0);
    assert.equal(body.activity.unrecordedMinutes, 0);
    assert.equal(body.activity.unrecordedPercentageOfWhole, 0);
    assert.equal(body.activity.categories.every((category) => category.percentage === 0), true);
    assert.deepEqual(body.sleep, {
      averageSleepMinutes: null,
      recordedDays: 0,
      totalDays: 30
    });
  });

  it("returns yearly period stats", async () => {
    const response = await fetch(`${context.baseUrl}/api/stats?type=year&date=2024-06-10`);
    const body = (await response.json()) as StatsResponse;

    assert.equal(response.status, 200);
    assert.deepEqual(body.period, {
      type: "year",
      startDate: "2024-01-01",
      endDate: "2025-01-01",
      totalDays: 366
    });
  });

  it("rejects invalid stats query", async () => {
    const response = await fetch(`${context.baseUrl}/api/stats?type=day&date=2026-06-10`);

    assert.equal(response.status, 400);
  });
});

function insertActivity(params: {
  date: string;
  startMinute: number;
  endMinute: number;
  title: string;
  category: string;
}) {
  context.db
    .prepare(
      `INSERT INTO activities (date, start_minute, end_minute, title, category, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.date,
      params.startMinute,
      params.endMinute,
      params.title,
      params.category,
      "2026-06-10T00:00:00.000Z",
      "2026-06-10T00:00:00.000Z"
    );
}

function insertSleepRecord(params: {
  wakeDate: string;
  bedDate: string;
  bedtimeMinute: number;
  wakeMinute: number | null;
}) {
  context.db
    .prepare(
      `INSERT INTO sleep_records (wake_date, bed_date, bedtime_minute, wake_minute, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.wakeDate,
      params.bedDate,
      params.bedtimeMinute,
      params.wakeMinute,
      "2026-06-10T00:00:00.000Z",
      "2026-06-10T00:00:00.000Z"
    );
}
