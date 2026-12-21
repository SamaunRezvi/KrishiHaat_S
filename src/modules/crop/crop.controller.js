import * as service from "./crop.service.js";

export const list = async (req, res) => res.json(await service.listCrops(req.query));
export const create = async (req, res) => res.status(201).json(await service.createCrop(req.body));
export const update = async (req, res) => res.json(await service.updateCrop(req.params.id, req.body));
export const remove = async (req, res) => {
  await service.deleteCrop(req.params.id);
  res.json({ message: "Crop deleted" });
};
