import type { NextFunction, Request, Response } from "express";

const defaultAllowedOrigins = [
  "http://localhost:498582",
  "http://127.0.0.1:49582",
  "http://localhost:58234",
  "http://127.0.0.1:58234"
];

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader(
    "Content-Security-Policy",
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
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  next();
}

export function corsGuard(req: Request, res: Response, next: NextFunction) {
  const origin = req.header("origin");

  if (!origin) {
    next();
    return;
  }

  res.setHeader("Vary", "Origin");

  if (!getAllowedOrigins().has(origin)) {
    res.status(403).json({
      error: {
        message: "Origin is not allowed"
      }
    });
    return;
  }

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.status(204).send();
    return;
  }

  next();
}

function getAllowedOrigins() {
  const configuredOrigins = process.env.ALLOWED_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return new Set(configuredOrigins && configuredOrigins.length > 0 ? configuredOrigins : defaultAllowedOrigins);
}
