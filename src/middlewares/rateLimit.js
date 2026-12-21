import rateLimit from "express-rate-limit";

// Gemini calls cost quota, so each buyer or operator gets a small allowance per minute.
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many AI requests. Please wait a minute and try again." },
});
