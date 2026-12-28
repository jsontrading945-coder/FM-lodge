import { useEffect, useState } from 'react';
import { api } from '../api';
import { useSelection } from '../components/Selection';

const NAMES = {
  'POST /api/admin/rooms': 'Submitted a new room',
  'POST /api/admin/deletions': 'Requested a deletion',
  'PATCH /api/admin/rooms/:id/price': 'Requested a price change',
  'PATCH /api/admin/rooms/:id': 'Edited a room',
  'DELETE /api/admin/rooms/:id': 'Requested room removal',
  'PATCH /api/controller/approvals/:id/approve': 'Approved',
  'PATCH /api/controller/approvals/:id/reject': 'Rejected',
  'DELETE /api/controller/rejected/:id': 'Deleted a rejected request',
  'DELETE /api/controller/history/:id': 'Deleted a history entry',
  'POST /api/controller/reset-revenue': 'Reset revenue',
  'PATCH /api/feedback/:id/respond': 'Replied to a guest',
  'PATCH /api/orders/:id/pay': 'Marked an order paid',
  'PATCH /api/orders/:id/complete': 'Checked out a guest',
};

const describe = (action) => {
  if (NAMES[action]) return NAMES[action];
  const [method, path = ''] = action.split(' ');
  const things = {
    media: 'a picture', admins: 'an admin account', news: 'a news post', rooms: 'a room',
    history: 'a history entry', rejected: 'a rejected request', feedback: 'a message',
    orders: 'an order', settings: 'settings', services: 'a service',
  };
  const key = path.split('/').reverse().find((part) => things[part]);
  const verb = { DELETE: 'Deleted', POST: 'Added', PUT: 'Changed', PATCH: 'Updated' }[method] || 'Changed';
  return `${verb} ${things[key] || 'something'}`;
};

export default function Activity() {
  const [rows, setRows] = useState([]);
  const sel = useSelection(rows);
  useEffect(() => { api.getActivity().then(setRows).catch((e) => window.alert(e.message)); }, []);

  const remove = async (id) => {
    if (!window.confirm('Delete this activity?')) return;
    try {
      await api.deleteActivity(id);
      setRows((list) => list.filter((r) => r.id !== id));
      window.alert('Activity deleted');
    } catch (e) {
      window.alert(e.message);
    }
  };

  return (
    <div className="fade-in">
      <div className="page-head"><h1>Activity</h1></div>
      <div className="card table-card">
        {sel.bar((id) => api.deleteActivity(id), () => api.getActivity().then(setRows))}
        <table className="data-table">
          <thead><tr><th></th><th>When</th><th>Who</th><th>Role</th><th>Action</th><th>Guest</th><th>Contact</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{sel.box(r.id)}</td>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.staff_name || r.username}</td>
                <td>{r.role === 'admin' ? 'Admin' : 'Controller'}</td>
                <td>{describe(r.action)}{r.room_number ? `: room ${r.room_number}` : ''}</td>
                <td>{r.guest_name || '—'}</td>
                <td>{r.guest_phone || '—'}</td>
                <td><button className="btn btn-outline btn-sm" onClick={() => remove(r.id)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
