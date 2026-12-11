import type { Config } from 'tailwindcss';

/** MatchMetricz design tokens. Brand palette comes straight from the logo sheet:
 *  near-black, deep forest green, neon green, white, silver. */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#0B0F0C', // page ground
          900: '#080B09', // sunken
          800: '#1D241F', // raised card
          700: '#272F29', // raised, hovered
        },
        forest: {
          DEFAULT: '#08180B',
          600: '#071A09',
          500: '#0A220D',
        },
        neon: {
          DEFAULT: '#1CDF33', // the model's verdict, and nothing else
          600: '#00C21A',
          400: '#39FF14',
          lime: '#D4FF00',
        },
        live: { DEFAULT: '#FF4438', soft: '#FF7A71' },
        chalk: '#F8F9F8',
        silver: '#D6DAD8',
        muted: '#8D9792',
        faint: '#5C6660',
        line: 'rgba(255,255,255,0.10)',
        'line-strong': 'rgba(255,255,255,0.17)',
        win: '#1CDF33',
        draw: '#8D9792',
        loss: '#E8707B',
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'Inter', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Archivo', 'Inter', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: { xl: '16px', '2xl': '20px' },
      maxWidth: { shell: '1560px' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
        'bar-in': { '0%': { transform: 'scaleX(0)' }, '100%': { transform: 'scaleX(1)' } },
        'pulse-live': { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        /* The scanner. A ring that fills, a sweep that crosses the panel, and
           a soft breath on the glow behind it. */
        sweep: { '0%': { transform: 'translateY(-110%)' }, '100%': { transform: 'translateY(210%)' } },
        breathe: { '0%,100%': { opacity: '0.45' }, '50%': { opacity: '0.9' } },
        'rise-in': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'none' } },
        'grow-up': { '0%': { transform: 'scaleY(0)' }, '100%': { transform: 'scaleY(1)' } },
        'pop-in': { '0%': { opacity: '0', transform: 'scale(.92)' }, '100%': { opacity: '1', transform: 'none' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        'glow-drift': { '0%,100%': { transform: 'translate3d(0,0,0) scale(1)' }, '50%': { transform: 'translate3d(2%,-3%,0) scale(1.06)' } },
      },
      animation: {
        'fade-up': 'fade-up .4s cubic-bezier(.2,.7,.3,1) both',
        'bar-in': 'bar-in .7s cubic-bezier(.2,.7,.3,1) both',
        'pulse-live': 'pulse-live 1.8s ease-in-out infinite',
        shimmer: 'shimmer 1.6s infinite',
        sweep: 'sweep 2.1s cubic-bezier(.4,0,.6,1) infinite',
        breathe: 'breathe 2.4s ease-in-out infinite',
        'rise-in': 'rise-in .45s cubic-bezier(.2,.7,.3,1) both',
        'grow-up': 'grow-up .8s cubic-bezier(.2,.7,.3,1) both',
        'pop-in': 'pop-in .5s cubic-bezier(.2,.7,.3,1) both',
        float: 'float 6s ease-in-out infinite',
        'glow-drift': 'glow-drift 14s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
