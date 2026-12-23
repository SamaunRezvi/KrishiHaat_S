import mongoose from "mongoose";
import { User } from "../user/user.model.js";
import { AppError } from "../../utils/AppError.js";

// Notifications live inside each user's own document, so the project keeps its five collections
// and a notice can only ever be read by the account it was written to.
export type Role = "user" | "operator" | "admin";
export type Notice = { type: string; title: string; message: string; link?: string };

const KEEP = 50;

const entry = (n: Notice) => ({
  _id: new mongoose.Types.ObjectId(),
  type: n.type,
  title: n.title,
  message: n.message,
  link: n.link || "",
  read: false,
  createdAt: new Date(),
});

// Newest first, and only the latest 50 are kept so a document never grows without limit.
const push = (n: Notice) => ({ $push: { notifications: { $each: [entry(n)], $position: 0, $slice: KEEP } } });

// The role is part of the match: a notice meant for a buyer never lands on an operator or admin
// account, even if the same email later changes role.
async function deliver(filter: Record<string, unknown>, n: Notice) {
  try {
    await User.updateMany(filter, push(n));
  } catch (err) {
    // A notice must never break the payment, order or status change that triggered it.
    console.error("notification not saved:", err instanceof Error ? err.message : err);
  }
}

export const notifyEmail = (email: string, role: Role, n: Notice) => deliver({ email, role }, n);

export async function notifyEmails(emails: string[], role: Role, n: Notice) {
  const unique = [...new Set(emails.filter(Boolean))];
  if (unique.length) await deliver({ email: { $in: unique }, role }, n);
}

export const notifyRole = (role: Role, n: Notice) => deliver({ role }, n);

type Stored = ReturnType<typeof entry>;

export async function listMine(email: string) {
  const user = await User.findOne({ email }).select("+notifications").lean<{ notifications?: Stored[] }>();
  const items = user?.notifications || [];
  return { items, unread: items.filter((n) => !n.read).length };
}

export async function markRead(email: string, id: string) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, "Invalid notification id");
  const res = await User.updateOne(
    { email, "notifications._id": new mongoose.Types.ObjectId(id) },
    { $set: { "notifications.$.read": true } },
  );
  if (!res.matchedCount) throw new AppError(404, "Notification not found");
}

export async function markAllRead(email: string) {
  await User.updateOne({ email }, { $set: { "notifications.$[].read": true } });
}
