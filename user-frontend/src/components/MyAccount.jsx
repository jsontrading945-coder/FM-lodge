import { useEffect, useState } from 'react';
import { useCustomer } from '../context/CustomerContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../api';

const shrink = async (file) => {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 200;
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 200, 200);
  return canvas.toDataURL('image/jpeg', 0.8);
};

export default function MyAccount() {
  const { customer, updateProfile } = useCustomer();
  const { t } = useLang();
  const [name, setName] = useState(customer.full_name || '');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('');
  const [note, setNote] = useState('');
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (customer.token) api.myMessages(customer.token).then(setMessages).catch(() => {});
  }, [customer.token]);

  if (!customer.token) return <p>{t('Sign out and sign in again to edit your account.')}</p>;

  const save = async (e) => {
    e.preventDefault();
    try {
      await updateProfile({ full_name: name, password, avatar });
      setPassword('');
      setNote(t('Saved'));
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
        <label className="modal-field">
          <span>{t('Profile picture')}</span>
          <input type="file" accept="image/*" onChange={async (e) => e.target.files[0] && setAvatar(await shrink(e.target.files[0]))} />
        </label>
        <button className="btn btn-primary">{t('Save')}</button>
        {note && <p>{note}</p>}
      </form>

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
