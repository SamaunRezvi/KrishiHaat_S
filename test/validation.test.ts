import { test } from "node:test";
import assert from "node:assert/strict";
import { validateBatchInput } from "../src/modules/batch/batch.validation.js";

const base = () => ({ title: "Title here", description: "Long enough description", image: "https://example.test/x.jpg", district: "Dhaka", harvestDate: new Date(Date.now() + 86400000).toISOString(), totalKg: 10, minOrderKg: 2, pricePerKg: 50, deliveryCharge: 0 });

test("a complete valid payload passes", () => {
  assert.doesNotThrow(() => validateBatchInput(base()));
});

test("each required field is reported when missing", () => {
  for (const key of ["title", "description", "image", "district", "harvestDate", "totalKg", "minOrderKg", "pricePerKg", "deliveryCharge"]) {
    const body = base();
    delete (body as Record<string, unknown>)[key];
    assert.throws(() => validateBatchInput(body), new RegExp(key), key);
  }
});

test("bad numbers are rejected", () => {
  assert.throws(() => validateBatchInput({ ...base(), pricePerKg: 0 }), /pricePerKg/);
  assert.throws(() => validateBatchInput({ ...base(), totalKg: -4 }), /totalKg/);
  assert.throws(() => validateBatchInput({ ...base(), minOrderKg: 1.5 }), /minOrderKg/);
  assert.throws(() => validateBatchInput({ ...base(), deliveryCharge: -1 }), /deliveryCharge/);
});

test("a delivery charge of zero is allowed", () => {
  assert.doesNotThrow(() => validateBatchInput({ ...base(), deliveryCharge: 0 }));
});

test("a partial update only checks the fields it sends", () => {
  assert.doesNotThrow(() => validateBatchInput({ pricePerKg: 80 }, { partial: true }));
  assert.throws(() => validateBatchInput({ pricePerKg: -1 }, { partial: true }), /pricePerKg/);
});

test("harvest date must be in the future", () => {
  assert.throws(() => validateBatchInput({ ...base(), harvestDate: "2020-01-01" }), /future/);
  assert.throws(() => validateBatchInput({ ...base(), harvestDate: "not a date" }), /valid date/);
});
