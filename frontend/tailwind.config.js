/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080c14',
          secondary: '#0f1524',
          tertiary: '#172033',
        },
        accent: {
          emerald: '#10b981',
          amber: '#f59e0b',
          blue: '#3b82f6',
          crimson: '#f43f5e',
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"Space Grotesk"', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
