/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{njk,md}"],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      'white': '#ffffff',
      'black': '#12131a',
      'cream': {
        DEFAULT: '#F1EBE8',
        'dark': '#EFDDD7'
      },
      'orange': {
        DEFAULT: '#d06348',
        'dark': '#b34b32'
      },
      'blue': {
        DEFAULT: '#282938'
      },
      'gold-braid': {
        DEFAULT: '#c6ae40'
      },
      'lark-green': {
        DEFAULT: '#83c3a5'
      },
    },
    extend: {
      screens: {
        xs: "480px",
      },
    }
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries'),
  ],
}
