/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF7F2',
        cream: '#F3ECE1',
        offwhite: '#FDFBF7',
        charcoal: '#1C1917',
        warmgray: '#57534E',
        beige: '#E8DFD3',
        sand: '#D8CBB8',
        bronze: '#8C6239',
        burnt: '#C85A32',
        burntHover: '#A94825',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        studio: '0 10px 35px -10px rgba(28, 25, 23, 0.08)',
        studioLg: '0 22px 55px -16px rgba(28, 25, 23, 0.12)',
      },
      transitionTimingFunction: {
        studio: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
