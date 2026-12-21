import { Router } from "express";
import { verifyToken, verifyUser, verifyOperator } from "../../middlewares/auth.js";
import { aiLimiter } from "../../middlewares/rateLimit.js";
import * as controller from "./ai.controller.js";

const router = Router();
router.use(aiLimiter);

// Buyer assistant and operator description writer. The Gemini key never leaves the server.
router.post("/chat", verifyToken, verifyUser, controller.chat);
router.post("/describe", verifyToken, verifyOperator, controller.describe);
router.post("/tips", verifyToken, verifyUser, controller.tips);
router.post("/price", verifyToken, verifyOperator, controller.price);

export default router;
