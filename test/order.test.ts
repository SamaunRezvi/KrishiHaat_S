import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp, tokenFor } from "./helpers.js";

process.env.JWT_SECRET ||= "test-secret";
let app: any, Batch: any, Order: any;
let batchId: any;
const buyer = () => tokenFor("buyer@test.dev");
const form = (extra = {}) => ({ batchId, quantityKg: 10, buyerPhone: "01712345678", deliveryDistrict: "Dhaka", deliveryAddress: "House 1, Road 2", ...extra });

before(async () => {
  app = await startApp();
  const { User } = await import("../src/modules/user/user.model.js");
  ({ Batch } = await import("../src/modules/batch/batch.model.js"));
  ({ Order } = await import("../src/modules/order/order.model.js"));
  await User.create([
    { name: "Buyer", email: "buyer@test.dev", role: "user" },
    { name: "Op", email: "op@test.dev", role: "operator", isVerified: true, farmName: "Farm" },
  ]);
  const batch = await Batch.create({
    cropId: new (await import("mongoose")).default.Types.ObjectId(), cropName: "Mango", category: "Fruit", title: "Order test batch", description: "Order test batch description",
    image: "https://example.test/o.jpg", district: "Rajshahi", harvestDate: new Date(Date.now() + 5 * 86400000), totalKg: 50, availableKg: 20,
    pricePerKg: 100, minOrderKg: 5, deliveryCharge: 80, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm",
  });
  batchId = String(batch._id);
});
after(() => app.stop());

test("quantity must be a whole number, above the minimum and within what is left", async () => {
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form({ quantityKg: 2.5 }) })).status, 400);
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form({ quantityKg: 3 }) })).status, 400);
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form({ quantityKg: 21 }) })).status, 400);
});

test("delivery details are required", async () => {
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form({ deliveryAddress: "" }) })).status, 400);
});

test("a closed or sold out batch refuses orders", async () => {
  await Batch.updateOne({ _id: batchId }, { status: "dispatched" });
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form() })).status, 400);
  await Batch.updateOne({ _id: batchId }, { status: "open", availableKg: 0 });
  assert.equal((await app.call("/orders", { method: "POST", token: buyer(), body: form() })).status, 400);
  await Batch.updateOne({ _id: batchId }, { availableKg: 20 });
});

test("an order for a batch whose harvest date passed is refused", async () => {
  await Batch.updateOne({ _id: batchId }, { harvestDate: new Date(Date.now() - 1000) });
  const res = await app.call("/orders", { method: "POST", token: buyer(), body: form() });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /harvest date/i);
  await Batch.updateOne({ _id: batchId }, { harvestDate: new Date(Date.now() + 5 * 86400000) });
});

test("a failed gateway start leaves the order marked failed and never uses a client total", async () => {
  const res = await app.call("/orders", { method: "POST", token: buyer(), body: form({ totalAmount: 1 }) });
  // No SSLCommerz keys in tests, so the gateway step fails after the order is saved.
  assert.equal(res.status, 500);
  const order = await Order.findOne({ buyerEmail: "buyer@test.dev" });
  assert.equal(order.totalAmount, 10 * 100 + 80);
  assert.equal(order.status, "failed");
  assert.equal((await Batch.findById(batchId)).availableKg, 20);
});

test("a buyer sees only their own orders and no pending ones", async () => {
  await Order.create({ batchId, buyerEmail: "other@test.dev", operatorEmail: "op@test.dev", quantityKg: 5, pricePerKg: 100, deliveryCharge: 80, totalAmount: 580, status: "confirmed", paymentStatus: "paid", tranId: "OTHER-1" });
  await Order.create({ batchId, buyerEmail: "buyer@test.dev", operatorEmail: "op@test.dev", quantityKg: 5, pricePerKg: 100, deliveryCharge: 80, totalAmount: 580, status: "confirmed", paymentStatus: "paid", tranId: "MINE-1" });
  const res = await app.call("/orders/my", { token: buyer() });
  assert.equal(res.status, 200);
  assert.ok(res.body.every((o: any) => o.buyerEmail === "buyer@test.dev"));
  assert.ok(res.body.some((o: any) => o.tranId === "MINE-1"));
  assert.equal((await app.call("/orders/tran/OTHER-1", { token: buyer() })).status, 403);
});

test("only a delivered order can be reviewed, once", async () => {
  const order = await Order.findOne({ tranId: "MINE-1" });
  assert.equal((await app.call(`/orders/${order._id}/review`, { method: "POST", token: buyer(), body: { rating: 5 } })).status, 400);
  await Order.updateOne({ _id: order._id }, { status: "delivered" });
  assert.equal((await app.call(`/orders/${order._id}/review`, { method: "POST", token: buyer(), body: { rating: 9 } })).status, 400);
  assert.equal((await app.call(`/orders/${order._id}/review`, { method: "POST", token: buyer(), body: { rating: 4, review: "Good" } })).status, 200);
  assert.equal((await app.call(`/orders/${order._id}/review`, { method: "POST", token: buyer(), body: { rating: 5 } })).status, 409);
});
