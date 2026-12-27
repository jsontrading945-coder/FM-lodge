import { useLang } from '../context/LanguageContext';
import { useState } from 'react';
import { UserRound, Phone, Mail, Lock, LogOut } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import GoogleSignIn from '../components/GoogleSignIn';
import MyAccount from '../components/MyAccount';
import { useReveal } from '../hooks/useReveal';
import './Profile.css';

export default function Profile() {
  const { t } = useLang();
  const { customer, identify, register, loginWithGoogle, logout } = useCustomer();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('identify');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useReveal();

  const handleIdentify = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const r = await identify(phone, name, undefined, password);
      if (r.locked) setError('Enter your password to sign in');
    } catch (err) {
      setError(err.message || 'Could not identify you. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ phone_number: phone, full_name: name, email, password });
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (customer) {
    return (
      <div ref={containerRef}>
        <section className="page-banner">
          <div className="container">
            <p className="eyebrow">{t("Your account")}</p>
            <h1>{t("Profile")}</h1>
          </div>
        </section>

        <section className="section">
          <div className="container profile-card-wrap">
            <div className="profile-card reveal">
              <div className="profile-avatar">
                {customer.avatar
                  ? <img src={customer.avatar} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%' }} />
                  : <UserRound size={28} />}
              </div>
              <h2>{customer.full_name || t(t("Guest"))}</h2>
              <p className="profile-code">ID: {customer.customer_code}</p>

              {customer.phone_number && (
                <div className="profile-detail">
                  <Phone size={16} /> {customer.phone_number}
                </div>
              )}
              {customer.email && (
                <div className="profile-detail">
                  <Mail size={16} /> {customer.email}
                </div>
              )}

              <MyAccount />

              <button className="btn btn-secondary profile-logout" onClick={logout}>
                <LogOut size={15} /> {t("Sign out")}
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div ref={containerRef}>
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow">{t("Identify yourself")}</p>
          <h1>{t("Profile")}</h1>
        </div>
      </section>

      <section className="section">
        <div className="container profile-form-wrap">
          <div className="profile-form-card reveal">
            <div className="profile-mode-switch">
              <button
                className={mode === 'identify' ? 'is-active' : ''}
                onClick={() => setMode('identify')}
              >
                {t("Quick check-in")}
              </button>
              <button className={mode === 'register' ? 'is-active' : ''} onClick={() => setMode('register')}>
                {t("Create account")}
              </button>
            </div>

            <GoogleSignIn onCredential={handleGoogle} onError={setError} />

            {mode === 'identify' ? (
              <form onSubmit={handleIdentify}>
                <p className="profile-form-hint">
                  {t("Creating an account is optional. Enter your phone number to get a guest ID and start ordering.")}
                </p>
                <label className="modal-field">
                  <span><Phone size={14} /> {t("Phone number")}</span>
                  <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </label>
                <label className="modal-field">
                  <span><UserRound size={14} /> {t("Name (optional)")}</span>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="modal-field">
                  <span><Lock size={14} /> {t('Password (only if you set one)')}</span>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                {error && <p className="modal-error">{t(error)}</p>}
                <button className="btn btn-primary profile-submit" disabled={submitting}>
                  {submitting ? t(t("Please wait…")) : t(t("Continue"))}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister}>
                <label className="modal-field">
                  <span><Phone size={14} /> {t("Phone number")}</span>
                  <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </label>
                <label className="modal-field">
                  <span><UserRound size={14} /> {t("Full name")}</span>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="modal-field">
                  <span><Mail size={14} /> {t('Email (optional)')}</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                <label className="modal-field">
                  <span><Lock size={14} /> {t("Password")}</span>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                {error && <p className="modal-error">{t(error)}</p>}
                <button className="btn btn-primary profile-submit" disabled={submitting}>
                  {submitting ? t(t(t("Please wait…"))) : t('Create account')}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
