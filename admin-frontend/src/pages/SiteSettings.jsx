import { useEffect, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { api } from '../api';
import ImageUpload from '../components/ImageUpload';

const MAX_PHOTOS = 7;

export default function SiteSettings() {
  const [photos, setPhotos] = useState(['']);
  const [slogan, setSlogan] = useState('');
  const [year, setYear] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        setPhotos(s.hero_photos && s.hero_photos.length ? s.hero_photos : ['']);
        setSlogan(s.slogan || '');
        setYear(s.footer_year || '');
        setPhone(s.contact_phone || '');
        setLocation(s.location || '');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const updatePhoto = (i, value) => setPhotos((list) => list.map((p, idx) => (idx === i ? value : p)));
  const addPhoto = () => photos.length < MAX_PHOTOS && setPhotos((list) => [...list, '']);
  const removePhoto = (i) => setPhotos((list) => (list.length > 1 ? list.filter((_, idx) => idx !== i) : ['']));

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      await api.saveSettings({
        hero_photos: photos.map((p) => p.trim()).filter(Boolean),
        slogan,
        footer_year: year,
        contact_phone: phone,
        location,
      });
      setSaved(true);
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="state-msg">Loading settings…</p>;

  const filled = photos.filter((p) => p.trim()).length;

  return (
    <div className="fade-in">
      <div className="page-head">
        <div>
          <p className="eyebrow">Guest website</p>
          <h1>Site settings</h1>
        </div>
      </div>

      <form onSubmit={handleSave}>
        <div className="card settings-card">
          <h3 className="account-title">Homepage photos ({filled}/{MAX_PHOTOS})</h3>
          <p className="settings-hint">
            These photos rotate automatically at the top of the guest homepage. Paste a link to each image
            (up to {MAX_PHOTOS}). Leave them all empty to use the default photos.
          </p>

          <div className="photo-input-list">
            {photos.map((url, i) => (
              <div key={i} className="photo-input-row settings-photo-row">
                {url.trim() ? (
                  <img
                    className="settings-thumb"
                    src={url}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.style.visibility = 'hidden';
                    }}
                  />
                ) : (
                  <span className="settings-thumb settings-thumb-empty" />
                )}
                <input
                  type="url"
                  placeholder={`Photo link ${i + 1} (https://…)`}
                  value={url}
                  onChange={(e) => updatePhoto(i, e.target.value)}
                />
                <button type="button" className="icon-btn icon-btn-danger" onClick={() => removePhoto(i)} aria-label="Remove photo">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          {filled < MAX_PHOTOS && (
            <ImageUpload onUploaded={(url) => setPhotos((list) => [...list.filter((p) => p.trim()), url])} />
          )}

          {photos.length < MAX_PHOTOS && (
            <button type="button" className="btn btn-outline btn-sm" onClick={addPhoto}>
              <Plus size={14} /> Add another photo
            </button>
          )}
        </div>

        <div className="card settings-card">
          <h3 className="account-title">Footer &amp; contact</h3>
          <div className="settings-grid">
            <label className="field settings-wide">
              <span>Slogan</span>
              <input value={slogan} onChange={(e) => setSlogan(e.target.value)} maxLength={120} required />
            </label>
            <label className="field">
              <span>Year shown at the bottom of the site</span>
              <input value={year} onChange={(e) => setYear(e.target.value)} placeholder="e.g. 2026" maxLength={20} />
              <small className="settings-hint">Leave empty to always show the current year automatically.</small>
            </label>
            <label className="field">
              <span>Contact phone</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
            </label>
            <label className="field settings-wide">
              <span>Location</span>
              <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} />
            </label>
          </div>
        </div>

        {error && <p className="field-error">{error}</p>}
        {saved && <p className="account-success">Saved. The guest website now shows your changes.</p>}

        <button className="btn btn-primary" disabled={saving}>
          <Save size={16} /> {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}
