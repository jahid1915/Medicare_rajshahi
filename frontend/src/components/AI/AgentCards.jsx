import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { payAppointment } from '../../services/agentApi';
import { Phone, Navigation, CheckCircle2, Star, Calendar, Clock, MapPin, Building, ShieldCheck } from 'lucide-react';
import useUserLocation from '../../hooks/useUserLocation';
import { buildDirectionsUrl, handleDirectionsClick, isGoogleMapsUrl } from '../../utils/geolocation';

const money = n => Number.isFinite(n) && n > 0 ? `৳${n}` : 'Fee on inquiry';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());

function Contact({ data }) {
  const { userLocation } = useUserLocation();
  const phone = String(data.emergency_phone || data.phone || '').replace(/[^+0-9]/g, '');
  const mapsCandidate = data.google_maps_url || (isGoogleMapsUrl(data.source_url) ? data.source_url : null);
  const hasLocationTarget = Boolean(data.latitude && data.longitude) || Boolean(mapsCandidate) || Boolean(data.address) || Boolean(data.name);
  const targetOpts = {
    lat: data.latitude,
    lng: data.longitude,
    origin: userLocation,
    googleMapsUrl: mapsCandidate,
    name: data.name,
    area: data.area,
    address: data.address
  };
  const navUrl = hasLocationTarget ? buildDirectionsUrl(targetOpts) : '';
  return (
    <div className="agent-actions">
      {phone && (
        <a className="button-link agent-call-btn" href={`tel:${phone}`}>
          <Phone size={13} /> Call now
        </a>
      )}
      {navUrl && (
        <a className="button-link agent-nav-btn" target="_blank" rel="noreferrer" href={navUrl} onClick={(e) => handleDirectionsClick(e, targetOpts)}>
          <Navigation size={13} /> Directions
        </a>
      )}
    </div>
  );
}

