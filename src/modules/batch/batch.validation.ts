import { AppError } from "../../utils/AppError.js";
import type { Json } from "../../utils/types.js";

const isPosInt = (n: number) => Number.isInteger(n) && n > 0;

// Shared by create and update. Throws a 400 with the first problem found.
export function validateBatchInput(b: Json, { partial = false } = {}) {
  const need = (key: string) => {
    if (!partial && (b[key] === undefined || b[key] === "")) throw new AppError(400, `${key} is required`);
    return b[key] !== undefined && b[key] !== "";
  };

  for (const key of ["title", "description", "image", "district"]) {
    if (need(key) && typeof b[key] !== "string") throw new AppError(400, `${key} must be text`);
  }
  if (b.titleBn !== undefined && (typeof b.titleBn !== "string" || b.titleBn.length > 120)) {
    throw new AppError(400, "titleBn must be text of at most 120 characters");
  }
  if (need("harvestDate")) {
    const d = new Date(b.harvestDate);
    if (Number.isNaN(d.getTime())) throw new AppError(400, "harvestDate is not a valid date");
    if (d.getTime() <= Date.now()) throw new AppError(400, "Harvest date must be in the future");
  }
  for (const key of ["totalKg", "minOrderKg"]) {
    if (need(key) && !isPosInt(Number(b[key]))) throw new AppError(400, `${key} must be a positive whole number`);
  }
  if (need("pricePerKg") && !(Number(b.pricePerKg) > 0)) throw new AppError(400, "pricePerKg must be greater than 0");
  if (need("deliveryCharge") && !(Number(b.deliveryCharge) >= 0)) {
    throw new AppError(400, "deliveryCharge cannot be negative");
  }
}
