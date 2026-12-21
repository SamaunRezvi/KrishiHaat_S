import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middlewares/auth.js";
import * as controller from "./crop.controller.js";

const router = Router();

router.get("/", controller.list);
router.post("/", verifyToken, verifyAdmin, controller.create);
router.patch("/:id", verifyToken, verifyAdmin, controller.update);
router.delete("/:id", verifyToken, verifyAdmin, controller.remove);

export default router;
