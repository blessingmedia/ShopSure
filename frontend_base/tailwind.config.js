/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#effaf1', 100: '#def5e3', 200: '#b9e9c7', 300: '#82d59c', 400: '#40b96b', 500: '#14924b', 600: '#047a40', 700: '#006536', 800: '#00512e', 900: '#063e28' },
        ink: '#141b23',
        subtle: '#717984',
        mist: '#f4f6f7',
      },
      fontFamily: { sans: ['Inter', 'Roboto', 'Segoe UI', 'sans-serif'] },
      boxShadow: {
        card: '0 3px 13px rgba(18,42,28,.065)',
        float: '0 14px 35px rgba(8,40,25,.16)',
        device: '0 45px 110px rgba(1,17,12,.22), 0 10px 28px rgba(1,17,12,.16)'
      }
    }
  },
  plugins: [],
};
