import mongoose from "mongoose";
import { env } from "./env.js";

let connecting: Promise<typeof mongoose> | undefined;

// Cached so a serverless host reuses the connection between calls.
export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose);
  if (!connecting) {
    connecting = mongoose.connect(env.mongoUri as string, { serverSelectionTimeoutMS: 8000, dbName: process.env.MONGODB_DB || "krishihaat" }).catch((err) => {
      connecting = undefined;
      throw err;
    });
  }
  return connecting;
}
