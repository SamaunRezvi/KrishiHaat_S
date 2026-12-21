import type { Request, Response } from "express";
import * as service from "./batch.service.js";

export const list = async (req: Request, res: Response) => res.json(await service.listBatches(req.query));
export const get = async (req: Request, res: Response) => res.json(await service.getBatch(String(req.params.id)));
export const create = async (req: Request, res: Response) => res.status(201).json(await service.createBatch(req.dbUser, req.body));
export const update = async (req: Request, res: Response) =>
  res.json(await service.updateBatch(String(req.params.id), req.user.email, req.body));
export const remove = async (req: Request, res: Response) => {
  await service.deleteBatch(String(req.params.id), req.user.email);
  res.json({ message: "Batch deleted" });
};
export const status = async (req: Request, res: Response) =>
  res.json(await service.changeStatus(String(req.params.id), req.user.email, req.body.status));
export const orders = async (req: Request, res: Response) => res.json(await service.batchOrders(String(req.params.id), req.user.email));
