import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        // Strictly CricNexa Burgundy + Cream Official Palette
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
        elevated: '0 12px 40px -12px rgba(66, 28, 39, 0.16)',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.45', transform: 'scale(0.88)' },
        },
        scorePop: {
          '0%': { transform: 'scale(0.92)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'pulse-dot': 'pulseDot 1.6s ease-in-out infinite',
        'score-pop': 'scorePop 0.35s ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
