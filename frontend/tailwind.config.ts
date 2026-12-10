import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Roboto", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
      fontSize: {
        display:  ["2.5rem",   { lineHeight: "2.75rem", letterSpacing: "-0.02em", fontWeight: "700" }],
        h1:       ["1.75rem",  { lineHeight: "2.125rem", letterSpacing: "-0.02em", fontWeight: "700" }],
        h2:       ["1.25rem",  { lineHeight: "1.75rem",  letterSpacing: "-0.01em", fontWeight: "600" }],
        h3:       ["1rem",     { lineHeight: "1.5rem",   fontWeight: "600" }],
        body:     ["0.875rem", { lineHeight: "1.25rem" }],
        table:    ["0.8125rem",{ lineHeight: "1.125rem" }],
        caption:  ["0.75rem",  { lineHeight: "1rem",     fontWeight: "500" }],
        overline: ["0.6875rem",{ lineHeight: "1rem",     letterSpacing: "0.06em", fontWeight: "600" }],
        "pos-item":  ["1rem",    { lineHeight: "1.375rem", fontWeight: "600" }],
        "pos-price": ["1.125rem",{ lineHeight: "1.5rem",   fontWeight: "700" }],
      },
      colors: {
        bg: "var(--bg)",
        surface: {
          DEFAULT: "var(--surface)",
          subtle: "var(--surface-subtle)",
          raised: "var(--surface-raised)",
        },
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        text: {
          DEFAULT: "var(--text)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          subtle: "var(--accent-subtle)",
          text: "var(--accent-text)",
          on: "var(--on-accent)",
        },
        success: {
          DEFAULT: "var(--success)",
          text: "var(--success-text)",
          bg: "var(--success-bg)",
          border: "var(--success-border)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          text: "var(--warning-text)",
          bg: "var(--warning-bg)",
          border: "var(--warning-border)",
        },
        danger: {
          DEFAULT: "var(--danger)",
          text: "var(--danger-text)",
          bg: "var(--danger-bg)",
          border: "var(--danger-border)",
        },
        info: {
          DEFAULT: "var(--info)",
          text: "var(--info-text)",
          bg: "var(--info-bg)",
          border: "var(--info-border)",
        },
        admin: {
          DEFAULT: "var(--admin-accent)",
          hover: "var(--admin-accent-hover)",
          subtle: "var(--admin-accent-subtle)",
          text: "var(--admin-accent-text)",
        },
        chart: {
          1: "var(--chart-1)",
          2: "var(--chart-2)",
          3: "var(--chart-3)",
          4: "var(--chart-4)",
          5: "var(--chart-5)",
          6: "var(--chart-6)",
        },
      },
      ringColor: {
        DEFAULT: "var(--focus-ring)",
      },
    },
  },
  plugins: [],
};

export default config;
