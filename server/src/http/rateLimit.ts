import { rateLimit, type Options as RateLimitOptions } from "express-rate-limit";

export type ApiRateLimitOptions = Partial<RateLimitOptions>;

export function createApiRateLimiter(options: ApiRateLimitOptions = {}) {
  return rateLimit({
    windowMs: 60_000,
    max: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        message: "Too many requests"
      }
    },
    validate: false,
    ...options
  });
}
