import type { Request, Response } from "express";
import { Router } from "express";
import { verifyToken, verifyAnyUser } from "../../middlewares/auth.js";
import { User } from "./user.model.js";
import { AppError } from "../../utils/AppError.js";

const router = Router();

router.get("/me", verifyToken, verifyAnyUser, (req: Request, res: Response) => res.json(req.dbUser));

// Role, email and verification can never be changed from here.
router.patch("/me", verifyToken, verifyAnyUser, async (req: Request, res: Response) => {
  const { name, phone, image, farmName } = req.body;
  if (name !== undefined && String(name).trim().length < 2) throw new AppError(400, "Name must be at least 2 characters");
  if (phone && !/^(\+?88)?01[3-9]\d{8}$/.test(String(phone).replace(/[\s-]/g, ""))) {
    throw new AppError(400, "Enter a valid Bangladeshi mobile number");
  }
  if (image && !/^(https?:\/\/|\/)/.test(String(image))) throw new AppError(400, "Photo must be a link");
  if (req.dbUser.role === "operator" && farmName !== undefined && String(farmName).trim().length < 2) {
    throw new AppError(400, "Farm name must be at least 2 characters");
  }

  const allowed = ["name", "image", "phone", "district", "address"];
  if (req.dbUser.role === "operator") allowed.push("farmName");
  const update = Object.fromEntries(allowed.filter((k) => typeof req.body[k] === "string").map((k) => [k, req.body[k].trim()]));
  const user = await User.findOneAndUpdate({ email: req.user.email }, update, { new: true }).lean();
  res.json(user);
});

export default router;
