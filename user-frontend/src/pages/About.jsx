import { useLang } from '../context/LanguageContext';
import { Globe } from 'lucide-react';
import { useReveal } from '../hooks/useReveal';

const LANGUAGES = ['English', 'Kiswahili'];

export default function About() {
  const { t } = useLang();
  const containerRef = useReveal();

  return (
    <div ref={containerRef}>
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow">{t("About us")}</p>
          <h1>{t("The story behind FM Lodge")}</h1>
        </div>
      </section>

      <section className="section">
        <div className="container about-grid">
          <div className="reveal">
            <h2>{t("A place built around rest")}</h2>
            <p className="about-copy">
              {t("FM Lodge was built on one idea: a stay should feel easy from the moment you arrive to the moment you leave. Every room is kept simple and comfortable, every order — a room, a meal, a drink — is a tap away, and every member of staff is here to make your visit smooth.")}
            </p>
            <p className="about-copy">
              {t("Whether you're here for a night or a longer stay, we keep things straightforward: clear pricing, real-time room availability, and a team that responds quickly to whatever you need.")}
            </p>
          </div>

          <div className="about-card reveal">
            <div className="about-card-icon">
              <Globe size={22} />
            </div>
            <h3>{t("Available in")}</h3>
            <ul className="about-lang-list">
              {LANGUAGES.map((lang) => (
                <li key={lang}>{lang}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
