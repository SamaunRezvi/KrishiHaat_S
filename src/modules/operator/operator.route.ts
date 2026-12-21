import type { Request, Response } from "express";
import { Router } from "express";
import { verifyToken, verifyOperator } from "../../middlewares/auth.js";
import * as service from "./operator.service.js";

const router = Router();

router.get("/stats", verifyToken, verifyOperator, async (req: Request, res: Response) => res.json(await service.operatorStats(req.user.email)));
router.get("/recent-orders", verifyToken, verifyOperator, async (req: Request, res: Response) => res.json(await service.recentOrders(req.user.email)));
router.get("/batches", verifyToken, verifyOperator, async (req: Request, res: Response) => res.json(await service.myBatches(req.user.email)));

export default router;
