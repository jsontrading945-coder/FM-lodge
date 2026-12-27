import { useEffect, useState } from 'react';
import { api } from '../api';

export default function History() {
  const [rows, setRows] = useState([]);
  const load = () => api.getHistory().then(setRows).catch((e) => window.alert(e.message));
  useEffect(() => { load(); }, []);

  return (
    <div className="fade-in">
      <div className="page-head"><h1>History</h1></div>
      <div className="card table-card">
        <table className="data-table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.summary}</td>
                <td><button className="btn btn-outline btn-sm" onClick={async () => {
                  if (!window.confirm('Delete this history entry?')) return;
                  try { await api.deleteHistory(r.id); load(); }
                  catch (e) { window.alert(e.message); }
                }}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="state-msg">No history yet.</p>}
      </div>
    </div>
  );
}
