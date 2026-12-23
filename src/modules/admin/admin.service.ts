import mongoose from "mongoose";
import { User } from "../user/user.model.js";
import { Order } from "../order/order.model.js";
import { Batch } from "../batch/batch.model.js";
import { Payment } from "../payment/payment.model.js";
import { AppError } from "../../utils/AppError.js";
import type { Json } from "../../utils/types.js";
import { notifyEmail } from "../notification/notification.service.js";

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
  if (typeof isVerified !== "boolean") throw new AppError(400, "isVerified must be true or false");
  user.isVerified = Boolean(isVerified);
  await user.save();
  await notifyEmail(user.email, "operator", user.isVerified
    ? { type: "operator_verified", title: "Your account is verified", message: "An admin approved your farmer group. You can now add harvest batches.", link: "/dashboard/operator/add-batch" }
    : { type: "operator_unverified", title: "Verification removed", message: "An admin paused your farmer group. You cannot add new batches until you are verified again.", link: "/dashboard/operator" });
  return user;
}

// There is no way to register as an admin. An existing buyer account is promoted by an admin instead.
// Operators are left out so their batches and orders never lose their owner.
export async function makeAdmin(id: string, by: string) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, "User not found");
  if (user.role === "admin") throw new AppError(409, "This account is already an admin");
  if (user.role !== "user") throw new AppError(400, "Only a buyer account can be made an admin");
  user.role = "admin";
  user.isVerified = false;
  // Notices from the old role do not follow the account into its new role.
  user.set("notifications", []);
  await user.save();
  await notifyEmail(user.email, "admin", {
    type: "made_admin",
    title: "You are now an admin",
    message: `${by} gave your account admin access. Open the admin dashboard to manage the platform.`,
    link: "/dashboard/admin",
  });
  return User.findById(id).lean();
}

// Turns an admin back into a buyer. An admin cannot remove their own access, so at least one admin always remains.
export async function removeAdmin(id: string, actorId: string, by: string) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, "User not found");
  if (user.role !== "admin") throw new AppError(400, "This account is not an admin");
  if (String(user._id) === actorId) throw new AppError(400, "You cannot remove your own admin access");
  user.role = "user";
  user.set("notifications", []);
  await user.save();
  await notifyEmail(user.email, "user", {
    type: "admin_removed",
    title: "Admin access removed",
    message: `${by} removed admin access from your account. You can still order as a buyer.`,
    link: "/dashboard/user",
  });
  return User.findById(id).lean();
}

// Removes a buyer or operator account that never traded, together with its sign in records.
// Accounts with orders, payments or batches stay, so no record loses its owner.
export async function deleteUser(id: string, actorId: string) {
  const user = await User.findById(id).lean<{ _id: mongoose.Types.ObjectId; email: string; role: string }>();
  if (!user) throw new AppError(404, "User not found");
  if (String(user._id) === actorId) throw new AppError(400, "You cannot delete your own account");
  if (user.role === "admin") throw new AppError(400, "Remove admin access before deleting this account");
  const email = user.email;
  const [orders, payments, batches] = await Promise.all([
    Order.countDocuments({ $or: [{ buyerEmail: email }, { operatorEmail: email }] }),
    Payment.countDocuments({ $or: [{ buyerEmail: email }, { operatorEmail: email }] }),
    Batch.countDocuments({ operatorEmail: email }),
  ]);
  if (orders || payments || batches) throw new AppError(409, "This account has orders, payments or batches, so it is kept");
  const db = mongoose.connection;
  const owner = { userId: { $in: [user._id, String(user._id)] } };
  await Promise.all([db.collection("account").deleteMany(owner), db.collection("session").deleteMany(owner)]);
  await User.deleteOne({ _id: user._id });
  return { deleted: true, email };
}

// Removes a finished batch with its orders and payments. Open and dispatched batches still have buyers waiting, so they stay.
export async function deleteBatch(id: string) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, "Batch not found");
  const batch = await Batch.findById(id).lean<{ _id: mongoose.Types.ObjectId; status: string; title: string }>();
  if (!batch) throw new AppError(404, "Batch not found");
  if (!["delivered", "cancelled"].includes(batch.status)) throw new AppError(400, "Only delivered or cancelled batches can be deleted");
  const [orders, payments] = await Promise.all([Order.deleteMany({ batchId: batch._id }), Payment.deleteMany({ batchId: batch._id })]);
  await Batch.deleteOne({ _id: batch._id });
  return { deleted: true, title: batch.title, orders: orders.deletedCount, payments: payments.deletedCount };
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
