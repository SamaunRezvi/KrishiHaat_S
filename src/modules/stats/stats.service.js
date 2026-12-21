import { Batch } from "../batch/batch.model.js";
import { User } from "../user/user.model.js";

// Numbers for the home page strip. Only counts, nothing private.
export async function publicStats() {
  const [batchAgg, farmGroups] = await Promise.all([
    Batch.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      {
        $group: {
          _id: null,
          openBatches: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
          kgPreOrdered: { $sum: { $subtract: ["$totalKg", "$availableKg"] } },
          districts: { $addToSet: "$district" },
        },
      },
    ]),
    User.countDocuments({ role: "operator", isVerified: true }),
  ]);
  const b = batchAgg[0] || {};
  return {
    farmGroups,
    openBatches: b.openBatches || 0,
    kgPreOrdered: b.kgPreOrdered || 0,
    districts: (b.districts || []).length,
  };
}
