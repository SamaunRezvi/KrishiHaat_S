import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp, tokenFor } from "./helpers.js";

process.env.JWT_SECRET ||= "test-secret";
let app: any, User: any, Batch: any, Order: any, notify: any;
let batchId: any;
const buyer = () => tokenFor("buyer@test.dev");
const buyer2 = () => tokenFor("buyer2@test.dev");
const op = () => tokenFor("op@test.dev");
const admin = () => tokenFor("admin@test.dev");

before(async () => {
  app = await startApp();
  ({ User } = await import("../src/modules/user/user.model.js"));
  ({ Batch } = await import("../src/modules/batch/batch.model.js"));
  ({ Order } = await import("../src/modules/order/order.model.js"));
  notify = await import("../src/modules/notification/notification.service.js");
  await User.create([
    { name: "Buyer", email: "buyer@test.dev", role: "user" },
    { name: "Buyer Two", email: "buyer2@test.dev", role: "user" },
    { name: "Op", email: "op@test.dev", role: "operator", isVerified: true, farmName: "Farm" },
    { name: "New Op", email: "newop@test.dev", role: "operator", isVerified: false, farmName: "New Farm" },
    { name: "Admin", email: "admin@test.dev", role: "admin" },
  ]);
  const batch = await Batch.create({
    cropId: new (await import("mongoose")).default.Types.ObjectId(), cropName: "Mango", category: "Fruit", title: "Notice test batch", description: "Notice test batch description",
    image: "https://example.test/n.jpg", district: "Rajshahi", harvestDate: new Date(Date.now() + 5 * 86400000), totalKg: 50, availableKg: 40,
    pricePerKg: 100, minOrderKg: 5, deliveryCharge: 80, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm",
  });
  batchId = batch._id;
  await Order.create({
    batchId, batchTitle: "Notice test batch", cropName: "Mango", quantityKg: 10, pricePerKg: 100, deliveryCharge: 80, totalAmount: 1080,
    buyerName: "Buyer", buyerEmail: "buyer@test.dev", buyerPhone: "01712345678", deliveryDistrict: "Dhaka", deliveryAddress: "House 1",
    operatorEmail: "op@test.dev", farmName: "Farm", tranId: "KHNOTICE1", status: "confirmed", paymentStatus: "paid",
  });
});
after(() => app.stop());

test("notifications need a login", async () => {
  assert.equal((await app.call("/notifications")).status, 401);
});

test("a notice only reaches the matching email and role", async () => {
  // Same email but the wrong role: nothing is delivered.
  await notify.notifyEmail("op@test.dev", "user", { type: "t", title: "Buyer only", message: "m" });
  assert.equal((await app.call("/notifications", { token: op() })).body.items.length, 0);

  await notify.notifyEmail("buyer@test.dev", "user", { type: "t", title: "For buyer one", message: "m" });
  const mine = await app.call("/notifications", { token: buyer() });
  assert.equal(mine.body.items.length, 1);
  assert.equal(mine.body.unread, 1);
  assert.equal((await app.call("/notifications", { token: buyer2() })).body.items.length, 0);
});

test("nobody can mark another account's notice as read", async () => {
  const id = (await app.call("/notifications", { token: buyer() })).body.items[0]._id;
  assert.equal((await app.call(`/notifications/${id}/read`, { method: "PATCH", token: buyer2() })).status, 404);
  assert.equal((await app.call("/notifications", { token: buyer() })).body.unread, 1);
  assert.equal((await app.call(`/notifications/${id}/read`, { method: "PATCH", token: buyer() })).status, 200);
  assert.equal((await app.call("/notifications", { token: buyer() })).body.unread, 0);
});

test("profile and admin user list never expose notifications", async () => {
  const me = await app.call("/users/me", { token: buyer() });
  assert.equal(me.status, 200);
  assert.equal(me.body.notifications, undefined);
  const users = await app.call("/admin/users", { token: admin() });
  assert.equal(users.status, 200);
  assert.ok(users.body.every((u: any) => u.notifications === undefined));
});

