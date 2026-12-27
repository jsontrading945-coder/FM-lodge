const pool = require('../config/db');

let lastRun = 0;

async function autoCheckout() {
  if (Date.now() - lastRun < 60000) return; // at most once a minute
  lastRun = Date.now();
  await pool.query(`
    WITH due AS (
      SELECT id, ((COALESCE(check_in_date, (created_at AT TIME ZONE 'Africa/Dar_es_Salaam')::date)
        + stay_duration_nights) + TIME '10:00') AT TIME ZONE 'Africa/Dar_es_Salaam' AS leave_at
      FROM orders WHERE status = 'paid'
    ), done AS (
      UPDATE orders o SET status = 'completed', checked_out_at = due.leave_at
      FROM due WHERE o.id = due.id AND due.leave_at <= now()
      RETURNING o.id, o.room_id
    )
    UPDATE rooms r SET updated_at = now(), status = COALESCE(
      (SELECT status FROM orders x WHERE x.room_id = r.id AND x.status IN ('ordered', 'paid')
         AND x.id NOT IN (SELECT id FROM done) ORDER BY (x.status = 'paid') DESC LIMIT 1),
      'free')
    WHERE r.id IN (SELECT room_id FROM done)
  `);
}

module.exports = autoCheckout;
