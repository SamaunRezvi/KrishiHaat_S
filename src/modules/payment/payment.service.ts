import { Payment } from "./payment.model.js";
import { Order } from "../order/order.model.js";
import { Batch } from "../batch/batch.model.js";
import { validatePayment } from "./sslcommerz.js";
import { notifyEmail } from "../notification/notification.service.js";
import type { Json } from "../../utils/types.js";

const record = (order: Json, status: string, extra: Json = {}) =>
  Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    amount: order.totalAmount,
    currency: "BDT",
    status,
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
    ...extra,
  });

// Returns "success" | "sold_out" | "fail" so the controller can pick the redirect.
export async function handleSuccess({ tran_id: tranId, val_id: valId }: { tran_id?: string; val_id?: string }) {
  const order = await Order.findOne({ tranId });
  if (!order) return { outcome: "fail", tranId };
  if (order.paymentStatus !== "unpaid") {
    return { outcome: order.status === "cancelled" ? "sold_out" : "success", tranId };
  }

  let result: Record<string, string> | null;
  try {
    result = await validatePayment(String(valId));
  } catch {
    result = null;
  }
  const valid =
    result !== null &&
    ["VALID", "VALIDATED"].includes(result.status) &&
    result.tran_id === order.tranId &&
    Number(result.amount) === order.totalAmount &&
    result.currency_type === "BDT";

  if (!valid) {
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed" });
    await record(order, "FAILED", { valId });
    return { outcome: "fail", tranId };
  }

  // Claim the order first so a repeated callback cannot take the kg twice.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { status: "confirmed", paymentStatus: "paid" },
    { new: true },
  );
  if (!claimed) return { outcome: "success", tranId };

  // One atomic, conditional update: availableKg can never go below zero.
  const updated = await Batch.findOneAndUpdate(
    { _id: order.batchId, status: "open", availableKg: { $gte: order.quantityKg } },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true },
  );

  await record(order, "VALID", { valId, cardType: result?.card_type });

  if (!updated) {
    await Order.updateOne({ _id: order._id }, { status: "cancelled", paymentStatus: "refund_pending" });
    await notifyEmail(order.buyerEmail, "user", {
      type: "order_sold_out",
      title: "Batch sold out, refund pending",
      message: `Your payment for ${order.batchTitle} arrived after the last kg was taken. Your BDT ${order.totalAmount} will be refunded.`,
      link: "/dashboard/user/orders",
    });
    return { outcome: "sold_out", tranId };
  }
  await notifyEmail(order.buyerEmail, "user", {
    type: "payment_confirmed",
    title: "Payment confirmed",
    message: `${order.quantityKg} kg of ${order.batchTitle} is booked for you. Paid BDT ${order.totalAmount}.`,
    link: "/dashboard/user/orders",
  });
  await notifyEmail(order.operatorEmail, "operator", {
    type: "new_order",
    title: "New pre-order",
    message: `A buyer paid for ${order.quantityKg} kg of ${order.batchTitle}.`,
    link: `/dashboard/operator/my-batches/${order.batchId}`,
  });
  return { outcome: "success", tranId };
}

export async function handleFailure(tranId: string | undefined, status: string) {
  const order = await Order.findOne({ tranId });
  if (!order) return;
  // A paid order is never downgraded by a late fail or cancel callback.
  const changed = await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed" });
  if (changed.modifiedCount) await record(order, status);
}

export const myPayments = (email: string) => Payment.find({ buyerEmail: email }).sort({ createdAt: -1 }).lean();
