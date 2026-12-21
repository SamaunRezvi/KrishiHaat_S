import { Router } from "express";
import { publicStats } from "./stats.service.js";

const router = Router();

router.get("/", async (req, res) => res.json(await publicStats()));

export default router;
