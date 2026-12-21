import * as service from "./ai.service.js";

export const chat = async (req, res) => res.json(await service.chat(req.body));
export const describe = async (req, res) => res.json(await service.describeBatch(req.body));
export const tips = async (req, res) => res.json(await service.storageTips(req.body.batchId));
export const price = async (req, res) => res.json(await service.priceSuggestion(req.body));
