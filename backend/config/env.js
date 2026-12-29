const crypto = require("crypto");

const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || "mongodb://localhost:27017/garden",
  JWT_SECRET: process.env.JWT_SECRET || "",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  COOKIE_NAME: process.env.SESSION_COOKIE_NAME || "gr_session",
  LEGACY_COOKIE_NAME: "bp_session",
  AI_PROVIDER: process.env.AI_PROVIDER || "gemini", // gemini | openai | none
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-4o-mini",
  AI_TIMEOUT_MS: Number(process.env.AI_TIMEOUT_MS) || 20000,
  AI_DAILY_QUOTA: Number(process.env.AI_DAILY_QUOTA) || 50,
  RESEND_API_KEY: process.env.RESEND_API_KEY || "",
  RESEND_FROM: process.env.RESEND_FROM || "GrowthOS <onboarding@resend.dev>",
  SMTP_HOST: process.env.SMTP_HOST || "smtp.gmail.com",
  SMTP_PORT: Number(process.env.SMTP_PORT) || 465,
  SMTP_SECURE: process.env.SMTP_SECURE === "true",
  SMTP_USER: process.env.SMTP_USER || "",
  SMTP_PASS: process.env.SMTP_PASS || "",
  SMTP_FROM: process.env.SMTP_FROM || "",
  ENABLE_CRON: process.env.ENABLE_CRON !== "false",
  LOG_LEVEL: process.env.LOG_LEVEL || "info",
};

const isProd = env.NODE_ENV === "production";

function validateEnv() {
  const warnings = [];
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    if (isProd) {
      throw new Error("JWT_SECRET must be set to a strong secret (>= 16 chars) in production.");
    }
    env.JWT_SECRET = crypto.createHash("sha256").update("growthos-dev-only-secret").digest("hex");
    warnings.push("Using fallback development JWT_SECRET. Set JWT_SECRET in backend/.env.");
  }
  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required.");
  }
  if (!env.GEMINI_API_KEY && !env.OPENAI_API_KEY) {
    warnings.push("No AI provider API key configured; Growth AI will use local deterministic fallbacks.");
  }
  return warnings;
}

module.exports = { env, isProd, validateEnv };
