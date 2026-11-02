/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Dark mode is driven by a `dark` class on <html> (toggle arrives in v1.0.0).
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Brand: a deep lagoon teal, plus a warm coral accent for social actions.
        brand: {
          50: '#effefb',
          100: '#c8fff4',
          200: '#91fee9',
          300: '#53f5dc',
          400: '#1fe0c8',
          500: '#06c4af',
          600: '#019e8f',
          700: '#067e74',
          800: '#0a645d',
          900: '#0d524d',
          950: '#003331',
        },
        coral: {
          50: '#fff4ed',
          100: '#ffe6d4',
          400: '#ff8a5b',
          500: '#fe6534',
          600: '#ef4a1a',
        },
        ink: {
          DEFAULT: '#14161a',
          soft: '#4b5160',
          muted: '#8a909c',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 4px 16px -4px rgba(16,24,40,.08)',
        lift: '0 2px 4px rgba(16,24,40,.06), 0 16px 40px -12px rgba(16,24,40,.22)',
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        'fade-up': 'fade-up .35s ease-out both',
      },
    },
  },
  plugins: [],
};
