import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2, Send, RotateCcw, LoaderCircle, AudioLines } from 'lucide-react';
import { transcribeVoice } from '../../services/agentApi';

export const formatDuration = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const LIMIT_SECONDS = 90;
const MAX_BYTES = 5 * 1024 * 1024;
export default function VoiceRecorder({ isBangla, onCancel, onSend }) {
  const [phase, setPhase] = useState('ready'), [language, setLanguage] = useState(isBangla ? 'bn' : 'en');
  const [seconds, setSeconds] = useState(0), [clip, setClip] = useState(null), [text, setText] = useState(''), [error, setError] = useState('');
  const resources = useRef({}), epoch = useRef(0), canvas = useRef(null), url = useRef(null), transcript = useRef(''), phaseRef = useRef('ready');
  const label = (en, bn) => isBangla ? bn : en;
  const changePhase = value => { phaseRef.current = value; setPhase(value); };
  function release() {
    const r = resources.current;
    clearInterval(r.timer); clearTimeout(r.limit); cancelAnimationFrame(r.frame);
    r.recognition?.abort(); r.request?.abort();
    if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop();
    r.stream?.getTracks().forEach(t => t.stop());
    r.context?.close().catch(() => {});
    resources.current = {};
  }
  function discard() { epoch.current++; release(); if (url.current) URL.revokeObjectURL(url.current); url.current = null; }
  useEffect(() => () => discard(), []);
  useEffect(() => { const hidden = () => { if (document.hidden && phaseRef.current === 'recording') stop(); }; document.addEventListener('visibilitychange', hidden); return () => document.removeEventListener('visibilitychange', hidden); }, []);
  async function transcribe(blob, generation) {
    changePhase('transcribing');
    const request = new AbortController(); resources.current.request = request;
    try {
      const result = await transcribeVoice(blob, language, request.signal);
      if (generation === epoch.current) { setText(result); changePhase('preview'); }
    } catch (e) { if (generation === epoch.current && e.name !== 'AbortError') { setError(e.message); changePhase('preview'); } }
  }
  function meter(stream, r) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      const context = new AudioContext(); r.context = context;
      context.resume().catch(() => {});
      const analyser = context.createAnalyser(); analyser.fftSize = 256;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        if (resources.current !== r) return;
        const c = canvas.current, ctx = c?.getContext('2d');
        if (ctx) {
          analyser.getByteFrequencyData(data); ctx.clearRect(0, 0, c.width, c.height);
          ctx.fillStyle = getComputedStyle(c).color;
          for (let i = 0; i < 36; i++) { const h = Math.max(3, data[i * 2] / 255 * 46); ctx.fillRect(i * 8 + 1, (56 - h) / 2, 4, h); }
        }
        r.frame = requestAnimationFrame(draw);
      };
      draw();
    } catch { /* Recording still works when audio analysis is unavailable. */ }
  }
  async function start() {
    discard(); const generation = epoch.current;
    setClip(null); setText(''); setError(''); setSeconds(0); transcript.current = '';
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError(label('Voice recording needs HTTPS and a browser with microphone recording support. You can still type your message.', 'ভয়েস রেকর্ডিংয়ের জন্য HTTPS ও সমর্থিত ব্রাউজার প্রয়োজন। আপনি লিখেও পাঠাতে পারেন।')); return;
    }
    changePhase('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      if (generation !== epoch.current) { stream.getTracks().forEach(t => t.stop()); return; }
      const r = { stream, chunks: [], bytes: 0, started: Date.now(), duration: 0 }; resources.current = r;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64000 }); r.recorder = recorder;
      recorder.ondataavailable = event => {
        if (generation !== epoch.current || !event.data.size) return;
        r.chunks.push(event.data); r.bytes += event.data.size;
        if (r.bytes >= MAX_BYTES && recorder.state === 'recording') stop();
      };
      recorder.onerror = () => { if (generation === epoch.current) { discard(); changePhase('ready'); setError('Recording was interrupted. Please check your microphone and try again.'); } };
      recorder.onstop = async () => {
        if (generation !== epoch.current) return;
        clearInterval(r.timer); clearTimeout(r.limit); cancelAnimationFrame(r.frame);
        r.duration = Math.min(LIMIT_SECONDS, Math.max(1, Math.round((Date.now() - r.started) / 1000)));
        setSeconds(r.duration); changePhase('processing');
        // Allow the speech engine's final result to arrive before falling back to audio transcription.
        if (r.recognition) await new Promise(resolve => { const timeout = setTimeout(resolve, 800); r.recognition.onend = () => { clearTimeout(timeout); resolve(); }; try { r.recognition.stop(); } catch { clearTimeout(timeout); resolve(); } });
        stream.getTracks().forEach(t => t.stop()); r.context?.close().catch(() => {});
        if (generation !== epoch.current) return;
        const blob = new Blob(r.chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
        if (!blob.size || blob.size > MAX_BYTES) { setError('Recording is empty or too large. Please record a shorter message.'); changePhase('ready'); return; }
        url.current = URL.createObjectURL(blob); setClip({ blob, url: url.current, duration: r.duration });
        if (transcript.current.trim() && !r.speechFailed) { setText(transcript.current.trim()); changePhase('preview'); }
        else await transcribe(blob, generation);
      };
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      // Banglish has no browser locale; the server transcribes mixed speech into Romanized Bangla.
      if (SR && language !== 'banglish') {
        try {
          const recognition = new SR(); r.recognition = recognition;
          recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US'; recognition.continuous = true; recognition.interimResults = false;
          recognition.onresult = e => { if (generation !== epoch.current) return; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) transcript.current += `${e.results[i][0].transcript} `; };
          recognition.onerror = () => { r.speechFailed = true; };
          recognition.onend = () => { if (phaseRef.current === 'recording') r.speechFailed = true; };
          recognition.start();
        } catch { r.speechFailed = true; }
      }
      recorder.start(250); changePhase('recording'); meter(stream, r);
      r.timer = setInterval(() => setSeconds(Math.min(LIMIT_SECONDS, Math.floor((Date.now() - r.started) / 1000))), 250);
      r.limit = setTimeout(stop, LIMIT_SECONDS * 1000);
      stream.getAudioTracks().forEach(track => track.onended = () => { if (phaseRef.current === 'recording') stop(); });
    } catch (e) {
      if (generation !== epoch.current) return;
      release(); changePhase('ready');
      const messages = { NotAllowedError: 'Microphone permission was denied. Allow microphone access in your browser settings, then try again.', NotFoundError: 'No microphone was found. Connect a microphone or type your message.', NotReadableError: 'The microphone is busy or unavailable. Close other recording apps and try again.', SecurityError: 'Microphone access is blocked. Open Niramoy over HTTPS.' };
      setError(messages[e.name] || 'Could not start recording. Check your microphone and try again.');
    }
  }
  function stop() { const r = resources.current; if (r.recorder?.state === 'recording') { changePhase('processing'); r.recorder.stop(); } }
  const pending = ['requesting', 'processing', 'transcribing'].includes(phase);
  return <div className="agent-voice" role="region" aria-label="Voice message composer">
    <div className="agent-voice-heading"><span><AudioLines size={18} /> {label('Voice message', 'ভয়েস মেসেজ')}</span><button className="agent-icon" aria-label="Cancel voice message" title="Cancel voice message" onClick={() => { discard(); onCancel(); }}><Trash2 size={18} /></button></div>
    {phase === 'ready' && <><label className="agent-voice-language">{label('Speaking language', 'ভাষা')}<select aria-label="Voice language" value={language} onChange={e => setLanguage(e.target.value)}><option value="bn">বাংলা</option><option value="en">English</option><option value="banglish">Banglish</option></select></label><button className="agent-primary" onClick={start}><Mic size={18} /> {label('Start recording', 'রেকর্ড শুরু করুন')}</button><p className="agent-caption">{label('Up to 90 seconds. Listen and review before sending. Browser speech recognition or Niramoy’s AI service processes your speech.', 'সর্বোচ্চ ৯০ সেকেন্ড। পাঠানোর আগে শুনুন ও যাচাই করুন। ব্রাউজার বা নিরাময় AI আপনার কথা লিখে দেবে।')}</p></>}
    {phase === 'recording' && <div className="agent-recording"><span className="agent-recording-dot" /><span className="agent-timer" aria-label="Recording duration">{formatDuration(seconds)}</span><canvas ref={canvas} width="288" height="56" aria-label="Live microphone waveform" /><button className="agent-stop" aria-label="Stop recording" onClick={stop}><Square size={17} fill="currentColor" /> {label('Stop', 'থামান')}</button></div>}
    {pending && <p role="status" className="agent-voice-status"><LoaderCircle className="agent-spin" size={18} />{phase === 'requesting' ? label('Waiting for microphone permission…', 'মাইক্রোফোনের অনুমতির অপেক্ষায়…') : phase === 'transcribing' ? label('Transcribing your recording…', 'আপনার কথা লেখা হচ্ছে…') : label('Preparing your recording…', 'রেকর্ডিং প্রস্তুত হচ্ছে…')}</p>}
    {clip && <audio aria-label="Voice recording preview" controls src={clip.url} preload="metadata" />}
    {error && <p role="alert" className="agent-error">{error}</p>}
    {phase === 'preview' && <><label className="agent-transcript-label">{label('Review transcript', 'লেখা যাচাই করুন')}<textarea aria-label="Voice transcript" rows={3} maxLength={6000} value={text} onChange={e => setText(e.target.value)} placeholder={label('Type or correct what you said…', 'আপনার কথা লিখুন বা সংশোধন করুন…')} /></label><p className="agent-caption">{label('Check names and medical terms. Only this reviewed text is sent to the assistant; playback stays in this conversation.', 'নাম ও চিকিৎসা-সংক্রান্ত শব্দ যাচাই করুন। যাচাইকৃত লেখাটিই সহায়কের কাছে পাঠানো হবে।')}</p><div className="agent-voice-actions"><button onClick={start}><RotateCcw size={16} /> {label('Record again', 'আবার রেকর্ড')}</button>{error && <button onClick={() => { setError(''); transcribe(clip.blob, epoch.current); }}>Retry transcription</button>}<button className="agent-primary" disabled={!text.trim()} onClick={() => onSend({ ...clip, text: text.trim() })}><Send size={17} /> {label('Send voice message', 'ভয়েস মেসেজ পাঠান')}</button></div></>}
  </div>;
}
