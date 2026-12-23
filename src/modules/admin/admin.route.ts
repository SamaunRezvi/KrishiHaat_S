import type { Request, Response } from "express";
import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middlewares/auth.js";
import * as service from "./admin.service.js";

const router = Router();
router.use(verifyToken, verifyAdmin);

router.get("/stats", async (req: Request, res: Response) => res.json(await service.adminStats()));
router.get("/users", async (req: Request, res: Response) => res.json(await service.listUsers(req.query as { role?: string; search?: string })));
router.patch("/users/:id/verify", async (req: Request, res: Response) =>
  res.json(await service.setVerified(String(req.params.id), req.body.isVerified)),
);
router.patch("/users/:id/make-admin", async (req: Request, res: Response) =>
  res.json(await service.makeAdmin(String(req.params.id), req.dbUser.name || req.dbUser.email)),
);
router.patch("/users/:id/remove-admin", async (req: Request, res: Response) =>
  res.json(await service.removeAdmin(String(req.params.id), String(req.dbUser._id), req.dbUser.name || req.dbUser.email)),
);
router.delete("/users/:id", async (req: Request, res: Response) =>
  res.json(await service.deleteUser(String(req.params.id), String(req.dbUser._id))),
);
router.get("/batches", async (req: Request, res: Response) => res.json(await service.listBatches(req.query as { status?: string })));
router.delete("/batches/:id", async (req: Request, res: Response) => res.json(await service.deleteBatch(String(req.params.id))));
router.get("/payments", async (req: Request, res: Response) => res.json(await service.listPayments(req.query as { status?: string; search?: string })));

export default router;
