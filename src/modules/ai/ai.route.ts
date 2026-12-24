import { Router } from "express";
import { verifyToken, verifyAnyUser, verifyOperator } from "../../middlewares/auth.js";
import { aiLimiter } from "../../middlewares/rateLimit.js";
import * as controller from "./ai.controller.js";

const router = Router();
router.use(aiLimiter);

// The harvest assistant and tips are open to any signed-in account; the description
// writer and price helper stay for operators. The Gemini key never leaves the server.
router.post("/chat", verifyToken, verifyAnyUser, controller.chat);
router.post("/describe", verifyToken, verifyOperator, controller.describe);
router.post("/tips", verifyToken, verifyAnyUser, controller.tips);
router.post("/price", verifyToken, verifyOperator, controller.price);

export default router;
