import { BASE_URL } from './api';
import sessionManager from '../utils/sessionManager';

const headers = () => {
  const token = sessionManager.getTabToken();
  const sessionId = sessionManager.getTabSessionId();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(sessionId ? { 'X-Session-Id': sessionId } : {})
  };
};
export async function agentAction(body, signal) {
  const response = await fetch(`${BASE_URL}/ai/tools`, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message || 'Action failed'), { status: response.status });
  return data;
}
export async function streamAgent(body, onEvent, signal) {
  const response = await fetch(`${BASE_URL}/ai/chat/stream`, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal });
  if (!response.ok) { const e = await response.json(); throw Object.assign(new Error(e.message || 'Unable to connect'), { status: response.status }); }
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = '', doneEvent = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done }).replace(/\r\n/g, '\n');
      let end;
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        for (const line of frame.split('\n')) if (line.startsWith('data: ')) { const event = JSON.parse(line.slice(6)); if (event.type === 'done') doneEvent = true; onEvent(event); }
      }
      if (done) break;
    }
    if (!doneEvent && !signal.aborted) throw new Error('Connection interrupted. Please retry.');
  } finally { reader.releaseLock(); }
}
export function uploadPrescription(file, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE_URL}/ai/prescriptions/upload`);
    const auth = headers().Authorization; if (auth) xhr.setRequestHeader('Authorization', auth);
    xhr.timeout = 60000;
    xhr.upload.onprogress = e => e.lengthComputable && onProgress(Math.round(e.loaded / e.total * 100));
    const abort = () => xhr.abort(); signal?.addEventListener('abort', abort, { once: true });
    xhr.onloadend = () => signal?.removeEventListener('abort', abort);
    xhr.onload = () => { try { const data = JSON.parse(xhr.responseText); xhr.status < 300 ? resolve(data) : reject(new Error(data.message || 'Upload failed')); } catch { reject(new Error('Upload failed')); } };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Upload connection failed'));
    xhr.onabort = () => reject(new DOMException('Cancelled', 'AbortError'));
    const form = new FormData(); form.append('file', file); xhr.send(form);
  });
}
export async function payAppointment(appointmentId) {
  const response = await fetch(`${BASE_URL}/payments/sslcommerz/initiate`, { method: 'POST', headers: headers(), body: JSON.stringify({ appointmentId }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Payment initialization failed');
  const url = new URL(data.data.gatewayPageUrl, window.location.origin);
  const apiOrigin = new URL(BASE_URL, window.location.origin).origin;
  if (!(url.protocol === 'https:' && (url.hostname === 'securepay.sslcommerz.com' || url.hostname === 'sandbox.sslcommerz.com')) && !(import.meta.env.DEV && url.origin === apiOrigin)) throw new Error('Unrecognized payment gateway URL');
  window.location.assign(url.href);
}
export async function transcribeVoice(blob, language, signal) {
  const form = new FormData();
  const extension = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav' }[blob.type.split(';')[0]] || 'webm';
  form.append('audio', blob, `voice-message.${extension}`);
  form.append('language', language);
  const auth = headers().Authorization;
  const response = await fetch(`${BASE_URL}/ai/voice/transcribe`, { method: 'POST', headers: auth ? { Authorization: auth } : {}, body: form, signal });
  const data = await response.json();
  if (!response.ok) throw new Error(response.status === 503 ? 'Transcription is unavailable. You can type the transcript below or try again.' : data.message || 'Transcription failed. Please try again.');
  return data.text;
}
