import type { Config } from 'tailwindcss';

// ORO Cafe Kitchen palette: logo orange, coffee brown and white
const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#2A1D17', // primary text (dark coffee)
        muted: '#6E5F55', // secondary text
        line: '#EEE4DB', // borders
        cream: '#FFFCF9', // app background (warm white)
        roast: {
          950: '#2A1D17', // sidebar (espresso brown)
          900: '#3A2820',
          800: '#4E3426', // active nav
        },
        brand: {
          50: '#FFF5ED', // hover tint
          100: '#FDE8D8',
          200: '#F9D2B4',
          400: '#F7A060', // light orange: focus rings, accents on brown
          500: '#C84E0A', // ORO orange: buttons, chips (white text 4.6:1)
          600: '#A9440A', // orange text on white, hover
          700: '#8A3708',
        },
        ok: { 50: '#E7F3EE', 200: '#B9DCCB', 600: '#1E6B4E', 700: '#155A40' },
        warn: { 50: '#FEF6E0', 200: '#F2D58A', 600: '#B7791F', 700: '#7A5106' },
        danger: { 50: '#FDECEA', 600: '#B42318' },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
