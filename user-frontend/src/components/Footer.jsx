import { useLang } from '../context/LanguageContext';
import { Phone, MapPin } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import './Footer.css';

export default function Footer() {
  const { t } = useLang();
  const { footer_year, contact_phone, location } = useSettings();
  const year = footer_year || new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <span className="navbar-brand-mark">FM</span>
          <div>
            <p className="footer-name">FM Lodge</p>
            <p className="footer-tag">{t("Rest well, stay well.")}</p>
          </div>
        </div>

        <div className="footer-contact">
          <span><Phone size={15} /> {contact_phone}</span>
          <span><MapPin size={15} /> {location}</span>
        </div>

        <p className="footer-copy">&copy; {year} FM Lodge. {t("All rights reserved.")}</p>
      </div>
    </footer>
  );
}
