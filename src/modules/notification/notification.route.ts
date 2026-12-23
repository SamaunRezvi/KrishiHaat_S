import type { Request, Response } from "express";
import { Router } from "express";
import { verifyToken, verifyAnyUser } from "../../middlewares/auth.js";
import * as service from "./notification.service.js";

// Every route works on the caller's own email only, so nobody can read or change another account's notices.
const router = Router();
router.use(verifyToken, verifyAnyUser);

router.get("/", async (req: Request, res: Response) => res.json(await service.listMine(req.user.email)));
router.patch("/read-all", async (req: Request, res: Response) => {
  await service.markAllRead(req.user.email);
  res.json({ ok: true });
});
router.patch("/:id/read", async (req: Request, res: Response) => {
  await service.markRead(req.user.email, String(req.params.id));
  res.json({ ok: true });
});

export default router;
