import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp, tokenFor } from "./helpers.js";

process.env.JWT_SECRET ||= "test-secret";
let app: any, User: any;

before(async () => {
  app = await startApp();
  ({ User } = await import("../src/modules/user/user.model.js"));
  await User.create([
    { name: "Buyer", email: "buyer@test.dev", role: "user" },
    { name: "Verified Op", email: "op@test.dev", role: "operator", isVerified: true, farmName: "Farm" },
    { name: "New Op", email: "newop@test.dev", role: "operator", isVerified: false, farmName: "New Farm" },
    { name: "Admin", email: "admin@test.dev", role: "admin" },
  ]);
});
after(() => app.stop());

test("a protected route without a token returns 401", async () => {
  assert.equal((await app.call("/admin/stats")).status, 401);
});

test("a protected route with a bad token returns 401", async () => {
  assert.equal((await app.call("/admin/stats", { token: "not-a-token" })).status, 401);
});

test("a buyer on an admin route returns 403", async () => {
  assert.equal((await app.call("/admin/stats", { token: tokenFor("buyer@test.dev") })).status, 403);
});

test("an operator cannot place orders (403)", async () => {
  assert.equal((await app.call("/orders/my", { token: tokenFor("op@test.dev") })).status, 403);
});

test("an admin reads the stats", async () => {
  const res = await app.call("/admin/stats", { token: tokenFor("admin@test.dev") });
  assert.equal(res.status, 200);
  assert.equal(res.body.totalUsers, 4);
  assert.equal(res.body.pendingOperators, 1);
});

test("an unverified operator cannot create a batch (403)", async () => {
  const res = await app.call("/batches", { method: "POST", token: tokenFor("newop@test.dev"), body: {} });
  assert.equal(res.status, 403);
  assert.match(res.body.message, /not verified/i);
});

test("a valid token for an unknown email returns 401", async () => {
  assert.equal((await app.call("/users/me", { token: tokenFor("ghost@test.dev") })).status, 401);
});

test("public routes need no token", async () => {
  assert.equal((await app.call("/batches")).status, 200);
  assert.equal((await app.call("/crops")).status, 200);
});
