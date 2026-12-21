import jwt from "jsonwebtoken";
import mongoose from "mongoose";

export const testUri = () =>
  (process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/krishihaat").replace(/\/[^/]*$/, "/krishihaat_test");

export const tokenFor = (email) => jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: "5m" });

export async function startApp() {
  await mongoose.connect(testUri());
  const { default: app } = await import("../src/app.js");
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;

  const call = async (path, { method = "GET", token, body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const stop = async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  };
  return { call, stop };
}
