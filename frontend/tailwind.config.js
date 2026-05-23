/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        accent: '#123B7A',
        success: '#1d9e75',
        danger: '#e24b4a',
        warn: '#ef9f27',
        // Dark theme backgrounds
        darkBg: '#1a1d2e',
        darkSurface: '#252840',
        darkCard: '#2e3252',
        darkText: '#e8eaf6',
        // Light theme backgrounds
        lightBg: '#f0f2f8',
        lightSurface: '#ffffff',
        lightCard: '#f5f6fc',
        lightText: '#1a1d2e',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        heading: ['Outfit', 'sans-serif'],
      },
      boxShadow: {
        premium: '0 8px 30px rgb(0,0,0,0.12)',
        glass: '0 8px 32px 0 rgba(31, 38, 135, 0.37)',
      }
    },
  },
  plugins: [],
}
