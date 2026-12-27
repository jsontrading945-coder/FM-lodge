import { useState } from 'react';
import { api } from '../api';

export async function uploadImage(file) {
  const s = await api.getUploadSignature();
  const form = new FormData();
  Object.entries({ file, api_key: s.apiKey, timestamp: s.timestamp, folder: s.folder, signature: s.signature })
    .forEach(([k, v]) => form.append(k, v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`, { method: 'POST', body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Upload failed');
  return { url: data.secure_url, public_id: data.public_id };
}

export default function ImageUpload({ onUploaded }) {
  const [status, setStatus] = useState('');

  const handleFile = async (e) => {
    const input = e.target;
    if (!input.files[0]) return;
    setStatus('Uploading…');
    try {
      const picture = await uploadImage(input.files[0]);
      await api.addMedia(picture);
      onUploaded(picture.url);
      setStatus('');
    } catch (err) {
      setStatus(err.message);
    }
    input.value = '';
  };

  return (
    <div>
      <input type="file" accept="image/*" onChange={handleFile} />
      {status && <small>{status}</small>}
    </div>
  );
}
