const { fail } = require('./safety');
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
function validateAudio(file, language) {
  if (!['bn', 'en', 'banglish'].includes(language)) throw fail('Choose Bangla, English or Banglish', 422);
  if (!file?.buffer?.length || file.buffer.length > MAX_AUDIO_BYTES) throw fail('Voice recording must be between 1 byte and 5 MB', 413);
  const b = file.buffer, mime = file.mimetype.split(';')[0].toLowerCase();
  const signatures = {
    'audio/webm': b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
    'audio/ogg': b.subarray(0, 4).toString() === 'OggS',
    'audio/mp4': b.length >= 12 && b.subarray(4, 8).toString() === 'ftyp',
    'audio/wav': b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE'
  };
  if (!signatures[mime]) throw fail('Unsupported or invalid audio recording. Record again in a supported browser.', 415);
  return mime;
}
async function transcribeVoice(file, language, provider, signal) {
  try {
    const mime = validateAudio(file, language);
    const text = await provider.transcribe(file.buffer, mime, language, signal);
    if (typeof text !== 'string' || !text.trim()) throw fail('No speech was recognized. Record again or type your message.', 422);
    if (text.length > 6000) throw fail('The transcript is too long. Please record a shorter message.', 422);
    return { text: text.trim(), language };
  } finally { file?.buffer?.fill(0); }
}
module.exports = { validateAudio, transcribeVoice, MAX_AUDIO_BYTES };
