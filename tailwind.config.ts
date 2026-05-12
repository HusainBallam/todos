import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#0b0d10", 900: "#11141a", 800: "#161a22", 700: "#1d222c", 600: "#2a3140" },
        accent: { DEFAULT: "#7c5cff", soft: "#a08cff" },
        flame: "#ffb454",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      keyframes: {
        flicker: {
          "0%,100%": { transform: "scale(1) rotate(-1deg)", opacity: "1" },
          "50%": { transform: "scale(1.05) rotate(2deg)", opacity: "0.92" },
        },
        pop: { "0%": { transform: "scale(1)" }, "50%": { transform: "scale(1.18)" }, "100%": { transform: "scale(1)" } },
      },
      animation: {
        flicker: "flicker 1.6s ease-in-out infinite",
        pop: "pop 280ms ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
