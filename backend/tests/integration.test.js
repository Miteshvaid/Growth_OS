const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const User = require("../models/User");
const { csrfProtect, extractToken } = require("../middleware/authMiddleware");
const { sanitizeRichHtml } = require("../utils/sanitize");
const { env } = require("../config/env");

test("Legacy MongoDB User documents with role 'user' pass Mongoose validation", () => {
  const legacyUser = new User({
    name: "Legacy Student",
    email: "legacy@example.com",
    password: "HashedPassword123!",
    role: "user",
  });
  const err = legacyUser.validateSync();
  assert.equal(err, undefined, `Expected no validation error for role='user', got: ${err?.message}`);
});

test("CSRF middleware blocks cross-origin cookie mutations but allows allowed origins & Bearer", () => {
  const mw = csrfProtect(new Set(["http://localhost:5173"]));

  const makeRes = () => {
    const out = { status: 200, body: null };
    return {
      out,
      status(code) { out.status = code; return this; },
      json(b) { out.body = b; return this; },
    };
  };

  // Blocked: cookie auth from evil origin on POST
  let calledNext = false;
  const r1 = makeRes();
  mw({ method: "POST", cookies: { [env.COOKIE_NAME]: "abc" }, headers: { origin: "https://evil.example" } }, r1, () => { calledNext = true; });
  assert.equal(calledNext, false);
  assert.equal(r1.out.status, 403);

  // Allowed: cookie auth from allowed origin on POST
  calledNext = false;
  const r2 = makeRes();
  mw({ method: "POST", cookies: { [env.COOKIE_NAME]: "abc" }, headers: { origin: "http://localhost:5173" } }, r2, () => { calledNext = true; });
  assert.equal(calledNext, true);

  // Allowed: Bearer auth (no CSRF risk)
  calledNext = false;
  const r3 = makeRes();
  mw({ method: "POST", cookies: {}, headers: { authorization: "Bearer tok", origin: "https://other.example" } }, r3, () => { calledNext = true; });
  assert.equal(calledNext, true);

  // Allowed: GET request
  calledNext = false;
  const r4 = makeRes();
  mw({ method: "GET", cookies: { [env.COOKIE_NAME]: "abc" }, headers: { origin: "https://evil.example" } }, r4, () => { calledNext = true; });
  assert.equal(calledNext, true);
});

test("JWTs issued with unique jti always produce distinct tokens and extract cleanly", () => {
  const secret = "test-secret-key-for-unit-testing-1234";
  const t1 = jwt.sign({ id: "507f1f77bcf86cd799439011", tv: 0, jti: crypto.randomUUID() }, secret);
  const t2 = jwt.sign({ id: "507f1f77bcf86cd799439011", tv: 0, jti: crypto.randomUUID() }, secret);
  assert.notEqual(t1, t2);
  assert.equal(extractToken({ cookies: {}, headers: { authorization: `Bearer ${t1}` } }), t1);
  assert.equal(extractToken({ cookies: { [env.COOKIE_NAME]: t2 }, headers: {} }), t2);
});

test("Rich HTML sanitizer preserves tables, task lists, and safe images while blocking XSS", () => {
  const html = `
    <table><thead><tr><th>Term</th><th>Def</th></tr></thead><tbody><tr><td>BFS</td><td>Queue</td></tr></tbody></table>
    <ul data-type="taskList"><li data-type="taskItem" data-checked="true"><input type="checkbox" checked="checked" /><p>Done</p></li></ul>
    <img src="https://example.com/diagram.png" alt="Diagram" onerror="alert(1)" />
    <script>alert("xss")</script>
  `;
  const clean = sanitizeRichHtml(html);
  assert.ok(clean.includes("<table>"));
  assert.ok(clean.includes('data-type="taskList"'));
  assert.ok(clean.includes('src="https://example.com/diagram.png"'));
  assert.ok(!clean.includes("onerror"));
  assert.ok(!clean.includes("<script"));
});