export function AiDoctorCard({ data: d, act, busy }) {
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState('chamber');
  return (
    <article className="agent-card">
      <div className="agent-card-title">
        {d.imageUrl && <img src={d.imageUrl} alt={d.name} loading="lazy" />}
        <div>
          <h3>{d.name}</h3>
          <div className="agent-card-meta">
            <span className="agent-badge">{d.specialty}</span>
            {d.verified && (
              <span className="agent-badge agent-verified-badge">
                <CheckCircle2 size={12} /> Verified
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="agent-qualifications">{d.qualifications}</p>
      <p className="agent-workplace"><Building size={13} /> {d.workplace}</p>
      {d.verified && d.reviewCount > 0 && (
        <p className="agent-rating">
          <Star size={13} className="star-icon" /> {d.rating} · {d.reviewCount} reviews
        </p>
      )}
      {d.branches?.map(b => (
        <div key={b._id} className="agent-branch-row">
          <span>{b.name}</span>
          <span className="agent-price-tag">{money(b.consultationFee)}</span>
        </div>
      ))}
      {d.slots?.length > 0 && (
        <div className="agent-actions">
          {d.slots.map(slot => (
            <button
              key={`${slot.branchId}-${slot.time}`}
              disabled={busy}
              onClick={() => act("stageAppointmentBooking", { doctorId: d._id, branchId: slot.branchId, date: d.date, time: slot.time, mode: slot.mode })}
            >
              <Clock size={13} /> {slot.time} · {money(slot.fee)}
            </button>
          ))}
        </div>
      )}
      <div className="agent-card-controls">
        <label>
          <span>Date</span>
          <input type="date" min={today()} value={date} onChange={e => setDate(e.target.value)} />
        </label>
        <label>
          <span>Consultation</span>
          <select value={mode} onChange={e => setMode(e.target.value)}>
            <option value="chamber">Chamber</option>
            {d.available_for_telemedicine && <option value="online">Online</option>}
          </select>
        </label>
      </div>
      <div className="agent-actions">
        <Link className="button-link" to={`/doctors/${d.slug}`}>View profile</Link>
        <button disabled={busy || !date} onClick={() => act('getDoctorSlots', { doctorId: d._id, date, mode })}>
          <Calendar size={13} /> Check slots
        </button>
      </div>
    </article>
  );
}

export function AiBookingStepperWidget({ data, act, busy }) {
  const [slot, setSlot] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  return (
    <article className="agent-card">
      <div className="agent-card-header-row">
        <h3>{data.doctorName}</h3>
        <span className="agent-badge">{data.date}</span>
      </div>
      <p>Select a live slot, then review your booking.</p>
      <div className="agent-actions">
        {data.slots?.map(s => (
          <button aria-pressed={slot === s} key={`${s.branchId}-${s.time}`} onClick={() => setSlot(s)}>
            <Clock size={13} /> {s.time} · {s.branchName} · {money(s.fee)}
          </button>
        ))}
      </div>
      {!data.slots?.length && <p className="agent-empty-slots">No live slots are available for this date and consultation type.</p>}
      {slot && (
        <div className="agent-card-controls">
          <label>
            <span>Patient name</span>
            <input value={name} onChange={e => setName(e.target.value)} autoComplete="name" placeholder="Full Name" />
          </label>
          <label>
            <span>Phone number</span>
            <input value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" placeholder="017xxxxxxxx" />
          </label>
          <label>
            <span>Patient note (optional)</span>
            <textarea value={note} maxLength={1000} onChange={e => setNote(e.target.value)} placeholder="Symptoms or comments..." />
          </label>
          <button
            className="agent-primary-action"
            disabled={busy}
            onClick={() => act('stageAppointmentBooking', { doctorId: data.doctorId, branchId: slot.branchId, date: data.date, time: slot.time, mode: slot.mode, ...(name ? { patientName: name } : {}), ...(phone ? { patientPhone: phone } : {}), note })}
          >
            Review booking →
          </button>
        </div>
      )}
    </article>
  );
}

function BookingConfirmation({ data, act, busy }) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <article className="agent-card">
      <h3>Review appointment</h3>
      <p>{data.doctorName} · {data.branchName}</p>
      <p>{data.date} · {data.time} · {data.mode}</p>
      <p>{data.patientName} · {data.patientPhone}</p>
      <div className="agent-price-row">
        <span>Consultation fee:</span>
        <strong className="agent-price-tag">{money(data.fee)}</strong>
      </div>
      <small className="agent-muted-note">The slot is reserved only after confirmation. This draft expires in 10 minutes.</small>
      <label className="agent-checkbox-label">
        <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
        <span>I confirm these booking details</span>
      </label>
      <button
        className="agent-primary-action"
        disabled={busy || !confirmed}
        onClick={() => act('confirmAndCreateAppointment', { bookingDraftToken: data.bookingDraftToken, confirmed: true })}
      >
        Confirm & proceed to payment
      </button>
    </article>
  );
}

function AppointmentResult({ data, act, busy: actionBusy }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [operation, setOperation] = useState('CANCEL');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return (
    <article className="agent-card">
      <div className="agent-card-header-row">
        <h3>Appointment {data.status}</h3>
        <span className="agent-badge">{data.appointmentId}</span>
      </div>
      {data.paymentRequired && (
        <div className="agent-payment-box">
          <p>Your appointment is held pending payment.</p>
          <button disabled={busy} onClick={async () => { setBusy(true); try { await payAppointment(data.appointmentId); } catch (e) { setError(e.message); } finally { setBusy(false); } }}>
            Proceed to payment
          </button>
        </div>
      )}
      {error && <p role="alert" className="agent-error">{error} Your appointment remains available in your dashboard.</p>}
      <Link className="button-link" to="/dashboard">Open appointments dashboard</Link>
      {data.appointmentId && (
        <details className="agent-details">
          <summary>Manage appointment</summary>
          <label>
            <span>Action</span>
            <select value={operation} onChange={e => { setOperation(e.target.value); setConfirmed(false); }}>
              <option value="CANCEL">Cancel</option>
              <option value="RESCHEDULE">Reschedule</option>
            </select>
          </label>
          {operation === "RESCHEDULE" && (
            <>
              <label>
                <span>New date</span>
                <input type="date" min={today()} value={date} onChange={e => setDate(e.target.value)} />
              </label>
              <label>
                <span>New slot</span>
                <input value={time} onChange={e => setTime(e.target.value)} placeholder="e.g. 10:20 AM" />
              </label>
            </>
          )}
          <label className="agent-checkbox-label">
            <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            <span>I confirm this appointment change</span>
          </label>
          <button
            disabled={busy || actionBusy || !confirmed || (operation === "RESCHEDULE" && (!date || !time))}
            onClick={() => act("manageUserAppointment", { appointmentId: data.appointmentId, operation, confirmed: true, ...(operation === "RESCHEDULE" ? { date, time } : {}) })}
          >
            Confirm change
          </button>
        </details>
      )}
    </article>
  );
}

