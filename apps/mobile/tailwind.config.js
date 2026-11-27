/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(
        [
          'background',
          'card',
          'foreground',
          'primary',
          'action',
          'action-foreground',
          'primary-foreground',
          'secondary',
          'secondary-foreground',
          'muted',
          'muted-foreground',
          'accent',
          'accent-foreground',
          'border',
          'input',
          'ring',
          'destructive',
        ].map((name) => [name, `hsl(var(--${name}) / <alpha-value>)`]),
      ),
      borderRadius: { md: '10px', lg: '16px' },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
