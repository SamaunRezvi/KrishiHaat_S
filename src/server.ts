import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

connectDB()
  .then(() => {
    const server = app.listen(env.port, () => console.log(`KrishiHaat API on port ${env.port}`));
    // Let in-flight requests finish before the process exits.
    const stop = () => server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
    process.on("SIGTERM", stop);
    process.on("SIGINT", stop);
  })
  .catch((err: Error) => {
    console.error("Database connection failed:", err.message);
    process.exit(1);
  });
