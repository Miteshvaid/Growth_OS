/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--go-bg) / <alpha-value>)",
        surface: "rgb(var(--go-surface) / <alpha-value>)",
        elevated: "rgb(var(--go-elevated) / <alpha-value>)",
        border: "rgb(var(--go-border) / <alpha-value>)",
        ink: "rgb(var(--go-ink) / <alpha-value>)",
        muted: "rgb(var(--go-muted) / <alpha-value>)",
        accent: "rgb(var(--go-accent) / <alpha-value>)",
        "accent-hover": "rgb(var(--go-accent-hover) / <alpha-value>)",
        growth: "rgb(var(--go-growth) / <alpha-value>)",
        warning: "rgb(var(--go-warning) / <alpha-value>)",
        danger: "rgb(var(--go-danger) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "0.875rem",
      },
    },
  },
  plugins: [],
};
