import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#14181B",
        paper: "#FBFAF7",
        panel: "#F1EEE7",
        line: "#DEDACF",
        signal: {
          DEFAULT: "#2E5E4E", // deep pine — "match" signal
          soft: "#E4EEE8",
        },
        alarm: {
          DEFAULT: "#B4432E", // rust red — "critical gap" signal
          soft: "#F6E6E1",
        },
        caution: {
          DEFAULT: "#B08628", // ochre — "moderate gap"
          soft: "#F5EEDD",
        },
        wire: "#8A8578",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
