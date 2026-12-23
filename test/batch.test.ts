import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp, tokenFor } from "./helpers.js";

process.env.JWT_SECRET ||= "test-secret";
let app: any, Crop: any, Order: any;
let cropId: any;
const op = () => tokenFor("op@test.dev");
const future = () => new Date(Date.now() + 5 * 86400000).toISOString();
const good = () => ({ cropId, title: "Test mango batch", description: "A test description for the mango batch", image: "https://example.test/m.jpg", district: "Rajshahi", harvestDate: future(), totalKg: 100, pricePerKg: 120, minOrderKg: 5, deliveryCharge: 150 });

before(async () => {
  app = await startApp();
  const { User } = await import("../src/modules/user/user.model.js");
  ({ Crop } = await import("../src/modules/crop/crop.model.js"));
  ({ Order } = await import("../src/modules/order/order.model.js"));
  await User.create([
    { name: "Op", email: "op@test.dev", role: "operator", isVerified: true, farmName: "Farm" },
    { name: "Other", email: "other@test.dev", role: "operator", isVerified: true, farmName: "Other Farm" },
  ]);
  const crop = await Crop.create({ name: "Mango", category: "Fruit", image: "https://example.test/c.jpg", season: "May to July" });
  cropId = String(crop._id);
});
after(() => app.stop());

test("creating a batch checks every number", async () => {
  const past = await app.call("/batches", { method: "POST", token: op(), body: { ...good(), harvestDate: new Date(Date.now() - 86400000).toISOString() } });
  assert.equal(past.status, 400);
  const frac = await app.call("/batches", { method: "POST", token: op(), body: { ...good(), totalKg: 10.5 } });
  assert.equal(frac.status, 400);
  const minTooBig = await app.call("/batches", { method: "POST", token: op(), body: { ...good(), minOrderKg: 500 } });
  assert.equal(minTooBig.status, 400);
});

test("a batch starts open with availableKg equal to totalKg and copies operator details", async () => {
  const res = await app.call("/batches", { method: "POST", token: op(), body: good() });
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "open");
  assert.equal(res.body.availableKg, 100);
  assert.equal(res.body.farmName, "Farm");
  assert.equal(res.body.cropName, "Mango");
});

test("an inactive crop cannot be used for a new batch", async () => {
  const dead = await Crop.create({ name: "Old crop", category: "Fruit", image: "https://example.test/o.jpg", season: "May", isActive: false });
  const res = await app.call("/batches", { method: "POST", token: op(), body: { ...good(), cropId: String(dead._id) } });
  assert.equal(res.status, 400);
});

test("status follows open to dispatched to delivered and nothing else", async () => {
  const { body: batch } = await app.call("/batches", { method: "POST", token: op(), body: good() });
  const skip = await app.call(`/batches/${batch._id}/status`, { method: "PATCH", token: op(), body: { status: "delivered" } });
  assert.equal(skip.status, 400);
  assert.equal((await app.call(`/batches/${batch._id}/status`, { method: "PATCH", token: op(), body: { status: "dispatched" } })).status, 200);
  assert.equal((await app.call(`/batches/${batch._id}/status`, { method: "PATCH", token: op(), body: { status: "delivered" } })).status, 200);
  const back = await app.call(`/batches/${batch._id}/status`, { method: "PATCH", token: op(), body: { status: "cancelled" } });
  assert.equal(back.status, 400);
});

test("cancelling a batch makes paid orders refund pending", async () => {
  const { body: batch } = await app.call("/batches", { method: "POST", token: op(), body: good() });
  await Order.create({ batchId: batch._id, buyerEmail: "b@test.dev", operatorEmail: "op@test.dev", quantityKg: 5, pricePerKg: 120, deliveryCharge: 150, totalAmount: 750, status: "confirmed", paymentStatus: "paid", tranId: "CANCEL-1" });
  const res = await app.call(`/batches/${batch._id}/status`, { method: "PATCH", token: op(), body: { status: "cancelled" } });
  assert.equal(res.status, 200);
  const order = await Order.findOne({ tranId: "CANCEL-1" });
  assert.equal(order.status, "cancelled");
  assert.equal(order.paymentStatus, "refund_pending");
});

test("a batch with paid orders cannot be deleted, and only the owner can touch it", async () => {
  const { body: batch } = await app.call("/batches", { method: "POST", token: op(), body: good() });
  await Order.create({ batchId: batch._id, buyerEmail: "b@test.dev", operatorEmail: "op@test.dev", quantityKg: 5, pricePerKg: 120, deliveryCharge: 150, totalAmount: 750, status: "confirmed", paymentStatus: "paid", tranId: "KEEP-1" });
  assert.equal((await app.call(`/batches/${batch._id}`, { method: "DELETE", token: op() })).status, 409);
  assert.equal((await app.call(`/batches/${batch._id}`, { method: "DELETE", token: tokenFor("other@test.dev") })).status, 403);
});

test("editing cannot lower totalKg below the kg already sold", async () => {
  const { body: batch } = await app.call("/batches", { method: "POST", token: op(), body: { ...good(), totalKg: 50 } });
  const { Batch } = await import("../src/modules/batch/batch.model.js");
  await Batch.updateOne({ _id: batch._id }, { availableKg: 30 });
  const res = await app.call(`/batches/${batch._id}`, { method: "PATCH", token: op(), body: { totalKg: 10 } });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /20 kg already sold/);
});

test("search, filter, sort and pagination run on the server", async () => {
  for (let i = 0; i < 12; i++) {
    await app.call("/batches", { method: "POST", token: op(), body: { ...good(), title: `Pagination batch ${i}`, pricePerKg: 50 + i } });
  }
  const page1 = await app.call("/batches?search=pagination&sort=price-asc&limit=9&page=1");
  assert.equal(page1.body.batches.length, 9);
  assert.equal(page1.body.total, 12);
  assert.equal(page1.body.totalPages, 2);
  assert.equal(page1.body.batches[0].pricePerKg, 50);
  const page2 = await app.call("/batches?search=pagination&sort=price-asc&limit=9&page=2");
  assert.equal(page2.body.batches.length, 3);
  for (const sort of ["harvest-soonest", "harvest-asc"]) {
    const dates = (await app.call(`/batches?sort=${sort}&limit=50`)).body.batches.map((b: any) => +new Date(b.harvestDate));
    assert.ok(dates.every((d: number, i: number) => i === 0 || d >= dates[i - 1]), `${sort} is not soonest first`);
  }
  const none = await app.call("/batches?category=Fish");
  assert.equal(none.body.total, 0);
});

test("a crop used by a batch cannot be deleted", async () => {
  const { User } = await import("../src/modules/user/user.model.js");
  await User.create({ name: "Admin", email: "admin@test.dev", role: "admin" });
  const res = await app.call(`/crops/${cropId}`, { method: "DELETE", token: tokenFor("admin@test.dev") });
  assert.equal(res.status, 409);
});
