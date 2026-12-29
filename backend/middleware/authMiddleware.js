const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const Session = require("../models/Session");
const { env } = require("../config/env");

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function extractToken(req) {
  if (req.cookies) {
    if (req.cookies[env.COOKIE_NAME]) return req.cookies[env.COOKIE_NAME];
    if (req.cookies[env.LEGACY_COOKIE_NAME]) return req.cookies[env.LEGACY_COOKIE_NAME];
  }
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    const t = header.slice(7).trim();
    if (t) return t;
  }
  return null;
}

function isCookieAuth(req) {
  const hasCookie = Boolean(req.cookies && (req.cookies[env.COOKIE_NAME] || req.cookies[env.LEGACY_COOKIE_NAME]));
  const hasBearer = Boolean(req.headers.authorization && req.headers.authorization.startsWith("Bearer "));
  return hasCookie && !hasBearer;
}

async function resolveUserFromToken(token) {
  if (!token) return null;
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (!decoded || !decoded.id) return null;

  const user = await User.findById(decoded.id).select("-password");
  if (!user) return null;

  if (typeof decoded.tv === "number" && decoded.tv !== (user.tokenVersion || 0)) {
    return null;
  }

  const tokenHash = hashToken(token);
  const session = await Session.findOne({ tokenHash, userId: user._id }).select("revokedAt expiresAt");

  // If token carries a unique session identifier (jti), a valid unrevoked Session record MUST exist
  if (decoded.jti) {
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return null;
    }
  } else if (session && (session.revokedAt || session.expiresAt < new Date())) {
    return null;
  }

  return { user, session, tokenHash };
}

const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: "Authentication required", code: "NO_TOKEN" });
    }
    const resolved = await resolveUserFromToken(token);
    if (!resolved || !resolved.user) {
      return res.status(401).json({ success: false, message: "Session expired or revoked", code: "INVALID_TOKEN" });
    }
    req.user = resolved.user;
    req.sessionTokenHash = resolved.tokenHash;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Not authorized, invalid token", code: "INVALID_TOKEN" });
  }
};

// Lightweight CSRF defense for cookie-authenticated state-changing requests
const csrfProtect = (allowedOrigins) => (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (!isCookieAuth(req)) return next();
  const origin = req.headers.origin;
  if (!origin) return next(); // Same-origin non-browser or proxy clients
  if (allowedOrigins.has(origin)) return next();
  return res.status(403).json({ success: false, message: "Cross-site request blocked (CSRF protection)", code: "CSRF_BLOCKED" });
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const resolved = await resolveUserFromToken(token);
      if (resolved?.user) {
        req.user = resolved.user;
        req.sessionTokenHash = resolved.tokenHash;
      }
    }
  } catch {
    // Ignore invalid optional auth
  }
  return next();
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Admin access required", code: "FORBIDDEN" });
  }
  return next();
};

module.exports = { protect, optionalAuth, requireAdmin, csrfProtect, resolveUserFromToken, hashToken, extractToken };
