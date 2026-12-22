import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

// Listen first so the host sees the port open. Requests reconnect to the database on demand
// (see the /api middleware in app.ts), and /api/health reports the database state.
const server = app.listen(env.port, () => console.log(`KrishiHaat API on port ${env.port}`));

connectDB().catch((err: Error) => console.error("Database connection failed:", err.message));

// Let in-flight requests finish before the process exits.
const stop = () => server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
