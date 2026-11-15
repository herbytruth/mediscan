/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#FAF9F6', // Warm off-white
          card: '#FFFFFF',    // Pure clean card white
          elevated: '#F1ECE5',// Pale warm beige
          border: '#E8E4DC',  // Soft warm grey
        },
        brand: {
          DEFAULT: '#286C68', // Deep muted teal
          hover: '#1F5451',
          light: '#EAF3EF',   // Very soft sage tint
          sage: '#DCEAE2',    // Soft sage green accent
        },
        ink: {
          DEFAULT: '#293532', // Dark charcoal
          muted: '#697571',   // Muted grey (WCAG AA compliant contrast on white/paper)
          subtle: '#8A9692',
        },
        state: {
          normal: '#2F7448',       // Natural green
          'normal-bg': '#EDF6F0',
          'normal-border': '#C6E4CF',
          caution: '#B45309',      // Soft amber
          'caution-bg': '#FEF3C7',
          'caution-border': '#FDE68A',
          urgent: '#A83836',       // Muted red
          'urgent-bg': '#FCEEED',
          'urgent-border': '#F7CECC',
        }
      },
      fontFamily: {
        sans: ['Inter', '"DM Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        heading: ['"DM Sans"', 'Inter', 'sans-serif'],
        tamil: ['"Noto Sans Tamil"', 'Inter', 'sans-serif'],
        hindi: ['"Noto Sans Devanagari"', 'Inter', 'sans-serif'],
      },
      maxWidth: {
        content: '1200px',
      },
      spacing: {
        18: '4.5rem', // 72px
      }
    },
  },
  plugins: [],
}
