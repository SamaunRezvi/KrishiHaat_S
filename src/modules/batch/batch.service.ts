import { Batch } from "./batch.model.js";
import { Order } from "../order/order.model.js";
import { Crop } from "../crop/crop.model.js";
import { AppError } from "../../utils/AppError.js";
import { validateBatchInput } from "./batch.validation.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const SORTS = {
  "price-asc": { pricePerKg: 1, _id: -1 },
  "price-desc": { pricePerKg: -1, _id: -1 },
  "harvest-soonest": { harvestDate: 1, _id: -1 },
  latest: { createdAt: -1, _id: -1 },
};

// Average star rating of each farm, worked out in MongoDB from reviewed orders.
async function withFarmRatings(batches) {
  const emails = [...new Set(batches.map((b) => b.operatorEmail))];
  if (!emails.length) return batches;
  const rows = await Order.aggregate([
    { $match: { operatorEmail: { $in: emails }, rating: { $exists: true } } },
    { $group: { _id: "$operatorEmail", average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const byEmail = Object.fromEntries(rows.map((r) => [r._id, { average: Math.round(r.average * 10) / 10, count: r.count }]));
  return batches.map((b) => ({ ...b, farmRating: byEmail[b.operatorEmail] || { average: 0, count: 0 } }));
}

// Public list: search, filters, sort and pagination all run in MongoDB.
export async function listBatches(q) {
  const query = { status: "open" };
  if (q.search?.trim()) {
    const rx = new RegExp(escapeRegex(q.search.trim()), "i");
    query.$or = [{ title: rx }, { cropName: rx }];
  }
  if (q.category) query.category = q.category;
  if (q.district) query.district = q.district;
  if (q.available === "true") query.availableKg = { $gt: 0 };

  const page = Math.max(1, Number(q.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(q.limit) || 9));
  const sortBy = SORTS[q.sort] || SORTS.latest;

  const [batches, total] = await Promise.all([
    Batch.find(query).sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
    Batch.countDocuments(query),
  ]);
  return { batches: await withFarmRatings(batches), total, page, totalPages: Math.ceil(total / limit) };
}

export async function getBatch(id) {
  const batch = await Batch.findById(id).lean();
  if (!batch) throw new AppError(404, "Batch not found");
  return (await withFarmRatings([batch]))[0];
}

const EDITABLE = ["title", "description", "image", "district", "harvestDate", "totalKg", "pricePerKg", "minOrderKg", "deliveryCharge"];

export async function createBatch(operator, body) {
  validateBatchInput(body);
  if (Number(body.minOrderKg) > Number(body.totalKg)) {
    throw new AppError(400, "Minimum order cannot be more than the total kg");
  }
  const crop = await Crop.findById(body.cropId);
  if (!crop) throw new AppError(400, "Choose a crop");
  if (!crop.isActive) throw new AppError(400, "This crop is inactive and cannot be used for new batches");

  return Batch.create({
    ...Object.fromEntries(EDITABLE.map((k) => [k, body[k]])),
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    availableKg: Number(body.totalKg),
    status: "open",
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  });
}

async function ownedBatch(id, email) {
  const batch = await Batch.findById(id);
  if (!batch) throw new AppError(404, "Batch not found");
  if (batch.operatorEmail !== email) throw new AppError(403, "Forbidden: this is not your batch");
  return batch;
}

export async function updateBatch(id, email, body) {
  const batch = await ownedBatch(id, email);
  if (batch.status !== "open") throw new AppError(400, "Only an open batch can be edited");
  validateBatchInput(body, { partial: true });

  const sold = batch.totalKg - batch.availableKg;
  const totalKg = body.totalKg !== undefined ? Number(body.totalKg) : batch.totalKg;
  if (totalKg < sold) throw new AppError(400, `Total kg cannot be lower than the ${sold} kg already sold`);
  const minOrderKg = body.minOrderKg !== undefined ? Number(body.minOrderKg) : batch.minOrderKg;
  if (minOrderKg > totalKg) throw new AppError(400, "Minimum order cannot be more than the total kg");

  for (const key of EDITABLE) if (body[key] !== undefined) batch[key] = body[key];
  if (body.cropId && String(body.cropId) !== String(batch.cropId)) {
    const crop = await Crop.findById(body.cropId);
    if (!crop || !crop.isActive) throw new AppError(400, "Choose an active crop");
    batch.cropId = crop._id;
    batch.cropName = crop.name;
    batch.category = crop.category;
  }
  batch.availableKg = totalKg - sold;
  await batch.save();
  return batch;
}

export async function deleteBatch(id, email) {
  const batch = await ownedBatch(id, email);
  const paid = await Order.exists({ batchId: batch._id, paymentStatus: { $in: ["paid", "refund_pending"] } });
  if (paid) throw new AppError(409, "This batch has paid orders and cannot be deleted");
  await batch.deleteOne();
  await Order.deleteMany({ batchId: batch._id, status: { $in: ["pending", "failed"] } });
}

// open -> dispatched | cancelled, dispatched -> delivered. Everything else is refused.
const TRANSITIONS = { open: ["dispatched", "cancelled"], dispatched: ["delivered"] };

export async function changeStatus(id, email, next) {
  const batch = await ownedBatch(id, email);
  if (!TRANSITIONS[batch.status]?.includes(next)) {
    throw new AppError(400, `A ${batch.status} batch cannot be changed to ${next}`);
  }

  if (next === "dispatched") {
    await Order.updateMany({ batchId: batch._id, status: "confirmed" }, { status: "dispatched" });
  } else if (next === "delivered") {
    await Order.updateMany({ batchId: batch._id, status: "dispatched" }, { status: "delivered" });
  } else if (next === "cancelled") {
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { status: "cancelled", paymentStatus: "refund_pending" },
    );
  }
  batch.status = next;
  await batch.save();
  return batch;
}

export async function batchOrders(id, email) {
  const batch = await ownedBatch(id, email);
  const orders = await Order.find({ batchId: batch._id, paymentStatus: { $in: ["paid", "refund_pending"] } })
    .sort({ createdAt: -1 })
    .lean();
  const counted = orders.filter((o) => o.status !== "cancelled");
  const summary = {
    totalOrders: orders.length,
    kgSold: batch.totalKg - batch.availableKg,
    kgLeft: batch.availableKg,
    revenue: counted.reduce((sum, o) => sum + o.totalAmount, 0),
  };
  return { batch, orders, summary };
}