export function AiMedicineCard({ data: m, act, busy, review }) {
  const { items } = useCart();
  const [prescriptionId, setPrescriptionId] = useState('');
  return (
    <article className="agent-card">
      <div className="agent-card-title">
        {m.image_url && <img src={m.image_url} alt="" loading="lazy" />}
        <div>
          <h3>{m.brand_name}</h3>
          <p>{m.generic_name} · {m.strength} · {m.dosage_form}</p>
        </div>
      </div>
      {m.requiresPrescription && (
        <div className="agent-rx-notice">
          <span className="agent-badge">Prescription required</span>
          <label>
            <span>Verified prescription ID</span>
            <input value={prescriptionId} onChange={e => setPrescriptionId(e.target.value)} placeholder="From your prescriptions" />
          </label>
        </div>
      )}
      {!m.offers?.length && <p className="agent-empty-slots">No verified pharmacy stock found in the requested area.</p>}
      {m.offers?.map(o => {
        const qty = items.find(i => i.medicineId === m._id && i.pharmacyId === o.pharmacy._id)?.quantity || 0;
        const base = { medicineId: m._id, pharmacyId: o.pharmacy._id, ...(prescriptionId ? { prescriptionId } : {}), ...(review || {}) };
        return (
          <div key={o.pharmacy._id} className="agent-offer">
            <div className="agent-offer-top">
              <strong>{o.pharmacy.name}</strong>
              <span className="agent-price-tag">{money(o.unitPrice)}</span>
            </div>
            <small>{o.quantity} units in stock</small>
            <div className="agent-actions agent-qty-actions">
              <button aria-label="Decrease quantity" disabled={busy || !qty} onClick={() => act('mutateCart', { ...base, operation: qty === 1 ? 'REMOVE' : 'UPDATE_QTY', ...(qty > 1 ? { quantity: qty - 1 } : {}) })}>−</button>
              <span className="agent-qty-count">{qty}</span>
              <button aria-label="Increase quantity" disabled={busy || qty >= o.quantity || (m.requiresPrescription && !prescriptionId)} onClick={() => act('mutateCart', { ...base, operation: 'ADD', quantity: 1 })}>+</button>
            </div>
          </div>
        );
      })}
      <button className="agent-subtle-btn" disabled={busy} onClick={() => act('searchMedicines', { alternativeTo: m._id })}>
        Same generic & strength alternatives
      </button>
    </article>
  );
}

export function AiPrescriptionReviewCard({ data, act, busy }) {
  const [edits, setEdits] = useState({});
  const [checked, setChecked] = useState({});
  return (
    <article className="agent-card">
      <h3>Prescription review</h3>
      <p>{data.disclaimer}</p>
      {data.rows.map((r, i) => (
        <div className="agent-offer" key={i}>
          <blockquote>{r.detectedText}</blockquote>
          <span className="agent-badge">
            {r.requiresManualVerification ? 'Needs review' : 'Catalog match — verify with pharmacist'} · {r.confidenceScore}
          </span>
          <label>
            <span>Medicine name and strength</span>
            <input
              value={edits[i] ?? `${r.brandName} ${r.strength}`}
              onChange={e => {
                setEdits({ ...edits, [i]: e.target.value });
                setChecked({ ...checked, [i]: false });
              }}
            />
          </label>
          {r.dosageInstruction && <p>Transcribed instruction: {r.dosageInstruction}</p>}
          <label className="agent-checkbox-label">
            <input type="checkbox" checked={!!checked[i]} onChange={e => setChecked({ ...checked, [i]: e.target.checked })} />
            <span>I checked this name and strength against the prescription</span>
          </label>
          <button disabled={busy || !checked[i]} onClick={() => act('searchMedicines', { query: edits[i]?.trim() || r.brandName })}>
            Find pharmacy stock for reviewed item
          </button>
        </div>
      ))}
    </article>
  );
}

