import { useColorScheme } from 'react-native';

/** Tokens from DESIGN.md; app screens use surface-tint as the page colour. */
const light = {
  page: '#FFF4EE',
  card: '#FFFFFF',
  primary: '#C93A22',
  onPrimary: '#FFFFFF',
  ink: '#1C1B1F',
  inkSecondary: '#6B6460',
  hairline: '#EDE6E1',
  brand: '#E8452C',
  critical: '#B3261E',
};

const dark: typeof light = {
  page: '#14110F',
  card: '#221D1A',
  // EXPERIENCE.md (empty state) wins over DESIGN.md here (INV-9).
  primary: '#FF7A5C',
  onPrimary: '#1A100C',
  ink: '#F4EEE9',
  inkSecondary: '#A39A93',
  hairline: '#2A2421',
  brand: '#FF8264',
  critical: '#FF8A80',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const MIN_TOUCH = 48;
