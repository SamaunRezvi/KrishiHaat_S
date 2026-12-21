import { Router } from "express";
import { verifyToken, verifyAnyUser } from "../../middlewares/auth.js";
import { User } from "./user.model.js";

const router = Router();

router.get("/me", verifyToken, verifyAnyUser, (req, res) => res.json(req.dbUser));

// Role, email and verification can never be changed from here.
router.patch("/me", verifyToken, verifyAnyUser, async (req, res) => {
  const allowed = ["name", "image", "phone", "district", "address"];
  if (req.dbUser.role === "operator") allowed.push("farmName");
  const update = Object.fromEntries(allowed.filter((k) => typeof req.body[k] === "string").map((k) => [k, req.body[k].trim()]));
  const user = await User.findOneAndUpdate({ email: req.user.email }, update, { new: true }).lean();
  res.json(user);
});

export default router;
