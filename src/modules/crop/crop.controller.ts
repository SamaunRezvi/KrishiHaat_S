import type { Request, Response } from "express";
import * as service from "./crop.service.js";

export const list = async (req: Request, res: Response) => res.json(await service.listCrops(req.query as { active?: string }));
export const create = async (req: Request, res: Response) => res.status(201).json(await service.createCrop(req.body));
export const update = async (req: Request, res: Response) => res.json(await service.updateCrop(String(req.params.id), req.body));
export const remove = async (req: Request, res: Response) => {
  await service.deleteCrop(String(req.params.id));
  res.json({ message: "Crop deleted" });
};
