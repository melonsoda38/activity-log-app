import type Database from "better-sqlite3";
import { Router } from "express";
import { ZodError } from "zod";
import { HttpError } from "../../http/errors.js";
import { getStats } from "./statsRepository.js";
import { statsQuerySchema } from "./statsSchemas.js";

export function createStatsRouter(db: Database.Database): Router {
  const router = Router();

  router.get("/", (req, res, next) => {
    try {
      const query = statsQuerySchema.parse(req.query);
      res.json(getStats(db, query));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  return router;
}

function toHttpError(error: unknown): unknown {
  if (error instanceof ZodError) {
    return new HttpError(400, "Validation error", error.flatten());
  }

  return error;
}
