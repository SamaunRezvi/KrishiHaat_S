import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.js";
import * as controller from "./order.controller.js";

const router = Router();

router.post("/", verifyToken, verifyUser, controller.create);
router.get("/my", verifyToken, verifyUser, controller.mine);
router.get("/tran/:tranId", verifyToken, verifyUser, controller.byTranId);

router.post("/:id/review", verifyToken, verifyUser, controller.review);

export default router;
