import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../app.js";
import { initializeDatabase } from "../../db.js";
import type { ActivitySuggestion } from "./activitySuggestionSchemas.js";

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

describe("Activity Suggestions API", () => {
  it("creates and lists activity suggestions", async () => {
    const created = await upsertSuggestion({
      title: "React学習",
      lastCategory: "作業"
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.title, "React学習");
    assert.equal(created.body.lastCategory, "作業");
    assert.equal(created.body.usageCount, 1);

    const response = await fetch(`${context.baseUrl}/api/activity-suggestions`);
    const body = (await response.json()) as ActivitySuggestion[];

    assert.equal(response.status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].title, "React学習");
  });

  it("updates existing suggestions with the last selected category", async () => {
    await upsertSuggestion({
      title: "React学習",
      lastCategory: "作業"
    });

    const updated = await upsertSuggestion({
      title: "React学習",
      lastCategory: "日常"
    });

    assert.equal(updated.status, 201);
    assert.equal(updated.body.lastCategory, "日常");
    assert.equal(updated.body.usageCount, 2);
  });

  it("rejects invalid suggestions", async () => {
    const response = await fetch(`${context.baseUrl}/api/activity-suggestions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "",
        lastCategory: "睡眠"
      })
    });

    assert.equal(response.status, 400);
  });

  it("rejects suggestions over the configured title length limit", async () => {
    const response = await upsertSuggestion({
      title: "a".repeat(201),
      lastCategory: "作業"
    });

    assert.equal(response.status, 400);
  });

  it("deletes suggestions", async () => {
    const created = await upsertSuggestion({
      title: "React学習",
      lastCategory: "作業"
    });

    const response = await fetch(`${context.baseUrl}/api/activity-suggestions/${created.body.id}`, {
      method: "DELETE"
    });

    assert.equal(response.status, 204);

    const listResponse = await fetch(`${context.baseUrl}/api/activity-suggestions`);
    const listBody = (await listResponse.json()) as ActivitySuggestion[];
    assert.deepEqual(listBody, []);
  });

  it("returns 404 for missing suggestions", async () => {
    const response = await fetch(`${context.baseUrl}/api/activity-suggestions/999`, {
      method: "DELETE"
    });

    assert.equal(response.status, 404);
  });
});

async function upsertSuggestion(body: Record<string, unknown>): Promise<{ status: number; body: ActivitySuggestion }> {
  const response = await fetch(`${context.baseUrl}/api/activity-suggestions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });

  return {
    status: response.status,
    body: (await response.json()) as ActivitySuggestion
  };
}
