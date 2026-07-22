import type Database from "better-sqlite3";
import { Router } from "express";
import { toValidationHttpError } from "../../http/zodError.js";
import { idParamSchema, periodQuerySchema } from "../../http/validation.js";
import { activityInputSchema } from "./activitySchemas.js";
import { createActivity, deleteActivity, listActivities, updateActivity } from "./activityRepository.js";

export function createActivityRouter(db: Database.Database): Router {
  const router = Router();

  router.get("/", (req, res, next) => {
    try {
      const query = periodQuerySchema.parse(req.query);
      res.json(listActivities(db, query));
    } catch (error) {
      next(toValidationHttpError(error));
    }
  });

  router.post("/", (req, res, next) => {
    try {
      const input = activityInputSchema.parse(req.body);
      res.status(201).json(createActivity(db, input));
    } catch (error) {
      next(toValidationHttpError(error));
    }
  });

  router.put("/:id", (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      const input = activityInputSchema.parse(req.body);
      res.json(updateActivity(db, id, input));
    } catch (error) {
      next(toValidationHttpError(error));
    }
  });

  router.delete("/:id", (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      deleteActivity(db, id);
      res.status(204).send();
    } catch (error) {
      next(toValidationHttpError(error));
    }
  });

  return router;
}
