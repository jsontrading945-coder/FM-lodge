const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { verifyGoogleCredential } = require('../lib/google');
const { signCustomer, normalizePhone } = require('../lib/customer');

router.use(async (req, res, next) => {
  const body = req.body || {};
  if (body.phone_number) {
    body.phone_number = normalizePhone(body.phone_number);
    if (!body.phone_number) return res.status(400).json({ error: 'Enter a valid phone number' });
  }
  if (req.path === '/register') {
    try {
      const found = await pool.query('SELECT password_hash FROM customers WHERE phone_number = $1', [body.phone_number]);
      if (found.rows[0]?.password_hash) return res.status(409).json({ error: 'Account already exists. Please sign in.' });
    } catch (err) {
      return res.status(500).json({ error: 'Please try again' });
    }
  }
  const send = res.json.bind(res);
  res.json = (row) => {
    if (!row || row.password_hash === undefined) return send(row);
    const { password_hash, ...safe } = row;
    const ok = !password_hash || req.path === '/google' ||
      (body.password && bcrypt.compareSync(body.password, password_hash));
    if (!ok) return send({ id: safe.id, customer_code: safe.customer_code, phone_number: safe.phone_number, locked: true });
    return send({ ...safe, has_password: !!password_hash, token: signCustomer(safe.id) });
  };
  next();
});

// Generates a simple human-friendly customer code like FM-0001
async function nextCustomerCode(client) {
  const result = await client.query('SELECT COUNT(*) FROM customers');
  const count = parseInt(result.rows[0].count, 10) + 1;
  return `FM-${String(count).padStart(4, '0')}`;
}

// POST /api/customers/identify
// Simple version of "every customer should have an ID when getting a
// service". Looks up an existing customer by phone, or creates a new
// guest ID on the spot. No password required at this step.
router.post('/identify', async (req, res) => {
  const { phone_number, full_name, customer_id } = req.body;
  if (!phone_number) return res.status(400).json({ error: 'phone_number is required' });

  const client = await pool.connect();
  try {
    // A guest who signed in with Google has no phone yet: attach it to that account.
    if (customer_id) {
      const me = await client.query('SELECT * FROM customers WHERE id = $1', [customer_id]);
      if (me.rows.length && !me.rows[0].phone_number) {
        const taken = await client.query('SELECT id FROM customers WHERE phone_number = $1', [phone_number]);
        if (!taken.rows.length) {
          const updated = await client.query(
            'UPDATE customers SET phone_number = $1 WHERE id = $2 RETURNING *',
            [phone_number, customer_id]
          );
          return res.json(updated.rows[0]);
        }
      }
    }

    const existing = await client.query('SELECT * FROM customers WHERE phone_number = $1', [phone_number]);
    if (existing.rows.length > 0) {
      return res.json(existing.rows[0]);
    }

    const code = await nextCustomerCode(client);
    const inserted = await client.query(
      `INSERT INTO customers (customer_code, phone_number, full_name, has_account)
       VALUES ($1, $2, $3, TRUE) RETURNING *`,
      [code, phone_number, full_name || null]
    );
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to identify customer' });
  } finally {
    client.release();
  }
});

// POST /api/customers/google  { credential }
// "Continue with Google": verifies Google's signed token, then finds or creates the guest.
router.post('/google', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({ error: 'Google sign-in is not set up yet' });
  }
  const { credential } = req.body || {};
  if (!credential) return res.status(400).json({ error: 'credential is required' });

  let profile;
  try {
    profile = await verifyGoogleCredential(credential);
  } catch {
    return res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
  }

  const client = await pool.connect();
  try {
    const byGoogle = await client.query('SELECT * FROM customers WHERE google_id = $1', [profile.sub]);
    if (byGoogle.rows.length) return res.json(byGoogle.rows[0]);

    if (profile.email && profile.email_verified) {
      const byEmail = await client.query('SELECT * FROM customers WHERE LOWER(email) = LOWER($1)', [profile.email]);
      if (byEmail.rows.length) {
        const linked = await client.query(
          'UPDATE customers SET google_id = $1, has_account = TRUE WHERE id = $2 RETURNING *',
          [profile.sub, byEmail.rows[0].id]
        );
        return res.json(linked.rows[0]);
      }
    }

    const code = await nextCustomerCode(client);
    const created = await client.query(
      `INSERT INTO customers (customer_code, full_name, email, google_id, has_account)
       VALUES ($1, $2, $3, $4, TRUE) RETURNING *`,
      [code, profile.name || null, profile.email || null, profile.sub]
    );
    res.status(201).json(created.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Google sign-in failed' });
  } finally {
    client.release();
  }
});

// POST /api/customers/register
// Optional account creation - email + password, or phone-only.
// "Continue with Google" is stubbed for now (see auth.js comment) and
// can be wired to real OAuth later without changing this shape.
router.post('/register', async (req, res) => {
  const { phone_number, full_name, email, password } = req.body;
  if (!phone_number) return res.status(400).json({ error: 'phone_number is required' });

  const client = await pool.connect();
  try {
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    const existing = await client.query('SELECT * FROM customers WHERE phone_number = $1', [phone_number]);

    if (existing.rows.length > 0) {
      const updated = await client.query(
        `UPDATE customers SET full_name = COALESCE($1, full_name), email = COALESCE($2, email),
         password_hash = COALESCE($3, password_hash), has_account = TRUE
         WHERE phone_number = $4 RETURNING *`,
        [full_name, email, passwordHash, phone_number]
      );
      return res.json(updated.rows[0]);
    }

    const code = await nextCustomerCode(client);
    const inserted = await client.query(
      `INSERT INTO customers (customer_code, phone_number, full_name, email, password_hash, has_account)
       VALUES ($1, $2, $3, $4, $5, TRUE) RETURNING *`,
      [code, phone_number, full_name || null, email || null, passwordHash]
    );
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to register customer' });
  } finally {
    client.release();
  }
});

// GET /api/customers - list (Admin use: see all customers currently in the hotel)
router.get('/', requireAuth(['admin', 'controller']), async (req, res) => {
  try {
    const result = await pool.query('SELECT id, customer_code, full_name, phone_number, email, has_account, created_at FROM customers WHERE deleted_at IS NULL ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

module.exports = router;
