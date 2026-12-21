import type { Request, Response } from "express";
import { Router } from "express";
import { publicStats } from "./stats.service.js";

const router = Router();

router.get("/", async (req: Request, res: Response) => res.json(await publicStats()));

export default router;
