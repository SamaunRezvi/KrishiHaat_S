import type { Request, Response } from "express";
import * as service from "./order.service.js";

export const create = async (req: Request, res: Response) => res.status(201).json(await service.createOrder(req.dbUser, req.body));
export const mine = async (req: Request, res: Response) => res.json(await service.myOrders(req.user.email));
export const byTranId = async (req: Request, res: Response) =>
  res.json(await service.orderByTranId(String(req.params.tranId), req.user.email));
export const review = async (req: Request, res: Response) => res.json(await service.reviewOrder(String(req.params.id), req.user.email, req.body));
