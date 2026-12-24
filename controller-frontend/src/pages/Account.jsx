import { useState } from 'react';
import { Lock, User, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export default function Account() {
  const { account, updateSession } = useAuth();

  const [username, setUsername] = useState(account?.username || '');
  const [fullName, setFullName] = useState(account?.full_name || '');
  const [email, setEmail] = useState(account?.email || '');
  const [profileError, setProfileError] = useState('');
  const [profileOk, setProfileOk] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwOk, setPwOk] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileOk('');
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({ username, full_name: fullName, email });
      updateSession(res.token, res.account);
      setUsername(res.account.username);
      setProfileOk('Profile saved. Use your new username the next time you sign in.');
    } catch (err) {
      setProfileError(err.message || 'Could not save your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwOk('');
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    setSavingPw(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setPwOk('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(err.message || 'Could not change password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-head">
        <div>
          <p className="eyebrow">Your account</p>
          <h1>Account settings</h1>
        </div>
      </div>

      <div className="card account-card">
        <h3 className="account-title">Username &amp; details</h3>
        <form onSubmit={saveProfile} className="account-form">
          <label className="field">
            <span><User size={14} /> Username</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              required
            />
          </label>
          <label className="field">
            <span><User size={14} /> Full name</span>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label className="field">
            <span><Mail size={14} /> Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {profileError && <p className="field-error">{profileError}</p>}
          {profileOk && <p className="account-success">{profileOk}</p>}
          <button className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save details'}
          </button>
        </form>
      </div>

      <div className="card account-card">
        <h3 className="account-title">Change password</h3>
        <form onSubmit={savePassword} className="account-form">
          <label className="field">
            <span><Lock size={14} /> Current password</span>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </label>
          <label className="field">
            <span><Lock size={14} /> New password</span>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required />
          </label>
          <label className="field">
            <span><Lock size={14} /> Confirm new password</span>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} required />
          </label>
          {pwError && <p className="field-error">{pwError}</p>}
          {pwOk && <p className="account-success">{pwOk}</p>}
          <button className="btn btn-primary" disabled={savingPw}>
            {savingPw ? 'Saving…' : 'Change password'}
          </button>
        </form>
      </div>
    </div>
  );
}
