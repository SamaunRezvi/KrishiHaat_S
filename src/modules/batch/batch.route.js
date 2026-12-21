import { Router } from "express";
import { verifyToken, verifyOperator, verifyVerifiedOperator } from "../../middlewares/auth.js";
import * as controller from "./batch.controller.js";

const router = Router();

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", verifyToken, verifyVerifiedOperator, controller.create);
router.patch("/:id", verifyToken, verifyVerifiedOperator, controller.update);
router.delete("/:id", verifyToken, verifyOperator, controller.remove);
router.patch("/:id/status", verifyToken, verifyOperator, controller.status);
router.get("/:id/orders", verifyToken, verifyOperator, controller.orders);

export default router;
