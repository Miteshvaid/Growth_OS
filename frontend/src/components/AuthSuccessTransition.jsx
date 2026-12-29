import { useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

/**
 * Reusable organic sprout + GrowthOS mark animation.
 * Uses only lightweight SVG and Framer Motion opacity/scale/pathLength transforms.
 */
export function AnimatedGrowthLogo({ size = 56, className = "" }) {
  const prefersReduced = useReducedMotion();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <motion.rect
        width="64"
        height="64"
        rx="16"
        className="fill-[#111814] dark:fill-[#19231D]"
        initial={prefersReduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke="#2E4A38"
        strokeWidth="2"
      />
      <motion.path
        d="M42.5 22.8A15.2 15.2 0 1 0 46.2 34H32"
        stroke="#86EFAC"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.path
        d="M35 28.2C35 20.6 41.2 16 49 16C49 23.8 44.4 29 36.8 29H35V28.2Z"
        fill="#16A34A"
        style={{ transformOrigin: "35px 29px" }}
        initial={prefersReduced ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

/**
 * Full-screen branded transition displayed ONLY after successful login or registration.
 * Automatically navigates via `onComplete` after ~1.6s (or immediately when reduced motion is enabled).
 */
export default function AuthSuccessTransition({
  open,
  userName = "",
  isNewUser = false,
  onComplete,
}) {
  const prefersReduced = useReducedMotion();
  const firstName = String(userName || "").trim().split(/\s+/)[0];
  const greeting = isNewUser
    ? "Welcome to GrowthOS"
    : firstName
      ? `Welcome back, ${firstName}`
      : "Welcome back";

  useEffect(() => {
    if (!open) return;
    const delayMs = prefersReduced ? 350 : 1650;
    const timer = setTimeout(() => {
      if (typeof onComplete === "function") onComplete();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [open, prefersReduced, onComplete]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label={greeting}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[linear-gradient(135deg,#DFEBD7_0%,#AED6BF_48%,#D9EBD0_100%)] dark:bg-[#111814] dark:bg-none text-[#254D39] dark:text-[#ECFDF3] px-6 select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
        >
          <div className="flex flex-col items-center text-center max-w-sm">
            <AnimatedGrowthLogo size={64} />

            <motion.h2
              className="mt-5 text-2xl font-semibold tracking-tight"
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              Growth<span className="text-[#16A34A]">OS</span>
            </motion.h2>

            <motion.p
              className="mt-1.5 text-sm font-medium text-[#166534] dark:text-[#86EFAC]"
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.42, duration: 0.4, ease: "easeOut" }}
            >
              {greeting}
            </motion.p>

            <motion.p
              className="mt-1 text-xs text-muted tracking-wide"
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.58, duration: 0.45 }}
            >
              Small steps. Meaningful growth.
            </motion.p>

            {!prefersReduced && (
              <div className="mt-6 h-0.5 w-28 overflow-hidden rounded-full bg-[#DCE9DF] dark:bg-[#233329]">
                <motion.div
                  className="h-full bg-[#16A34A] rounded-full"
                  initial={{ x: "-100%" }}
                  animate={{ x: "100%" }}
                  transition={{ duration: 1.15, ease: "easeInOut", repeat: Infinity }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
