import defaultTheme from 'tailwindcss/defaultTheme'

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // The PrepBot colours. Only the test and recording pages still use slate and indigo (LIGHT_PAGES in Layout.jsx).
      colors: {
        room: '#0c3a3a',
        panel: '#114847',
        cream: '#fff3e2',
        mist: '#b4d1ca',
        mint: '#9fe8c5',
        alert: '#ffc2b0',
        glow: '#ffb877',
        bark: '#33180a',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', ...defaultTheme.fontFamily.sans],
        sans: ['"Plus Jakarta Sans Variable"', ...defaultTheme.fontFamily.sans],
      },
    },
  },
  plugins: [],
}
