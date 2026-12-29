const path = require("path");
const dotenv = require("dotenv");
dotenv.config({ path: path.join(__dirname, ".env") });

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const { env, validateEnv } = require("./config/env");
const { apiLimiter } = require("./middleware/rateLimits");
const { sanitizeRequest } = require("./middleware/validate");
const { csrfProtect } = require("./middleware/authMiddleware");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const { startReportCronJobs } = require("./cronScheduler");

function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  const allowedOrigins = new Set([
    ...env.CORS_ORIGINS,
    env.CLIENT_URL,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(csrfProtect(allowedOrigins));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ limit: "2mb", extended: true }));
  app.use(sanitizeRequest);

  app.get("/api/health", (req, res) => {
    const dbState = mongoose.connection.readyState;
    return res.json({
      app: "GrowthOS API",
      status: dbState === 1 ? "healthy" : "degraded",
      db: dbState === 1 ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/", (req, res) => {
    res.json({
      message: "GrowthOS API — Learn. Focus. Grow.",
      status: "healthy",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api", apiLimiter);

  // Core GrowthOS v2 API routes (all backward-compatible with legacy paths)
  app.use("/api/auth", require("./routes/authRoutes"));
  app.use("/api/knowledge", require("./routes/subjectRoutes"));
  app.use("/api/notes", require("./routes/noteRoutes"));
  app.use("/api/tasks", require("./routes/taskRoutes"));
  app.use("/api/sessions", require("./routes/sessionRoutes"));
  app.use("/api/exams", require("./routes/examRoutes"));
  app.use("/api/revision", require("./routes/revisionRoutes"));
  app.use("/api/ai", require("./routes/aiRoutes"));
  app.use("/api/analytics", require("./routes/analyticsRoutes"));
  app.use("/api", require("./routes/dashboardRoutes"));

  // Legacy route preserved so existing bookmarks/history remain intact
  app.use("/api/focus-checkin", require("./routes/focusCheckinRoutes"));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  const warnings = validateEnv();
  warnings.forEach((w) => console.warn("[CONFIG]", w));

  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log("[DB] MongoDB connected successfully.");
  } catch (err) {
    console.error("[DB] MongoDB connection error:", err.message);
    process.exit(1);
  }

  if (env.ENABLE_CRON) {
    startReportCronJobs();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[GrowthOS] API running on http://localhost:${env.PORT}`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };
