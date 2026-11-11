import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, X, Minus, Maximize2, Minimize2, Mic, Paperclip, Send,
  ArrowDown, ArrowRight, ShieldCheck, MapPin, Stethoscope, CalendarDays,
  Pill, FileText, HeartPulse, FlaskConical, Ambulance, AudioLines,
  RotateCcw, Sun, Moon
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../i18n';
import { agentAction, streamAgent, uploadPrescription } from '../../services/agentApi';
import AgentCards from './AgentCards';
import AgentMarkdown from './AgentMarkdown';
import VoiceRecorder, { formatDuration } from './VoiceRecorder';
import './AgentWorkspace.css';

export default function AgentWorkspace({ embedded = false }) {
  const { user } = useAuth();
  const { items, applyValidatedCart } = useCart();
  const { isBangla } = useLanguage();

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [open, setOpen] = useState(embedded);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [authRequired, setAuthRequired] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(null);
  const [preview, setPreview] = useState(null);
  const [coordinates, setCoordinates] = useState(null);
  const [localTheme, setLocalTheme] = useState(() => localStorage.getItem('niramoy-ai-theme') || 'light');

  const session = useRef(null);
  const abort = useRef(null);
  const list = useRef(null);
  const dock = useRef(null);
  const file = useRef(null);
  const voiceUrls = useRef([]);
  const running = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    generation.current++;
    abort.current?.abort();
    session.current = null;
    setMessages([]);
    setVoiceOpen(false);
    voiceUrls.current.forEach(URL.revokeObjectURL);
    voiceUrls.current = [];
    setPreview(null);
    setCoordinates(null);
    setAuthRequired(false);
    setBusy(false);
    running.current = false;
  }, [user?._id]);

  useEffect(() => () => {
    abort.current?.abort();
    voiceUrls.current.forEach(URL.revokeObjectURL);
  }, []);

  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      document.documentElement.style.setProperty('--agent-vh', `${vv?.height || window.innerHeight}px`);
      document.documentElement.style.setProperty('--agent-top', `${vv?.offsetTop || 0}px`);
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    if (!scrolled && list.current) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [messages, status, scrolled]);

  useEffect(() => {
    if (dock.current) {
      dock.current.style.height = 'auto';
      dock.current.style.height = `${Math.min(dock.current.scrollHeight, 150)}px`;
    }
  }, [input]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function append(payload) {
    setMessages(m => [...m, { role: 'assistant', text: '', payloads: [payload] }]);
  }

  function handleError(e) {
    if (e.name !== 'AbortError') {
      setError(e.message);
      if (e.status === 401) setAuthRequired(true);
      if (e.status === 410) session.current = null;
    }
  }

  async function act(name, args) {
    if (running.current || voiceOpen) return;
    running.current = true;
    setBusy(true);
    setError('');
    const g = generation.current;
    abort.current = new AbortController();
    try {
      const data = await agentAction({
        name,
        args,
        ...(session.current ? { sessionId: session.current } : {}),
        ...(name === 'mutateCart' ? { cart: items.map(({ medicineId, pharmacyId, quantity }) => ({ medicineId, pharmacyId, quantity })) } : {})
      }, abort.current.signal);
      if (g !== generation.current) return;
      session.current = data.sessionId;
      if (data.action === 'REFRESH_CART') applyValidatedCart(data.data.items);
      append(data);
    } catch (e) {
      if (g === generation.current) handleError(e);
    } finally {
      if (g === generation.current) {
        setBusy(false);
        running.current = false;
      }
    }
  }

  async function send(text = input, voice = null) {
    const trimmed = text.trim();
    if (!trimmed || running.current || (voiceOpen && !voice)) return;
    running.current = true;
    setBusy(true);
    setError('');
    setInput('');
    setScrolled(false);
    const g = generation.current, key = crypto.randomUUID();
    setMessages(m => [...m, { role: 'user', text: trimmed, voice }, { key, role: 'assistant', text: '', payloads: [] }]);
    abort.current = new AbortController();
    try {
      await streamAgent({
        message: trimmed,
        ...(coordinates ? { coordinates } : {}),
        ...(session.current ? { sessionId: session.current } : {})
      }, event => {
        if (g !== generation.current) return;
        if (event.type === 'session') session.current = event.sessionId;
        if (event.type === 'status') setStatus(event.text);
        if (event.type === 'error') setError(event.message);
        if (event.type === 'action_sync' && event.action === 'AUTH_REQUIRED') setAuthRequired(true);
        if (['text_delta', 'ui_payload'].includes(event.type)) {
          setMessages(m => m.map(msg => msg.key !== key ? msg : {
            ...msg,
            text: msg.text + (event.text || ''),
            payloads: event.type === 'ui_payload' ? [...msg.payloads, event] : msg.payloads
          }));
        }
      }, abort.current.signal);
    } catch (e) {
      if (g === generation.current) handleError(e);
    } finally {
      if (g === generation.current) {
        setBusy(false);
        running.current = false;
        setStatus('');
      }
    }
  }

  async function attach(selected) {
    if (!selected || running.current || voiceOpen) return;
    if (!user) { setAuthRequired(true); return; }
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(selected.type) || selected.size > 5242880) {
      setError(isBangla ? 'অনুগ্রহ করে ৫ মেগাবাইট পর্যন্ত PDF, JPG বা PNG ফাইল নির্বাচন করুন।' : 'Choose a PDF, JPG or PNG up to 5 MB.');
      return;
    }
    setPreview(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : null);
    setError('');
    setProgress(0);
    running.current = true;
    setBusy(true);
    const g = generation.current;
    abort.current = new AbortController();
    try {
      const result = await uploadPrescription(selected, setProgress, abort.current.signal);
      if (g !== generation.current) return;
      running.current = false;
      await act('analyzeUploadedPrescription', { fileReference: result.fileReference });
    } catch (e) {
      if (g === generation.current) handleError(e);
    } finally {
      if (g === generation.current) {
        setProgress(null);
        setBusy(false);
        running.current = false;
      }
    }
  }

  function handleResetChat() {
    abort.current?.abort();
    session.current = null;
    setMessages([]);
    setVoiceOpen(false);
    voiceUrls.current.forEach(URL.revokeObjectURL);
    voiceUrls.current = [];
    setPreview(null);
    setError('');
    setStatus('');
    setBusy(false);
    running.current = false;
  }

  function toggleLocalTheme() {
    const next = localTheme === 'dark' ? 'light' : 'dark';
    setLocalTheme(next);
    localStorage.setItem('niramoy-ai-theme', next);
  }

  const QUICK_ACTIONS = isBangla ? [
    {
      id: 'specialist',
      icon: Stethoscope,
      accent: 'teal',
      title: 'বিশেষজ্ঞ ডাক্তার',
      desc: 'রাজশাহীর শীর্ষ স্পেশালিস্ট তালিকা',
      prompt: 'রাজশাহীতে বিশেষজ্ঞ ডাক্তারের তালিকা ও চেম্বারের সময়সূচী দেখাও'
    },
    {
      id: 'appointment',
      icon: CalendarDays,
      accent: 'blue',
      title: 'অ্যাপয়েন্টমেন্ট বুকিং',
      desc: 'লাইভ চেম্বার ও অনলাইন স্লট চেক',
      prompt: 'ডাক্তার অ্যাপয়েন্টমেন্ট কিভাবে বুক করব?'
    },
    {
      id: 'medicine',
      icon: Pill,
      accent: 'emerald',
      title: 'ওষুধের স্টক ও দাম',
      desc: 'নিকটস্থ ফার্মেসির লাইভ স্টক',
      prompt: 'রাজশাহীর ফার্মেসিতে ওষুধের স্টক ও সঠিক মূল্য যাচাই কর'
    },
    {
      id: 'prescription',
      icon: FileText,
      accent: 'purple',
      title: 'প্রেসক্রিপশন আপলোড',
      desc: 'এআই প্রেসক্রিপশন স্ক্যান ও অর্ডার',
      isUpload: true
    },
    {
      id: 'hospital',
      icon: HeartPulse,
      accent: 'rose',
      title: 'আইসিইউ ও কেবিন বেড',
      desc: 'হাসপাতালের লাইভ খালি বেড',
      prompt: 'রাজশাহীর বিভিন্ন হাসপাতালে আইসিইউ ও সাধারণ বেড খালি আছে কি?'
    },
    {
      id: 'diagnostic',
      icon: FlaskConical,
      accent: 'amber',
      title: 'সিবিসি ও ল্যাব টেস্ট',
      desc: 'সঠিক টেস্ট ফি ও সেন্টারের তালিকা',
      prompt: 'রাজশাহীতে CBC টেস্টের খরচ কত এবং সেরা ডায়াগনস্টিক সেন্টার কোনগুলো?'
    },
    {
      id: 'ambulance',
      icon: Ambulance,
      accent: 'red',
      title: 'জরুরি অ্যাম্বুলেন্স',
      desc: '২৪/৭ হটলাইন ও আইসিইউ সাপোর্ট',
      prompt: 'রাজশাহীতে জরুরি অ্যাম্বুলেন্স সার্ভিসের ২৪/৭ হটলাইন নম্বর দাও'
    }
  ] : [
    {
      id: 'specialist',
      icon: Stethoscope,
      accent: 'teal',
      title: 'Find a Specialist',
      desc: 'Verified doctors by specialty',
      prompt: 'Show me verified specialist doctors in Rajshahi'
    },
    {
      id: 'appointment',
      icon: CalendarDays,
      accent: 'blue',
      title: 'Book Appointment',
      desc: 'Live chamber & online slots',
      prompt: 'How do I book an appointment with a doctor?'
    },
    {
      id: 'medicine',
      icon: Pill,
      accent: 'emerald',
      title: 'Search Medicine',
      desc: 'Stock, generic & prices',
      prompt: 'Check medicine availability and price in Rajshahi pharmacies'
    },
    {
      id: 'prescription',
      icon: FileText,
      accent: 'purple',
      title: 'Upload Prescription',
      desc: 'Instant AI scan & pharmacy match',
      isUpload: true
    },
    {
      id: 'hospital',
      icon: HeartPulse,
      accent: 'rose',
      title: 'ICU & Hospital Beds',
      desc: 'Real-time bed availability',
      prompt: 'What are the current ICU and general bed availabilities in Rajshahi hospitals?'
    },
    {
      id: 'diagnostic',
      icon: FlaskConical,
      accent: 'amber',
      title: 'CBC & Test Fees',
      desc: 'Diagnostic price comparison',
      prompt: 'What is the cost of a CBC test in Rajshahi diagnostic centers?'
    },
    {
      id: 'ambulance',
      icon: Ambulance,
      accent: 'red',
      title: 'Emergency Ambulance',
      desc: '24/7 ALS, BLS & ICU dispatch',
      prompt: 'Give me 24/7 emergency ambulance dispatch numbers in Rajshahi'
    }
  ];

  if (!open) {
    return (
      <button
        className="agent-launch"
        onClick={() => setOpen(true)}
        aria-label="Open Niramoy healthcare assistant"
        title={isBangla ? 'নিরাময় এআই সহকারী' : 'Niramoy AI Assistant'}
      >
        <span className="agent-launch-glow"></span>
        <span className="agent-launch-icon">
          <Sparkles size={22} />
        </span>
        <span className="agent-launch-status" title="Active"></span>
      </button>
    );
  }

  return (
    <section
      className={`agent-workspace ${embedded ? 'embedded' : ''} ${expanded ? 'expanded' : ''}`}
      data-theme={localTheme}
      aria-label="Niramoy healthcare workspace"
      onDragOver={e => e.preventDefault()}
      onDrop={e => {
        e.preventDefault();
        attach(e.dataTransfer.files[0]);
      }}
    >
      {/* ─── Modern Frosted Header ─── */}
      <header className="agent-header">
        <div className="agent-brand">
          <div className="agent-brand-mark">
            <Sparkles size={22} />
            <span className="agent-brand-glow"></span>
          </div>
          <div className="agent-brand-info">
            <div className="agent-brand-title">
              <strong>{isBangla ? 'নিরাময় এআই সহকারী' : 'Niramoy AI'}</strong>
              <span className="agent-online-pill">
                <span className="agent-live-dot"></span>
                {isBangla ? 'লাইভ সক্রিয়' : 'Live Online'}
              </span>
            </div>
            <small>{isBangla ? 'ভেরিফাইড স্বাস্থ্যসেবা তথ্য ও স্মার্ট অ্যাসিস্ট্যান্ট' : 'Grounded clinical intelligence & live bookings'}</small>
          </div>
        </div>

        <div className="agent-header-actions">
          {/* Theme switcher */}
          <button
            className="agent-tool-btn"
            aria-label="Toggle theme"
            title={localTheme === 'dark' ? 'Switch to Light mode' : localTheme === 'light' ? 'Switch to Auto theme' : 'Switch to Dark mode'}
            onClick={toggleLocalTheme}
          >
            {localTheme === 'dark' ? <Moon size={16} /> : localTheme === 'light' ? <Sun size={16} /> : <Sparkles size={16} />}
          </button>

          {/* Reset chat button */}
          <button
            className="agent-tool-btn"
            aria-label="New chat"
            title={isBangla ? 'নতুন চ্যাট শুরু করুন' : 'Start new chat'}
            onClick={handleResetChat}
          >
            <RotateCcw size={16} />
          </button>

          {/* Expand / Minimize / Close */}
          <button
            className="agent-tool-btn"
            aria-label={expanded ? 'Compress workspace' : 'Expand workspace'}
            title={expanded ? 'Compress workspace' : 'Expand workspace'}
            aria-pressed={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          {!embedded && (
            <>
              <button
                className="agent-tool-btn"
                aria-label="Minimize"
                title="Minimize"
                onClick={() => {
                  setVoiceOpen(false);
                  setOpen(false);
                }}
              >
                <Minus size={16} />
              </button>
              <button
                className="agent-tool-btn agent-tool-close"
                aria-label="Close"
                title="Close"
                onClick={() => {
                  abort.current?.abort();
                  setVoiceOpen(false);
                  setOpen(false);
                }}
              >
                <X size={16} />
              </button>
            </>
          )}
        </div>
      </header>

      {/* ─── Scrollable Messages / Welcome Area ─── */}
      <div
        ref={list}
        className="agent-messages"
        role="log"
        onScroll={e => {
          const isFar = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight > 90;
          setScrolled(isFar);
        }}
      >
        {!messages.length && (
          <div className="agent-welcome">
            <div className="agent-welcome-top">
              <span className="agent-badge">
                <ShieldCheck size={13} />
                <span>{isBangla ? 'নিরাময় এআই স্বাস্থ্য সহায়ক' : 'NIRAMOY AI HEALTHCARE ASSISTANT'}</span>
              </span>
              <span className="agent-rag-badge">
                <span className="rag-live-dot"></span>
                {isBangla ? 'লাইভ ক্লিনিক্যাল ডাটাবেজ' : 'Live Clinical RAG'}
              </span>
            </div>

            <div className="agent-welcome-hero">
              <div className="agent-welcome-orb" aria-hidden="true">
                <div className="agent-orb-core">
                  <Sparkles size={28} />
                </div>
                <div className="agent-orb-halo"></div>
                <div className="agent-orb-pulse"></div>
              </div>
              <h2 className="agent-welcome-title">
                {isBangla ? 'আজ আপনাকে কীভাবে সহায়তা করতে পারি?' : 'How can we help you today?'}
              </h2>
              <p className="agent-welcome-subtitle">
                {isBangla
                  ? 'রাজশাহীর ভেরিফাইড ডাক্তার, ফার্মেসির স্টক, হাসপাতালের বেড ও ডায়াগনস্টিক টেস্টের তাৎক্ষণিক লাইভ তথ্য।'
                  : 'Find specialist doctors, check live pharmacy stock, view hospital bed availability, and compare diagnostic test fees.'}
              </p>
            </div>

            <div className="agent-quick-section">
              <span className="agent-quick-label">
                {isBangla ? 'কী সেবা প্রয়োজন বেছে নিন:' : 'Suggested quick actions:'}
              </span>
              <div className="agent-quick-grid">
                {QUICK_ACTIONS.map(action => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      className={`agent-quick-card accent-${action.accent}`}
                      onClick={() => {
                        if (action.isUpload) {
                          file.current?.click();
                        } else if (action.prompt) {
                          send(action.prompt);
                        }
                      }}
                    >
                      <div className="agent-quick-icon-wrap">
                        <Icon size={18} />
                      </div>
                      <div className="agent-quick-content">
                        <strong>{action.title}</strong>
                        <small>{action.desc}</small>
                      </div>
                      <ArrowRight size={15} className="agent-quick-arrow" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div className={`agent-message ${m.role}`} key={m.key || i}>
            {m.payloads?.filter(p => p.widget === 'EMERGENCY_TRIAGE_CARD').map((p, j) => (
              <AgentCards key={`em-${j}`} payload={p} act={act} busy={busy || voiceOpen} />
            ))}

            {m.voice && (
              <div className="agent-voice-bubble">
                <span><AudioLines size={16} /> Voice message • {formatDuration(m.voice.duration)}</span>
                <audio controls preload="metadata" aria-label="Sent voice message" src={m.voice.url} />
              </div>
            )}

            {m.text && <AgentMarkdown text={m.text} />}

            {m.payloads?.filter(p => p.widget !== 'EMERGENCY_TRIAGE_CARD').map((p, j) => (
              <AgentCards key={j} payload={p} act={act} busy={busy || voiceOpen} />
            ))}
          </div>
        ))}

        {status && (
          <div className="agent-live-status" role="status">
            <span className="agent-typing-dot"></span>
            <span>{status}</span>
          </div>
        )}

        {busy && !status && (
          <div className="agent-live-status" role="status">
            <div className="agent-loading-dots">
              <i></i><i></i><i></i>
            </div>
            <span>{isBangla ? 'তথ্য যাচাই ও প্রস্তুত হচ্ছে...' : 'Verifying and preparing response…'}</span>
          </div>
        )}
      </div>

      {/* Floating latest response scroll button (only when scrolled up AND messages exist) */}
      {scrolled && messages.length > 0 && (
        <button
          className="agent-scroll"
          onClick={() => {
            setScrolled(false);
            if (list.current) list.current.scrollTop = list.current.scrollHeight;
          }}
        >
          <ArrowDown size={14} />
          <span>{isBangla ? 'সর্বশেষ উত্তর' : 'Latest response'}</span>
        </button>
      )}

      {/* ─── Footer Composer Area ─── */}
      <footer className="agent-footer">
        {error && (
          <div className="agent-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {authRequired && (
          <p className="agent-auth-prompt">
            <Link to="/signin">{isBangla ? 'লগইন করে সেবাটি সম্পূর্ণ করুন →' : 'Sign in to continue →'}</Link>
          </p>
        )}

        {preview && (
          <div className="agent-preview-wrap">
            <img className="agent-preview" alt="Attached prescription" src={preview} />
            <button className="agent-preview-clear" onClick={() => setPreview(null)} title="Remove file">
              <X size={14} />
            </button>
          </div>
        )}

        {progress !== null && <progress aria-label="Upload progress" value={progress} max="100" />}

        {voiceOpen ? (
          <VoiceRecorder
            isBangla={isBangla}
            onCancel={() => setVoiceOpen(false)}
            onSend={clip => {
              if (running.current) return;
              const url = URL.createObjectURL(clip.blob);
              voiceUrls.current.push(url);
              setVoiceOpen(false);
              send(clip.text, { url, duration: clip.duration });
            }}
          />
        ) : (
          <>
            <div className="agent-composer-tools">
              <span className="agent-security-badge">
                <ShieldCheck size={13} />
                {isBangla ? 'আপনার গতিতে নিরাপদ সেবা' : 'Care at your pace • HIPAA & GDPR Safe'}
              </span>
              <button
                className={`agent-location ${coordinates ? 'active' : ''}`}
                disabled={busy}
                onClick={() => {
                  if (!navigator.geolocation) {
                    setError(isBangla ? 'এই ব্রাউজারে লোকেশন পাওয়া যাচ্ছে না।' : 'Location is unavailable in this browser.');
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    p => setCoordinates({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
                    () => setError(isBangla ? 'লোকেশন শেয়ার করা যায়নি। মেসেজে আপনার শহর উল্লেখ করুন।' : 'Location could not be shared. Enter your city in the message.'),
                    { timeout: 10000, maximumAge: 60000 }
                  );
                }}
              >
                <MapPin size={13} />
                {coordinates
                  ? (isBangla ? 'লোকেশন সংযুক্ত' : 'Location shared')
                  : (isBangla ? 'কাছের সেবা খুঁজুন' : 'Nearby care')}
              </button>
            </div>

            <div className="agent-dock">
              <button
                className="agent-icon"
                aria-label="Attach prescription"
                title={isBangla ? 'প্রেসক্রিপশন আপলোড করুন' : 'Attach prescription'}
                disabled={busy}
                onClick={() => file.current?.click()}
              >
                <Paperclip size={19} />
              </button>

              <textarea
                ref={dock}
                aria-label="Message"
                maxLength={6000}
                rows={1}
                placeholder={isBangla ? 'বাংলা, English বা Banglish-এ যেকোনো স্বাস্থ্যসেবা প্রশ্ন লিখুন...' : 'Ask about doctors, medicines, test fees, or care...'}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />

              <button
                className="agent-icon agent-mic"
                aria-label="Record voice message"
                title={isBangla ? 'ভয়েস মেসেজ রেকর্ড করুন' : 'Record voice message'}
                disabled={busy}
                onClick={() => setVoiceOpen(true)}
              >
                <Mic size={19} />
              </button>

              <button
                className="agent-primary agent-send"
                aria-label="Send message"
                title={isBangla ? 'মেসেজ পাঠান' : 'Send message'}
                disabled={busy || !input.trim()}
                onClick={() => send()}
              >
                <Send size={18} />
              </button>
            </div>
          </>
        )}

        <input
          type="file"
          ref={file}
          hidden
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={e => {
            attach(e.target.files[0]);
            e.target.value = '';
          }}
        />

        <small className="agent-disclaimer">
          <ShieldCheck size={12} />
          {isBangla
            ? 'চিকিৎসা সংক্রান্ত যেকোনো চূড়ান্ত সিদ্ধান্ত বিশেষজ্ঞ চিকিৎসক বা ফার্মাসিস্টের পরামর্শ অনুযায়ী নিন।'
            : 'Review medical decisions with a clinician or pharmacist. Live data grounded in Rajshahi directories.'}
        </small>
      </footer>
    </section>
  );
}
