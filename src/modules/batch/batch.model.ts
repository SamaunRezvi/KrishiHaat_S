import mongoose from "mongoose";

export const BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"];

const batchSchema = new mongoose.Schema(
  {
    cropId: { type: mongoose.Schema.Types.ObjectId, ref: "Crop", required: true, index: true },
    cropName: { type: String, required: true },
    category: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    // Optional Bangla title shown when the site is switched to Bangla.
    titleBn: { type: String, trim: true, default: "" },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    district: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BATCH_STATUSES, default: "open", index: true },
    operatorName: { type: String, required: true },
    operatorEmail: { type: String, required: true, index: true },
    farmName: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Matches the public list: open batches by district, category and newest first.
batchSchema.index({ status: 1, category: 1, district: 1, createdAt: -1 });
batchSchema.index({ status: 1, pricePerKg: 1 });
batchSchema.index({ status: 1, harvestDate: 1 });

export const Batch = mongoose.models.Batch || mongoose.model("Batch", batchSchema);
