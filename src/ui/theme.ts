import { createContext, useContext } from 'react';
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
  // Dock: 10% toward warm brown (light) / 7% toward white (dark), per DESIGN.md.
  dark: false,
  dock: '#EDE1DA',
  dockCard: '#FFF9F6',
};

const darkTheme: typeof light = {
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
  dark: true,
  dock: '#242220',
  dockCard: '#2F2B28',
};

export type Theme = typeof light;

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_SETTING_KEY = 'theme';

export function parsePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Light, Dark or System (default); System follows the device and restyles at once. */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const ctx = useContext(ThemeContext);
  const preference = ctx?.preference ?? 'system';
  const dark =
    preference === 'system' ? scheme === 'dark' : preference === 'dark';
  return dark ? darkTheme : light;
}

export function useThemePreference(): ThemeContextValue {
  return (
    useContext(ThemeContext) ?? {
      preference: 'system',
      setPreference: () => {},
    }
  );
}

export const MIN_TOUCH = 48;
