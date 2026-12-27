const router = require('express').Router();
const crypto = require('crypto');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth(['admin', 'controller']));
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e);
  res.status(500).json({ error: 'Picture action failed' });
});

async function destroy(publicId) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto.createHash('sha1')
    .update(`public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest('hex');
  await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/destroy`, {
    method: 'POST',
    body: new URLSearchParams({ public_id: publicId, timestamp, signature, api_key: process.env.CLOUDINARY_API_KEY }),
  });
}

router.get('/', wrap(async (req, res) => {
  res.json((await pool.query('SELECT * FROM media ORDER BY created_at DESC')).rows);
}));

router.post('/', wrap(async (req, res) => {
  const r = await pool.query('INSERT INTO media (url, public_id) VALUES ($1, $2) RETURNING *',
    [req.body.url, req.body.public_id]);
  res.status(201).json(r.rows[0]);
}));

router.put('/:id', wrap(async (req, res) => {
  const old = (await pool.query('SELECT * FROM media WHERE id = $1', [req.params.id])).rows[0];
  if (!old) return res.status(404).json({ error: 'Not found' });
  const { url, public_id } = req.body;
  await pool.query('UPDATE media SET url = $1, public_id = $2 WHERE id = $3', [url, public_id, old.id]);
  await pool.query('UPDATE rooms SET photo_urls = array_replace(photo_urls, $1, $2)', [old.url, url]);
  await pool.query('UPDATE news_posts SET photo_url = $2 WHERE photo_url = $1', [old.url, url]);
  await pool.query('UPDATE services SET photo_url = $2 WHERE photo_url = $1', [old.url, url]);
  await pool.query(`UPDATE site_settings SET value = replace(value::text, $1::text, $2::text)::jsonb WHERE key = 'hero_photos'`, [old.url, url]);
  await destroy(old.public_id);
  res.json({ ok: true });
}));

router.delete('/:id', wrap(async (req, res) => {
  const r = await pool.query('DELETE FROM media WHERE id = $1 RETURNING *', [req.params.id]);
  if (r.rows[0]) await destroy(r.rows[0].public_id);
  res.json({ ok: true });
}));

module.exports = router;
