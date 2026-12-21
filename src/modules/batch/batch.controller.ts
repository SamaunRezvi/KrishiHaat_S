import * as service from "./batch.service.js";

export const list = async (req, res) => res.json(await service.listBatches(req.query));
export const get = async (req, res) => res.json(await service.getBatch(req.params.id));
export const create = async (req, res) => res.status(201).json(await service.createBatch(req.dbUser, req.body));
export const update = async (req, res) =>
  res.json(await service.updateBatch(req.params.id, req.user.email, req.body));
export const remove = async (req, res) => {
  await service.deleteBatch(req.params.id, req.user.email);
  res.json({ message: "Batch deleted" });
};
export const status = async (req, res) =>
  res.json(await service.changeStatus(req.params.id, req.user.email, req.body.status));
export const orders = async (req, res) => res.json(await service.batchOrders(req.params.id, req.user.email));
