import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../app.js";
import { initializeDatabase } from "../../db.js";
import type { SleepRecord } from "./sleepRecordSchemas.js";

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

describe("Sleep Records API", () => {
  it("creates and fetches a sleep record", async () => {
    const created = await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-03",
      bedtimeMinute: 1410,
      wakeMinute: 430
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.wakeDate, "2026-06-04");
    assert.equal(created.body.sleepMinutes, 460);

    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`);
    const body = (await response.json()) as SleepRecord;

    assert.equal(response.status, 200);
    assert.equal(body.id, created.body.id);
    assert.equal(body.sleepMinutes, 460);
  });

  it("creates same-day bedtime sleep records", async () => {
    const created = await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.sleepMinutes, 420);
  });


  it("creates sleep records with 48:00 bedtime minutes", async () => {
    const created = await createSleepRecord({
      wakeDate: "2026-06-12",
      bedDate: "2026-06-10",
      bedtimeMinute: 2880,
      wakeMinute: 420
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.sleepMinutes, 420);
  });

  it("creates sleep records with 24:00-plus bedtime minutes", async () => {
    const created = await createSleepRecord({
      wakeDate: "2026-06-11",
      bedDate: "2026-06-10",
      bedtimeMinute: 1500,
      wakeMinute: 420
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.sleepMinutes, 360);
  });

  it("creates pending sleep records without wake time", async () => {
    const created = await createSleepRecord({
      wakeDate: "2026-06-05",
      bedDate: "2026-06-04",
      bedtimeMinute: 1410,
      wakeMinute: null
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.wakeMinute, null);
    assert.equal(created.body.sleepMinutes, null);

    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-05`);
    const body = (await response.json()) as SleepRecord;

    assert.equal(response.status, 200);
    assert.equal(body.wakeMinute, null);
    assert.equal(body.sleepMinutes, null);
  });

  it("lists sleep records in a wakeDate period", async () => {
    await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });
    await createSleepRecord({
      wakeDate: "2026-07-01",
      bedDate: "2026-07-01",
      bedtimeMinute: 60,
      wakeMinute: 420
    });

    const response = await fetch(`${context.baseUrl}/api/sleep-records?from=2026-06-01&to=2026-07-01`);
    const body = (await response.json()) as SleepRecord[];

    assert.equal(response.status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].wakeDate, "2026-06-04");
  });

  it("rejects invalid sleep duration", async () => {
    const response = await fetch(`${context.baseUrl}/api/sleep-records`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        wakeDate: "2026-06-04",
        bedDate: "2026-06-04",
        bedtimeMinute: 480,
        wakeMinute: 60
      })
    });

    assert.equal(response.status, 400);
  });

  it("rejects duplicate wakeDate records", async () => {
    await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });

    const duplicate = await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-03",
      bedtimeMinute: 1410,
      wakeMinute: 430
    });

    assert.equal(duplicate.status, 409);
  });

  it("updates sleep records", async () => {
    await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });

    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        wakeDate: "2026-06-04",
        bedDate: "2026-06-03",
        bedtimeMinute: 1410,
        wakeMinute: 430
      })
    });
    const body = (await response.json()) as SleepRecord;

    assert.equal(response.status, 200);
    assert.equal(body.bedDate, "2026-06-03");
    assert.equal(body.sleepMinutes, 460);
  });

  it("rejects updating a wakeDate to an existing wakeDate", async () => {
    await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });
    await createSleepRecord({
      wakeDate: "2026-06-05",
      bedDate: "2026-06-05",
      bedtimeMinute: 60,
      wakeMinute: 480
    });

    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        wakeDate: "2026-06-05",
        bedDate: "2026-06-05",
        bedtimeMinute: 120,
        wakeMinute: 480
      })
    });

    assert.equal(response.status, 409);
  });

  it("deletes sleep records", async () => {
    await createSleepRecord({
      wakeDate: "2026-06-04",
      bedDate: "2026-06-04",
      bedtimeMinute: 60,
      wakeMinute: 480
    });

    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`, {
      method: "DELETE"
    });

    assert.equal(response.status, 204);

    const missing = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`);
    assert.equal(missing.status, 404);
  });

  it("returns 404 for missing sleep records", async () => {
    const response = await fetch(`${context.baseUrl}/api/sleep-records/2026-06-04`);

    assert.equal(response.status, 404);
  });
});

async function createSleepRecord(body: Record<string, unknown>): Promise<{ status: number; body: SleepRecord }> {
  const response = await fetch(`${context.baseUrl}/api/sleep-records`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });

  return {
    status: response.status,
    body: (await response.json()) as SleepRecord
  };
}
