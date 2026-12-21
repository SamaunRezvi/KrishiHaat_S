import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.js";
import * as controller from "./payment.controller.js";

const router = Router();

// SSLCommerz sends the buyer back with a POST, so these have no auth header.
router.all("/success", controller.success);
router.all("/fail", controller.fail);
router.all("/cancel", controller.cancel);
router.post("/ipn", controller.ipn);

router.get("/my", verifyToken, verifyUser, controller.mine);

export default router;
