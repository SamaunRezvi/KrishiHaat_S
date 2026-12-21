import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../modules/user/user.model.js";
import { AppError } from "../utils/AppError.js";

// 401 when the token is missing or invalid. Puts the email from the token on req.user.
export function verifyToken(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return next(new AppError(401, "Unauthorized: token missing"));
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (!payload.email) throw new Error("no email");
    req.user = { email: payload.email };
    next();
  } catch {
    next(new AppError(401, "Unauthorized: invalid or expired token"));
  }
}

// Role is always read from the database, never trusted from the token.
function requireRole(role, { verified = false } = {}) {
  return async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.user.email }).lean();
      if (!user) return next(new AppError(401, "Unauthorized: account not found"));
      if ((user.role || "user") !== role) return next(new AppError(403, `Forbidden: ${role} access only`));
      if (verified && !user.isVerified) {
        return next(new AppError(403, "Forbidden: your operator account is not verified yet"));
      }
      req.dbUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const verifyUser = requireRole("user");
export const verifyOperator = requireRole("operator");
export const verifyVerifiedOperator = requireRole("operator", { verified: true });
export const verifyAdmin = requireRole("admin");

// Any logged-in role (profile, session checks).
export async function verifyAnyUser(req, res, next) {
  try {
    const user = await User.findOne({ email: req.user.email }).lean();
    if (!user) return next(new AppError(401, "Unauthorized: account not found"));
    req.dbUser = user;
    next();
  } catch (err) {
    next(err);
  }
}
