import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const DEFAULTS = {
  slogan: 'Stay Close To Nature Sleep In Comfort',
  hero_photos: null, // null means the server has not answered yet
  footer_year: '',
  contact_phone: '+255 700 000 000',
  location: 'Mkonze, Dodoma, Tanzania',
};

const SettingsContext = createContext(DEFAULTS);

const readSaved = () => {
  try {
    return JSON.parse(localStorage.getItem('fm_settings')) || {};
  } catch {
    return {};
  }
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...readSaved() }));

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        setSettings({ ...DEFAULTS, ...s });
        try { localStorage.setItem('fm_settings', JSON.stringify(s)); } catch { /* storage is full or blocked */ }
      })
      .catch(() => {});
  }, []);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}
