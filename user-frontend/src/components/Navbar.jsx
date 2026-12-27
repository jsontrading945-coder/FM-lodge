import { useLang } from '../context/LanguageContext';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Sun, Moon, Menu, X, UserRound } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../api';
import './Navbar.css';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/services', label: 'Rooms' },
  { to: '/news', label: 'News & Updates' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const { t, lang, toggleLang } = useLang();
  const { theme, toggleTheme } = useTheme();
  const { customer } = useCustomer();
  const [open, setOpen] = useState(false);
  const [dot, setDot] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    if (!customer?.token) return setDot(false);
    api.myMessages(customer.token).then((list) => {
      const replies = list.filter((m) => m.admin_response).length;
      if (pathname === '/profile') localStorage.setItem('fm_seen', replies);
      setDot(replies > Number(localStorage.getItem('fm_seen') || 0));
    }).catch(() => {});
  }, [pathname, customer?.token]);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <NavLink to="/" className="navbar-brand" onClick={() => setOpen(false)}>
          <span className="navbar-brand-mark">FM</span>
          <span className="navbar-brand-text">FM Lodge</span>
        </NavLink>

        <nav className={`navbar-links ${open ? 'is-open' : ''}`}>
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => `navbar-link ${isActive ? 'is-active' : ''}`}
              onClick={() => setOpen(false)}
            >
              {t(link.label)}
            </NavLink>
          ))}
          <NavLink
            to="/profile"
            className={({ isActive }) => `navbar-link navbar-profile ${isActive ? 'is-active' : ''}`}
            onClick={() => setOpen(false)}
          >
            <UserRound size={16} strokeWidth={2} />
            {customer ? customer.customer_code : t('Profile')}
            {dot && <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: 'red' }} />}
          </NavLink>
        </nav>

        <div className="navbar-actions">
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="theme-toggle lang-toggle" onClick={toggleLang} aria-label={t('Change language')}>
            {lang === 'en' ? 'SW' : 'EN'}
          </button>
          <button className="navbar-burger" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            {open ? <X size={22} /> : <Menu size={22} />}
            {dot && <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: 'red' }} />}
          </button>
        </div>
      </div>
    </header>
  );
}
