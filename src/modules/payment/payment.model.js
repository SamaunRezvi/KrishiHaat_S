import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true },
    tranId: { type: String, required: true, index: true },
    valId: String,
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    status: { type: String, enum: ["VALID", "FAILED", "CANCELLED"], required: true },
    cardType: String,
    buyerEmail: { type: String, index: true },
    operatorEmail: { type: String, index: true },
    cropName: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
