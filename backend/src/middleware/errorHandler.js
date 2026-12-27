export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: "NOT_FOUND",
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    return res.status(409).json({
      success: false,
      code: "DUPLICATE_KEY",
      message: `A record with this ${field} already exists.`,
    });
  }

  const status = err?.status || 500;
  const code = err?.code || "INTERNAL_ERROR";
  const message = err?.message || "Something went wrong.";
  if (status >= 500) {
    console.error(`[API:ERR] ${req.method} ${req.originalUrl}:`, err);
  }
  res.status(status).json({
    success: false,
    code,
    message,
    ...(err?.extra || {}),
  });
}
