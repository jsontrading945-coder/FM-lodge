const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { normalizePhone } = require('../lib/customer');

// POST /api/feedback - customer submits feedback (Contact tab)
router.post('/', async (req, res) => {
  const { full_name, phone_number, message } = req.body;
  const phone = normalizePhone(phone_number);
  if (!full_name?.trim() || !phone || !message?.trim())
    return res.status(400).json({ error: 'Name, valid phone number and message are required' });
  try {
    const c = await pool.query(
      `INSERT INTO customers (customer_code, phone_number, full_name, has_account)
       VALUES ((SELECT 'FM-' || lpad((COUNT(*) + 1)::text, 4, '0') FROM customers), $1, $2, TRUE)
       ON CONFLICT (phone_number) DO UPDATE SET full_name = COALESCE(customers.full_name, EXCLUDED.full_name)
       RETURNING id`,
      [phone, full_name.trim()] 
    );
    await pool.query(
      'INSERT INTO feedback (customer_id, message, sender_name, sender_phone) VALUES ($1, $2, $3, $4)',
      [c.rows[0].id, message.trim(), full_name.trim(), phone]
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// GET /api/feedback - admin reads all feedback (requires login)
router.get('/', requireAuth(['admin', 'controller']), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT f.*, c.customer_code, c.full_name, c.phone_number
      FROM feedback f
      LEFT JOIN customers c ON f.customer_id = c.id
      ORDER BY f.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// PATCH /api/feedback/:id/respond - admin responds to feedback (requires login)
router.patch('/:id/respond', requireAuth(['admin', 'controller']), async (req, res) => {
  const { admin_response } = req.body;
  if (!admin_response) return res.status(400).json({ error: 'admin_response is required' });

  try {
    const result = await pool.query(
      `UPDATE feedback SET admin_response = $1 WHERE id = $2 RETURNING *`,
      [admin_response, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Feedback not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to respond to feedback' });
  }
});

module.exports = router;
