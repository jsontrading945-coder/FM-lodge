const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const MAX_HERO_PHOTOS = 7;
const DEFAULTS = {
  hero_photos: [], // empty -> the site falls back to its built-in photos
  slogan: 'Stay Close To Nature Sleep In Comfort',
  footer_year: '', // empty -> the site shows the current year automatically
  contact_phone: '+255 700 000 000',
  location: 'Mkonze, Dodoma, Tanzania',
};

async function loadSettings() {
  const result = await pool.query('SELECT key, value FROM site_settings');
  const settings = { ...DEFAULTS };
  for (const row of result.rows) {
    if (row.key in DEFAULTS) settings[row.key] = row.value;
  }
  return settings;
}

// GET /api/settings - public, read by the guest site
router.get('/', async (req, res) => {
  try {
    res.json(await loadSettings());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

// PUT /api/settings - admin/controller; any subset of the keys
router.put('/', requireAuth(['admin', 'controller']), async (req, res) => {
  const body = req.body || {};
  const updates = {};

  if ('hero_photos' in body) {
    const photos = body.hero_photos;
    if (!Array.isArray(photos)) return res.status(400).json({ error: 'hero_photos must be a list of image links' });
    const cleaned = photos.map((p) => String(p).trim()).filter(Boolean);
    if (cleaned.length > MAX_HERO_PHOTOS) {
      return res.status(400).json({ error: `You can add a maximum of ${MAX_HERO_PHOTOS} homepage photos` });
    }
    if (cleaned.some((p) => !/^https?:\/\/\S+$/i.test(p) || p.length > 2000)) {
      return res.status(400).json({ error: 'Each photo must be a full link starting with http:// or https://' });
    }
    updates.hero_photos = cleaned;
  }
  if ('slogan' in body) {
    const v = String(body.slogan).trim();
    if (!v || v.length > 120) return res.status(400).json({ error: 'Slogan must be 1 to 120 characters' });
    updates.slogan = v;
  }
  if ('footer_year' in body) {
    const v = String(body.footer_year).trim();
    if (v.length > 20) return res.status(400).json({ error: 'Footer year is too long' });
    updates.footer_year = v;
  }
  if ('contact_phone' in body) {
    const v = String(body.contact_phone).trim();
    if (v.length > 30) return res.status(400).json({ error: 'Phone number is too long' });
    updates.contact_phone = v;
  }
  if ('location' in body) {
    const v = String(body.location).trim();
    if (v.length > 100) return res.status(400).json({ error: 'Location is too long' });
    updates.location = v;
  }

  try {
    for (const [key, value] of Object.entries(updates)) {
      await pool.query(
        `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, JSON.stringify(value)]
      );
    }
    res.json(await loadSettings());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

module.exports = router;
