/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          purple: '#a594f9',
          blue: '#73c2fb',
          pink: '#ff9aa2',
          yellow: '#ffecb3',
          light: '#f8faff',
          dark: '#2d3436',
        },
      },
      boxShadow: {
        'glow-purple': '0 0 30px rgba(165, 148, 249, 0.3)',
        'glow-purple-sm': '0 0 15px rgba(165, 148, 249, 0.2)',
        'glow-blue': '0 0 30px rgba(115, 194, 251, 0.3)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #a594f9 0%, #73c2fb 100%)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s linear infinite',
        float: 'float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
