// sslcommerz-lts ships without types.
declare module "sslcommerz-lts" {
  export default class SSLCommerzPayment {
    constructor(storeId: string, storePass: string, isLive: boolean);
    init(data: Record<string, unknown>): Promise<{ GatewayPageURL?: string; status?: string; failedreason?: string }>;
    validate(data: { val_id: string }): Promise<Record<string, string>>;
  }
}

declare namespace Express {
  interface Request {
    user: { email: string };
    dbUser?: any;
  }
}
