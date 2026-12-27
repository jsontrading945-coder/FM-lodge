import { useEffect, useState } from 'react';
import RoomCard from '../components/RoomCard';
import OrderModal from '../components/OrderModal';
import { api } from '../api';
import { useReveal } from '../hooks/useReveal';
import { useLang } from '../context/LanguageContext';
import './Services.css';

export default function Services() {
  const { t } = useLang();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeRoom, setActiveRoom] = useState(null);
  const containerRef = useReveal([rooms]);
  const load = () => api.getRooms().then(setRooms).catch(() => setRooms([])).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  return (
    <div ref={containerRef}>
      <section className="page-banner">
        <div className="container"><h1>{t('Rooms')}</h1></div>
      </section>
      <section className="section services-section">
        <div className="container">
          {loading ? <p className="state-msg">{t('Loading…')}</p>
            : rooms.length === 0 ? <p className="state-msg">{t('No rooms available right now.')}</p>
            : <div className="room-grid">{rooms.map((r) => <RoomCard key={r.id} room={r} onOrder={setActiveRoom} />)}</div>}
        </div>
      </section>
      {activeRoom && <OrderModal room={activeRoom} onClose={() => setActiveRoom(null)} onSuccess={load} />}
    </div>
  );
}
