import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

// Used until (or if) the server answers, so the site never renders empty.
const DEFAULTS = {
  slogan: 'Stay Close To Nature Sleep In Comfort',
  hero_photos: [],
  footer_year: '',
  contact_phone: '+255 700 000 000',
  location: 'Mkonze, Dodoma, Tanzania',
};

const SettingsContext = createContext(DEFAULTS);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULTS);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => setSettings({ ...DEFAULTS, ...s }))
      .catch(() => {});
  }, []);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}
