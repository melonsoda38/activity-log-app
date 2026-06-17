import { Router } from "express";
import { ACTIVITY_CATEGORIES } from "../../constants/categories.js";

export function createCategoryRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json(ACTIVITY_CATEGORIES);
  });

  return router;
}
