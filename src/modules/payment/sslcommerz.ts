import SSLCommerzPayment from "sslcommerz-lts";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import type { Json } from "../../utils/types.js";

function client() {
  if (!env.ssl.storeId || !env.ssl.storePass) throw new AppError(500, "Payment gateway is not configured");
  return new SSLCommerzPayment(env.ssl.storeId, env.ssl.storePass, env.ssl.isLive);
}

// Callback URLs point at this deployed server, never at the browser app.
export async function initPayment(order: Json, buyer: Json) {
  const base = `${env.serverUrl}/api/payment`;
  const res = await client().init({
    total_amount: order.totalAmount,
    currency: "BDT",
    tran_id: order.tranId,
    success_url: `${base}/success`,
    fail_url: `${base}/fail`,
    cancel_url: `${base}/cancel`,
    ipn_url: `${base}/ipn`,
    shipping_method: "Courier",
    product_name: order.batchTitle,
    product_category: "Fresh produce",
    product_profile: "general",
    cus_name: buyer.name,
    cus_email: buyer.email,
    cus_add1: order.deliveryAddress,
    cus_city: order.deliveryDistrict,
    cus_country: "Bangladesh",
    cus_phone: order.buyerPhone,
    ship_name: buyer.name,
    ship_add1: order.deliveryAddress,
    ship_city: order.deliveryDistrict,
    ship_postcode: "1000",
    ship_country: "Bangladesh",
  });
  if (!res?.GatewayPageURL) throw new AppError(502, "Could not start the payment. Please try again.");
  return res.GatewayPageURL;
}

export function validatePayment(valId: string) {
  return client().validate({ val_id: valId });
}
