/**
 * Semantic colour token backed by a CSS variable holding "R G B" channels, so Tailwind's
 * opacity modifiers keep working (`bg-card/80` → `rgb(var(--card) / 0.8)`).
 * The values live in `src/index.css` and change under the `.dark` class.
 */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Dark mode is driven by a `dark` class on <html>, set by the ThemeProvider.
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Brand: a deep lagoon teal, plus a warm coral accent for social actions.
        // Neutral design tokens (light/dark values in src/index.css).
        surface: token('surface'), // page background
        card: token('card'), // cards, inputs, menus
        subtle: token('subtle'), // hover and quiet fills
        line: {
          DEFAULT: token('line'), // borders and rings
          strong: token('line-strong'),
        },
        brand: {
          // Soft tints are tokens too: a pale mint on light, a deep teal on dark.
          50: token('brand-50'),
          100: token('brand-100'),
          200: token('brand-200'),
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
          DEFAULT: token('ink'),
          soft: token('ink-soft'),
          muted: token('ink-muted'),
        },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-lift)',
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