test("dispatching a batch tells its paid buyers, not the operator or other buyers", async () => {
  const res = await app.call(`/batches/${batchId}/status`, { method: "PATCH", token: op(), body: { status: "dispatched" } });
  assert.equal(res.status, 200);
  const items = (await app.call("/notifications", { token: buyer() })).body.items;
  assert.equal(items[0].type, "batch_dispatched");
  assert.equal((await app.call("/notifications", { token: buyer2() })).body.items.length, 0);
  assert.equal((await app.call("/notifications", { token: op() })).body.items.length, 0);
});

test("a request without a JSON body gets 400, not a server error", async () => {
  const newOp = await User.findOne({ email: "newop@test.dev" });
  assert.equal((await app.call(`/admin/users/${newOp._id}/verify`, { method: "PATCH", token: admin() })).status, 400);
  assert.equal((await app.call(`/batches/${batchId}/status`, { method: "PATCH", token: op() })).status, 400);
  const order = (await app.call("/orders", { method: "POST", token: buyer() })).status;
  assert.ok(order >= 400 && order < 500, `order without a body gave ${order}`);
});

test("verifying an operator tells that operator only", async () => {
  const newOp = await User.findOne({ email: "newop@test.dev" });
  assert.equal((await app.call(`/admin/users/${newOp._id}/verify`, { method: "PATCH", token: admin(), body: { isVerified: true } })).status, 200);
  const items = (await app.call("/notifications", { token: tokenFor("newop@test.dev") })).body.items;
  assert.equal(items[0].type, "operator_verified");
  assert.equal((await app.call("/notifications", { token: admin() })).body.items.length, 0);
});

test("only an admin can make an admin, and only from a buyer account", async () => {
  const b2 = await User.findOne({ email: "buyer2@test.dev" });
  const opUser = await User.findOne({ email: "op@test.dev" });
  assert.equal((await app.call(`/admin/users/${b2._id}/make-admin`, { method: "PATCH", token: buyer() })).status, 403);
  assert.equal((await app.call(`/admin/users/${b2._id}/make-admin`, { method: "PATCH", token: op() })).status, 403);
  assert.equal((await app.call(`/admin/users/${opUser._id}/make-admin`, { method: "PATCH", token: admin() })).status, 400);

  await notify.notifyEmail("buyer2@test.dev", "user", { type: "old", title: "Old buyer notice", message: "m" });
  const res = await app.call(`/admin/users/${b2._id}/make-admin`, { method: "PATCH", token: admin() });
  assert.equal(res.status, 200);
  assert.equal(res.body.role, "admin");
  assert.equal(res.body.notifications, undefined);
  // The buyer notice is gone; only the admin welcome remains.
  const items = (await app.call("/notifications", { token: buyer2() })).body.items;
  assert.deepEqual(items.map((n: any) => n.type), ["made_admin"]);
  assert.equal((await app.call("/admin/stats", { token: buyer2() })).status, 200);
  assert.equal((await app.call(`/admin/users/${b2._id}/make-admin`, { method: "PATCH", token: admin() })).status, 409);
});

test("admins can remove another admin but not themselves", async () => {
  const b2 = await User.findOne({ email: "buyer2@test.dev" });
  const adminUser = await User.findOne({ email: "admin@test.dev" });
  assert.equal(b2.role, "admin");
  assert.equal((await app.call(`/admin/users/${b2._id}/remove-admin`, { method: "PATCH", token: buyer() })).status, 403);
  assert.equal((await app.call(`/admin/users/${adminUser._id}/remove-admin`, { method: "PATCH", token: admin() })).status, 400);
  const res = await app.call(`/admin/users/${b2._id}/remove-admin`, { method: "PATCH", token: admin() });
  assert.equal(res.status, 200);
  assert.equal(res.body.role, "user");
  assert.equal(res.body.notifications, undefined);
  // The admin notices are gone and the account is a buyer again.
  const items = (await app.call("/notifications", { token: buyer2() })).body.items;
  assert.deepEqual(items.map((n: any) => n.type), ["admin_removed"]);
  assert.equal((await app.call("/admin/stats", { token: buyer2() })).status, 403);
  assert.equal((await app.call(`/admin/users/${b2._id}/remove-admin`, { method: "PATCH", token: admin() })).status, 400);
});

