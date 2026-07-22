import { ZodError } from "zod";
import { HttpError } from "./errors.js";

export function toValidationHttpError(error: unknown): unknown {
  if (error instanceof ZodError) {
    return new HttpError(400, "Validation error", error.flatten());
  }

  return error;
}
