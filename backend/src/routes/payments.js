const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const selcom = require('../lib/selcom');

const FAILED_STATES = ['CANCELLED', 'USERCANCELLED', 'REJECTED', 'EXPIRED', 'FAILED'];

// Marks the booking paid. A pre-order does not touch the room's current status.
async function applyPaid(client, orderId) {
  const order = await client.query(
    `UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'ordered' RETURNING *`,
    [orderId]
  );
  if (order.rows.length && order.rows[0].order_type === 'now' && order.rows[0].room_id) {
    await client.query(`UPDATE rooms SET status = 'paid', updated_at = now() WHERE id = $1`, [order.rows[0].room_id]);
  }
}

// Asks Selcom (authenticated with our own keys) what really happened, then records it.
// Never trusts the browser or the webhook body for the outcome.
async function syncPayment(payment) {
  if (payment.status !== 'pending') return payment;

  const r = await selcom.orderStatus(payment.gateway_order_id);
  const info = Array.isArray(r.data) ? r.data[0] : null;
  const gatewayStatus = info && info.payment_status;
  if (!gatewayStatus) return payment;

  let status = 'pending';
  if (gatewayStatus === 'COMPLETED') status = 'paid';
  else if (FAILED_STATES.includes(gatewayStatus)) status = 'failed';

  if (status === 'pending') {
    await pool.query('UPDATE payments SET gateway_status = $1, updated_at = now() WHERE id = $2', [gatewayStatus, payment.id]);
    return { ...payment, gateway_status: gatewayStatus };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE payments SET status = $1, gateway_status = $2, gateway_reference = $3, channel = $4, updated_at = now()
       WHERE id = $5 AND status = 'pending' RETURNING *`,
      [status, gatewayStatus, info.reference || null, info.channel || null, payment.id]
    );
    if (updated.rows.length && status === 'paid') await applyPaid(client, payment.order_id);
    await client.query('COMMIT');
    return updated.rows[0] || { ...payment, status };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// POST /api/payments/initiate  { order_id, phone? }
// Sends a mobile-money PIN prompt to the customer's phone for a room order.
router.post('/initiate', async (req, res) => {
  const { order_id, phone } = req.body || {};
  if (!order_id) return res.status(400).json({ error: 'order_id is required' });
  if (!selcom.isConfigured()) {
    return res.status(503).json({ error: 'Online payment is not available yet. Please pay at the front desk.' });
  }

  let msisdn;
  try {
    const found = await pool.query(
      `SELECT o.*, c.full_name, c.email, c.phone_number, c.customer_code
       FROM orders o LEFT JOIN customers c ON o.customer_id = c.id WHERE o.id = $1`,
      [order_id]
    );
    if (!found.rows.length) return res.status(404).json({ error: 'Order not found' });
    const order = found.rows[0];
    if (order.status !== 'ordered') return res.status(400).json({ error: 'This order is already paid or closed' });

    try {
      msisdn = selcom.toMsisdn(phone || order.phone_number);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }

    const gatewayOrderId = `FM${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
    const amount = Number(order.total_price);
    const inserted = await pool.query(
      `INSERT INTO payments (order_id, gateway_order_id, phone, amount) VALUES ($1, $2, $3, $4) RETURNING id`,
      [order.id, gatewayOrderId, msisdn, amount]
    );
    const paymentId = inserted.rows[0].id;
    const markFailed = (why) =>
      pool.query(`UPDATE payments SET status = 'failed', gateway_status = $1, updated_at = now() WHERE id = $2`, [why, paymentId]);

    const created = await selcom.createOrder({
      orderId: gatewayOrderId,
      name: order.full_name || order.customer_code || 'FM Lodge guest',
      email: order.email || process.env.SELCOM_FALLBACK_EMAIL || 'guest@fmlodge.example',
      phone: msisdn,
      amount,
      remarks: 'FM Lodge room booking',
    });
    if (!selcom.succeeded(created)) {
      await markFailed('CREATE_FAILED');
      return res.status(502).json({ error: created.message || 'The payment provider could not start this payment' });
    }

    const pushed = await selcom.walletPayment({ transId: `${gatewayOrderId}T`, orderId: gatewayOrderId, msisdn });
    if (!selcom.succeeded(pushed)) {
      await markFailed('PUSH_FAILED');
      return res.status(502).json({ error: pushed.message || 'Could not send the payment request to your phone' });
    }

    res.status(202).json({
      payment_id: paymentId,
      status: 'pending',
      message: 'Check your phone and enter your mobile-money PIN to approve the payment.',
    });
  } catch (err) {
    console.error('Payment initiate failed:', err.message);
    res.status(502).json({ error: 'Could not reach the payment provider. Please try again.' });
  }
});

// GET /api/payments/status/:orderId  -> { status: none | pending | paid | failed }
router.get('/status/:orderId', async (req, res) => {
  try {
    const order = await pool.query('SELECT status FROM orders WHERE id = $1', [req.params.orderId]);
    if (!order.rows.length) return res.status(404).json({ error: 'Order not found' });
    if (order.rows[0].status === 'paid') return res.json({ status: 'paid' });

    const latest = await pool.query(
      'SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
      [req.params.orderId]
    );
    if (!latest.rows.length) return res.json({ status: 'none' });

    let payment = latest.rows[0];
    if (payment.status === 'pending' && selcom.isConfigured()) {
      try {
        payment = await syncPayment(payment);
      } catch (err) {
        console.error('Payment status check failed:', err.message);
      }
    }
    res.json({ status: payment.status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to check payment status' });
  }
});

// POST /api/payments/webhook - Selcom calls this when a payment finishes.
// The body is only used to find which payment to re-check; the real status
// is fetched from Selcom with our own credentials.
router.post('/webhook', async (req, res) => {
  try {
    const gatewayOrderId = req.body && req.body.order_id;
    if (gatewayOrderId && selcom.isConfigured()) {
      const found = await pool.query('SELECT * FROM payments WHERE gateway_order_id = $1', [String(gatewayOrderId)]);
      if (found.rows.length) await syncPayment(found.rows[0]);
    }
  } catch (err) {
    console.error('Webhook handling failed:', err.message);
  }
  res.json({ received: true });
});

module.exports = router;
