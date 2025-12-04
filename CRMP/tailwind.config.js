/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fff5f5',
          100: '#ffe3e3',
          500: '#c1121f',
          600: '#a11116',
          700: '#820f12',
          800: '#640b0d',
          900: '#450709'
        },
        secondary: {
          50: '#f5f5f5',
          100: '#e1e1e1',
          500: '#2b2b2b',
          600: '#1f1f1f',
          700: '#141414',
          800: '#0b0b0b',
          900: '#050505'
        },
        accent: {
          50: '#f4f4f4',
          100: '#e4e4e4',
          500: '#8c8c8c',
          600: '#6e6e6e',
          700: '#505050',
          800: '#363636',
          900: '#1f1f1f'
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
