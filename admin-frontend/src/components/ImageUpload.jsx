import { useState } from 'react';
import { api } from '../api';

export default function ImageUpload({ onUploaded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const s = await api.getUploadSignature();
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', s.apiKey);
      form.append('timestamp', s.timestamp);
      form.append('folder', s.folder);
      form.append('signature', s.signature);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Upload failed');
      onUploaded(data.secure_url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      input.value = '';
    }
  };

  return (
    <div>
      <input type="file" accept="image/*" onChange={handleFile} disabled={busy} />
      {busy && <small>Uploading…</small>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
