import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";
import GrowthOSLogo from "./components/GrowthOSLogo";
import { useAuthStore } from "./lib/authStore";

// Public pages
const LandingPage = lazy(() => import("./pages/public/LandingPage"));
const InfoPage = lazy(() => import("./pages/public/InfoPages"));

// Auth & Onboarding
const LoginPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.VerifyEmailPage })));
const UnsubscribePage = lazy(() => import("./pages/AuthPages").then((m) => ({ default: m.UnsubscribePage })));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));

// Core GrowthOS Workspace
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const PlannerPage = lazy(() => import("./pages/PlannerPage"));
const FocusStudioPage = lazy(() => import("./pages/FocusStudioPage"));
const KnowledgeGardenPage = lazy(() => import("./pages/KnowledgeGardenPage"));
const RevisionHubPage = lazy(() => import("./pages/RevisionHubPage"));
const ExamCenterPage = lazy(() => import("./pages/ExamCenterPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const FeedbackPage = lazy(() => import("./pages/FeedbackPage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function RouteLoader() {
  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center gap-3">
      <GrowthOSLogo size={36} showTagline />
    </div>
  );
}

function AppRouter() {
  const hydrate = useAuthStore((s) => s.hydrate);
  useEffect(() => { hydrate(); }, [hydrate]);

  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/features" element={<InfoPage type="features" />} />
        <Route path="/how-it-works" element={<InfoPage type="how" />} />
        <Route path="/privacy" element={<InfoPage type="privacy" />} />
        <Route path="/terms" element={<InfoPage type="terms" />} />
        <Route path="/contact" element={<InfoPage type="contact" />} />

        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/unsubscribe" element={<UnsubscribePage />} />

        {/* Onboarding */}
        <Route path="/onboarding" element={<ProtectedRoute skipOnboardingCheck><OnboardingPage /></ProtectedRoute>} />

        {/* Authenticated GrowthOS Workspace */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
        <Route path="/focus" element={<ProtectedRoute><FocusStudioPage /></ProtectedRoute>} />
        <Route path="/garden" element={<ProtectedRoute><KnowledgeGardenPage /></ProtectedRoute>} />
        <Route path="/revision" element={<ProtectedRoute><RevisionHubPage /></ProtectedRoute>} />
        <Route path="/exams" element={<ProtectedRoute><ExamCenterPage /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/feedback" element={<ProtectedRoute><FeedbackPage /></ProtectedRoute>} />

        {/* Backward-compatible redirects */}
        <Route path="/today" element={<Navigate to="/dashboard" replace />} />
        <Route path="/tasks" element={<Navigate to="/planner" replace />} />
        <Route path="/notes" element={<Navigate to="/garden?tab=notes" replace />} />
        <Route path="/studio" element={<Navigate to="/garden" replace />} />
        <Route path="/focus-checkin" element={<Navigate to="/focus" replace />} />
        <Route path="/daily-log" element={<Navigate to="/focus?mode=manual" replace />} />
        <Route path="/insights" element={<Navigate to="/analytics" replace />} />
        <Route path="/profile" element={<Navigate to="/settings" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <BrowserRouter>
            <Toaster position="top-right" richColors closeButton />
            <AppRouter />
          </BrowserRouter>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
