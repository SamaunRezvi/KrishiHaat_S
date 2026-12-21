import { Router } from "express";
import cropRoutes from "./modules/crop/crop.route.js";

const router = Router();

router.get("/health", (req, res) => res.json({ ok: true }));
router.use("/crops", cropRoutes);

export default router;
