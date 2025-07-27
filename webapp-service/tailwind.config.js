/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        glassDark: 'rgba(255,255,255,0.05)',
        glassLight: 'rgba(255,255,255,0.8)',
      },
      backdropBlur: {
        sm: '4px',
      },
    }
  },
  plugins: [],
}

