/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bull:    { DEFAULT: "#22c55e", light: "#bbf7d0", dark: "#15803d", bg: "#f0fdf4" },
        bear:    { DEFAULT: "#ef4444", light: "#fecaca", dark: "#b91c1c", bg: "#fef2f2" },
        neutral: { DEFAULT: "#eab308", light: "#fef9c3", dark: "#a16207", bg: "#fefce8" },
        grade: {
          A: "#22c55e",
          B: "#3b82f6",
          C: "#eab308",
          D: "#ef4444",
        },
        brand: {
          DEFAULT: "#2563eb",
          hover:   "#1d4ed8",
          soft:    "#dbeafe",
          bg:      "#eff6ff",
        },
      },
      maxWidth: {
        "screen-wr": "1440px",
      },
    },
  },
  plugins: [],
};
