import { Router } from "express";
import cropRoutes from "./modules/crop/crop.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import orderRoutes from "./modules/order/order.route.js";
import paymentRoutes from "./modules/payment/payment.route.js";
import aiRoutes from "./modules/ai/ai.route.js";
import operatorRoutes from "./modules/operator/operator.route.js";
import adminRoutes from "./modules/admin/admin.route.js";
import statsRoutes from "./modules/stats/stats.route.js";
import userRoutes from "./modules/user/user.route.js";
import notificationRoutes from "./modules/notification/notification.route.js";

const router = Router();

router.use("/crops", cropRoutes);
router.use("/batches", batchRoutes);
router.use("/orders", orderRoutes);
router.use("/payment", paymentRoutes);
router.use("/payments", paymentRoutes);
router.use("/ai", aiRoutes);
router.use("/operator", operatorRoutes);
router.use("/admin", adminRoutes);
router.use("/users", userRoutes);
router.use("/stats", statsRoutes);
router.use("/notifications", notificationRoutes);

export default router;
