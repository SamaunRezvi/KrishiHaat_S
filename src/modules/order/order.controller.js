import * as service from "./order.service.js";

export const create = async (req, res) => res.status(201).json(await service.createOrder(req.dbUser, req.body));
export const mine = async (req, res) => res.json(await service.myOrders(req.user.email));
export const byTranId = async (req, res) =>
  res.json(await service.orderByTranId(req.params.tranId, req.user.email));
export const review = async (req, res) => res.json(await service.reviewOrder(req.params.id, req.user.email, req.body));
