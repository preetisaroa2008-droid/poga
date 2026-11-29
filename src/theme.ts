// theme.ts
// Poga's whole look lives here: colours, fonts and spacing.
// Change something here and every screen updates.

export const colors = {
  // The night sky behind everything (top to bottom).
  skyTop: '#0B0920',
  skyMid: '#171236',
  skyBottom: '#2A1A4D',

  // Frosted-glass cards.
  card: 'rgba(255,255,255,0.06)',
  cardStrong: 'rgba(255,255,255,0.10)',
  cardBorder: 'rgba(255,255,255,0.09)',

  text: '#F5F0FF', // main text
  subtleText: '#A9A1C9', // smaller, quieter text
  faintText: '#6E6790', // hints and placeholders

  accent: '#FFB38A', // warm peach, used for the main buttons
  accentDeep: '#FF7EA8', // pink end of the button gradient
  lilac: '#B9A3FF',
  danger: '#FF7A85',
};

// Font names. They are loaded in App.tsx.
export const fonts = {
  display: 'Fraunces_600SemiBold', // big headings
  displayItalic: 'Fraunces_400Regular_Italic', // Poga's quotes
  body: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemi: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
};

export const radius = {
  card: 26,
  pill: 999,
};
