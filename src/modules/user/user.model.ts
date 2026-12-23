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
    // Hidden from every normal query; only the owner's notification routes ask for it.
    notifications: { type: [mongoose.Schema.Types.Mixed], default: undefined, select: false },
    createdAt: Date,
  },
  { strict: false, collection: "user" },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
