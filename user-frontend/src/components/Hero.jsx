import { useLang } from '../context/LanguageContext';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import './Hero.css';

const FALLBACK_PHOTOS = [
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1800&q=80',
  'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1800&q=80',
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1800&q=80',
];

export default function Hero() {
  const { t } = useLang();
  const { hero_photos, location, slogan } = useSettings();
  const photos = hero_photos === null ? [] : hero_photos.length > 0 ? hero_photos : FALLBACK_PHOTOS;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (photos.length <= 1) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % photos.length), 5000);
    return () => clearInterval(id);
  }, [photos.length]);

  const active = index % photos.length;

  return (
    <section className="hero">
      <div className="hero-media">
        {photos.map((src, i) => (
          <img key={`${src}-${i}`} src={src} alt="FM Lodge" style={{ opacity: i === active ? 1 : 0 }} />
        ))}
        <div className="hero-overlay" />
      </div>

      <div className="container hero-content">
        <p className="eyebrow hero-eyebrow">{location}</p>
        <h1 className="hero-title">
          {t("Welcome to")} <span>FM Lodge</span>
        </h1>
        <p className="hero-sub">
          {t(slogan)}
        </p>
        <p className="hero-sub">
          {t('FM Lodge is very close to the SGR railway station in Dodoma city.')}
        </p>
        <div className="hero-actions">
          <Link to="/services" className="btn btn-primary">
            {t("Browse Rooms")} <ArrowRight size={16} />
          </Link>
          <Link to="/about" className="btn btn-ghost hero-ghost">
            {t("About the lodge")}
          </Link>
        </div>
      </div>

      {photos.length > 1 && (
        <div className="hero-dots">
          {photos.map((_, i) => (
            <span key={i} className={i === active ? 'is-active' : ''} />
          ))}
        </div>
      )}
    </section>
  );
}
