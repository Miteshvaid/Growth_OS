import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../lib/authStore";
import GrowthOSLogo from "./GrowthOSLogo";

export default function ProtectedRoute({ children, skipOnboardingCheck = false }) {
  const { user, initialized } = useAuthStore();
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center gap-3">
        <GrowthOSLogo size={38} showTagline />
        <p className="text-xs text-muted">Loading your workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!skipOnboardingCheck && !user.onboardingCompleted && location.pathname === "/dashboard") {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}
