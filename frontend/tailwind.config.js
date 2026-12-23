/** @type {import('tailwindcss').Config} */

/*
 * Design tokens. `neutral` is redefined as the platform's own grey: warm paper
 * tones at the light end, green-tinted charcoal at the dark end, so every
 * existing neutral-* class picks up the identity without per-file changes.
 */
const neutral = {
  50: '#f8f7f4',
  100: '#f1f0ec',
  200: '#e6e4de',
  300: '#d4d2ca',
  400: '#a3a39b',
  500: '#75766f',
  600: '#575953',
  700: '#3e413d',
  800: '#252a27',
  900: '#161b19',
  950: '#0d1110',
}

const forest = {
  50: '#eef7f2',
  100: '#d6ede1',
  200: '#addbc4',
  300: '#7cc3a2',
  400: '#4aa57f',
  500: '#2b8a64',
  600: '#1d6f50',
  700: '#175941',
  800: '#134734',
  900: '#0f3a2b',
  950: '#082119',
}

module.exports = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: { '2xl': '1400px' },
    },
    extend: {
      fontFamily: {
        sans: ['"Geist Variable"', 'Geist', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['"Newsreader Variable"', 'Newsreader', 'Georgia', 'serif'],
      },
      colors: {
        neutral,
        forest,
        mint: { 50: '#f0fbf6', 100: '#dcf6ea', 200: '#bbecd6', 300: '#8edcbb' },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        card: 'var(--radius-card)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        float: 'var(--shadow-float)',
        control: 'var(--shadow-control)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
        'in-out': 'cubic-bezier(0.65, 0, 0.35, 1)',
      },
      transitionDuration: {
        fast: '160ms',
        base: '240ms',
        slow: '420ms',
      },
      keyframes: {
        'accordion-down': { from: { height: 0 }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: 0 } },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
