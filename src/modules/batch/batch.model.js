import mongoose from "mongoose";

export const BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"];

const batchSchema = new mongoose.Schema(
  {
    cropId: { type: mongoose.Schema.Types.ObjectId, ref: "Crop", required: true, index: true },
    cropName: { type: String, required: true },
    category: { type: String, required: true },
    title: { type: String, required: true, trim: true },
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

export const Batch = mongoose.models.Batch || mongoose.model("Batch", batchSchema);
