import * as service from "./ai.service.js";

export const chat = async (req, res) => res.json(await service.chat(req.body));
export const describe = async (req, res) => res.json(await service.describeBatch(req.body));
