import { useLang } from '../context/LanguageContext';
import { useState } from 'react';
import { Phone, MapPin, Send } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../api';
import { useSettings } from '../context/SettingsContext';
import { useReveal } from '../hooks/useReveal';
import './Contact.css';

export default function Contact() {
  const { t } = useLang();
  const { customer } = useCustomer();
  const settings = useSettings();
  const [message, setMessage] = useState('');
  const [name, setName] = useState(customer?.full_name || '');
  const [phone, setPhone] = useState(customer?.phone_number || '');
  const [status, setStatus] = useState('idle');
  const containerRef = useReveal();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setStatus('sending');
    try {
      await api.submitFeedback({ full_name: name, phone_number: phone, message });
      setMessage('');
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div ref={containerRef}>
      <section className="page-banner">
        <div className="container">
          <p className="eyebrow">{t("Get in touch")}</p>
          <h1>{t("Contact FM Lodge")}</h1>
        </div>
      </section>

      <section className="section">
        <div className="container contact-grid">
          <div className="contact-info reveal">
            <h2>{t("We'd love to hear from you")}</h2>
            <p className="about-copy">
              {t("Questions about a booking, a service, or anything else — reach out and our team will respond as soon as possible.")}
            </p>
            <div className="contact-detail">
              <Phone size={18} />
              <span>{settings.contact_phone}</span>
            </div>
            <div className="contact-detail">
              <MapPin size={18} />
              <span>{settings.location}</span>
            </div>
          </div>

          <form className="contact-form reveal" onSubmit={handleSubmit}>
            <label className="modal-field">
              <span>{t('Full name')}</span>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="modal-field">
              <span>{t('Phone number')}</span>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <p>{t('See replies on the Profile page using the same phone number.')}</p>
            <label className="modal-field">
              <span>{t("Your message")}</span>
              <textarea
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t("Tell us how we can help...")}
                required
              />
            </label>

            {status === 'sent' && <p className="contact-success">{t("Thank you — your message has been sent.")}</p>}
            {status === 'error' && <p className="modal-error">{t("Something went wrong. Please try again.")}</p>}

            <button type="submit" className="btn btn-primary" disabled={status === 'sending'}>
              {status === 'sending' ? t(t("Sending…")) : <>{t("Send message")} <Send size={15} /></>}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
