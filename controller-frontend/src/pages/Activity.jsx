import { useEffect, useState } from 'react';
import { api } from '../api';

const NAMES = {
  'POST /api/admin/rooms': 'Submitted a new room',
  'PATCH /api/admin/rooms/:id/price': 'Requested a price change',
  'PATCH /api/admin/rooms/:id': 'Edited a room',
  'DELETE /api/admin/rooms/:id': 'Requested room removal',
  'PATCH /api/feedback/:id/respond': 'Replied to a guest',
  'PATCH /api/orders/:id/pay': 'Marked an order paid',
  'PATCH /api/orders/:id/complete': 'Completed an order',
  'POST /api/news': 'Posted news',
  'PUT /api/settings': 'Changed site settings',
};

export default function Activity() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.getActivity().then(setRows).catch((e) => window.alert(e.message)); }, []);

  return (
    <div className="fade-in">
      <div className="page-head"><h1>Activity</h1></div>
      <div className="card table-card">
        <table className="data-table">
          <thead><tr><th>When</th><th>Who</th><th>Role</th><th>Action</th><th>Room</th><th>Guest</th><th>Contact</th><th>Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.staff_name || r.username}</td>
                <td>{r.role === 'admin' ? 'Admin' : 'Controller'}</td>
                <td>{NAMES[r.action] || r.action}</td>
                <td>{r.room_number || '—'}</td>
                <td>{r.guest_name || '—'}</td>
                <td>{r.guest_phone || '—'}</td>
                <td>{r.details === '{}' ? '' : r.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
