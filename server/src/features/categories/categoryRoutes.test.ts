import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";
import { createApp } from "../../app.js";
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

describe("Categories API", () => {
  it("returns fixed activity categories", async () => {
    const response = await fetch(`${context.baseUrl}/api/categories`);
    const body = (await response.json()) as string[];

    assert.equal(response.status, 200);
    assert.deepEqual(body, ACTIVITY_CATEGORIES);
  });
});
