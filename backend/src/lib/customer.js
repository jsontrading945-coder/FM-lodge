const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const { toMsisdn } = require('./selcom');

const SECRET = `${JWT_SECRET}:customer`; // customer tokens never work on staff routes
const signCustomer = (id) => jwt.sign({ id }, SECRET, { expiresIn: '30d' });

function requireCustomer(req, res, next) {
  try {
    req.customerId = jwt.verify((req.headers.authorization || '').slice(7), SECRET).id;
    next();
  } catch {
    res.status(401).json({ error: 'Please sign in again' });
  }
}

function normalizePhone(value) {
  const raw = String(value || '').trim();
  try {
    return `+${toMsisdn(raw)}`;
  } catch {
    const d = raw.replace(/\D/g, '');
    return raw.startsWith('+') && d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  }
}

module.exports = { signCustomer, requireCustomer, normalizePhone };