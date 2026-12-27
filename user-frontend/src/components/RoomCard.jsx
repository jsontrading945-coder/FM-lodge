import { useLang } from '../context/LanguageContext';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCustomer } from '../context/CustomerContext';
import { Heart, BedDouble } from 'lucide-react';
import { api } from '../api';
import './RoomCard.css';

export default function RoomCard({ room, onOrder }) {
  const { t } = useLang();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [likes, setLikes] = useState(room.likes_count || 0);
  const [liked, setLiked] = useState(false);
  const intervalRef = useRef(null);
  const { customer } = useCustomer();
  const navigate = useNavigate();

  const photos = room.photo_urls && room.photo_urls.length > 0 ? room.photo_urls : [];

  // Auto-changing photos, per the brief
  useEffect(() => {
    if (photos.length <= 1) return;
    intervalRef.current = setInterval(() => {
      setPhotoIndex((i) => (i + 1) % photos.length);
    }, 4000);
    return () => clearInterval(intervalRef.current);
  }, [photos.length]);

  const handleLike = async () => {
    if (!customer?.token) return navigate('/profile');
    try {
      const r = await api.likeRoom(room.id, customer.token);
      setLikes(r.likes_count);
      setLiked(true);
    } catch {
      navigate('/profile');
    }
  };

  const isFree = room.status === 'free';
  const statusLabel = room.status === 'paid' ? t(t("Paid")) : room.status === 'ordered' ? t(t("Ordered")) : null;

  return (
    <article className="room-card reveal">
      <div className="room-card-media">
        {photos.length > 0 ? (
          photos.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`Room ${room.room_number}`}
              className="room-card-photo"
              style={{ opacity: i === photoIndex ? 1 : 0 }}
            />
          ))
        ) : (
          <div className="room-card-placeholder">
            <BedDouble size={36} strokeWidth={1.5} />
          </div>
        )}

        {statusLabel && <span className={`room-status-badge room-status-${room.status}`}>{statusLabel}</span>}

        <div className="room-card-pricetag">TZS {Number(room.price).toLocaleString()} / {t('night')}</div>

        {photos.length > 1 && (
          <div className="room-card-dots">
            {photos.map((_, i) => (
              <span key={i} className={i === photoIndex ? 'is-active' : ''} />
            ))}
          </div>
        )}
      </div>

      <div className="room-card-body">
        <div className="room-card-heading">
          <h3>{t("Room No.")} {room.room_number}</h3>
          <button
            className={`like-btn ${liked ? 'is-liked' : ''}`}
            onClick={handleLike}
            aria-label="Like this room"
          >
            <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
            <span>{likes}</span>
          </button>
        </div>

        {room.description && <p className="room-card-desc">{room.description}</p>}

        <button
          className={`btn ${isFree ? 'btn-primary' : 'btn-secondary'} room-card-cta`}
          onClick={() => onOrder(room)}
        >
          {isFree ? t(t("Order Now")) : t(t("Pre-order"))}
        </button>
      </div>
    </article>
  );
}
