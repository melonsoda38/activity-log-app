import assert from "node:assert/strict";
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

describe("Security checks", () => {
  it("sets defensive security headers", async () => {
    const response = await fetch(`${context.baseUrl}/api/health`);

    assert.equal(
      response.headers.get("content-security-policy"),
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'"
      ].join("; ")
    );
    assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
    assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("x-powered-by"), null);
  });

  it("allows configured browser origins", async () => {
    const response = await fetch(`${context.baseUrl}/api/health`, {
      headers: { origin: "http://localhost:49582" }
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:49582");
    assert.equal(response.headers.get("vary"), "Origin");
  });

  it("rejects unconfigured browser origins before API handlers run", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://example.invalid"
      },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 540,
        endMinute: 600,
        title: "Blocked",
        category: "作業"
      })
    });

    assert.equal(response.status, 403);

    const count = context.db.prepare("SELECT COUNT(*) AS count FROM activities").get() as { count: number };
    assert.equal(count.count, 0);
  });

  it("handles allowed CORS preflight requests", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:49582",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type"
      }
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:49582");
    assert.equal(response.headers.get("access-control-allow-methods"), "GET,POST,PUT,DELETE,OPTIONS");
    assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type");
  });

  it("allows origins configured with ALLOWED_ORIGINS", async () => {
    const previousAllowedOrigins = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = "https://allowed.example";

    try {
      const allowed = await fetch(`${context.baseUrl}/api/health`, {
        headers: { origin: "https://allowed.example" }
      });
      const defaultOrigin = await fetch(`${context.baseUrl}/api/health`, {
        headers: { origin: "http://localhost:49582" }
      });

      assert.equal(allowed.status, 200);
      assert.equal(allowed.headers.get("access-control-allow-origin"), "https://allowed.example");
      assert.equal(defaultOrigin.status, 403);
    } finally {
      if (previousAllowedOrigins === undefined) {
        delete process.env.ALLOWED_ORIGINS;
      } else {
        process.env.ALLOWED_ORIGINS = previousAllowedOrigins;
      }
    }
  });

  it("rejects malformed JSON bodies without running handlers", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad json"
    });

    assert.equal(response.status, 400);

    const count = context.db.prepare("SELECT COUNT(*) AS count FROM activities").get() as { count: number };
    assert.equal(count.count, 0);
  });

  it("stores SQL-like activity text as data without executing it", async () => {
    const maliciousTitle = "x'); DROP TABLE activities; --";
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 540,
        endMinute: 600,
        title: maliciousTitle,
        category: "作業"
      })
    });

    assert.equal(response.status, 201);

    const rows = context.db.prepare("SELECT title FROM activities").all() as Array<{ title: string }>;
    assert.deepEqual(rows, [{ title: maliciousTitle }]);

    const count = context.db.prepare("SELECT COUNT(*) AS count FROM activities").get() as { count: number };
    assert.equal(count.count, 1);
  });

  it("stores HTML-like activity text as data", async () => {
    const xssLikeTitle = "<img src=x onerror=alert(1)>";
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 660,
        endMinute: 720,
        title: xssLikeTitle,
        memo: "<script>alert(1)</script>",
        category: "作業"
      })
    });

    assert.equal(response.status, 201);

    const body = (await response.json()) as { title: string; memo: string };
    assert.equal(body.title, xssLikeTitle);
    assert.equal(body.memo, "<script>alert(1)</script>");
  });

  it("rejects SQL-like date query parameters during validation", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities?from=2026-06-01&to=2026-07-01%27%20OR%201%3D1%20--`);

    assert.equal(response.status, 400);
  });

  it("rejects SQL-like id path parameters during validation", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities/1%20OR%201%3D1`, {
      method: "DELETE"
    });

    assert.equal(response.status, 400);
  });

  it("returns 413 for oversized JSON bodies", async () => {
    const response = await fetch(`${context.baseUrl}/api/activities`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: "2026-06-10",
        startMinute: 540,
        endMinute: 600,
        title: "a".repeat(120_000),
        category: "作業"
      })
    });

    assert.equal(response.status, 413);
  });

  it("rate limits repeated API requests", async () => {
    await new Promise<void>((resolve, reject) => {
      context.server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

    const app = createApp(context.db, { rateLimit: { max: 1, windowMs: 60_000 } });
    const server = await new Promise<Server>((resolve) => {
      const listeningServer = app.listen(0, () => resolve(listeningServer));
    });
    const address = server.address() as AddressInfo;

    context.server = server;
    context.baseUrl = `http://127.0.0.1:${address.port}`;

    const first = await fetch(`${context.baseUrl}/api/health`);
    const second = await fetch(`${context.baseUrl}/api/health`);

    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
  });
});
