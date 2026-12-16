/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF5EE',
        pink: '#EACDD9',
        sage: '#CAD8C1',
        ink: '#302B2D',
        inkSoft: '#5A5456',
        paper: '#FFFDF9'
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        card: '0 8px 30px rgba(48,43,45,0.08)',
        lift: '0 14px 40px rgba(48,43,45,0.14)'
      },
      backgroundImage: {
        paper: 'radial-gradient(rgba(48,43,45,0.03) 1px, transparent 1px)'
      }
    },
  },
  plugins: [],
}
