import { useEffect, useState } from 'react';
import { api } from '../api';
import ImageUpload, { uploadImage } from '../components/ImageUpload';
import { useSelection } from '../components/Selection';

export default function Media() {
  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');
  const sel = useSelection(items);
  const load = () => api.getMedia().then(setItems).catch((e) => setNote(e.message));
  useEffect(() => { load(); }, []);

  const run = async (action, done) => {
    try {
      await action();
      setNote(done);
      load();
    } catch (e) {
      setNote(e.message);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-head"><h1>Pictures</h1></div>
      <ImageUpload onUploaded={load} />
      {sel.bar((id) => api.deleteMedia(id), load)}
      <p>{note}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
        {items.map((m) => (
          <div key={m.id} className="card" style={{ padding: 8 }}>
            {sel.box(m.id)}
            <img src={m.url} alt="" style={{ width: '100%', height: 120, objectFit: 'cover' }} />
            <details>
              <summary style={{ listStyle: 'none', textAlign: 'right', cursor: 'pointer', fontSize: 22 }}>⋮</summary>
              <button className="btn btn-outline btn-sm"
                onClick={() => run(() => navigator.clipboard.writeText(m.url), 'Path copied')}>Copy path</button>
              <label className="btn btn-outline btn-sm">
                Replace
                <input type="file" accept="image/*" hidden onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) run(async () => api.replaceMedia(m.id, await uploadImage(file)), 'Picture replaced');
                }} />
              </label>
              <button className="btn btn-outline btn-sm"
                onClick={() => window.confirm('Delete? Pages using this picture will lose it.') &&
                  run(() => api.deleteMedia(m.id), 'Deleted')}>Delete</button>
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
