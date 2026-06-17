import type Database from "better-sqlite3";
import { Router } from "express";
import { ZodError } from "zod";
import { HttpError } from "../../http/errors.js";
import { dateSchema, periodQuerySchema } from "../../http/validation.js";
import { createSleepRecord, deleteSleepRecord, getSleepRecordByWakeDate, listSleepRecords, updateSleepRecord } from "./sleepRecordRepository.js";
import { sleepRecordInputSchema } from "./sleepRecordSchemas.js";

export function createSleepRecordRouter(db: Database.Database): Router {
  const router = Router();

  router.get("/", (req, res, next) => {
    try {
      const query = periodQuerySchema.parse(req.query);
      res.json(listSleepRecords(db, query));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  router.get("/:date", (req, res, next) => {
    try {
      const wakeDate = dateSchema.parse(req.params.date);
      res.json(getSleepRecordByWakeDate(db, wakeDate));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  router.post("/", (req, res, next) => {
    try {
      const input = sleepRecordInputSchema.parse(req.body);
      res.status(201).json(createSleepRecord(db, input));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  router.put("/:date", (req, res, next) => {
    try {
      const wakeDate = dateSchema.parse(req.params.date);
      const input = sleepRecordInputSchema.parse(req.body);
      res.json(updateSleepRecord(db, wakeDate, input));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  router.delete("/:date", (req, res, next) => {
    try {
      const wakeDate = dateSchema.parse(req.params.date);
      deleteSleepRecord(db, wakeDate);
      res.status(204).send();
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
