import type { NextFunction, Request, Response } from "express";

export function notFound(req: Request, res: Response) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

interface HttpError extends Error {
  status?: number;
  code?: number;
  detail?: string;
  errors?: Record<string, { message: string }>;
}

export function errorHandler(err: HttpError, req: Request, res: Response, next: NextFunction) {
  let status = err.status || 500;
  let message = err.message || "Something went wrong";

  if (err.name === "ValidationError" && err.errors) {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid id";
  } else if (err.code === 11000) {
    status = 409;
    message = "That value already exists";
  }

  if (status >= 500) console.error(err);
  res.status(status).json(err.detail ? { message, detail: err.detail } : { message });
}