export function AiHospitalBedCard({ data: h }) {
  return (
    <article className="agent-card">
      <div className="agent-card-header-row">
        <h3>{h.name}</h3>
        {h.pricePerDay !== null && h.pricePerDay > 0 && (
          <span className="agent-price-tag">{money(h.pricePerDay)}/day</span>
        )}
      </div>
      <p className="agent-hospital-addr"><MapPin size={13} /> {h.address}</p>
      {h.google_rating && (
        <p className="agent-rating">
          <Star size={13} className="star-icon" /> {h.google_rating} ({h.google_review_count || 0} reviews)
        </p>
      )}
      <div className="agent-bed-status-row">
        <span className={`agent-badge ${h.availability === 'CONFIRMED_AVAILABLE' ? 'agent-badge-success' : ''}`}>
          {h.availability === 'CONFIRMED_AVAILABLE' ? `Live available: ${h.availableCount} beds` : h.availability === 'UNAVAILABLE' ? 'Unavailable' : 'Call to confirm bed'}
        </span>
        {h.bedCapacityTotal && <small>Total capacity: ~{h.bedCapacityTotal}</small>}
      </div>
      <p className="agent-hospital-fac">{h.facility}{h.lastUpdated && ` · Updated ${new Date(h.lastUpdated).toLocaleDateString()}`}</p>
      <Contact data={h} />
    </article>
  );
}

export function AiDiagnosticCard({ data: d }) {
  return (
    <article className="agent-card">
      <div className="agent-card-header-row">
        <h3>{d.name}</h3>
        {Number.isFinite(d.fee) && d.fee > 0 && (
          <span className="agent-price-tag">{money(d.fee)}</span>
        )}
      </div>
      <p className="agent-diag-center">
        <Building size={13} /> <strong>{d.centerName}</strong>
      </p>
      {d.address && <p className="agent-hospital-addr"><MapPin size={13} /> {d.address}</p>}
      <p className="agent-diag-prep">{d.preparation || 'Contact the center for preparation instructions.'}</p>
      <Contact data={d} />
      <div className="agent-actions" style={{ marginTop: '10px' }}>
        <Link className="button-link agent-primary-action" to={d.link || "/diagnostics"}>
          🔬 টেস্ট বুকিং / সেন্টার প্রোফাইল →
        </Link>
      </div>
    </article>
  );
}

