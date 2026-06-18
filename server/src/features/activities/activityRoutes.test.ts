import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../app.js";
import type { Activity } from "./activitySchemas.js";
import { initializeDatabase } from "../../db.js";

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

describe("Activities API", () => {
  it("creates and lists activities in a period", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      startMinute: 540,
      endMinute: 600,
      title: "React学習",
      memo: "useStateを復習",
      goOutMinute: 540,
      getHomeMinute: 1110,
      category: "作業"
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.title, "React学習");
    assert.equal(created.body.memo, "useStateを復習");
    assert.equal(created.body.goOutMinute, 540);
    assert.equal(created.body.getHomeMinute, 1110);

    const response = await fetch(`${context.baseUrl}/api/activities?from=2026-06-01&to=2026-07-01`);
    const body = (await response.json()) as Activity[];

    assert.equal(response.status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].id, created.body.id);
  });


  it("creates marker-only activity rows without counting activity fields", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      goOutMinute: 510
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.startMinute, null);
    assert.equal(created.body.endMinute, null);
    assert.equal(created.body.title, null);
    assert.equal(created.body.category, null);
    assert.equal(created.body.goOutMinute, 510);

    const suggestion = context.db
      .prepare("SELECT title FROM activity_suggestions WHERE title IS NULL")
      .get();

    assert.equal(suggestion, undefined);
  });

  it("rejects invalid activity input", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 600,
        endMinute: 600,
        title: "",
        category: "睡眠"
      })
    });

    assert.equal(response.status, 400);
  });

  it("rejects activity text over the configured length limits", async () => {
    const longTitle = await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "a".repeat(201),
      category: "作業"
    });
    const longMemo = await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "作業",
      memo: "a".repeat(2001),
      category: "作業"
    });

    assert.equal(longTitle.status, 400);
    assert.equal(longMemo.status, 400);
  });

  it("rejects overlapping activities and allows adjacent activities", async () => {
    await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "作業A",
      category: "作業"
    });

    const adjacent = await createActivity({
      date: "2026-06-10",
      startMinute: 660,
      endMinute: 720,
      title: "作業B",
      category: "作業"
    });

    assert.equal(adjacent.status, 201);

    const overlap = await createActivity({
      date: "2026-06-10",
      startMinute: 650,
      endMinute: 700,
      title: "重複",
      category: "日常"
    });

    assert.equal(overlap.status, 409);
  });



  it("normalizes 24:00 startMinute to 23:59", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      startMinute: 1440,
      endMinute: 1440,
      title: "終端",
      category: "作業"
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.startMinute, 1439);
    assert.equal(created.body.endMinute, 1440);
  });

  it("creates and lists cross-midnight activities", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      startMinute: 1380,
      endMinute: 1500,
      title: "深夜作業",
      category: "作業"
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.endMinute, 1500);

    const response = await fetch(`${context.baseUrl}/api/activities?from=2026-06-11&to=2026-06-12`);
    const body = (await response.json()) as Activity[];

    assert.equal(response.status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].id, created.body.id);
  });

  it("rejects activities that overlap after midnight", async () => {
    await createActivity({
      date: "2026-06-10",
      startMinute: 1380,
      endMinute: 1500,
      title: "深夜作業",
      category: "作業"
    });

    const response = await createActivity({
      date: "2026-06-11",
      startMinute: 30,
      endMinute: 90,
      title: "翌日重複",
      category: "日常"
    });

    assert.equal(response.status, 409);
  });

  it("updates activities and excludes the current activity from overlap checks", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "作業A",
      category: "作業"
    });

    const updated = await fetch(`${context.baseUrl}/api/activities/${created.body.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 600,
        endMinute: 660,
        title: "作業A更新",
        memo: null,
        category: "日常"
      })
    });
    const updatedBody = (await updated.json()) as Activity;

    assert.equal(updated.status, 200);
    assert.equal(updatedBody.title, "作業A更新");
    assert.equal(updatedBody.category, "日常");
  });

  it("rejects updates that overlap another activity", async () => {
    const first = await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "作業A",
      category: "作業"
    });
    await createActivity({
      date: "2026-06-10",
      startMinute: 700,
      endMinute: 760,
      title: "作業B",
      category: "日常"
    });

    const response = await fetch(`${context.baseUrl}/api/activities/${first.body.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 650,
        endMinute: 710,
        title: "重複更新",
        category: "作業"
      })
    });

    assert.equal(response.status, 409);
  });

  it("deletes activities", async () => {
    const created = await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "削除対象",
      category: "休憩"
    });

    const response = await fetch(`${context.baseUrl}/api/activities/${created.body.id}`, {
      method: "DELETE"
    });

    assert.equal(response.status, 204);

    const listResponse = await fetch(`${context.baseUrl}/api/activities?from=2026-06-01&to=2026-07-01`);
    const listBody = await listResponse.json();
    assert.deepEqual(listBody, []);
  });

  it("updates activity suggestions when activities are saved", async () => {
    await createActivity({
      date: "2026-06-10",
      startMinute: 600,
      endMinute: 660,
      title: "React学習",
      category: "作業"
    });
    await createActivity({
      date: "2026-06-10",
      startMinute: 660,
      endMinute: 720,
      title: "React学習",
      category: "日常"
    });

    const suggestion = context.db
      .prepare("SELECT title, last_category, usage_count FROM activity_suggestions WHERE title = ?")
      .get("React学習") as { title: string; last_category: string; usage_count: number } | undefined;

    assert.deepEqual(suggestion, {
      title: "React学習",
      last_category: "日常",
      usage_count: 2
    });
  });

  it("returns 404 for missing activities", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities/999`, {
      method: "DELETE"
    });

    assert.equal(response.status, 404);
  });
});

async function createActivity(body: Record<string, unknown>): Promise<{ status: number; body: Activity }> {
  const response = await fetch(`${context.baseUrl}/api/activities`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });

  return {
    status: response.status,
    body: (await response.json()) as Activity
  };
}
