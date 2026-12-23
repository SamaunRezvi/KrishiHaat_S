import crypto from "node:crypto";
import { Order } from "./order.model.js";
import { Batch } from "../batch/batch.model.js";
import { AppError } from "../../utils/AppError.js";
import { initPayment } from "../payment/sslcommerz.js";
import type { Json } from "../../utils/types.js";
import { notifyEmail } from "../notification/notification.service.js";

export async function createOrder(buyer: Json, body: Json) {
  const batch = await Batch.findById(body.batchId);
  if (!batch) throw new AppError(404, "Batch not found");
  if (batch.status !== "open") throw new AppError(400, "This batch is not open for orders");
  if (new Date(batch.harvestDate).getTime() <= Date.now()) {
    throw new AppError(400, "Orders for this batch closed on the harvest date");
  }
  if (batch.availableKg <= 0) throw new AppError(400, "This batch is sold out");

  const quantityKg = Number(body.quantityKg);
  if (!Number.isInteger(quantityKg)) throw new AppError(400, "Quantity must be a whole number of kg");
  if (quantityKg < batch.minOrderKg) throw new AppError(400, `Minimum order is ${batch.minOrderKg} kg`);
  if (quantityKg > batch.availableKg) throw new AppError(400, `Only ${batch.availableKg} kg is left`);

  for (const key of ["buyerPhone", "deliveryDistrict", "deliveryAddress"]) {
    if (!String(body[key] || "").trim()) throw new AppError(400, `${key} is required`);
  }

  // The total is always worked out here, never taken from the client.
  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;
  const tranId = `KH${Date.now()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: body.buyerPhone.trim(),
    deliveryAddress: body.deliveryAddress.trim(),
    deliveryDistrict: body.deliveryDistrict,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    tranId,
  });

  let gatewayUrl: string;
  try {
    gatewayUrl = await initPayment(order, buyer);
  } catch (err) {
    // Do not leave a pending order behind when the gateway could not start.
    await Order.updateOne({ _id: order._id }, { status: "failed" });
    throw err;
  }
  return { orderId: order._id, tranId, gatewayUrl };
}

export function myOrders(email: string) {
  return Order.find({ buyerEmail: email, status: { $ne: "pending" } }).sort({ createdAt: -1 }).lean();
}

export async function orderByTranId(tranId: string, email: string) {
  const order = await Order.findOne({ tranId }).lean();
  if (!order) throw new AppError(404, "Order not found");
  if (order.buyerEmail !== email) throw new AppError(403, "Forbidden: this is not your order");
  return order;
}

export async function reviewOrder(id: string, email: string, { rating, review }: Json) {
  const order = await Order.findById(id);
  if (!order) throw new AppError(404, "Order not found");
  if (order.buyerEmail !== email) throw new AppError(403, "Forbidden: this is not your order");
  if (order.status !== "delivered") throw new AppError(400, "You can review an order after it is delivered");
  if (order.rating) throw new AppError(409, "You already reviewed this order");

  const stars = Number(rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new AppError(400, "Rating must be 1 to 5 stars");

  order.rating = stars;
  order.review = String(review || "").trim().slice(0, 400);
  order.reviewedAt = new Date();
  await order.save();
  await notifyEmail(order.operatorEmail, "operator", {
    type: "new_review",
    title: `New ${stars} star review`,
    message: `A buyer reviewed ${order.batchTitle}${order.review ? `: "${order.review.slice(0, 80)}"` : "."}`,
    link: `/dashboard/operator/my-batches/${order.batchId}`,
  });
  return order;
}
