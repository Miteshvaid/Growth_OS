const { isProd } = require("../config/env");

function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: "Route not found",
    code: "NOT_FOUND",
  });
}

function errorHandler(err, req, res, next) {
  // Operational AppError
  if (err && err.isOperational) {
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message,
      code: err.code || "ERROR",
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Mongoose CastError (invalid ObjectId)
  if (err && err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid identifier format",
      code: "INVALID_ID",
    });
  }

  // Mongoose duplicate key
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    return res.status(409).json({
      success: false,
      message: `A record with this ${field} already exists`,
      code: "DUPLICATE_ENTRY",
    });
  }

  // Mongoose validation error
  if (err && err.name === "ValidationError") {
    const first = Object.values(err.errors || {})[0]?.message || "Validation failed";
    return res.status(400).json({
      success: false,
      message: first,
      code: "VALIDATION_ERROR",
    });
  }

  // JSON parse error
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON payload",
      code: "BAD_JSON",
    });
  }

  console.error("[SERVER ERROR]", {
    method: req.method,
    path: req.originalUrl,
    message: err?.message,
    ...(isProd ? {} : { stack: err?.stack }),
  });

  return res.status(500).json({
    success: false,
    message: isProd ? "An unexpected error occurred. Please try again." : err?.message || "Internal Server Error",
    code: "INTERNAL_ERROR",
  });
}

module.exports = { notFoundHandler, errorHandler };
