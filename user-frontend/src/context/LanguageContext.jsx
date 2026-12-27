import { createContext, useContext, useEffect, useState } from 'react';
import { storage } from '../utils/storage';
import SW from './swahili';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => storage.get('fm_lang_v2') || 'sw');

  useEffect(() => {
    document.documentElement.lang = lang;
    storage.set('fm_lang_v2', lang);
  }, [lang]);

  const toggleLang = () => setLang((l) => (l === 'en' ? 'sw' : 'en'));
  const t = (text) => (lang === 'sw' && SW[text]) || text;

  return <LanguageContext.Provider value={{ lang, toggleLang, t }}>{children}</LanguageContext.Provider>;
}

export const useLang = () => useContext(LanguageContext);
