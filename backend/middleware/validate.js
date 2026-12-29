const { sendError } = require("../utils/apiResponse");

function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      return sendError(res, 400, details[0]?.message || "Invalid request data", "VALIDATION_ERROR", details);
    }
    req.validated = parsed.data;
    return next();
  };
}

// Strip Mongo operator keys ($gt, $where, etc.) recursively to prevent NoSQL injection
function stripNoSqlOperators(value) {
  if (Array.isArray(value)) return value.map(stripNoSqlOperators);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      clean[k] = stripNoSqlOperators(v);
    }
    return clean;
  }
  return value;
}

const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = stripNoSqlOperators(req.body);
  }
  return next();
};

module.exports = { validateBody, sanitizeRequest };
