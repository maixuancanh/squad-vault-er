/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        magic: {
          bg: '#060B0B',
          card: 'rgba(12, 22, 21, 0.85)',
          border: 'rgba(255, 82, 24, 0.22)',
          accent: '#FF5218',
          accentGlow: 'rgba(255, 82, 24, 0.4)',
          emerald: '#10B981',
          purple: '#8B5CF6',
        },
      },
    },
  },
  plugins: [],
};
