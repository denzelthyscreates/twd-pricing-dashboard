/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./lib/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#8B4513",
          50: "#FCF5EF",
          100: "#F5E4D0",
          200: "#E8C4A0",
          300: "#D4A06A",
          400: "#C07840",
          500: "#8B4513",
          600: "#6B3410",
          700: "#4E260B",
          800: "#321806",
          900: "#180B02",
        },
        secondary: {
          DEFAULT: "#D4A76A",
          light: "#E8C99A",
          dark: "#B8864A",
        },
        wood: {
          cream: "#FDF8F3",
          light: "#F5E6D3",
          medium: "#C4956A",
          dark: "#8B4513",
        },
        success: "#22C55E",
        warning: "#F59E0B",
        danger: "#EF4444",
        muted: "#6B7280",
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
