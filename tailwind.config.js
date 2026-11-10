/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0f1115",
        surface: "#181b22",
        raised: "#20242e",
        border: "#2a2f3a",
        text: "#e8eaed",
        muted: "#9aa0a6",
        accent: "#7c9cff",
        good: "#5fd6a4",
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Inter", "sans-serif"],
      },
      boxShadow: {
        glow: "0 8px 30px -8px rgba(124, 156, 255, 0.45)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
      },
    },
  },
  plugins: [],
};
