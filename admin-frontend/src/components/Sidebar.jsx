import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutGrid, BedDouble, Users, ClipboardList, MessageSquare, Newspaper, SlidersHorizontal, LogOut, KeyRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import './Sidebar.css';

const loadDots = async () => {
  const [orders, feedback] = await Promise.all([api.getOrders(), api.getFeedback()]);
  return {
    '/orders': orders.some((o) => o.status === 'ordered'),
    '/feedback': feedback.some((f) => !f.admin_response),
  };
};

const LINKS = [
  { to: '/', label: 'Overview', icon: LayoutGrid },
  { to: '/rooms', label: 'Rooms', icon: BedDouble },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/orders', label: 'Orders', icon: ClipboardList },
  { to: '/feedback', label: 'Feedback', icon: MessageSquare },
  { to: '/news', label: 'News & Updates', icon: Newspaper },
  { to: '/media', label: 'Pictures', icon: Newspaper },
  { to: '/settings', label: 'Site settings', icon: SlidersHorizontal },
];

export default function Sidebar({ isOpen, onClose }) {
  const { account, logout } = useAuth();
  const [dots, setDots] = useState({});
  const { pathname } = useLocation();
  useEffect(() => {
    const check = () => loadDots().then(setDots).catch(() => {});
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [pathname]);

  return (
    <>
      <div className={`sidebar-backdrop ${isOpen ? 'is-open' : ''}`} onClick={onClose} />

      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">FM</span>
          <div>
            <p className="brand-title">FM Lodge</p>
            <p className="brand-sub">Admin Panel</p>
          </div>
          <button className="mobile-menu-btn sidebar-close-btn" onClick={onClose} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}
              onClick={onClose}
            >
              <link.icon size={18} strokeWidth={1.8} />
              {link.label}
              {dots[link.to] && <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'red', marginLeft: 'auto' }} />}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {account && <p className="sidebar-account">Signed in as {account.full_name || account.username}</p>}
          <NavLink to="/account" className="sidebar-link" onClick={onClose}>
            <KeyRound size={18} strokeWidth={1.8} /> My account
          </NavLink>
          <button className="sidebar-link sidebar-logout" onClick={logout}>
            <LogOut size={18} strokeWidth={1.8} /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
