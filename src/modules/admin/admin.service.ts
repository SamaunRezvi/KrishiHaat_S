import { User } from "../user/user.model.js";
import { Batch } from "../batch/batch.model.js";
import { Payment } from "../payment/payment.model.js";
import { AppError } from "../../utils/AppError.js";
import type { Json } from "../../utils/types.js";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function listUsers({ role, search }: { role?: string; search?: string }) {
  const query: Json = ["user", "operator", "admin"].includes(role ?? "") ? { role } : {};
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    query.$or = [{ name: rx }, { email: rx }, { farmName: rx }];
  }
  return User.find(query).sort({ createdAt: -1 }).lean();
}

export async function setVerified(id: string, isVerified: unknown) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, "User not found");
  if (user.role !== "operator") throw new AppError(400, "Only operators can be verified");
  user.isVerified = Boolean(isVerified);
  await user.save();
  return user;
}

export function listBatches({ status }: { status?: string }) {
  const query: Json = ["open", "dispatched", "delivered", "cancelled"].includes(status ?? "") ? { status } : {};
  return Batch.find(query).sort({ createdAt: -1 }).lean();
}

export async function listPayments({ status, search }: { status?: string; search?: string }) {
  const query: Json = ["VALID", "FAILED", "CANCELLED"].includes(status ?? "") ? { status } : {};
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    query.$or = [{ tranId: rx }, { buyerEmail: rx }, { operatorEmail: rx }, { cropName: rx }];
  }
  const [payments, revenue] = await Promise.all([
    Payment.find(query).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([{ $match: { status: "VALID" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
  ]);
  return { payments, totalRevenue: revenue[0]?.total || 0 };
}

export async function adminStats() {
  const [roles, batches, revenue, byCategory, perMonth] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
          pending: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "operator"] }, { $ne: ["$isVerified", true] }] }, 1, 0] } },
        },
      },
    ]),
    Batch.countDocuments(),
    Payment.aggregate([{ $match: { status: "VALID" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      { $lookup: { from: "batches", localField: "batchId", foreignField: "_id", as: "batch" } },
      { $unwind: "$batch" },
      { $group: { _id: "$batch.category", revenue: { $sum: "$amount" } } },
      { $sort: { revenue: -1 } },
    ]),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const role = (r: string) => roles.find((x) => x._id === r) || { count: 0, pending: 0 };
  return {
    totalUsers: roles.reduce((s, r) => s + r.count, 0),
    totalOperators: role("operator").count,
    pendingOperators: role("operator").pending,
    totalBatches: batches,
    totalRevenue: revenue[0]?.total || 0,
    revenueByCategory: byCategory.map((r: { _id: string; revenue: number }) => ({ category: r._id, revenue: r.revenue })),
    ordersPerMonth: perMonth.map((r: { _id: string; orders: number }) => ({ month: r._id, orders: r.orders })),
  };
}
