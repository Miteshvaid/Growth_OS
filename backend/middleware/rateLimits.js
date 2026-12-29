const { rateLimit } = require("express-rate-limit");

const makeLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message, code: "RATE_LIMITED" },
  });

const apiLimiter = makeLimiter(15 * 60 * 1000, 600, "Too many requests. Please slow down and try again shortly.");
const authLimiter = makeLimiter(15 * 60 * 1000, 35, "Too many authentication attempts. Please wait a few minutes.");
const aiLimiter = makeLimiter(60 * 1000, 12, "AI request limit reached. Please wait a moment before trying again.");
const publicFormLimiter = makeLimiter(60 * 60 * 1000, 20, "Submission limit reached. Please try again later.");

module.exports = { apiLimiter, authLimiter, aiLimiter, publicFormLimiter };
