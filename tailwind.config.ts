import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Azul-marinho do Colégio CPPEM: base institucional, calma e confiável
        brand: {
          50: "#f1f6ff",
          100: "#e1ecfb",
          200: "#c4d7f3",
          300: "#96b5e6",
          400: "#5479b8",
          500: "#1d4a96",
          600: "#153b7c",
          700: "#12306e",
          800: "#0f2859",
          900: "#0d2354",
          950: "#081a3f",
        },
        // Amarelo do símbolo do Grupo Mota: detalhes, destaques e ações
        accent: {
          50: "#fff8e6",
          100: "#ffeeba",
          200: "#ffe08a",
          300: "#ffd05c",
          400: "#f7bb2e",
          500: "#e79e00",
          600: "#9a6400",
          700: "#7a4f00",
          800: "#5c3b00",
          900: "#412900",
          950: "#261800",
        },
        // Tokens que trocam entre tema claro e escuro (variáveis em globals.css)
        canvas: "rgb(var(--c-canvas) / <alpha-value>)",
        canvas2: "rgb(var(--c-canvas2) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        line2: "rgb(var(--c-line2) / <alpha-value>)",
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        inksoft: "rgb(var(--c-inksoft) / <alpha-value>)",
        inkmuted: "rgb(var(--c-inkmuted) / <alpha-value>)",
        goldink: "rgb(var(--c-goldink) / <alpha-value>)",
        goldsoft: "rgb(var(--c-goldsoft) / <alpha-value>)",
        goldfaint: "rgb(var(--c-goldfaint) / <alpha-value>)",
        goldline: "rgb(var(--c-goldline) / <alpha-value>)",
        good: "rgb(var(--c-good) / <alpha-value>)",
        goodsoft: "rgb(var(--c-goodsoft) / <alpha-value>)",
        bad: "rgb(var(--c-bad) / <alpha-value>)",
        badsoft: "rgb(var(--c-badsoft) / <alpha-value>)",
        // Fundos claros azulados (no lugar do branco frio / preto)
        cream: {
          50: "#f7faff",
          100: "#eef4fd",
          200: "#e1eaf8",
          300: "#cddcf2",
        },
        // Cinzas levemente azulados (o admin usa "stone" para linhas e fundos)
        stone: {
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
          950: "#020617",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "system-ui", "sans-serif"],
        eyebrow: ["var(--font-display)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 34px -14px rgba(13, 35, 84, 0.20)",
        lift: "0 22px 50px -18px rgba(13, 35, 84, 0.30)",
        gold: "0 14px 34px -12px rgba(231, 158, 0, 0.5)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.6s ease-out forwards",
        "fade-in": "fade-in 0.5s ease-out forwards",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
