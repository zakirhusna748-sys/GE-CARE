/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1d2735",
        muted: "#788596",
        canvas: "#f6f7f9",
        brand: "#b4232d",
        "brand-dark": "#941a23",
        line: "#e8ebef",
      },
      boxShadow: {
        panel: "0 2px 10px rgba(20, 32, 48, .035)",
      },
    },
  },
  plugins: [],
};
