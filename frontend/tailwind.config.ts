import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--rgb-background) / <alpha-value>)',
        foreground: 'rgb(var(--rgb-foreground) / <alpha-value>)',
        muted: {
          DEFAULT: 'rgb(var(--rgb-muted) / <alpha-value>)',
          foreground: 'rgb(var(--rgb-muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--rgb-accent) / <alpha-value>)',
          foreground: 'rgb(var(--rgb-accent-foreground) / <alpha-value>)',
        },
        border: 'rgb(var(--rgb-border) / <alpha-value>)',
        input: 'rgb(var(--rgb-input) / <alpha-value>)',
        card: {
          DEFAULT: 'rgb(var(--rgb-card) / <alpha-value>)',
          foreground: 'rgb(var(--rgb-card-foreground) / <alpha-value>)',
        },
        ring: 'rgb(var(--rgb-ring) / <alpha-value>)',
        success: 'rgb(var(--rgb-success) / <alpha-value>)',
        warning: 'rgb(var(--rgb-warning) / <alpha-value>)',
        danger: 'rgb(var(--rgb-danger) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Inter Tight"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        editorial: ['"Playfair Display"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.25, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
