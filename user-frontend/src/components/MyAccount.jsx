import { useEffect, useState } from 'react';
import { useCustomer } from '../context/CustomerContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../api';

export default function MyAccount() {
  const { customer, updateProfile, logout } = useCustomer();
  const { t } = useLang();
  const [name, setName] = useState(customer.full_name || '');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (customer.token) api.myMessages(customer.token).then(setMessages).catch(() => {});
  }, [customer.token]);

  if (!customer.token) return <p>{t('Sign out and sign in again to edit your account.')}</p>;

  const save = async (e) => {
    e.preventDefault();
    try {
      await updateProfile({ full_name: name, password });
      setPassword('');
      setNote(t('Saved'));
    } catch (err) {
      setNote(t(err.message));
    }
  };

  const remove = async () => {
    if (!window.confirm(t('Delete your account? This cannot be undone.'))) return;
    try {
      await api.deleteMe(customer.token);
      logout();
    } catch (err) {
      setNote(t(err.message));
    }
  };

  return (
    <div style={{ textAlign: 'left', marginTop: 24 }}>
      <form onSubmit={save}>
        <h3>{t('Edit account (optional)')}</h3>
        <label className="modal-field">
          <span>{t('Full name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="modal-field">
          <span>{t('New password')}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn btn-primary">{t('Save')}</button>
        {note && <p>{note}</p>}
      </form>
      <button type="button" className="btn btn-secondary" onClick={remove}>{t('Delete account')}</button>

      <h3 style={{ marginTop: 24 }}>{t('My messages')}</h3>
      {messages.length === 0 && <p>{t('No messages yet.')}</p>}
      {messages.map((m) => (
        <div key={m.id} style={{ borderTop: '1px solid var(--color-line)', padding: '10px 0' }}>
          <p>{m.message}</p>
          <p><strong>{t('Reply')}:</strong> {m.admin_response || t('Waiting for reply')}</p>
        </div>
      ))}
    </div>
  );
}
