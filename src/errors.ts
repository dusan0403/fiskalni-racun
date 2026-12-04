export type ErrorCode =
  | "INVALID_URL"
  | "SUF_HTTP"
  | "SUF_NOT_JSON"
  | "SUF_INVALID"
  | "SUF_UNEXPECTED"
  | "NOT_A_RECEIPT";

export class FiskalniRacunError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "FiskalniRacunError";
    this.code = code;
  }
}
