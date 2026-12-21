import mongoose from "mongoose";

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
];
export const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending"];

const orderSchema = new mongoose.Schema(
  {
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    batchTitle: String,
    cropName: String,
    image: String,
    harvestDate: Date,
    operatorEmail: { type: String, index: true },
    farmName: String,
    buyerName: String,
    buyerEmail: { type: String, required: true, index: true },
    buyerPhone: String,
    deliveryAddress: String,
    deliveryDistrict: String,
    quantityKg: { type: Number, required: true, min: 1 },
    pricePerKg: { type: Number, required: true },
    deliveryCharge: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: "pending" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    tranId: { type: String, required: true, unique: true },
    // Optional review, written once the order is delivered. Kept on the order so the data model stays at five collections.
    rating: { type: Number, min: 1, max: 5 },
    review: { type: String, trim: true, maxlength: 400 },
    reviewedAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
