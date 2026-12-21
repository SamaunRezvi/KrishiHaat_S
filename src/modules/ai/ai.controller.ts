import type { Request, Response } from "express";
import * as service from "./ai.service.js";

export const chat = async (req: Request, res: Response) => res.json(await service.chat(req.body));
export const describe = async (req: Request, res: Response) => res.json(await service.describeBatch(req.body));
export const tips = async (req: Request, res: Response) => res.json(await service.storageTips(req.body.batchId));
export const price = async (req: Request, res: Response) => res.json(await service.priceSuggestion(req.body));
