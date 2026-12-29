class AppError extends Error {
  constructor(statusCode, message, code = "ERROR", details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

function sendSuccess(res, data = null, statusCode = 200, meta = null) {
  const payload = { success: true };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

function sendError(res, statusCode = 500, message = "Something went wrong", code = "INTERNAL_ERROR", details = null) {
  const payload = { success: false, message, code };
  if (details) payload.details = details;
  return res.status(statusCode).json(payload);
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function isValidObjectId(id) {
  return typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);
}

module.exports = { AppError, sendSuccess, sendError, asyncHandler, isValidObjectId };
