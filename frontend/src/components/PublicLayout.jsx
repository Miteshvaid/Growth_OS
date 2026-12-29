import { Link } from "react-router-dom";
import { Sun, Moon } from "lucide-react";
import GrowthOSLogo from "./GrowthOSLogo";
import { useTheme } from "../context/ThemeContext";
import { useAuthStore } from "../lib/authStore";

export default function PublicLayout({ children }) {
  const { theme, toggleTheme } = useTheme();
  const user = useAuthStore((s) => s.user);

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="GrowthOS Home">
            <GrowthOSLogo size={28} />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted">
            <a href="/#features" className="hover:text-ink transition-colors">Features</a>
            <a href="/#how-it-works" className="hover:text-ink transition-colors">How It Works</a>
            <Link to="/contact" className="hover:text-ink transition-colors">Contact</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-border text-muted hover:text-ink hover:bg-surface transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <Link to="/dashboard" className="go-btn-primary">Open Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="go-btn-secondary">Login</Link>
                <Link to="/register" className="go-btn-primary">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-surface/50 mt-20">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <GrowthOSLogo size={24} showTagline />
            <p className="text-xs text-muted mt-2 max-w-xs">
              Your AI-powered personal learning workspace. Built for focused students.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-muted">
            <Link to="/features" className="hover:text-ink">Features</Link>
            <Link to="/how-it-works" className="hover:text-ink">How It Works</Link>
            <Link to="/privacy" className="hover:text-ink">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-ink">Terms of Service</Link>
            <Link to="/contact" className="hover:text-ink">Contact</Link>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-[11px] text-muted">
          © {new Date().getFullYear()} GrowthOS. Learn. Focus. Grow.
        </div>
      </footer>
    </div>
  );
}
