import type Database from "better-sqlite3";
import express, { type ErrorRequestHandler } from "express";
import { HttpError } from "./http/errors.js";
import { corsGuard, securityHeaders } from "./http/security.js";
import { createActivityRouter } from "./features/activities/activityRoutes.js";
import { createActivitySuggestionRouter } from "./features/activitySuggestions/activitySuggestionRoutes.js";
import { createCategoryRouter } from "./features/categories/categoryRoutes.js";
import { createSleepRecordRouter } from "./features/sleepRecords/sleepRecordRoutes.js";
import { createStatsRouter } from "./features/stats/statsRoutes.js";

export function createApp(db: Database.Database) {
  const app = express();

  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(corsGuard);
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok"
    });
  });

  app.use("/api/activities", createActivityRouter(db));
  app.use("/api/sleep-records", createSleepRecordRouter(db));
  app.use("/api/activity-suggestions", createActivitySuggestionRouter(db));
  app.use("/api/categories", createCategoryRouter());
  app.use("/api/stats", createStatsRouter(db));
  app.use(errorHandler);

  return app;
}

const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  void next;
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: {
        message: error.message,
        details: error.details
      }
    });
    return;
  }

  if (isHttpStatusError(error)) {
    res.status(error.status).json({
      error: {
        message: error.message
      }
    });
    return;
  }

  console.error(error);
  res.status(500).json({
    error: {
      message: "Internal server error"
    }
  });
};

function isHttpStatusError(error: unknown): error is { status: number; message: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500 &&
    "message" in error &&
    typeof error.message === "string"
  );
}
