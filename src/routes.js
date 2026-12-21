import { Router } from "express";
import cropRoutes from "./modules/crop/crop.route.js";
import batchRoutes from "./modules/batch/batch.route.js";

const router = Router();

router.get("/health", (req, res) => res.json({ ok: true }));
router.use("/crops", cropRoutes);
router.use("/batches", batchRoutes);

export default router;
