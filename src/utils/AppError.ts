export class AppError extends Error {
  status: number;
  // Optional technical reason, sent next to the friendly message.
  detail?: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}
