import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middlewares/auth.js";
import * as service from "./admin.service.js";

const router = Router();
router.use(verifyToken, verifyAdmin);

router.get("/stats", async (req, res) => res.json(await service.adminStats()));
router.get("/users", async (req, res) => res.json(await service.listUsers(req.query)));
router.patch("/users/:id/verify", async (req, res) =>
  res.json(await service.setVerified(req.params.id, req.body.isVerified)),
);
router.get("/batches", async (req, res) => res.json(await service.listBatches(req.query)));
router.get("/payments", async (req, res) => res.json(await service.listPayments(req.query)));

export default router;
