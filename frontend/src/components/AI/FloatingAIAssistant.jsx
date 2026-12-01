import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import { aiAPI, BASE_URL } from '../../services/api';
import './FloatingAIAssistant.css';
import {
  Sparkles, X, Minimize2, Maximize2, Mic, MicOff,
  Send, Camera, Volume2, VolumeX, RotateCcw,
  Copy, Check, ArrowRight, Plus, ShieldAlert, ExternalLink
} from 'lucide-react';

const STORAGE_KEY_MESSAGES = 'niramoy_ai_messages_v3';

// Clean markdown for natural text-to-speech
function sanitizeForSpeech(raw) {
  if (!raw) return '';
  return raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/#{1,6}\s?/g, '')
    .replace(/৳\s?(\d+)/g, '$1 Taka')
    .replace(/[\[\]\(\)\{\}`_~]/g, ' ')
    .replace(/\n+/g, '. ')
    .slice(0, 300);
}

export default function FloatingAIAssistant() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { lang, language: globalLang, setLanguage, isBangla, t } = useLanguage();
  const language = lang || globalLang || 'en';

  // Widget States
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [showTools, setShowTools] = useState(false);

  // Speech Recognition & Natural TTS
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [availableVoices, setAvailableVoices] = useState([]);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const askedViaVoiceRef = useRef(false);

  // Image Upload
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Conversation Messages
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY_MESSAGES);
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const hasWarmedServerRef = useRef(false);

  useEffect(() => {
    if (isOpen && !hasWarmedServerRef.current) {
      hasWarmedServerRef.current = true;
      // Silently wake Render free-tier backend while the user types
      fetch(`${BASE_URL}/ai/health`).catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
    }
  }, [messages, isOpen, isMinimized, isThinking]);

  // Persist session
  useEffect(() => {
    try {
      if (messages.length > 0) {
        sessionStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages.slice(-20)));
      }
    } catch (e) {}
  }, [messages]);

  // Load natural TTS voices
  useEffect(() => {
    const loadVoices = () => {
      if ('speechSynthesis' in window) {
        const v = window.speechSynthesis.getVoices();
        if (v && v.length > 0) setAvailableVoices(v);
      }
    };
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Natural TTS
  const speakText = useCallback((text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const clean = sanitizeForSpeech(text);
    if (!clean) return;

    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 0.98;
    utter.pitch = 1.02;

    if (language === 'bn') {
      utter.lang = 'bn-BD';
      const bnVoice = availableVoices.find(v => v.lang.includes('bn') || v.name.includes('Bangla') || v.name.includes('Bengali'));
      if (bnVoice) utter.voice = bnVoice;
    } else {
      utter.lang = 'en-US';
      const enVoice = availableVoices.find(v => (v.name.includes('Natural') || v.name.includes('Google')) && v.lang.startsWith('en'));
      if (enVoice) utter.voice = enVoice;
    }

    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utter);
  }, [language, availableVoices]);

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  // Continuous Speech Recognition with 1.4s silence auto-send
  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language === 'bn' ? 'bn-BD' : 'en-US';

      rec.onresult = (e) => {
        let finalTrans = '';
        let interimTrans = '';

        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            finalTrans += e.results[i][0].transcript;
          } else {
            interimTrans += e.results[i][0].transcript;
          }
        }

        const currentSaid = (finalTrans || interimTrans).trim();
        if (currentSaid) {
          setInterimTranscript(currentSaid);
          setInputText(currentSaid);

          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

          silenceTimerRef.current = setTimeout(() => {
            rec.stop();
            setIsListening(false);
            setInterimTranscript('');
            handleSendMessage(currentSaid, true);
          }, 1400);
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
      };

      rec.onerror = (err) => {
        console.warn('Speech recognition status:', err.error);
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = rec;
    }

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [language]);

  const toggleListening = () => {
    if (isSpeaking) stopSpeaking();

    if (isListening) {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
    } else {
      setInputText('');
      setInterimTranscript('');
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err) {
        setIsListening(false);
      }
    }
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPEG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image size exceeds 5MB limit.');
      return;
    }

    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    setSelectedImage(null);
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImagePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Send Message
  const handleSendMessage = async (textToSend = inputText, viaVoice = false) => {
    const trimmed = (typeof textToSend === 'string' ? textToSend : inputText).trim();
    if (!trimmed && !selectedImage) return;

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    stopSpeaking();
    askedViaVoiceRef.current = Boolean(viaVoice);

    // Image Upload Flow
    if (selectedImage) {
      const currentImg = selectedImage;
      const currentUrl = imagePreviewUrl;

      const userMsg = {
        id: `usr-${Date.now()}`,
        sender: 'user',
        text: trimmed || (language === 'bn' ? 'ওষুধের ছবি আপলোড করা হয়েছে' : 'Uploaded medicine packaging for analysis'),
        imagePreview: currentUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, userMsg]);
      handleClearImage();
      setInputText('');
      setIsThinking(true);

      try {
        const formData = new FormData();
        formData.append('image', currentImg);
        if (trimmed) formData.append('question', trimmed);
        formData.append('language', language === 'bn' ? 'bangla' : 'english');
        const res = await aiAPI.analyzeMedicineImage(formData);

        if (res && res.identified) {
          let replyText = '';
          if (res.reply) {
            replyText = res.extractedText && res.mode === 'ocr_qa'
              ? `${language === 'bn' ? 'ছবি থেকে পড়া লেখা (OCR):' : 'OCR Reading:'}\n"${res.extractedText.slice(0, 320)}"\n\n${res.reply}`
              : res.reply;
          } else if (res.detectedLabel) {
            const med = res.detectedLabel;
            replyText = language === 'bn'
              ? `শনাক্তকৃত ওষুধ: **${med.brand_name}** (${med.generic_name} ${med.strength}, ${med.dosage_form})\n\nপ্রস্তুতকারক: ${med.manufacturer}\nমূল্য: ${med.unit_price}\nপ্রাপ্তিস্থান: ${med.verified_pharmacy}`
              : `Identified Medicine: **${med.brand_name}** (${med.generic_name} ${med.strength}, ${med.dosage_form})\n\nManufacturer: ${med.manufacturer}\nUnit Price: ${med.unit_price}\nAvailable: ${med.verified_pharmacy}`;
          }

          setMessages(prev => [
            ...prev,
            {
              id: `ai-${Date.now()}`,
              sender: 'ai',
              text: replyText,
              provider: res.provider || '',
              elapsedMs: res.elapsedMs || null,
              entities: Array.isArray(res.entities) ? res.entities : [],
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              suggestedActions: Array.isArray(res.suggestedActions) && res.suggestedActions.length
                ? res.suggestedActions
                : [
                    { label: language === 'bn' ? 'ফার্মেসি খুঁজুন' : 'Find Pharmacy', link: '/pharmacies' },
                    { label: language === 'bn' ? 'ওষুধ ক্যাটালগ' : 'Medicine Catalog', link: '/medicines' }
                  ]
            }
          ]);
          if (res.detectedLabel?.brand_name) {
            speakText(`Identified medicine: ${res.detectedLabel.brand_name}`);
          }
        } else {
          setMessages(prev => [
            ...prev,
            {
              id: `ai-${Date.now()}`,
              sender: 'ai',
              text: res?.reply || (language === 'bn' ? 'ছবির লেখাটি স্পষ্ট নয়। অনুগ্রহ করে ওষুধের নাম ও পাওয়ার স্পষ্ট দেখা যায় এমন ছবি দিন।' : 'The label is unclear. Please capture a well-lit photo showing the brand name.'),
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]);
        }
      } catch (err) {
        setMessages(prev => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'ai',
            text: language === 'bn' ? 'দুঃখিত, ছবিটি বিশ্লেষণ করা সম্ভব হয়নি।' : "Couldn't analyze the image right now.",
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      } finally {
        setIsThinking(false);
      }
      return;
    }

    // Standard Text Chat Flow
    const userMsg = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsThinking(true);

    try {
      let userCoords = null;
      try {
        const stored = sessionStorage.getItem('niramoy_user_coords');
        if (stored) userCoords = JSON.parse(stored);
      } catch (_) {}

      let sessionId = null;
      try {
        sessionId = sessionStorage.getItem('niramoy_ai_session_id');
        if (!sessionId) {
          sessionId = 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
          sessionStorage.setItem('niramoy_ai_session_id', sessionId);
        }
      } catch (_) {}

      const res = await aiAPI.chat({
        sessionId,
        message: trimmed,
        language,
        userCoordinates: userCoords,
        history: messages.slice(-6).map(m => ({
          role: m.sender === 'user' ? 'user' : 'model',
          content: m.text
        }))
      });

      const aiReplyText = res?.reply || (language === 'bn' ? 'রাজশাহীর স্বাস্থ্য তথ্য সংগ্রহ করা সম্ভব হয়নি।' : "I couldn't retrieve the latest data. Please browse our Doctor or Pharmacy directory.");
      const rawEntities = Array.isArray(res?.entities) ? res.entities : (Array.isArray(res?.data) ? res.data : []);
      const entities = rawEntities.map(e => {
        const isDiagnostic = e.type === 'diagnostic' || !!e.centerName || !!e.testName;
        const isMedicine = e.type === 'medicine' || !!e.brand_name || !!e.generic_name;
        const isAmbulance = e.type === 'ambulance' || !!e.vehicleType || !!e.ambulanceType;

        if (isDiagnostic) {
          const testName = e.name || e.testName || 'ল্যাব টেস্ট';
          const centerName = e.centerName || 'ভেরিফাইড ডায়াগনস্টিক কমপ্লেক্স';
          const feeStr = e.fee ? (typeof e.fee === 'number' ? `৳${e.fee}` : `${e.fee}`) : '';
          return {
            _id: e._id || e.id,
            id: e.id || e._id,
            type: 'diagnostic',
            name: centerName,
            specialty: `🔬 টেস্ট: ${testName}`,
            chamber: e.address || 'লক্ষ্মীপুর, রাজশাহী',
            fee: feeStr,
            link: e.link || '/diagnostics',
            actionLabel: language === 'bn' ? 'টেস্ট বুকিং' : 'Book Test'
          };
        }

        if (isMedicine || e.type === 'medicine') {
          const brand = e.brand_name || e.title || e.name || 'ওষুধ';
          const generic = e.subtitle || (e.generic_name ? `${e.generic_name} ${e.strength || ''}` : (e.dosage_form || 'ট্যাবলেট'));
          const priceStr = e.unit_price || e.mrp || e.price ? `৳${String(e.unit_price || e.mrp || e.price).replace(/^৳/, '')}` : '';
          return {
            _id: e._id || e.id,
            id: e.id || e._id,
            type: 'medicine',
            name: brand,
            specialty: `💊 ${generic}`,
            chamber: e.pharmacy_name || e.pharmacy || e.details || 'নিকটস্থ ফার্মেসি',
            fee: priceStr,
            link: e.link || '/medicines',
            actionLabel: e.actionLabel || (language === 'bn' ? 'অর্ডার করুন' : 'Order')
          };
        }

        if (e.type === 'pharmacy') {
          return {
            _id: e._id || e.id,
            id: e.id || e._id,
            type: 'pharmacy',
            name: e.title || e.name || 'Niramoy Partner Pharmacy',
            specialty: e.subtitle || '🏪 Licensed Pharmacy',
            chamber: e.details || e.address || 'Rajshahi',
            fee: e.phone || '',
            link: e.link || '/pharmacies',
            actionLabel: e.actionLabel || (language === 'bn' ? 'ফার্মেসি দেখুন' : 'View Pharmacy')
          };
        }

        if (isAmbulance) {
          const title = e.providerName || e.name || 'জরুরি অ্যাম্বুলেন্স';
          const typeName = e.ambulanceType || e.vehicleType || 'Basic Ambulance';
          const phone = e.phone || '0721-775094';
          return {
            _id: e._id || e.id,
            id: e.id || e._id,
            type: 'ambulance',
            name: title,
            specialty: `🚑 ${typeName}`,
            chamber: e.area || 'রাজশাহী সদর',
            fee: e.baseFare ? `৳${e.baseFare}` : '২৪/৭ সার্ভিস',
            link: `tel:${phone.replace(/[^+0-9]/g, '')}`,
            actionLabel: language === 'bn' ? 'কল করুন' : 'Call'
          };
        }

        // Default: Doctor
        let chamber = e.chamber || e.workplace || e.hospital || '';
        let fee = e.fee || e.consultation_fee || '';
        if (typeof fee === 'number') fee = `৳${fee}`;
        if (e.details) {
          if (!chamber) {
            const mChamber = e.details.match(/Chamber:\s*([^|]+)/i);
            if (mChamber) chamber = mChamber[1].trim();
          }
          if (!fee) {
            const mFee = e.details.match(/Fee:\s*([^|]+)/i);
            if (mFee) fee = mFee[1].trim();
          }
        }
        return {
          _id: e._id || e.id,
          id: e.id || e._id,
          type: 'doctor',
          name: e.name || (language === 'bn' ? 'যাচাইকৃত বিশেষজ্ঞ ডাক্তার' : 'Verified Specialist Doctor'),
          specialty: e.specialty || (language === 'bn' ? 'ক্লিনিক্যাল কনসালটেন্ট' : 'Clinical Specialist'),
          chamber,
          fee,
          details: e.details || '',
          link: e.link || (e._id ? `/doctors/${e.slug || e._id}` : '/doctors'),
          actionLabel: e.actionLabel || (language === 'bn' ? 'বুকিং' : 'Book')
        };
      }).filter(e => e.name || e.specialty);

      const suggestedActions = res?.suggestedActions || [];

      const aiMsg = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: aiReplyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        entities,
        suggestedActions,
        provider: res?.provider || 'niramoy_rag'
      };

      setMessages(prev => [...prev, aiMsg]);
      // Only speak out loud if the query was submitted via Voice
      if (askedViaVoiceRef.current) {
        speakText(aiReplyText);
        askedViaVoiceRef.current = false;
      }
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: 'ai',
          text: language === 'bn' ? 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। সরাসরি ডাক্তারদের তালিকায় খোঁজ করুন।' : "Couldn't connect to the healthcare server. You can consult verified doctors from our Doctors directory.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          suggestedActions: [
            { label: language === 'bn' ? 'ডাক্তার খুঁজুন' : 'Browse Doctors', link: '/doctors' },
            { label: language === 'bn' ? 'জরুরি অ্যাম্বুলেন্স' : 'Emergency Ambulance', link: '/ambulance' }
          ]
        }
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleResetChat = () => {
    stopSpeaking();
    setMessages([]);
    sessionStorage.removeItem(STORAGE_KEY_MESSAGES);
  };

  const handleActionLink = (url) => {
    if (!url) return;
    if (url.startsWith('tel:')) {
      window.location.href = url;
    } else if (url.startsWith('http')) {
      window.open(url, '_blank');
    } else {
      setIsOpen(false);
      navigate(url);
    }
  };

  const renderBubbleText = (text) => {
    if (!text) return null;
    const lines = text.split('\n');

    return (
      <div className="niramoy-ai-prose-body">
        {lines.map((line, lineIdx) => {
          const trimmed = line.trim();

          // Highlight Section Headers like "আপনার জন্য করণীয়:" or "আপনার জন্য করণীয়:" in signature teal
          const isSectionHeader = /^(আপনার জন্য করণীয়|আপনার জন্য করণীয়|করণীয়|করণীয়|জরুরি তথ্য|নির্দেশনা|পরামর্শ):/i.test(trimmed);
          if (isSectionHeader) {
            return (
              <div key={lineIdx} className="niramoy-ai-section-title">
                {trimmed}
              </div>
            );
          }

          if (!trimmed) {
            return <div key={lineIdx} style={{ height: '8px' }} />;
          }

          // Split line by markdown links and route mentions
          const parts = line.split(/(\[[^\]]+\]\([^)]+\)|\/(?:diagnostics|doctors|medicines|hospitals|ambulance|pharmacies)\b)/g);

          return (
            <div key={lineIdx} className="niramoy-ai-line">
              {parts.map((part, partIdx) => {
                const mdMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
                if (mdMatch) {
                  const [, label, url] = mdMatch;
                  return (
                    <button
                      key={partIdx}
                      type="button"
                      className="niramoy-ai-inline-btn"
                      onClick={() => handleActionLink(url)}
                    >
                      <span>{label}</span>
                      <ArrowRight size={11} />
                    </button>
                  );
                }

                const routeMatch = part.match(/^\/(diagnostics|doctors|medicines|hospitals|ambulance|pharmacies)$/);
                if (routeMatch) {
                  const routeNames = {
                    '/doctors': 'ডাক্তার তালিকা',
                    '/diagnostics': 'ল্যাব টেস্ট',
                    '/medicines': 'ওষুধ অর্ডার',
                    '/hospitals': 'হাসপাতাল ও বেড',
                    '/ambulance': 'জরুরি অ্যাম্বুলেন্স',
                    '/pharmacies': 'ফার্মেসি'
                  };
                  return (
                    <button
                      key={partIdx}
                      type="button"
                      className="niramoy-ai-route-pill"
                      onClick={() => handleActionLink(part)}
                      title={`Go to ${part}`}
                    >
                      <span>{part}</span>
                      <span className="niramoy-ai-route-label">({routeNames[part] || 'দেখুন'})</span>
                      <ArrowRight size={10} />
                    </button>
                  );
                }

                return part;
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const assistantUi = (
    <>
      {/* ── 1. FLOATING LAUNCHER BUTTON (PORTALED CLEAR ABOVE NETLIFY BADGE) ── */}
      {!isOpen && (
        <button
          className="niramoy-ai-launcher"
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          aria-label="Open Niramoy Healthcare AI Assistant"
          title={language === 'bn' ? 'নিরাময় এআই সহকারী' : 'Niramoy AI Assistant'}
        >
          <div className="niramoy-ai-launcher__icon-wrap">
            <Sparkles size={18} />
            <span className="niramoy-ai-launcher__badge-dot" />
          </div>
          <span className="niramoy-ai-launcher__title">
            {language === 'bn' ? 'নিরাময় এআই' : 'Niramoy AI'}
          </span>
        </button>
      )}

      {/* ── 2. SIMPLE, HARMONIOUS AI WINDOW ── */}
      {isOpen && (
        <div
          className={`niramoy-ai-window ${isMinimized ? 'minimized' : ''}`}
          role="dialog"
          aria-label="Niramoy AI Healthcare Assistant"
        >
          {/* Header */}
          <div className="niramoy-ai-header">
            <div className="niramoy-ai-header__brand">
              <div className="niramoy-ai-header__avatar">
                <Sparkles size={20} />
                <span className="niramoy-ai-header__status-dot" />
              </div>
              <div>
                <div className="niramoy-ai-header__title">
                  {language === 'bn' ? 'নিরাময় এআই' : 'Niramoy AI'}
                </div>
                <div className="niramoy-ai-header__subtitle">
                  {language === 'bn' ? 'রাজশাহী ডিজিটাল হেলথ গাইড' : 'Rajshahi Healthcare Guide'}
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="niramoy-ai-header__actions">
              <div className="niramoy-ai-lang-pill">
                <button
                  type="button"
                  className={`niramoy-ai-lang-btn ${language === 'en' ? 'active' : ''}`}
                  onClick={() => setLanguage('en')}
                >
                  EN
                </button>
                <button
                  type="button"
                  className={`niramoy-ai-lang-btn ${language === 'bn' ? 'active' : ''}`}
                  onClick={() => setLanguage('bn')}
                >
                  বাং
                </button>
              </div>

              <button
                type="button"
                className="niramoy-ai-icon-btn"
                onClick={handleResetChat}
                title={language === 'bn' ? 'নতুন চ্যাট' : 'Reset chat'}
              >
                <RotateCcw size={15} />
              </button>

              <button
                type="button"
                className="niramoy-ai-icon-btn"
                onClick={() => {
                  stopSpeaking();
                  if (isListening) toggleListening();
                  setIsOpen(false);
                  navigate('/ai');
                }}
                title={language === 'bn' ? 'সম্পূর্ণ এআই ওয়ার্কস্পেস খুলুন' : 'Open Full AI Workspace'}
              >
                <ExternalLink size={15} />
              </button>

              <button
                type="button"
                className="niramoy-ai-icon-btn"
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? 'Maximize' : 'Minimize'}
              >
                {isMinimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
              </button>

              <button
                type="button"
                className="niramoy-ai-icon-btn"
                onClick={() => {
                  stopSpeaking();
                  if (isListening) toggleListening();
                  setIsOpen(false);
                }}
                title={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Main Body */}
          {!isMinimized && (
            <>
              <div className="niramoy-ai-body">
                {/* ═══ SIMPLE GREETING BUBBLE (IF EMPTY) ═══ */}
                {messages.length === 0 ? (
                  <div className="niramoy-ai-greeting-bubble">
                    <div className="niramoy-ai-greeting-title">
                      <Sparkles size={16} style={{ color: '#087F8C' }} />
                      <span>{language === 'bn' ? 'স্বাগতম!' : 'Welcome to Niramoy AI'}</span>
                    </div>
                    <p className="niramoy-ai-greeting-text">
                      {language === 'bn'
                        ? 'আমি রাজশাহীর বিশেষজ্ঞ ডাক্তার, চেম্বার শিডিউল, হাসপাতালের বেড এবং ওষুধের তথ্য জানতে সহায়তা করতে পারি।'
                        : 'I can assist you with verified Rajshahi doctors, chamber schedules, hospital beds, and medicines.'}
                    </p>

                    {/* Simple Quick Action Suggestions */}
                    <div className="niramoy-ai-quick-pills">
                      <button
                        type="button"
                        className="niramoy-ai-pill-btn"
                        onClick={() => handleSendMessage(language === 'bn' ? 'রাজশাহীর বিশেষজ্ঞ ডাক্তারদের তালিকা' : 'Find specialist doctors in Rajshahi')}
                      >
                        🩺 {language === 'bn' ? 'ডাক্তার খুঁজুন' : 'Find a Doctor'}
                      </button>
                      <button
                        type="button"
                        className="niramoy-ai-pill-btn"
                        onClick={() => handleSendMessage(language === 'bn' ? 'ওষুধের সঠিক ডোজ, সেবনবিধি ও পার্শ্বপ্রতিক্রিয়া জানুন' : 'Understand medicine dosage and side effects')}
                      >
                        💊 {language === 'bn' ? 'ওষুধ সম্পর্কে জানুন' : 'Understand a Medicine'}
                      </button>
                      <button
                        type="button"
                        className="niramoy-ai-pill-btn"
                        onClick={() => handleSendMessage(language === 'bn' ? 'নিরাময়ে ডাক্তার অ্যাপয়েন্টমেন্ট কীভাবে বুক করব?' : 'How do I book a doctor appointment on Niramoy?')}
                      >
                        📅 {language === 'bn' ? 'অ্যাপয়েন্টমেন্ট বুকিং' : 'Book an Appointment'}
                      </button>
                      <button
                        type="button"
                        className="niramoy-ai-pill-btn"
                        onClick={() => handleSendMessage(language === 'bn' ? 'সুস্থ থাকার সাধারণ স্বাস্থ্য পরামর্শ ও নির্দেশিকা' : 'General health and wellness advice')}
                      >
                        💡 {language === 'bn' ? 'সাধারণ স্বাস্থ্য তথ্য' : 'General Health Info'}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ═══ MESSAGE BUBBLE STREAM ═══ */
                  messages.map((m) => (
                    <div key={m.id} className={`niramoy-ai-message ${m.sender}`}>
                      <div className="niramoy-ai-bubble">
                        {m.imagePreview && (
                          <img
                            src={m.imagePreview}
                            alt="Uploaded attachment"
                            style={{ maxWidth: '100%', maxHeight: 160, borderRadius: 8, marginBottom: 6, objectFit: 'cover' }}
                          />
                        )}

                        {renderBubbleText(m.text)}

                        {/* Clean Doctor Result Links (Only if real data exists) */}
                        {m.entities && m.entities.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                            {m.entities.map((doc, idx) => (
                              <div
                                key={idx}
                                className="niramoy-ai-doc-pill"
                                onClick={() => {
                                  setIsOpen(false);
                                  if (doc.link && doc.link.startsWith('tel:')) {
                                    window.location.href = doc.link;
                                  } else if (doc.link && doc.link.startsWith('http')) {
                                    window.open(doc.link, '_blank');
                                  } else {
                                    navigate(doc.link || (doc._id ? `/doctors/${doc._id}` : '/doctors'));
                                  }
                                }}
                              >
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div className="niramoy-ai-doc-pill__title">{doc.name || 'Verified Specialist'}</div>
                                  <div className="niramoy-ai-doc-pill__sub">{doc.specialty}</div>
                                  <div className="niramoy-ai-doc-pill__tags">
                                    {doc.chamber && (
                                      <span className="niramoy-ai-doc-tag chamber" title={doc.chamber}>
                                        📍 {doc.chamber}
                                      </span>
                                    )}
                                    {doc.fee && (
                                      <span className="niramoy-ai-doc-tag fee">
                                        💳 {doc.fee}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button type="button" className="niramoy-ai-doc-pill__btn">
                                  <span>{doc.actionLabel || 'Book'}</span>
                                  <ArrowRight size={11} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Meta actions: time, copy, voice */}
                      <div className="niramoy-ai-message__meta">
                        <span>{m.timestamp}</span>

                        {m.sender === 'ai' && (
                          <span
                            style={{
                              fontSize: '0.62rem',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              background: '#ecfdf5',
                              color: '#047857',
                              fontWeight: 700,
                              border: '1px solid #a7f3d0'
                            }}
                          >
                            {m.provider === 'n8n'
                              ? '⚡ n8n Workflow'
                              : m.provider === 'gemini'
                              ? '⚡ Gemini RAG'
                              : '⚡ Niramoy AI'}
                          </span>
                        )}

                        {m.sender === 'ai' && (
                          <>
                            <button
                              type="button"
                              className="niramoy-ai-action-btn"
                              onClick={() => handleCopy(m.id, m.text)}
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check size={11} style={{ color: '#087F8C' }} />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={11} />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              className="niramoy-ai-action-btn"
                              onClick={() => isSpeaking ? stopSpeaking() : speakText(m.text)}
                              title={isSpeaking ? 'Stop voice' : 'Listen aloud'}
                            >
                              {isSpeaking ? (
                                <>
                                  <VolumeX size={11} style={{ color: '#ef4444' }} />
                                  <span style={{ color: '#ef4444' }}>{language === 'bn' ? 'থামান' : 'Stop'}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 size={11} />
                                  <span>{language === 'bn' ? 'শুনুন' : 'Listen'}</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                      </div>

                      {/* Follow-up Quick Action Chips */}
                      {m.suggestedActions && m.suggestedActions.length > 0 && (
                        <div className="niramoy-ai-suggestions">
                          {m.suggestedActions.map((sug, i) => (
                            <button
                              key={i}
                              type="button"
                              className="niramoy-ai-chip"
                              onClick={() => {
                                if (sug.link) {
                                  setIsOpen(false);
                                  navigate(sug.link);
                                } else if (sug.query) {
                                  handleSendMessage(sug.query);
                                } else if (sug.label) {
                                  handleSendMessage(sug.label);
                                }
                              }}
                            >
                              <span>{sug.label}</span>
                              <ArrowRight size={10} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {/* Thinking / Searching Indicator */}
                {isThinking && (
                  <div className="niramoy-ai-typing">
                    <div className="niramoy-ai-dots">
                      <span className="niramoy-ai-dot" />
                      <span className="niramoy-ai-dot" />
                      <span className="niramoy-ai-dot" />
                    </div>
                    <span className="niramoy-ai-typing__text">
                      {language === 'bn' ? 'তথ্য অনুসন্ধান করা হচ্ছে...' : 'Researching healthcare records...'}
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* ── 3. COMPACT COMPOSER ── */}
              <div className="niramoy-ai-composer">
                {/* Image file input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={handleImageChange}
                />

                {/* Selected Image Thumbnail Preview */}
                {selectedImage && (
                  <div className="niramoy-ai-attachment-chip">
                    {imagePreviewUrl && (
                      <img src={imagePreviewUrl} alt="Preview" className="niramoy-ai-attachment-thumb" />
                    )}
                    <span>{selectedImage.name}</span>
                    <button
                      type="button"
                      onClick={handleClearImage}
                      style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 2 }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}

                {/* Live Voice Recording Waveform Banner */}
                {isListening && (
                  <div className="niramoy-ai-voice-banner">
                    <div className="niramoy-ai-voice-waves">
                      <span className="niramoy-ai-wave" />
                      <span className="niramoy-ai-wave" />
                      <span className="niramoy-ai-wave" />
                      <span className="niramoy-ai-wave" />
                      <span className="niramoy-ai-wave" />
                    </div>
                    <div className="niramoy-ai-voice-transcript">
                      {interimTranscript || (language === 'bn' ? 'বলুন, আমি শুনছি...' : 'Listening... Speak naturally')}
                    </div>
                    <button
                      type="button"
                      onClick={toggleListening}
                      style={{
                        background: '#ef4444', color: '#ffffff', border: 'none',
                        borderRadius: 6, padding: '3px 7px', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer'
                      }}
                    >
                      Stop
                    </button>
                  </div>
                )}

                {/* Advanced Tools Tray (Expandable for Voice & Image analysis) */}
                {(showTools || selectedImage || isListening) && (
                  <div className="niramoy-ai-tools-tray">
                    <button
                      type="button"
                      className="niramoy-ai-tray-btn"
                      onClick={() => fileInputRef.current?.click()}
                      title={language === 'bn' ? 'ওষুধ বা প্রেসক্রিপশনের ছবি আপলোড' : 'Upload medicine photo for OCR analysis'}
                    >
                      <Camera size={15} />
                      <span>{language === 'bn' ? 'প্রেসক্রিপশন/ওষুধের ছবি' : 'Photo Scan'}</span>
                    </button>

                    <button
                      type="button"
                      className={`niramoy-ai-tray-btn ${isListening ? 'listening' : ''}`}
                      onClick={toggleListening}
                      title={isListening ? 'ভয়েস থামান' : 'মুখে বলে প্রশ্ন করুন'}
                    >
                      {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                      <span>{isListening ? (language === 'bn' ? 'রেকর্ড থামান' : 'Stop Voice') : (language === 'bn' ? 'ভয়েস ইনপুট' : 'Voice Input')}</span>
                    </button>
                  </div>
                )}

                {/* Clean, Non-Clipped Input Row */}
                <div className="niramoy-ai-input-row">
                  <button
                    type="button"
                    className={`niramoy-ai-tool-toggle ${showTools || selectedImage || isListening ? 'active' : ''}`}
                    onClick={() => setShowTools(prev => !prev)}
                    title={language === 'bn' ? 'অতিরিক্ত টুলস (ছবি ও ভয়েস)' : 'Advanced tools (Photo & Voice)'}
                    aria-label="Toggle advanced tools"
                  >
                    <Plus size={16} />
                  </button>

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    className="niramoy-ai-textarea"
                    style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
                    placeholder={
                      language === 'bn'
                        ? 'ডাক্তার, ওষুধ বা লক্ষণ নিয়ে জিজ্ঞাসা করুন...'
                        : 'Ask symptoms, doctors, medicines...'
                    }
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isThinking}
                  />

                  <button
                    type="button"
                    className="niramoy-ai-send-btn"
                    onClick={() => handleSendMessage()}
                    disabled={isThinking || (!inputText.trim() && !selectedImage)}
                    title={language === 'bn' ? 'পাঠান' : 'Send message'}
                    aria-label="Send message"
                  >
                    <Send size={15} />
                  </button>
                </div>

                {/* Clear Medical Emergency Notice */}
                <div className="niramoy-ai-emergency-note">
                  <ShieldAlert size={13} className="niramoy-ai-emergency-icon" />
                  <span>
                    {language === 'bn'
                      ? 'জরুরি জীবন সংকটে সরাসরি ৯৯৯ অথবা আরএমসিএইচে যোগাযোগ করুন।'
                      : 'In life-threatening emergencies, dial 999 or visit RMCH immediately.'}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(assistantUi, document.body) : assistantUi;
}
