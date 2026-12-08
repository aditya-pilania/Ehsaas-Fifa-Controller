module.exports = {
  darkMode: 'class',
  content: ['./web/index.html', './web/app.js'],
  theme: {
    extend: {
      colors: {
        'pitch-emerald': '#30D158',
        'liquid-cyan': '#32ADE6',
        'gold-shoot': '#FF9F0A',
        'crimson-tackle': '#FF453A',
        'dark-primary': '#AAC7FF',
        'dark-on-primary': '#003064',
        'dark-tertiary': '#FFB868',
        'dark-surface': '#0e1412',
        'dark-surface-container-lowest': '#0E0E10',
        'dark-surface-container-low': '#1B1B1D',
        'dark-on-surface': '#E4E2E4',
        'dark-on-surface-variant': '#C0C6D6',
      },
      fontFamily: {
        label: ['Montserrat', 'sans-serif'],
        title: ['Montserrat', 'sans-serif'],
        body: ['Ubuntu', 'sans-serif'],
        mono: ['Source Code Pro', 'monospace'],
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
};
