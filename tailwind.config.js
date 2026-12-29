/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Noto Sans Bengali"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        'serif-display': ['"Playfair Display"', '"Noto Sans Bengali"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Bengali"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        champagne: {
          DEFAULT: '#E8C882',
          light: '#F4DFB0',
          deep: '#C69F4E',
        },
        obsidian: {
          DEFAULT: '#07070B',
          elevated: '#101017',
          surface: '#151620',
        },
      },
      opacity: {
        8: '0.08',
        12: '0.12',
      },
    },
  },
  plugins: [],
};
