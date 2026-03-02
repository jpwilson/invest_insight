/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        opportunity: "#10B981",
        caution: "#F59E0B",
        saturated: "#EF4444",
      },
    },
  },
  plugins: [],
};
