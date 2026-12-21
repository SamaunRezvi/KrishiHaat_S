// Run with: npm test   (needs a MongoDB at MONGODB_URI; it uses its own throwaway database)
import { test, mock, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const uri = (process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/krishihaat").replace(/\/[^/]*$/, "/krishihaat_test");

// The gateway is faked: every payment validates and echoes the order back.
mock.module("../src/modules/payment/sslcommerz.ts", {
  namedExports: {
    validatePayment: async (valId: string) => (globalThis as any).__validations[valId],
    initPayment: async () => "https://gateway.test",
  },
});

let Batch: any, Order: any, Payment: any, handleSuccess: any;

before(async () => {
  await mongoose.connect(uri);
  ({ Batch } = await import("../src/modules/batch/batch.model.js"));
  ({ Order } = await import("../src/modules/order/order.model.js"));
  ({ Payment } = await import("../src/modules/payment/payment.model.js"));
  ({ handleSuccess } = await import("../src/modules/payment/payment.service.js"));
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function makeOrder(batch: any, tranId: string, kg: number) {
  const order = await Order.create({
    batchId: batch._id, buyerEmail: `${tranId}@test.dev`, operatorEmail: batch.operatorEmail, cropName: batch.cropName,
    quantityKg: kg, pricePerKg: 100, deliveryCharge: 50, totalAmount: kg * 100 + 50, tranId,
  });
  (globalThis as any).__validations[`val-${tranId}`] = { status: "VALID", tran_id: tranId, amount: String(order.totalAmount), currency_type: "BDT", card_type: "bKash" };
  return order;
}

test("two buyers paying for the last 8 kg never push availableKg below zero", async () => {
  (globalThis as any).__validations = {};
  const batch = await Batch.create({
    cropId: new mongoose.Types.ObjectId(), cropName: "Test Mango", category: "Fruit", title: "Test batch", description: "Test batch description",
    image: "https://example.test/x.jpg", district: "Rajshahi", harvestDate: new Date(Date.now() + 86400000), totalKg: 10, availableKg: 8,
    pricePerKg: 100, minOrderKg: 1, deliveryCharge: 50, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm",
  });
  await makeOrder(batch, "TRAN-A", 5);
  await makeOrder(batch, "TRAN-B", 5);

  const results = await Promise.all([
    handleSuccess({ tran_id: "TRAN-A", val_id: "val-TRAN-A" }),
    handleSuccess({ tran_id: "TRAN-B", val_id: "val-TRAN-B" }),
  ]);

  const outcomes = results.map((r) => r.outcome).sort();
  assert.deepEqual(outcomes, ["sold_out", "success"]);
  const after = await Batch.findById(batch._id);
  assert.equal(after.availableKg, 3);

  const loser = await Order.findOne({ status: "cancelled" });
  assert.equal(loser.paymentStatus, "refund_pending");
  assert.equal(await Payment.countDocuments({ status: "VALID" }), 2);
});

test("a repeated success callback does not take the kg twice", async () => {
  (globalThis as any).__validations = {};
  const batch = await Batch.create({
    cropId: new mongoose.Types.ObjectId(), cropName: "Test Rice", category: "Rice & Grain", title: "Rice batch", description: "Rice batch description",
    image: "https://example.test/y.jpg", district: "Kurigram", harvestDate: new Date(Date.now() + 86400000), totalKg: 20, availableKg: 20,
    pricePerKg: 100, minOrderKg: 1, deliveryCharge: 50, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm",
  });
  await makeOrder(batch, "TRAN-C", 4);
  await handleSuccess({ tran_id: "TRAN-C", val_id: "val-TRAN-C" });
  const again = await handleSuccess({ tran_id: "TRAN-C", val_id: "val-TRAN-C" });
  assert.equal(again.outcome, "success");
  assert.equal((await Batch.findById(batch._id)).availableKg, 16);
});

test("a payment with the wrong amount is rejected and stock is untouched", async () => {
  (globalThis as any).__validations = {};
  const batch = await Batch.create({
    cropId: new mongoose.Types.ObjectId(), cropName: "Test Honey", category: "Honey & Dairy", title: "Honey batch", description: "Honey batch description",
    image: "https://example.test/z.jpg", district: "Khulna", harvestDate: new Date(Date.now() + 86400000), totalKg: 10, availableKg: 10,
    pricePerKg: 100, minOrderKg: 1, deliveryCharge: 50, operatorName: "Op", operatorEmail: "op@test.dev", farmName: "Farm",
  });
  await makeOrder(batch, "TRAN-D", 2);
  (globalThis as any).__validations["val-TRAN-D"].amount = "1";
  const res = await handleSuccess({ tran_id: "TRAN-D", val_id: "val-TRAN-D" });
  assert.equal(res.outcome, "fail");
  assert.equal((await Batch.findById(batch._id)).availableKg, 10);
  assert.equal((await Order.findOne({ tranId: "TRAN-D" })).status, "failed");
});
