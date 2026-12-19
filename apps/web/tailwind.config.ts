import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        burgundy: {
          DEFAULT: '#421C27',
          deep: '#33141D',
          light: '#5A2937',
          tint: '#F2E7E6',
        },
        crimson: {
          DEFAULT: '#8F2635',
          hover: '#771F2C',
          soft: '#F5E4E6',
        },
        rose: {
          DEFAULT: '#D9A6A0',
          light: '#EED6D2',
          deep: '#B87C75',
        },
        cream: {
          DEFAULT: '#F7F0E8',
          card: '#FBF7F2',
          sand: '#EDE2D6',
          border: '#E0D1C2',
        },
        charcoal: {
          DEFAULT: '#29212A',
          muted: '#5D4E55',
          light: '#86767D',
        },
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        display: ['var(--font-space)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(41, 33, 42, 0.04), 0 8px 24px -12px rgba(66, 28, 39, 0.08)',
        elevated: '0 20px 56px -18px rgba(66, 28, 39, 0.24)',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.4', transform: 'scale(0.85)' },
        },
        scorePop: {
          '0%': { transform: 'scale(0.94)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        progressFill: {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'scaleX(1)' },
        },
        barGrow: {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'scaleX(1)' },
        },
        wavePulse: {
          '0%, 100%': { transform: 'scaleY(0.3)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
      animation: {
        'pulse-dot': 'pulseDot 1.5s ease-in-out infinite',
        'score-pop': 'scorePop 0.3s ease-out',
        'progress-fill': 'progressFill 4s linear forwards',
        'bar-grow': 'barGrow 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'wave-1': 'wavePulse 0.85s ease-in-out infinite',
        'wave-2': 'wavePulse 0.85s ease-in-out 0.18s infinite',
        'wave-3': 'wavePulse 0.85s ease-in-out 0.36s infinite',
      },
    },
  },
  plugins: [],
};

export default config;
