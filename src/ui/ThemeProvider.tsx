import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SettingsStore } from '../domain/ports/SettingsStore';
import {
  THEME_SETTING_KEY,
  ThemeContext,
  parsePreference,
  type ThemePreference,
} from './theme';

/** Holds the theme choice and saves it, so a relaunch applies it (E03-REQ-08, 10). */
export function ThemeProvider({
  settings,
  children,
}: {
  settings?: SettingsStore | null;
  children: ReactNode;
}) {
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    if (!settings) {
      return;
    }
    let live = true;
    settings.getSetting(THEME_SETTING_KEY).then(
      v => live && setPref(parsePreference(v)),
      () => {}, // Unreadable: stay on System.
    );
    return () => {
      live = false;
    };
  }, [settings]);

  const setPreference = useCallback(
    (p: ThemePreference) => {
      setPref(p);
      settings?.setSetting(THEME_SETTING_KEY, p).catch(() => {});
    },
    [settings],
  );

  const value = useMemo(
    () => ({ preference, setPreference }),
    [preference, setPreference],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}
