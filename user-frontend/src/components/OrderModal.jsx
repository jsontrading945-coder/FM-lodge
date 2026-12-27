import { useLang } from '../context/LanguageContext';
import { useState, useEffect } from 'react';
import { X, Phone, CalendarRange, Smartphone, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../api';
import './OrderModal.css';

const POLL_MS = 4000;
const MAX_POLLS = 45; // about 3 minutes to approve on the phone

export default function OrderModal({ room, onClose, onSuccess }) {
  const { t } = useLang();
  const { customer, identify } = useCustomer();
  const [phone, setPhone] = useState(customer?.phone_number || '');
  const [nights, setNights] = useState(1);
  const [checkIn, setCheckIn] = useState('');
  // form -> choose -> waiting -> paid | failed | timeout   (or: later)
  const [step, setStep] = useState('form');
  const [order, setOrder] = useState(null);
  const [guest, setGuest] = useState(null);
  const [payPhone, setPayPhone] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isPreOrder = room.status !== 'free';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!phone.trim()) {
      setError(t("A phone number is required to place an order."));
      return;
    }
    setSubmitting(true);
    try {
      const me =
        customer && customer.phone_number === phone
          ? customer
          : await identify(phone, undefined, customer && !customer.phone_number ? customer.id : undefined);
      const created = await api.createOrder({
        customer_id: me.id,
        room_id: room.id,
        stay_duration_nights: nights,
        check_in_date: checkIn || null,
      });
      setGuest(me);
      setOrder(created);
      setPayPhone(phone);
      setStep('choose');
      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const startPayment = async () => {
    setError('');
    setSubmitting(true);
    try {
      await api.initiatePayment({ order_id: order.id, phone: payPhone });
      setStep('waiting');
    } catch (err) {
      if (err.status === 503) {
        setNotice(err.message);
        setStep('failed');
      } else {
        setError(err.message || 'Could not start the payment. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // While waiting for the customer to approve on their phone, ask the server (which asks Selcom).
  useEffect(() => {
    if (step !== 'waiting' || !order) return undefined;
    let polls = 0;
    let stopped = false;
    let timer;
    const tick = async () => {
      polls += 1;
      try {
        const { status } = await api.paymentStatus(order.id);
        if (stopped) return;
        if (status === 'paid') {
          setStep('paid');
          onSuccess?.();
          return;
        }
        if (status === 'failed') {
          setStep('failed');
          return;
        }
      } catch {
        /* network blip - keep trying */
      }
      if (stopped) return;
      if (polls >= MAX_POLLS) {
        setStep('timeout');
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, order]);

  const code = (guest || customer)?.customer_code;
  const total = order ? Number(order.total_price).toLocaleString() : '';

  return (
    <div className="modal-overlay" onClick={step === 'waiting' ? undefined : onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>

        {step === 'form' && (
          <>
            <p className="eyebrow">{t("Room No.")} {room.room_number}</p>
            <h3 className="modal-title">{isPreOrder ? t("Pre-order this room") : t("Order this room")}</h3>
            <p className="modal-sub">
              {isPreOrder
                ? t("This room is currently in use. You can reserve it for after the current guest checks out.")
                : 'TZS ' + Number(room.price).toLocaleString() + ' / ' + t('night')}
            </p>

            <form onSubmit={handleSubmit} className="modal-form">
              <label className="modal-field">
                <span><Phone size={14} /> {t("Phone number")}</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0712 345 678"
                  required
                />
              </label>

              <label className="modal-field">
                <span><CalendarRange size={14} /> {t("Number of nights")}</span>
                <input type="number" min="1" value={nights} onChange={(e) => setNights(Number(e.target.value))} required />
              </label>

              <label className="modal-field">
                <span><CalendarRange size={14} /> {t("Check-in date")}</span>
                <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
              </label>

              {error && <p className="modal-error">{t(error)}</p>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? t("Placing order…") : isPreOrder ? t("Confirm Pre-order") : t("Confirm Order")}
              </button>
            </form>
          </>
        )}

        {step === 'choose' && (
          <>
            <p className="eyebrow">{t("Room No.")} {room.room_number}</p>
            <h3 className="modal-title">{isPreOrder ? t("Pre-order received") : t("Order received")}</h3>
            <p className="modal-sub">
              {t("Your customer ID is")} <strong>{code}</strong>. {t("Total to pay:")} <strong>TZS {total}</strong>.
            </p>

            <div className="modal-form">
              <label className="modal-field">
                <span><Smartphone size={14} /> {t("Mobile money number")}</span>
                <input type="tel" value={payPhone} onChange={(e) => setPayPhone(e.target.value)} placeholder="e.g. 0712 345 678" />
              </label>

              {error && <p className="modal-error">{t(error)}</p>}

              <button className="btn btn-primary" onClick={startPayment} disabled={submitting || !payPhone.trim()}>
                {submitting ? t("Sending request…") : <>{t('Pay now')}: TZS {total}</>}
              </button>
              <button className="btn btn-secondary" onClick={() => setStep('later')}>
                {t("Pay later at the front desk")}
              </button>
              <p className="pay-note">{t("Mobile payments are processed securely by Selcom.")}</p>
            </div>
          </>
        )}

        {step === 'waiting' && (
          <div className="pay-state">
            <div className="pay-spinner" aria-hidden="true" />
            <h3 className="modal-title">{t("Approve on your phone")}</h3>
            <p className="modal-sub">
              {t("We sent a payment request to")} <strong>{payPhone}</strong>. {t("Enter your mobile-money PIN to approve it. This window updates by itself.")}
            </p>
          </div>
        )}

        {step === 'paid' && (
          <div className="pay-state">
            <CheckCircle2 size={44} className="pay-icon pay-ok" />
            <h3 className="modal-title">{t("Payment received")}</h3>
            <p className="modal-sub">
              {t('Paid. Room')} {room.room_number}. {t('Your customer ID is')} <strong>{code}</strong>.
            </p>
            <button className="btn btn-secondary" onClick={onClose}>{t("Done")}</button>
          </div>
        )}

        {step === 'failed' && (
          <div className="pay-state">
            <AlertCircle size={44} className="pay-icon pay-bad" />
            <h3 className="modal-title">{t("Payment failed")}</h3>
            <p className="modal-sub">{t(notice) || t("The payment was cancelled or declined.")} {t("Your booking is saved but not paid.")}</p>
            <button className="btn btn-primary" onClick={() => { setNotice(''); setStep('choose'); }}>{t("Try again")}</button>
            <button className="btn btn-secondary" onClick={() => setStep('later')}>{t("Pay at the front desk")}</button>
          </div>
        )}

        {step === 'timeout' && (
          <div className="pay-state">
            <Clock size={44} className="pay-icon" />
            <h3 className="modal-title">{t("Still waiting")}</h3>
            <p className="modal-sub">
              {t("We have not received confirmation yet. If you already approved the payment it will update shortly; otherwise you can try again.")}
            </p>
            <button className="btn btn-primary" onClick={() => setStep('choose')}>{t("Try again")}</button>
            <button className="btn btn-secondary" onClick={onClose}>{t("Close")}</button>
          </div>
        )}

        {step === 'later' && (
          <div className="pay-state">
            <CheckCircle2 size={44} className="pay-icon pay-ok" />
            <h3 className="modal-title">{t("Not paid yet")}</h3>
            <p className="modal-sub">
              {t("Your customer ID is")} <strong>{code}</strong>. {t('Pay at the front desk')}: TZS {total}, {t('Room No.')} {room.room_number}.
            </p>
            <button className="btn btn-secondary" onClick={onClose}>{t("Done")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