export function AiAmbulanceCard({ data: d, act, busy }) {
  const [form, setForm] = useState({ pickup: '', destination: '', contactName: '', contactPhone: '' });
  if (d.tripId) {
    return (
      <article className="agent-card">
        <h3>Trip request: {d.status}</h3>
        <p>{d.message || 'Call the provider to confirm dispatch.'}</p>
      </article>
    );
  }
  if (d.requiresConfirmation) {
    return (
      <article className="agent-card">
        <h3>Review ambulance request</h3>
        <p>{d.pickup} → {d.destination}</p>
        <p>{d.contactName} · {d.contactPhone}</p>
        <button disabled={busy} onClick={() => act('findAndBookAmbulance', { operation: 'CONFIRM', bookingDraftToken: d.bookingDraftToken, confirmed: true })}>
          Confirm trip request
        </button>
      </article>
    );
  }
  return (
    <article className="agent-card">
      <div className="agent-card-header-row">
        <h3>{d.providerName}</h3>
        <span className="agent-badge">{d.ambulanceType}</span>
      </div>
      <p>Call dispatch hotline to confirm ambulance availability.</p>
      {d.approximateDistanceKm !== null && <p>Approx. distance: {d.approximateDistanceKm} km</p>}
      <Contact data={d} />
      <details className="agent-details">
        <summary>Request a trip online</summary>
        <div className="agent-card-controls">
          <label>
            <span>Pickup location</span>
            <input value={form.pickup} onChange={e => setForm({ ...form, pickup: e.target.value })} placeholder="e.g. Kazihata, Rajshahi" />
          </label>
          <label>
            <span>Destination</span>
            <input value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} placeholder="e.g. Rajshahi Medical College Hospital" />
          </label>
          <label>
            <span>Contact name</span>
            <input value={form.contactName} onChange={e => setForm({ ...form, contactName: e.target.value })} placeholder="Your Name" />
          </label>
          <label>
            <span>Contact phone</span>
            <input value={form.contactPhone} onChange={e => setForm({ ...form, contactPhone: e.target.value })} placeholder="017xxxxxxxx" />
          </label>
          <button
            className="agent-primary-action"
            disabled={busy || Object.values(form).some(v => !v.trim())}
            onClick={() => act('findAndBookAmbulance', { operation: 'STAGE', ambulanceId: d.ambulanceId, ...form })}
          >
            Review trip request →
          </button>
        </div>
      </details>
    </article>
  );
}

const cards = {
  DOCTOR_CARDS: AiDoctorCard,
  MEDICINE_CARDS: AiMedicineCard,
  HOSPITAL_CARDS: AiHospitalBedCard,
  DIAGNOSTIC_CARDS: AiDiagnosticCard,
  AMBULANCE_CARDS: AiAmbulanceCard
};

export default function AgentCards({ payload, act, busy }) {
  const { widget, data } = payload;
  if (cards[widget]) {
    const Card = cards[widget];
    const rows = Array.isArray(data) ? data : [data];
    return rows.length ? (
      <div className="agent-card-grid">
        {rows.map((d, i) => <Card key={d._id || i} data={d} act={act} busy={busy} />)}
      </div>
    ) : (
      <p className="agent-empty-slots">No matching live records found. Try another location or contact the directory.</p>
    );
  }
  if (widget === 'BOOKING_STEPPER_WIDGET') return <AiBookingStepperWidget data={data} act={act} busy={busy} />;
  if (widget === 'BOOKING_CONFIRMATION_WIDGET') return <BookingConfirmation data={data} act={act} busy={busy} />;
  if (widget === 'APPOINTMENT_RESULT_WIDGET') return <AppointmentResult data={data} act={act} busy={busy} />;
  if (widget === 'PRESCRIPTION_REVIEW_WIDGET') return <AiPrescriptionReviewCard data={data} act={act} busy={busy} />;
  if (widget === 'CART_SUMMARY_WIDGET') {
    return (
      <article className="agent-card">
        <h3>Cart updated</h3>
        {data.items.map(i => (
          <p key={`${i.medicineId}-${i.pharmacyId}`}>{i.brandName} × {i.quantity} · {money(i.unitPrice * i.quantity)}</p>
        ))}
        <div className="agent-price-row">
          <span>Subtotal:</span>
          <strong className="agent-price-tag">{money(data.total)}</strong>
        </div>
        <Link className="button-link" to="/cart">Open cart</Link>
      </article>
    );
  }
  if (widget === 'EMERGENCY_TRIAGE_CARD') {
    return (
      <aside role="alert" className="agent-emergency">
        <h3>Emergency medical alert</h3>
        <p>{data.text}</p>
        <a href="tel:999">🚨 Call 999 Emergency Dispatch</a>
      </aside>
    );
  }
  if (widget === 'KNOWLEDGE_CARDS') {
    return (
      <div className="agent-card-grid">
        {data.map(k => (
          <article className="agent-card" key={k.route}>
            <Link to={k.route}><strong>{k.name}</strong></Link>
            <p>{k.text}</p>
          </article>
        ))}
      </div>
    );
  }
  return null;
}
