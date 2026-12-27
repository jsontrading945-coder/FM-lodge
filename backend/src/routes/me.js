const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { requireCustomer, signCustomer } = require('../lib/customer');

router.use(requireCustomer);

router.patch('/', async (req, res) => {
  const { full_name, password, avatar } = req.body;
  if (password && password.length < 6) return res.status(400).json({ error: 'Password needs at least 6 characters' });
  if (avatar && (!avatar.startsWith('data:image/') || avatar.length > 80000))
    return res.status(400).json({ error: 'Picture is too large' });
  try {
    const hash = password ? await bcrypt.hash(password, 10) : null;
    const r = await pool.query(
      `UPDATE customers SET full_name = COALESCE($1, full_name), password_hash = COALESCE($2, password_hash),
       avatar = COALESCE($3, avatar) WHERE id = $4 RETURNING *`,
      [full_name || null, hash, avatar || null, req.customerId]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Account not found' });
    const { password_hash, ...safe } = r.rows[0];
    res.json({ ...safe, has_password: !!password_hash, token: signCustomer(safe.id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not save' });
  }
});

router.get('/messages', async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT id, message, admin_response, created_at FROM feedback WHERE customer_id = $1 ORDER BY created_at DESC',
      [req.customerId]
    );
    res.json(r.rows);
  } catch {
    res.status(500).json({ error: 'Could not load messages' });
  }
});

module.exports = router;
