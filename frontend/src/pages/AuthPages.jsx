import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import GrowthOSLogo from "../components/GrowthOSLogo";
import AuthSuccessTransition from "../components/AuthSuccessTransition";
import { useAuthStore } from "../lib/authStore";
import api, { getApiError } from "../lib/api";

function AuthFrame({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col items-center justify-center p-5">
      <Link to="/" className="mb-7">
        <GrowthOSLogo size={32} showTagline />
      </Link>
      <div className="go-card w-full max-w-md p-6 sm:p-7 space-y-5 shadow-xl">
        <div>
          <h1 className="text-xl font-semibold text-ink tracking-tight">{title}</h1>
          {subtitle && <p className="text-xs text-muted mt-1">{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className="mt-5 text-xs text-muted">{footer}</div>}
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [welcome, setWelcome] = useState(null);

  const handleTransitionComplete = useCallback(() => {
    if (!welcome) return;
    navigate(welcome.target, { replace: true });
  }, [welcome, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", form);
      const userObj = data.user || { _id: data._id, name: data.name, email: data.email };
      setAuth(userObj, data.token);
      const target = location.state?.from || (userObj.onboardingCompleted ? "/dashboard" : "/onboarding");
      setWelcome({ name: userObj.name || "", target });
    } catch (err) {
      setError(getApiError(err, "Invalid email or password."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthSuccessTransition
        open={Boolean(welcome)}
        userName={welcome?.name}
        onComplete={handleTransitionComplete}
      />
      <AuthFrame
      title="Welcome back"
      subtitle="Sign in to your GrowthOS workspace"
      footer={<span>Don't have an account? <Link to="/register" className="text-accent hover:underline font-medium">Create one</Link></span>}
    >
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="go-label" htmlFor="login-email">Email</label>
          <input id="login-email" type="email" required autoComplete="email" className="go-input" placeholder="you@university.edu" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-muted" htmlFor="login-password">Password</label>
            <Link to="/forgot-password" className="text-xs text-accent hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <input id="login-password" type={showPwd ? "text" : "password"} required autoComplete="current-password" className="go-input pr-10" placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label="Toggle password visibility" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={loading} className="go-btn-primary w-full">
          {loading ? "Signing in..." : <>Sign In <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>
      </AuthFrame>
    </>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const checks = [
    { ok: form.password.length >= 8, label: "8+ characters" },
    { ok: /[A-Z]/.test(form.password), label: "Uppercase letter" },
    { ok: /[a-z]/.test(form.password), label: "Lowercase letter" },
    { ok: /[0-9]/.test(form.password), label: "Number" },
    { ok: /[!@#$%^&*(),.?":{}|<>]/.test(form.password), label: "Special character" },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (checks.some((c) => !c.ok)) {
      setError("Please satisfy all password requirements.");
      return;
    }
    setLoading(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const { data } = await api.post("/auth/register", { ...form, timezone: tz });
      setAuth(data.user || { _id: data._id, name: data.name, email: data.email }, data.token);
      toast.success("Account created! Let's personalize your workspace.");
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(getApiError(err, "Unable to create account."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      title="Create your account"
      subtitle="Start organizing your studies in one connected workspace"
      footer={<span>Already have an account? <Link to="/login" className="text-accent hover:underline font-medium">Sign in</Link></span>}
    >
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="go-label" htmlFor="reg-name">Full Name</label>
          <input id="reg-name" type="text" required className="go-input" placeholder="Alex Sharma" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="go-label" htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" required autoComplete="email" className="go-input" placeholder="you@university.edu" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="go-label" htmlFor="reg-password">Password</label>
          <div className="relative">
            <input id="reg-password" type={showPwd ? "text" : "password"} required autoComplete="new-password" className="go-input pr-10" placeholder="Create a strong password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label="Toggle password visibility" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2.5">
            {checks.map((c) => (
              <div key={c.label} className={`flex items-center gap-1.5 text-[11px] ${c.ok ? "text-growth" : "text-muted"}`}>
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </div>
        <button type="submit" disabled={loading} className="go-btn-primary w-full">
          {loading ? "Creating account..." : <>Get Started <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setDone(true);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Forgot password" subtitle="We'll send you a secure single-use reset link." footer={<Link to="/login" className="text-accent hover:underline">Back to Login</Link>}>
      {done ? (
        <div className="text-xs text-muted leading-relaxed bg-growth/10 border border-growth/25 text-growth rounded-lg p-3.5">
          If an account exists for <strong className="text-ink">{email}</strong>, a password reset link has been sent. Please check your inbox.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="go-label">Email Address</label>
            <input type="email" required className="go-input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="go-btn-primary w-full">{loading ? "Sending..." : "Send Reset Link"}</button>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      toast.success("Password updated! Please sign in.");
      navigate("/login");
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Reset password" subtitle="Choose a new strong password for your account.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="go-label">New Password</label>
          <input type="password" required className="go-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8+ chars, upper, lower, number, symbol" />
        </div>
        <button type="submit" disabled={loading || !token} className="go-btn-primary w-full">{loading ? "Updating..." : "Reset Password"}</button>
      </form>
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState("verifying");

  useEffect(() => {
    if (!token) { setState("error"); return; }
    api.post("/auth/verify-email", { token })
      .then(() => setState("ok"))
      .catch(() => setState("error"));
  }, [token]);

  return (
    <AuthFrame title="Email Verification">
      {state === "verifying" && <p className="text-xs text-muted">Verifying your email link...</p>}
      {state === "ok" && (
        <div className="space-y-4">
          <div className="text-xs text-growth bg-growth/10 border border-growth/25 rounded-lg p-3.5">Your email has been verified!</div>
          <Link to="/dashboard" className="go-btn-primary w-full">Open Dashboard</Link>
        </div>
      )}
      {state === "error" && (
        <div className="space-y-4">
          <div className="text-xs text-danger bg-danger/10 border border-danger/25 rounded-lg p-3.5">This verification link is invalid or expired.</div>
          <Link to="/settings" className="go-btn-secondary w-full">Request a new link in Settings</Link>
        </div>
      )}
    </AuthFrame>
  );
}

export function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    api.post("/auth/unsubscribe", { token }).then(() => setDone(true)).catch(() => {});
  }, [token]);

  return (
    <AuthFrame title="Email Preferences" footer={<Link to="/" className="text-accent hover:underline">Return home</Link>}>
      <p className="text-xs text-muted">
        {done ? "You have been unsubscribed from automated GrowthOS study reports." : "Updating your email preference..."}
      </p>
    </AuthFrame>
  );
}
