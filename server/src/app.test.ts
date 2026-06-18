import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import Database from "better-sqlite3";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.js";
import { initializeDatabase } from "./db.js";

type TestContext = {
  db: Database.Database;
  server: Server;
  baseUrl: string;
  clientDistDir: string;
};

let context: TestContext;

beforeEach(async () => {
  const db = new Database(":memory:");
  initializeDatabase(db);

  const clientDistDir = await mkdtemp(path.join(tmpdir(), "activity-log-client-dist-"));
  await writeFile(path.join(clientDistDir, "index.html"), '<!doctype html><div id="root">Activity Log</div>');
  await writeFile(path.join(clientDistDir, "asset.txt"), "built asset");

  const app = createApp(db, { clientDistDir });
  const server = await new Promise<Server>((resolve) => {
    const listeningServer = app.listen(0, () => resolve(listeningServer));
  });
  const address = server.address() as AddressInfo;

  context = {
    db,
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
    clientDistDir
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
  await rm(context.clientDistDir, { recursive: true, force: true });
});

describe("App static client serving", () => {
  it("serves the built client and keeps API routes available", async () => {
    const rootResponse = await fetch(`${context.baseUrl}/`);
    assert.equal(rootResponse.status, 200);
    assert.match(await rootResponse.text(), /Activity Log/);

    const routeResponse = await fetch(`${context.baseUrl}/records/week`);
    assert.equal(routeResponse.status, 200);
    assert.match(await routeResponse.text(), /Activity Log/);

    const assetResponse = await fetch(`${context.baseUrl}/asset.txt`);
    assert.equal(assetResponse.status, 200);
    assert.equal(await assetResponse.text(), "built asset");

    const apiResponse = await fetch(`${context.baseUrl}/api/health`);
    assert.equal(apiResponse.status, 200);
    assert.deepEqual(await apiResponse.json(), { status: "ok" });
  });
});
