import { Batch } from "../batch/batch.model.js";
import { Payment } from "../payment/payment.model.js";

export function myBatches(email) {
  return Batch.find({ operatorEmail: email }).sort({ createdAt: -1 }).lean();
}

// Dashboard numbers come from aggregation pipelines.
export async function operatorStats(email) {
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
