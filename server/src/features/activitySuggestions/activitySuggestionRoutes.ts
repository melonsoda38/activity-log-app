import type Database from "better-sqlite3";
import { Router } from "express";
import { ZodError } from "zod";
import { HttpError } from "../../http/errors.js";
import { idParamSchema } from "../../http/validation.js";
import { activitySuggestionInputSchema } from "./activitySuggestionSchemas.js";
import { deleteActivitySuggestion, listActivitySuggestions, upsertActivitySuggestion } from "./activitySuggestionRepository.js";

export function createActivitySuggestionRouter(db: Database.Database): Router {
  const router = Router();

  router.get("/", (_req, res, next) => {
    try {
      res.json(listActivitySuggestions(db));
    } catch (error) {
      next(error);
    }
  });

  router.post("/", (req, res, next) => {
    try {
      const input = activitySuggestionInputSchema.parse(req.body);
      res.status(201).json(upsertActivitySuggestion(db, input));
    } catch (error) {
      next(toHttpError(error));
    }
  });

  router.delete("/:id", (req, res, next) => {
    try {
      const { id } = idParamSchema.parse(req.params);
      deleteActivitySuggestion(db, id);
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
