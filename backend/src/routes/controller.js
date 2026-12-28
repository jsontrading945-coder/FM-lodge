const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// GET /api/controller/approvals?status=pending
router.get('/approvals', async (req, res) => {
  const status = req.query.status || 'pending';
  try {
    const result = await pool.query(
      'SELECT * FROM approval_requests WHERE status = $1 ORDER BY created_at DESC',
      [status]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch approval requests' });
  }
});

// PATCH /api/controller/approvals/:id/approve
router.patch('/approvals/:id/approve', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const reqResult = await client.query('SELECT * FROM approval_requests WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (reqResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Approval request not found' });
    }
    const request = reqResult.rows[0];
    const payload = request.payload;

    if (request.request_type === 'new_room') {
      const photos = (payload.photo_urls || []).slice(0, 7);
      await client.query(
        `INSERT INTO rooms (room_number, price, description, photo_urls, is_approved)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [payload.room_number, payload.price, payload.description || null, photos]
      );
    } else if (request.request_type === 'price_change') {
      await client.query(
        `UPDATE rooms SET price = $1, pending_price = NULL, updated_at = now() WHERE id = $2`,
        [payload.price, request.target_id]
      );
    } else if (request.request_type === 'remove_room') {
      await client.query('DELETE FROM rooms WHERE id = $1', [request.target_id]);
    }

    if (request.request_type === 'delete_order') {
      const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [request.target_id])).rows[0];
      if (o?.status === 'paid') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'Check the guest out first' });
      }
      if (o) {
        await client.query(
          `UPDATE orders SET deleted_at = now(), status = CASE WHEN status = 'ordered' THEN 'cancelled' ELSE status END WHERE id = $1`,
          [o.id]);
        await client.query(
          `UPDATE rooms SET status = 'free' WHERE id = $1
           AND NOT EXISTS (SELECT 1 FROM orders WHERE room_id = $1 AND status IN ('ordered','paid'))`, [o.room_id]);
      }
    }
    if (request.request_type === 'delete_customer') {
      const id = [request.target_id];
      const open = await client.query("SELECT 1 FROM orders WHERE customer_id = $1 AND status IN ('ordered','paid')", id);
      if (open.rows.length) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'This customer has an active booking' });
      }
      await client.query('UPDATE rooms SET likes_count = likes_count - 1 WHERE id IN (SELECT room_id FROM room_likes WHERE customer_id = $1)', id);
      await client.query('DELETE FROM room_likes WHERE customer_id = $1', id);
      await client.query('UPDATE feedback SET sender_name = NULL, sender_phone = NULL WHERE customer_id = $1', id);
      await client.query('UPDATE activity_log SET guest_name = NULL, guest_phone = NULL WHERE guest_phone = (SELECT phone_number FROM customers WHERE id = $1)', id);
      await client.query(
        `UPDATE customers SET full_name = NULL, phone_number = NULL, email = NULL, password_hash = NULL,
         google_id = NULL, avatar = NULL, has_account = FALSE, deleted_at = now() WHERE id = $1`, id);
      await client.query(`UPDATE approval_requests SET payload = '{"label":"Deleted customer"}' WHERE id = $1`, [request.id]);
    }

    if (['delete_order', 'delete_customer', 'remove_room'].includes(request.request_type)) {
      await client.query('INSERT INTO history (summary) VALUES ($1)', [
        `Approved: ${request.request_type.replace('_', ' ')}` + (payload.room_number ? `, room ${payload.room_number}` : ''),
      ]);
    }

    await client.query(
      `UPDATE approval_requests SET status = 'approved', reviewed_at = now() WHERE id = $1`,
      [req.params.id]
    );

    await client.query('COMMIT');
    res.json({ message: 'Approved' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Failed to approve request' });
  } finally {
    client.release();
  }
});

// PATCH /api/controller/approvals/:id/reject
router.patch('/approvals/:id/reject', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE approval_requests SET status = 'rejected', reviewed_at = now() WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Approval request not found' });

    // Clear any pending_price set on the room when a price change is rejected
    if (result.rows[0].request_type === 'price_change' && result.rows[0].target_id) {
      await pool.query('UPDATE rooms SET pending_price = NULL WHERE id = $1', [result.rows[0].target_id]);
    }

    res.json({ message: 'Rejected' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// GET /api/controller/rooms-overview - free vs occupied counts
router.get('/rooms-overview', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT status, COUNT(*) AS count FROM rooms GROUP BY status
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch rooms overview' });
  }
});

// GET /api/controller/profit - total revenue from room orders + service orders
router.get('/profit', async (req, res) => {
  try {
    const roomRevenue = await pool.query(
      `SELECT COALESCE(SUM(total_price), 0) AS total FROM orders WHERE status IN ('paid', 'completed') AND NOT revenue_reset`
    );
    const serviceRevenue = await pool.query(
      `SELECT COALESCE(SUM(total_price), 0) AS total FROM service_orders WHERE status = 'paid' AND NOT revenue_reset`
    );
    res.json({
      room_revenue: Number(roomRevenue.rows[0].total),
      service_revenue: Number(serviceRevenue.rows[0].total),
      total_revenue: Number(roomRevenue.rows[0].total) + Number(serviceRevenue.rows[0].total),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch profit data' });
  }
});

// GET /api/controller/traffic - visit counts (workers & customers entering/exiting)
router.get('/traffic', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT visitor_type, event_type, COUNT(*) AS count
      FROM site_visits
      GROUP BY visitor_type, event_type
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch traffic data' });
  }
});

// GET /api/controller/feedback - controller can also see feedback
router.get('/feedback', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT f.*, c.customer_code FROM feedback f
      LEFT JOIN customers c ON f.customer_id = c.id
      ORDER BY f.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

router.get('/activity', async (req, res) => {
  try {
    res.json((await pool.query('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200')).rows);
  } catch {
    res.status(500).json({ error: 'Failed to load activity' });
  }
});

router.delete('/activity/:id', async (req, res) => {
  try {
    await pool.query(
      `WITH gone AS (DELETE FROM activity_log WHERE id = $1 RETURNING *)
       INSERT INTO history (summary)
       SELECT 'Deleted activity: ' || COALESCE(staff_name, username) || ' (' || role || ')' ||
         COALESCE(', room ' || room_number, '') || ', ' || to_char(created_at AT TIME ZONE 'Africa/Dar_es_Salaam', 'DD Mon HH24:MI')
       FROM gone`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete' });
  }
});

router.post('/reset-revenue', async (req, res) => {
  try {
    await pool.query(`
      WITH o AS (UPDATE orders SET revenue_reset = TRUE
          WHERE status IN ('paid','completed') AND NOT revenue_reset RETURNING total_price),
        s AS (UPDATE service_orders SET revenue_reset = TRUE
          WHERE status = 'paid' AND NOT revenue_reset RETURNING total_price)
      INSERT INTO history (summary)
      SELECT 'Revenue reset. Total was TZS ' || SUM(total_price)
      FROM (SELECT * FROM o UNION ALL SELECT * FROM s) x HAVING SUM(total_price) > 0`);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not reset revenue' });
  }
});

router.delete('/rejected/:id', async (req, res) => {
  try {
    await pool.query(`
      WITH gone AS (DELETE FROM approval_requests WHERE id = $1 AND status IN ('approved', 'rejected') RETURNING *)
      INSERT INTO history (summary)
      SELECT initcap(status) || ' ' || replace(request_type, '_', ' ') || ', room ' ||
        COALESCE(payload->>'room_number', (SELECT room_number FROM rooms WHERE id = gone.target_id), '?') ||
        COALESCE(', TZS ' || (payload->>'price'), '') FROM gone`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete request' });
  }
});

router.get('/history', async (req, res) => {
  try {
    res.json((await pool.query('SELECT * FROM history ORDER BY id DESC')).rows);
  } catch {
    res.status(500).json({ error: 'Could not load history' });
  }
});

router.delete('/history/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM history WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete' });
  }
});

module.exports = router;
