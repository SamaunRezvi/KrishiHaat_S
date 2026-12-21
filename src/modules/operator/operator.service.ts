import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";

export function myBatches(email: string) {
  return Batch.find({ operatorEmail: email }).sort({ createdAt: -1 }).lean();
}

// Dashboard numbers come from aggregation pipelines.
export async function operatorStats(email: string) {
  const [batchAgg, revenueAgg] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail: email } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
          kgSold: {
            $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, { $subtract: ["$totalKg", "$availableKg"] }, 0] },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { operatorEmail: email, status: "VALID" } },
      { $group: { _id: null, revenue: { $sum: "$amount" } } },
    ]),
  ]);
  const b = batchAgg[0] || {};
  return {
    totalBatches: b.totalBatches || 0,
    openBatches: b.openBatches || 0,
    kgSold: b.kgSold || 0,
    revenue: revenueAgg[0]?.revenue || 0,
  };
}

// Latest paid orders across all of this operator's batches.
export function recentOrders(email: string) {
  return Order.find({ operatorEmail: email, paymentStatus: { $in: ["paid", "refund_pending"] } })
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();
}
