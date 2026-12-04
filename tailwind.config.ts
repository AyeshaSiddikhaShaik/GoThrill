import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        gothrill: {
          paper: "#FAF8F4",
          surface: "#F1EDE4",
          ink: "#111827",
          muted: "#4B5563",
          coral: "#F97316",
          orange: "#EA580C",
          red: "#DC2626",
          lime: "#84CC16",
          emerald: "#15803D",
          navy: "#0F172A",
          slate: "#1E293B"
        }
      },
      boxShadow: {
        "adventure-card": "0 18px 48px rgba(15, 23, 42, 0.12)",
        "adventure-cta": "0 8px 20px rgba(249, 115, 22, 0.22)"
      }
    }
  },
  plugins: []
};

export default config;
