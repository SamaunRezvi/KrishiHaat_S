import { env } from "../../config/env.js";
import * as service from "./payment.service.js";

const clientUrl = env.clientUrls[0];

export async function success(req, res) {
  const { outcome, tranId } = await service.handleSuccess({ ...req.query, ...req.body });
  if (outcome === "fail") return res.redirect(303, `${clientUrl}/payment/fail?tranId=${tranId || ""}`);
  const flag = outcome === "sold_out" ? "&soldOut=1" : "";
  res.redirect(303, `${clientUrl}/payment/success?tranId=${tranId}${flag}`);
}

export async function fail(req, res) {
  const tranId = req.body?.tran_id || req.query.tran_id;
  await service.handleFailure(tranId, "FAILED");
  res.redirect(303, `${clientUrl}/payment/fail?tranId=${tranId || ""}`);
}

export async function cancel(req, res) {
  const tranId = req.body?.tran_id || req.query.tran_id;
  await service.handleFailure(tranId, "CANCELLED");
  res.redirect(303, `${clientUrl}/payment/cancel?tranId=${tranId || ""}`);
}

export const ipn = (req, res) => res.sendStatus(200);

export const mine = async (req, res) => res.json(await service.myPayments(req.user.email));
