export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DUPLICATE"
  | "INSUFFICIENT_STOCK"
  | "EXPIRED_STOCK"
  | "INVALID_STATE"
  | "RATE_LIMITED"
  | "CSRF_FAILED"
  | "UNSUPPORTED_FILE"
  | "FILE_TOO_LARGE"
  | "AI_PROVIDER_ERROR"
  | "INTERNAL_ERROR";

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DUPLICATE: 409,
  INSUFFICIENT_STOCK: 409,
  EXPIRED_STOCK: 409,
  INVALID_STATE: 409,
  RATE_LIMITED: 429,
  CSRF_FAILED: 403,
  UNSUPPORTED_FILE: 415,
  FILE_TOO_LARGE: 413,
  AI_PROVIDER_ERROR: 502,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusByCode[code];
    this.details = details;
  }
}

export const errors = {
  validation: (message = "Request validation failed", details?: unknown) =>
    new AppError("VALIDATION_ERROR", message, details),
  unauthenticated: (message = "Authentication required") =>
    new AppError("UNAUTHENTICATED", message),
  forbidden: (message = "You do not have permission to perform this action") =>
    new AppError("FORBIDDEN", message),
  notFound: (resource = "Resource") => new AppError("NOT_FOUND", `${resource} not found`),
  conflict: (message: string, details?: unknown) => new AppError("CONFLICT", message, details),
  duplicate: (message: string) => new AppError("DUPLICATE", message),
  insufficientStock: (message: string, details?: unknown) =>
    new AppError("INSUFFICIENT_STOCK", message, details),
  invalidState: (message: string) => new AppError("INVALID_STATE", message),
  internal: (message = "An unexpected error occurred") =>
    new AppError("INTERNAL_ERROR", message),
};
