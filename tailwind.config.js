/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#0284C7",   // Pure Sky Blue
        navy: "#0C4A6E",      // Deep Karachi Navy
        aqua: "#0D9488",      // RO Aqua Teal
        ice: "#E0F2FE",       // Ice Mist Soft Tint
        surface: "#F8FAFC",   // Clean Slate Background
      },
      fontFamily: {
        jakarta: ["PlusJakartaSans_700Bold"],
        "jakarta-semibold": ["PlusJakartaSans_600SemiBold"],
        inter: ["Inter_400Regular"],
        "inter-medium": ["Inter_500Medium"],
        "inter-semibold": ["Inter_600SemiBold"],
      },
    },
  },
  plugins: [],
};