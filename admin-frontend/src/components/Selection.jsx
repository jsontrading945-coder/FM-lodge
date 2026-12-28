import { useState } from 'react';

export function useSelection(rows) {
  const [picked, setPicked] = useState([]);
  const ids = rows.map((r) => r.id);
  const chosen = picked.filter((id) => ids.includes(id));

  const box = (id) => (
    <input type="checkbox" checked={chosen.includes(id)}
      onChange={() => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])} />
  );

  const bar = (action, done, label = 'Delete selected') => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', margin: '8px 0' }}>
      <label>
        <input type="checkbox" checked={ids.length > 0 && chosen.length === ids.length}
          onChange={(e) => setPicked(e.target.checked ? ids : [])} /> Select all
      </label>
      <button className="btn btn-outline btn-sm" disabled={!chosen.length} onClick={async () => {
        if (!window.confirm(`${label}: ${chosen.length} item(s)?`)) return;
        const errors = [];
        for (const id of chosen) {
          try { await action(id); } catch (e) { errors.push(e.message); }
        }
        setPicked([]);
        window.alert(`${chosen.length - errors.length} done` + (errors.length ? `, ${errors.length} failed: ${errors[0]}` : ''));
        done();
      }}>{label} ({chosen.length})</button>
    </div>
  );

  return { box, bar };
}
