import mongoose from "mongoose";

// BetterAuth owns this collection. The schema is loose on purpose so
// BetterAuth's own fields (emailVerified, updatedAt, ...) are never stripped.
const userSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, index: true },
    image: String,
    role: { type: String, enum: ["user", "operator", "admin"], default: "user" },
    phone: String,
    district: String,
    address: String,
    farmName: String,
    isVerified: { type: Boolean, default: false },
    createdAt: Date,
  },
  { strict: false, collection: "user" },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
