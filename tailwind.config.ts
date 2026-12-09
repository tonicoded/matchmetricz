import type { Config } from 'tailwindcss';

/** MatchMetricz design tokens. Brand palette comes straight from the logo sheet:
 *  near-black, deep forest green, neon green, white, silver. */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#010200', // near-black — page ground
          900: '#050706',
          800: '#090C0A',
          700: '#0E1311',
        },
        forest: {
          DEFAULT: '#041105', // deep forest green — tinted surfaces
          600: '#071A09',
          500: '#0A220D',
        },
        neon: {
          DEFAULT: '#1CDF33', // brand neon green
          600: '#00C21A',
          400: '#39FF14',
          lime: '#D4FF00',
        },
        chalk: '#F7F7F7', // white
        silver: '#E2E4E3',
        muted: '#8A948E',
        faint: '#5A635D',
        line: 'rgba(255,255,255,0.06)',
        'line-strong': 'rgba(255,255,255,0.12)',
        win: '#1CDF33',
        draw: '#8A948E',
        loss: '#FF4D4D',
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'Inter', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Barlow Condensed', 'Inter', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: { xl: '16px', '2xl': '20px' },
      maxWidth: { shell: '1560px' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
        'bar-in': { '0%': { transform: 'scaleX(0)' }, '100%': { transform: 'scaleX(1)' } },
        'pulse-live': { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-up': 'fade-up .4s cubic-bezier(.2,.7,.3,1) both',
        'bar-in': 'bar-in .7s cubic-bezier(.2,.7,.3,1) both',
        'pulse-live': 'pulse-live 1.8s ease-in-out infinite',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [],
};
export default config;
