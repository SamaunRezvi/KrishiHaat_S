import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { notFound, errorHandler } from "./middlewares/error.js";
import routes from "./routes.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin(origin, cb) {
      // Server-to-server calls and the SSLCommerz callbacks have no Origin header.
      if (!origin || env.clientUrls.includes(origin.replace(/\/$/, ""))) return cb(null, true);
      cb(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
// Express 5 leaves req.body undefined when no JSON is sent; services then answer 400 instead of crashing with 500.
app.use((req, _res, next) => {
  req.body ??= {};
  next();
});
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => res.json({ name: "KrishiHaat API", status: "ok" }));

// Answers without touching the database, so a deploy check can tell a dead connection from a dead app.
app.get("/api/health", (req, res) =>
  res.json({ ok: true, database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" }),
);

// Make sure the database is connected before any /api route runs.
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});
app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

export default app;
