import { Crop } from "./crop.model.js";
import { Batch } from "../batch/batch.model.js";
import { AppError } from "../../utils/AppError.js";

const FIELDS = ["name", "category", "image", "season", "description", "isActive"];
const pick = (body) => Object.fromEntries(FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

export function listCrops({ active }) {
  const query = active === "true" ? { isActive: true } : {};
  return Crop.find(query).sort({ name: 1 }).lean();
}

export function createCrop(body) {
  return Crop.create(pick(body));
}

export async function updateCrop(id, body) {
  const crop = await Crop.findByIdAndUpdate(id, pick(body), { new: true, runValidators: true });
  if (!crop) throw new AppError(404, "Crop not found");
  return crop;
}

export async function deleteCrop(id) {
  const used = await Batch.exists({ cropId: id });
  if (used) throw new AppError(409, "This crop is used by a batch. Deactivate it instead of deleting.");
  const crop = await Crop.findByIdAndDelete(id);
  if (!crop) throw new AppError(404, "Crop not found");
}
