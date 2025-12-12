export function getErrors(e: unknown) {
  let error: string;
  if (typeof e === "string") {
    error = e;
  } else if (e instanceof Error) {
    error = e.message;
  } else {
    error = "Unknown error";
  }

  return error;
}

// Error codes for API responses
export enum ErrorCode {
  // Authentication errors
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  TOKEN_EXPIRED = "TOKEN_EXPIRED",
  TOKEN_INVALID = "TOKEN_INVALID",
  TOKEN_MISSING = "TOKEN_MISSING",

  // Authorization errors
  ACCESS_DENIED = "ACCESS_DENIED",
  ADMIN_REQUIRED = "ADMIN_REQUIRED",
  ACCOUNT_DISABLED = "ACCOUNT_DISABLED",

  // Resource errors
  USER_NOT_FOUND = "USER_NOT_FOUND",
  PROJECT_NOT_FOUND = "PROJECT_NOT_FOUND",
  SESSION_NOT_FOUND = "SESSION_NOT_FOUND",

  // Validation errors
  VALIDATION_ERROR = "VALIDATION_ERROR",
  INVALID_INPUT = "INVALID_INPUT",
  PASSWORD_TOO_WEAK = "PASSWORD_TOO_WEAK",

  // Conflict errors
  USERNAME_EXISTS = "USERNAME_EXISTS",
  EMAIL_EXISTS = "EMAIL_EXISTS",
  PROJECT_NAME_EXISTS = "PROJECT_NAME_EXISTS",

  // Business logic errors
  QUOTA_EXCEEDED = "QUOTA_EXCEEDED",
  GLOBAL_QUOTA_EXCEEDED = "GLOBAL_QUOTA_EXCEEDED",
  DEFAULT_PROJECT_UNDELETABLE = "DEFAULT_PROJECT_UNDELETABLE",
  DEFAULT_PROJECT_UNEDITABLE = "DEFAULT_PROJECT_UNEDITABLE",
  CANNOT_DISABLE_SELF = "CANNOT_DISABLE_SELF",
  CANNOT_DEMOTE_SELF = "CANNOT_DEMOTE_SELF",
  CANNOT_DELETE_SELF = "CANNOT_DELETE_SELF",

  // System errors
  BROWSER_LAUNCH_FAILED = "BROWSER_LAUNCH_FAILED",
  DATABASE_ERROR = "DATABASE_ERROR",
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

export interface ApiError {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  error: ApiError;
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 400,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = "AppError";
  }

  toJSON(): ApiErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
    };
  }
}

// Pre-defined errors for common scenarios
export const Errors = {
  invalidCredentials: () =>
    new AppError(ErrorCode.INVALID_CREDENTIALS, "Invalid username or password", 401),

  tokenExpired: () => new AppError(ErrorCode.TOKEN_EXPIRED, "Token has expired", 401),

  tokenInvalid: () => new AppError(ErrorCode.TOKEN_INVALID, "Invalid token", 401),

  tokenMissing: () =>
    new AppError(ErrorCode.TOKEN_MISSING, "Authentication token is required", 401),

  accessDenied: (resource?: string) =>
    new AppError(
      ErrorCode.ACCESS_DENIED,
      resource
        ? `Access denied to ${resource}`
        : "You do not have permission to access this resource",
      403,
    ),

  adminRequired: () =>
    new AppError(ErrorCode.ADMIN_REQUIRED, "Administrator privileges required", 403),

  accountDisabled: () =>
    new AppError(ErrorCode.ACCOUNT_DISABLED, "Your account has been disabled", 403),

  userNotFound: (identifier?: string) =>
    new AppError(
      ErrorCode.USER_NOT_FOUND,
      identifier ? `User '${identifier}' not found` : "User not found",
      404,
    ),

  projectNotFound: (identifier?: string) =>
    new AppError(
      ErrorCode.PROJECT_NOT_FOUND,
      identifier ? `Project '${identifier}' not found` : "Project not found",
      404,
    ),

  sessionNotFound: (identifier?: string) =>
    new AppError(
      ErrorCode.SESSION_NOT_FOUND,
      identifier ? `Session '${identifier}' not found` : "Session not found",
      404,
    ),

  validationError: (message: string, details?: Record<string, unknown>) =>
    new AppError(ErrorCode.VALIDATION_ERROR, message, 400, details),

  passwordTooWeak: (errors: string[]) =>
    new AppError(ErrorCode.PASSWORD_TOO_WEAK, "Password does not meet requirements", 400, {
      errors,
    }),

  usernameExists: (username: string) =>
    new AppError(ErrorCode.USERNAME_EXISTS, `Username '${username}' already exists`, 409),

  emailExists: (email: string) =>
    new AppError(ErrorCode.EMAIL_EXISTS, `Email '${email}' already exists`, 409),

  projectNameExists: (name: string) =>
    new AppError(ErrorCode.PROJECT_NAME_EXISTS, `Project '${name}' already exists`, 409),

  quotaExceeded: (current: number, limit: number) =>
    new AppError(
      ErrorCode.QUOTA_EXCEEDED,
      `Concurrent session limit reached (${current}/${limit})`,
      429,
      { current, limit },
    ),

  globalQuotaExceeded: (current: number, limit: number) =>
    new AppError(
      ErrorCode.GLOBAL_QUOTA_EXCEEDED,
      `System session limit reached. Please try again later.`,
      429,
      { current, limit },
    ),

  defaultProjectUndeletable: () =>
    new AppError(ErrorCode.DEFAULT_PROJECT_UNDELETABLE, "Default project cannot be deleted", 400),

  defaultProjectUneditable: () =>
    new AppError(ErrorCode.DEFAULT_PROJECT_UNEDITABLE, "Default project cannot be modified", 400),

  cannotDisableSelf: () =>
    new AppError(ErrorCode.CANNOT_DISABLE_SELF, "You cannot disable your own account", 400),

  cannotDemoteSelf: () =>
    new AppError(ErrorCode.CANNOT_DEMOTE_SELF, "You cannot demote yourself from admin", 400),

  cannotDeleteSelf: () =>
    new AppError(ErrorCode.CANNOT_DELETE_SELF, "You cannot delete your own account", 400),

  databaseError: (message?: string) =>
    new AppError(ErrorCode.DATABASE_ERROR, message || "Database operation failed", 500),

  internalError: (message?: string) =>
    new AppError(ErrorCode.INTERNAL_ERROR, message || "Internal server error", 500),
};
