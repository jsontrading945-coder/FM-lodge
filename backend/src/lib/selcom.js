const crypto = require('crypto');

function config() {
  return {
    baseUrl: (process.env.SELCOM_BASE_URL || 'https://apigw.selcommobile.com').replace(/\/+$/, ''),
    apiKey: process.env.SELCOM_API_KEY,
    apiSecret: process.env.SELCOM_API_SECRET,
    vendor: process.env.SELCOM_VENDOR,
  };
}

function isConfigured() {
  const c = config();
  return Boolean(c.apiKey && c.apiSecret && c.vendor);
}

// Selcom wants East Africa Time with an explicit offset, e.g. 2026-07-03T09:30:46+03:00
function eatTimestamp(now = new Date()) {
  return new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 19) + '+03:00';
}

// Digest = base64(HMAC-SHA256(secret, "timestamp=<ts>&field1=value1&field2=value2..."))
// Signed-Fields lists those same field names, in the same order.
function buildHeaders(fields, { apiKey, apiSecret }, now = new Date()) {
  const timestamp = eatTimestamp(now);
  const keys = Object.keys(fields);
  let data = `timestamp=${timestamp}`;
  for (const k of keys) data += `&${k}=${fields[k]}`;
  const digest = crypto.createHmac('sha256', apiSecret).update(data).digest('base64');
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `SELCOM ${Buffer.from(apiKey, 'ascii').toString('base64')}`,
    'Digest-Method': 'HS256',
    Digest: digest,
    Timestamp: timestamp,
    'Signed-Fields': keys.join(','),
  };
}

async function call(method, path, fields) {
  const c = config();
  if (!isConfigured()) throw new Error('Selcom is not configured');
  const headers = buildHeaders(fields, c);
  let url = `${c.baseUrl}${path}`;
  const init = { method, headers, signal: AbortSignal.timeout(20000) };
  if (method === 'GET') url += `?${new URLSearchParams(fields).toString()}`;
  else init.body = JSON.stringify(fields);

  const res = await fetch(url, init);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Selcom returned an unreadable response (HTTP ${res.status})`);
  }
}

const succeeded = (r) => r && (r.result === 'SUCCESS' || r.resultcode === '000');

// Accepts 0712345678, 712345678, +255712345678, 255712345678 -> 255712345678
function toMsisdn(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `255${d.slice(1)}`;
  else if (d.length === 9) d = `255${d}`;
  if (!/^255\d{9}$/.test(d)) throw new Error('Enter a valid Tanzanian mobile number, e.g. 0712 345 678');
  return d;
}

function createOrder({ orderId, name, email, phone, amount, remarks }) {
  const body = {
    vendor: config().vendor,
    order_id: orderId,
    buyer_email: email,
    buyer_name: name,
    buyer_phone: phone,
    amount: Math.round(amount),
    currency: 'TZS',
    buyer_remarks: remarks,
    merchant_remarks: remarks,
    no_of_items: 1,
  };
  if (process.env.PUBLIC_BACKEND_URL) {
    const hook = `${process.env.PUBLIC_BACKEND_URL.replace(/\/+$/, '')}/api/payments/webhook`;
    body.webhook = Buffer.from(hook).toString('base64');
  }
  return call('POST', '/v1/checkout/create-order-minimal', body);
}

// Pushes the mobile-money PIN prompt to the customer's phone.
function walletPayment({ transId, orderId, msisdn }) {
  return call('POST', '/v1/checkout/wallet-payment', { transid: transId, order_id: orderId, msisdn });
}

function orderStatus(orderId) {
  return call('GET', '/v1/checkout/order-status', { order_id: orderId });
}

module.exports = { isConfigured, buildHeaders, eatTimestamp, toMsisdn, succeeded, createOrder, walletPayment, orderStatus };
