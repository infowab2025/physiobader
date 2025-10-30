/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f4ff',
          100: '#e0e9ff',
          500: '#0A3A9C',
          600: '#073196',
          700: '#052885',
          800: '#041f74',
          900: '#031963',
        },
        secondary: {
          50: '#f8f8f8',
          100: '#f0f0f0',
          500: '#606060',
          600: '#545454',
          700: '#484848',
          800: '#3c3c3c',
          900: '#303030',
        },
        accent: {
          50: '#fdf5f0',
          100: '#fbeae0',
          500: '#C2784B',
          600: '#b56a42',
          700: '#a85c3a',
          800: '#9b4e31',
          900: '#8e4029',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
      }
    },
  },
  plugins: [],
};