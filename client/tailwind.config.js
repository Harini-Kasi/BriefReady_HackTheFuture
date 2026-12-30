/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        canvas: '#FAFAF8',
        surface: '#FFFFFF',
        brand: {
          DEFAULT: '#147D64',
          hover: '#10654F',
          mint: '#EAF7F1',
        },
        ink: {
          DEFAULT: '#202124',
          secondary: '#69716D',
        },
        hairline: '#E5E7E4',
        status: {
          confirmed: '#168260',
          'confirmed-bg': '#EAF7F1',
          'confirmed-border': '#B8E0CE',
          unclear: '#B7791F',
          'unclear-bg': '#FDF6E9',
          'unclear-border': '#F0D5A8',
          missing: '#83529B',
          'missing-bg': '#F6F0F9',
          'missing-border': '#DCC7E6',
        },
      },
      borderRadius: {
        card: '12px',
        control: '10px',
        panel: '14px',
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(32, 33, 36, 0.04)',
        elevated: '0 8px 24px rgba(32, 33, 36, 0.07), 0 1px 3px rgba(32, 33, 36, 0.04)',
        popover: '0 12px 32px rgba(32, 33, 36, 0.10), 0 2px 6px rgba(32, 33, 36, 0.05)',
      },
    },
  },
  plugins: [],
};
