import { useCallback, useEffect, useState } from 'react';
import { ACCENT_STORAGE_KEY, DEFAULT_ACCENT_COLOR } from '../data/themeSwatches';

function isValidHex(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color);
}

export function useAccentColor() {
  const [accentColor, setAccentColorState] = useState<string>(() => {
    const saved = localStorage.getItem(ACCENT_STORAGE_KEY);
    return saved && isValidHex(saved) ? saved : DEFAULT_ACCENT_COLOR;
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', accentColor);
    localStorage.setItem(ACCENT_STORAGE_KEY, accentColor);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', accentColor);
    }
  }, [accentColor]);

  const setAccentColor = useCallback((hex: string) => {
    if (isValidHex(hex)) {
      setAccentColorState(hex.toUpperCase());
    }
  }, []);

  return { accentColor, setAccentColor };
}