test("only the latest 50 notices are kept", async () => {
  for (let i = 0; i < 55; i++) await notify.notifyEmail("buyer@test.dev", "user", { type: "bulk", title: `n${i}`, message: "m" });
  const items = (await app.call("/notifications", { token: buyer() })).body.items;
  assert.equal(items.length, 50);
  assert.equal(items[0].title, "n54");
});

test("admins delete only accounts that never traded", async () => {
  const mongoose = (await import("mongoose")).default;
  const spare = await User.create({ name: "Spare", email: "spare@test.dev", role: "user" });
  await mongoose.connection.collection("account").insertOne({ userId: spare._id, providerId: "credential" });
  const buyerUser = await User.findOne({ email: "buyer@test.dev" });
  const opUser = await User.findOne({ email: "op@test.dev" });
  const adminUser = await User.findOne({ email: "admin@test.dev" });
  assert.equal((await app.call(`/admin/users/${spare._id}`, { method: "DELETE", token: buyer() })).status, 403);
  // Accounts with orders or batches are kept.
  assert.equal((await app.call(`/admin/users/${buyerUser._id}`, { method: "DELETE", token: admin() })).status, 409);
  assert.equal((await app.call(`/admin/users/${opUser._id}`, { method: "DELETE", token: admin() })).status, 409);
  assert.equal((await app.call(`/admin/users/${adminUser._id}`, { method: "DELETE", token: admin() })).status, 400);
  const res = await app.call(`/admin/users/${spare._id}`, { method: "DELETE", token: admin() });
  assert.equal(res.status, 200);
  assert.equal(await User.countDocuments({ email: "spare@test.dev" }), 0);
  assert.equal(await mongoose.connection.collection("account").countDocuments({ userId: spare._id }), 0);
  assert.equal((await app.call(`/admin/users/${spare._id}`, { method: "DELETE", token: admin() })).status, 404);
});

test("admins delete only finished batches, with their orders and payments", async () => {
  const { Payment } = await import("../src/modules/payment/payment.model.js");
  const done = await Batch.create({
    cropId: new (await import("mongoose")).default.Types.ObjectId(), cropName: "Rice", category: "Grain", title: "Finished batch", description: "Finished batch description",
    image: "https://example.test/r.jpg", district: "Naogaon", harvestDate: new Date(Date.now() + 5 * 86400000), totalKg: 50, availableKg: 40,
    pricePerKg: 90, minOrderKg: 5, deliveryCharge: 80, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm", status: "delivered",
  });
  const order = await Order.create({
    batchId: done._id, batchTitle: "Finished batch", cropName: "Rice", quantityKg: 10, pricePerKg: 90, deliveryCharge: 80, totalAmount: 980,
    buyerName: "Buyer", buyerEmail: "buyer@test.dev", buyerPhone: "01712345678", deliveryDistrict: "Dhaka", deliveryAddress: "House 1",
    operatorEmail: "op@test.dev", farmName: "Farm", tranId: "KHDELETE1", status: "delivered", paymentStatus: "paid",
  });
  await Payment.create({ orderId: order._id, batchId: done._id, tranId: "KHDELETE1", amount: 980, status: "VALID", buyerEmail: "buyer@test.dev", operatorEmail: "op@test.dev" });

  assert.equal((await app.call(`/admin/batches/${done._id}`, { method: "DELETE", token: op() })).status, 403);
  // The open notice batch still has buyers waiting.
  assert.equal((await app.call(`/admin/batches/${batchId}`, { method: "DELETE", token: admin() })).status, 400);
  const res = await app.call(`/admin/batches/${done._id}`, { method: "DELETE", token: admin() });
  assert.equal(res.status, 200);
  assert.deepEqual([res.body.orders, res.body.payments], [1, 1]);
  assert.equal(await Batch.countDocuments({ _id: done._id }), 0);
  assert.equal(await Order.countDocuments({ batchId: done._id }), 0);
  assert.equal(await Payment.countDocuments({ batchId: done._id }), 0);
  assert.equal((await app.call(`/admin/batches/${done._id}`, { method: "DELETE", token: admin() })).status, 404);
});
